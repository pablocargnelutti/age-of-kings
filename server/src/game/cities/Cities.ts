import type { Database, PrismaClient } from '../../database/database.ts';
import { GameFileError } from '../files/GameFileError.ts';
import type { GameMap } from '../map/GameMap.ts';
import type { MapPlace } from '../map/mapTypes.ts';
import { findPlayerNames } from '../players/players.ts';
import type { Player } from '../players/playerTypes.ts';
import { findEffects } from '../research/effects.ts';
import { cancelResearch, findPlayerResearch, savePlayerResearch } from '../research/playerResearch.ts';
import type { PlayerResearch, ResearchType, TimedEffect } from '../research/researchTypes.ts';
import { checkResearch } from './checkResearch.ts';
import type {
  Amounts,
  Building,
  BuildingRequest,
  BuildingType,
  CitiesSummary,
  City,
  CityEconomy,
  CityProblem,
  CityRules,
  ResourceType,
  StudyPlace,
} from './cityTypes.ts';
import { improveBuilding } from './improveBuilding.ts';
import {
  extendsCity,
  findGapProblem,
  findGroundProblem,
  type Footprint,
  getFootprint,
  measureGap,
  placeAround,
} from './placement.ts';
import {
  countStock,
  findWorkerLimit,
  measureCapacity,
  measureCityProduction,
  measureProduction,
  type StockBuilding,
} from './production.ts';

/** Any number, as long as nothing else in the game uses it to lock the database. */
const LAND_LOCK = 1;

const BUILDING_FIELDS = { id: true, type: true, x: true, y: true, turn: true, createdAt: true, finishedAt: true } as const;

/** The city of a player at a moment, with its stock already counted. */
interface OwnCity extends MapPlace {
  id: string;
  stock: Amounts;
  /** The moment that `stock` is from. */
  countedAt: Date;
  buildings: OwnBuilding[];
  /** What its player has studied, also what is not finished yet. */
  research: PlayerResearch[];
  effects: TimedEffect[];
}

interface OwnBuilding extends StockBuilding {
  id: string;
  workerLimit: number;
}

/** The land that a building takes up, and whose it is. */
interface PlacedFootprint extends Footprint {
  cityId: string;
  type: BuildingType;
}

/** Something about a city cannot be done as asked. */
export class CityError extends Error {
  override name = 'CityError';
  readonly problem: CityProblem;

  constructor(problem: CityProblem) {
    super(`City rejected: ${problem}`);
    this.problem = problem;
  }
}

/** The cities of the map that is being played. */
export class Cities {
  private readonly map: GameMap;
  private readonly buildingTypes: BuildingType[];
  private readonly resources: ResourceType[];
  private readonly rules: CityRules;
  private readonly researchTypes: ResearchType[];

  /**
   * Fails if a building or a research names something unknown, if one of them can never be reached,
   * or if the first building does not fit in a start of the map.
   */
  constructor(
    map: GameMap,
    buildingTypes: BuildingType[],
    resources: ResourceType[],
    rules: CityRules,
    researchTypes: ResearchType[],
  ) {
    this.map = map;
    this.buildingTypes = buildingTypes;
    this.resources = resources;
    this.rules = rules;
    this.researchTypes = researchTypes;

    const terrainIds = map.getSummary().terrains.map(({ id }) => id);
    for (const { id, terrains } of buildingTypes) {
      const unknown = terrains.find((terrain) => !terrainIds.includes(terrain));
      if (unknown) throw new GameFileError(`buildings.json: "terrains" of "${id}" has the unknown terrain "${unknown}"`);
    }
    this.checkResources();
    checkResearch(researchTypes, buildingTypes, resources, rules.firstBuilding);
    for (const start of map.starts) {
      const type = rules.firstBuilding;
      const found = findGroundProblem(map, type, placeAround(start, type));
      if (found) {
        const { problem, tile } = found;
        throw new GameFileError(
          `${map.id}/starts.json: "${type.id}" does not fit at (${start.x}, ${start.y}): ` +
            `${problem} on the tile (${tile.x}, ${tile.y})`,
        );
      }
    }
  }

  /** All the cities of the map, with what is needed to draw them. */
  async getSummary(database: Database): Promise<CitiesSummary> {
    const found = await database.city.findMany({
      where: { mapId: this.map.id },
      orderBy: { id: 'asc' },
      select: {
        id: true,
        playerId: true,
        x: true,
        y: true,
        buildings: { orderBy: { id: 'asc' }, select: BUILDING_FIELDS },
      },
    });
    const names = await findPlayerNames(database, found.map(({ playerId }) => playerId));
    const now = new Date();
    const cities = found.map((city): City => ({
      ...city,
      playerName: names.get(city.playerId)!,
      buildings: city.buildings.map((building) => describeBuilding(building, now)),
    }));
    const { minGapBetweenBuildings, maxGapBetweenBuildings, firstBuilding } = this.rules;
    return {
      buildingTypes: this.buildingTypes,
      researchTypes: this.researchTypes,
      resources: this.resources,
      gapRules: { minGapBetweenBuildings, maxGapBetweenBuildings },
      firstBuilding: firstBuilding.id,
      cities,
    };
  }

  /**
   * Gives a player their city the first time they enter the game. Does nothing if they already have it.
   * `random` returns a number from 0 to 1, without reaching 1.
   */
  async settle(database: PrismaClient, player: Player, random: () => number = Math.random): Promise<void> {
    if (await this.hasCity(database, player)) return;
    await database.$transaction(async (transaction) => {
      await waitForTurn(transaction);
      if (await this.hasCity(transaction, player)) return;

      const free = await this.findFreeStarts(transaction);
      const start = free[Math.floor(random() * free.length)];
      if (!start) throw new CityError('worldFull');

      const type = this.rules.firstBuilding;
      await transaction.city.create({
        data: {
          playerId: player.id,
          mapId: this.map.id,
          x: start.x,
          y: start.y,
          buildings: { create: { type: type.id, ...placeAround(start, type) } },
        },
      });
    });
  }

  /** Starts a building in the city of a player. It is finished when its time passes, without anyone having to look. */
  async build(database: PrismaClient, player: Player, request: BuildingRequest, now = new Date()): Promise<Building> {
    const type = this.findType(request.type);
    if (!type?.buildable) throw new CityError('cannotBuildType');
    const ground = findGroundProblem(this.map, type, request);
    if (ground) throw new CityError(ground.problem);

    if (type.work && findWorkerLimit(this.map, type, getFootprint(type, request)) === 0) {
      throw new CityError('nothingToGather');
    }

    return database.$transaction(async (transaction) => {
      await waitForTurn(transaction);
      const city = await this.openCity(transaction, player, now);
      if (!isResearched(type.requires, city, now)) throw new CityError('researchMissing');

      const buildings = await this.findFootprints(transaction);
      const isNearby = (other: PlacedFootprint) => other.cityId === city.id && extendsCity(other.type);
      const nearby = buildings.filter(isNearby);
      const others = buildings.filter((other) => !isNearby(other));
      const problem = findGapProblem(this.rules, type, getFootprint(type, request), city, nearby, others);
      if (problem) throw new CityError(problem);

      const { cost, buildSeconds } = improveBuilding(type, city.effects, now);
      pay(city, cost);
      await saveStock(transaction, city);

      const { x, y, turn } = request;
      const finishedAt = new Date(now.getTime() + buildSeconds * 1000);
      const building = await transaction.building.create({
        data: { cityId: city.id, type: type.id, x, y, turn, createdAt: now, finishedAt },
        select: BUILDING_FIELDS,
      });
      return describeBuilding(building, now);
    });
  }

  /**
   * Removes a building of a player, also while it is under construction. The others stay, even if they
   * are now far from the rest: the distance only matters when building. Its workers are free again.
   * What was being studied there is lost, but not what the player already knows.
   */
  async demolish(database: PrismaClient, player: Player, buildingId: string, now = new Date()): Promise<void> {
    await database.$transaction(async (transaction) => {
      const city = await this.openCity(transaction, player, now);
      const building = { id: buildingId, cityId: city.id };
      const found = await transaction.building.findFirst({ where: building, select: { type: true } });
      if (!found) throw new CityError('buildingNotFound');
      if (found.type === this.rules.firstBuilding.id) throw new CityError('cannotDemolish');
      // What it made until now stays in the city.
      await saveStock(transaction, city);
      await cancelResearch(transaction, buildingId, now);
      await transaction.building.delete({ where: building });
    });
  }

  /** The people and the resources of the city of a player. */
  async getEconomy(database: Database, player: Player, now = new Date()): Promise<CityEconomy> {
    return this.describeEconomy(await this.findCity(database, player, now), now);
  }

  /** Changes how many people work in a building. They stop or start at once. */
  async assignWorkers(
    database: PrismaClient,
    player: Player,
    buildingId: string,
    workers: number,
    now = new Date(),
  ): Promise<CityEconomy> {
    return database.$transaction(async (transaction) => {
      const city = await this.openCity(transaction, player, now);
      const building = city.buildings.find(({ id }) => id === buildingId);
      if (!building) throw new CityError('buildingNotFound');
      if (!building.type.work || building.finishedAt > now) throw new CityError('cannotWorkThere');
      if (workers > building.workerLimit) throw new CityError('tooManyWorkers');
      // Taking people out is always possible, even if the rules now give fewer people to the city.
      if (workers > building.workers + this.countFreePeople(city, now)) throw new CityError('notEnoughPeople');

      // Until now, the ones who made the stock were the workers of before.
      await saveStock(transaction, city);
      await transaction.building.update({ where: { id: buildingId }, data: { workers } });
      building.workers = workers;
      return this.describeEconomy(city, now);
    });
  }

  /** Starts to study something in a building. It is finished when its time passes, like a construction. */
  async startResearch(
    database: PrismaClient,
    player: Player,
    buildingId: string,
    researchId: string,
    now = new Date(),
  ): Promise<CityEconomy> {
    const type = this.researchTypes.find(({ id }) => id === researchId);
    return database.$transaction(async (transaction) => {
      const city = await this.openCity(transaction, player, now);
      const building = city.buildings.find(({ id }) => id === buildingId);
      if (!building) throw new CityError('buildingNotFound');
      if (type?.studiedAt !== building.type.id || building.finishedAt > now) throw new CityError('cannotStudyThere');
      if (city.research.some(({ research }) => research === researchId)) throw new CityError('alreadyResearched');
      if (findStudy(city, buildingId, now)) throw new CityError('alreadyStudying');
      if (!isResearched(type.requires, city, now)) throw new CityError('researchMissing');
      if (type.researchers > this.countFreePeople(city, now)) throw new CityError('notEnoughPeople');

      pay(city, type.cost);
      await saveStock(transaction, city);
      const finishedAt = new Date(now.getTime() + type.researchSeconds * 1000);
      await savePlayerResearch(transaction, player, { research: type.id, buildingId, finishedAt });
      return this.describeEconomy(await this.findCity(transaction, player, now), now);
    });
  }

  /** Stops what is being studied in a building. What was paid does not come back. */
  async cancelResearch(database: PrismaClient, player: Player, buildingId: string, now = new Date()): Promise<CityEconomy> {
    return database.$transaction(async (transaction) => {
      const city = await this.openCity(transaction, player, now);
      if (!city.buildings.some(({ id }) => id === buildingId)) throw new CityError('buildingNotFound');
      if (!(await cancelResearch(transaction, buildingId, now))) throw new CityError('notStudying');
      return this.describeEconomy(await this.findCity(transaction, player, now), now);
    });
  }

  private describeEconomy(city: OwnCity, now: Date): CityEconomy {
    const { buildings, stock, research, effects } = city;
    const workplaces = buildings.flatMap(({ id, type, workers, workerLimit, finishedAt }) => {
      const { work } = improveBuilding(type, effects, now);
      return work && finishedAt <= now
        ? {
            buildingId: id,
            produces: work.produces,
            workers,
            maxWorkers: workerLimit,
            perMinute: measureProduction(work, workers),
          }
        : [];
    });
    const studyPlaces = buildings.flatMap(({ id, type, finishedAt }): StudyPlace[] => {
      if (finishedAt > now || !this.researchTypes.some(({ studiedAt }) => studiedAt === type.id)) return [];
      const study = findStudy(city, id, now);
      const current = study ? { research: study.research, secondsLeft: secondsUntil(study.finishedAt, now) } : null;
      return [{ buildingId: id, buildingType: type.id, current }];
    });
    const waits = [...buildings, ...research].map(({ finishedAt }) => secondsUntil(finishedAt, now)).filter((wait) => wait > 0);
    return {
      people: this.rules.people,
      freePeople: this.countFreePeople(city, now),
      stock: Object.entries(stock).map(([resource, amount]) => ({
        resource,
        amount,
        capacity: measureCapacity(resource, buildings, effects, now),
        perMinute: measureCityProduction(resource, buildings, effects, now),
      })),
      workplaces,
      studyPlaces,
      researched: research.filter(({ finishedAt }) => finishedAt <= now).map((known) => known.research),
      buildingTypes: this.buildingTypes.map((type) => improveBuilding(type, effects, now)),
      secondsToNextChange: waits.length > 0 ? Math.min(...waits) : null,
    };
  }

  private countFreePeople(city: OwnCity, now: Date): number {
    let busy = 0;
    for (const { id, workers } of city.buildings) {
      const study = findStudy(city, id, now);
      const researchers = this.researchTypes.find((type) => type.id === study?.research)?.researchers ?? 0;
      busy += workers + researchers;
    }
    return Math.max(0, this.rules.people - busy);
  }

  /** Like `findCity`, for changing it: until the transaction ends, nobody else can. */
  private async openCity(transaction: Database, player: Player, now: Date): Promise<OwnCity> {
    await transaction.$executeRaw`
      SELECT 1 FROM cities WHERE player_id = ${player.id}::uuid AND map_id = ${this.map.id} FOR UPDATE`;
    return this.findCity(transaction, player, now);
  }

  private async findCity(database: Database, player: Player, now: Date): Promise<OwnCity> {
    const found = await database.city.findUnique({
      where: { playerId_mapId: { playerId: player.id, mapId: this.map.id } },
      include: { stock: true, buildings: { orderBy: { id: 'asc' } } },
    });
    if (!found) throw new CityError('noCity');

    const research = await findPlayerResearch(database, player);
    const effects = findEffects(this.researchTypes, research);
    const buildings = found.buildings.flatMap((building): OwnBuilding[] => {
      const type = this.findType(building.type);
      if (!type) return [];
      const workerLimit = findWorkerLimit(this.map, improveBuilding(type, effects, now), getFootprint(type, building));
      // The rules may have changed since they were assigned.
      const workers = Math.min(building.workers, workerLimit);
      return [{ id: building.id, type, finishedAt: building.finishedAt, workers, workerLimit }];
    });
    const saved = new Map(found.stock.map(({ resource, amount }) => [resource, amount]));
    const stock = Object.fromEntries(
      this.resources.map(({ id, startingAmount }) => [id, saved.get(id) ?? startingAmount]),
    );
    const { id, x, y, stockCountedAt } = found;
    // Another request that started later may have been saved first.
    const countedAt = stockCountedAt > now ? stockCountedAt : now;
    return {
      id,
      x,
      y,
      buildings,
      research,
      effects,
      countedAt,
      stock: countStock(stock, buildings, effects, stockCountedAt, countedAt),
    };
  }

  /** Fails if a building names a resource that does not exist. */
  private checkResources(): void {
    const stockIds = this.resources.map(({ id }) => id);
    const mapIds = this.map.getSummary().resources.map(({ id }) => id);
    for (const { id, cost, storage, work } of this.buildingTypes) {
      const used = [...Object.keys(cost), ...Object.keys(storage), ...(work ? [work.produces] : [])];
      const unknown = used.find((resource) => !stockIds.includes(resource));
      if (unknown) {
        throw new GameFileError(`buildings.json: "${id}" has the resource "${unknown}", which is not in resources.json`);
      }
      const gathered = work?.gathers?.mapResource;
      if (gathered !== undefined && !mapIds.includes(gathered)) {
        throw new GameFileError(`buildings.json: "mapResource" of "${id}" has the unknown resource "${gathered}"`);
      }
    }
  }

  private findType(typeId: string): BuildingType | undefined {
    return this.buildingTypes.find(({ id }) => id === typeId);
  }

  private async hasCity(database: Database, player: Player): Promise<boolean> {
    const count = await database.city.count({ where: { playerId: player.id, mapId: this.map.id } });
    return count > 0;
  }

  /** The tiles that every building of the map covers. */
  private async findFootprints(database: Database): Promise<PlacedFootprint[]> {
    const buildings = await database.building.findMany({
      where: { city: { mapId: this.map.id } },
      select: { cityId: true, type: true, x: true, y: true, turn: true },
    });
    return buildings.flatMap(({ cityId, ...building }) => {
      const type = this.findType(building.type);
      // A type that is no longer in the rules is not drawn, so it does not take up land either.
      return type ? { cityId, type, ...getFootprint(type, building) } : [];
    });
  }

  /** The starts of the map that are far enough from every city, and where nobody has built. */
  private async findFreeStarts(database: Database): Promise<MapPlace[]> {
    const cities = await database.city.findMany({ where: { mapId: this.map.id }, select: { x: true, y: true } });
    const buildings = await this.findFootprints(database);
    const { firstBuilding, minDistanceBetweenCities, minGapBetweenBuildings } = this.rules;
    return this.map.starts.filter((start) => {
      const center = getFootprint(firstBuilding, placeAround(start, firstBuilding));
      return (
        cities.every(({ x, y }) => Math.hypot(x - start.x, y - start.y) >= minDistanceBetweenCities) &&
        buildings.every((building) => measureGap(center, building) >= minGapBetweenBuildings)
      );
    });
  }
}

/** Land is taken by one player at a time, so that two of them never get the same place. */
async function waitForTurn(transaction: Database): Promise<void> {
  await transaction.$executeRaw`SELECT pg_advisory_xact_lock(${LAND_LOCK})`;
}

/** Takes a price out of the stock. It still has to be saved. */
function pay({ stock }: OwnCity, cost: Amounts): void {
  for (const [resource, price] of Object.entries(cost)) {
    if (stock[resource]! < price) throw new CityError('notEnoughResources');
    stock[resource]! -= price;
  }
}

/** Whether the player of a city has finished all this research. */
function isResearched(required: string[], { research }: OwnCity, now: Date): boolean {
  return required.every((id) => research.some((known) => known.research === id && known.finishedAt <= now));
}

/** What is being studied in a building. */
function findStudy({ research }: OwnCity, buildingId: string, now: Date): PlayerResearch | undefined {
  return research.find((known) => known.buildingId === buildingId && known.finishedAt > now);
}

/** Saves what a city has. It has to happen before anything that changes what it makes or keeps. */
async function saveStock(transaction: Database, { id, stock, countedAt }: OwnCity): Promise<void> {
  await transaction.city.update({ where: { id }, data: { stockCountedAt: countedAt } });
  await transaction.stockEntry.deleteMany({ where: { cityId: id } });
  await transaction.stockEntry.createMany({
    data: Object.entries(stock).map(([resource, amount]) => ({ cityId: id, resource, amount })),
  });
}

type SavedBuilding = BuildingRequest & { id: string; createdAt: Date; finishedAt: Date };

/** The time left is sent instead of the date, because the clock of the browser can be wrong. */
function describeBuilding({ createdAt, finishedAt, ...building }: SavedBuilding, now: Date): Building {
  return {
    ...building,
    secondsLeft: secondsUntil(finishedAt, now),
    buildSeconds: secondsUntil(finishedAt, createdAt),
  };
}

function secondsUntil(end: Date, now: Date): number {
  return Math.max(0, (end.getTime() - now.getTime()) / 1000);
}
