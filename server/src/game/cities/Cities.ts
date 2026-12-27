import type { Database, PrismaClient } from '../../database/database.ts';
import { GameFileError } from '../files/GameFileError.ts';
import type { GameMap } from '../map/GameMap.ts';
import type { MapPlace } from '../map/mapTypes.ts';
import { findPlayerNames } from '../players/players.ts';
import type { Player } from '../players/playerTypes.ts';
import type {
  Building,
  BuildingRequest,
  BuildingType,
  CitiesSummary,
  City,
  CityProblem,
  CityRules,
} from './cityTypes.ts';
import { findGapProblem, findGroundProblem, getFootprint, measureGap, placeAround, type Footprint } from './placement.ts';

/** Any number, as long as nothing else in the game uses it to lock the database. */
const LAND_LOCK = 1;

const BUILDING_FIELDS = { id: true, type: true, x: true, y: true, turn: true, finishedAt: true } as const;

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
  private readonly rules: CityRules;

  /** Fails if a building names an unknown terrain, or if the first one does not fit in a start of the map. */
  constructor(map: GameMap, buildingTypes: BuildingType[], rules: CityRules) {
    this.map = map;
    this.buildingTypes = buildingTypes;
    this.rules = rules;

    const terrainIds = map.getSummary().terrains.map(({ id }) => id);
    for (const { id, terrains } of buildingTypes) {
      const unknown = terrains.find((terrain) => !terrainIds.includes(terrain));
      if (unknown) throw new GameFileError(`buildings.json: "terrains" of "${id}" has the unknown terrain "${unknown}"`);
    }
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
    const type = this.buildingTypes.find(({ id }) => id === request.type);
    if (!type?.buildable) throw new CityError('cannotBuildType');
    const ground = findGroundProblem(this.map, type, request);
    if (ground) throw new CityError(ground.problem);

    return database.$transaction(async (transaction) => {
      await waitForTurn(transaction);
      const city = await transaction.city.findUnique({
        where: { playerId_mapId: { playerId: player.id, mapId: this.map.id } },
        select: { id: true },
      });
      if (!city) throw new CityError('noCity');

      const buildings = await this.findFootprints(transaction);
      const own = buildings.filter(({ cityId }) => cityId === city.id);
      const others = buildings.filter(({ cityId }) => cityId !== city.id);
      const problem = findGapProblem(this.rules, getFootprint(type, request), own, others);
      if (problem) throw new CityError(problem);

      const { x, y, turn } = request;
      const finishedAt = new Date(now.getTime() + type.buildSeconds * 1000);
      const building = await transaction.building.create({
        data: { cityId: city.id, type: type.id, x, y, turn, createdAt: now, finishedAt },
        select: BUILDING_FIELDS,
      });
      return describeBuilding(building, now);
    });
  }

  /**
   * Removes a building of a player, also while it is under construction. The others stay, even if they
   * are now far from the rest: the distance only matters when building.
   */
  async demolish(database: Database, player: Player, buildingId: string): Promise<void> {
    const building = { id: buildingId, city: { playerId: player.id, mapId: this.map.id } };
    const found = await database.building.findFirst({ where: building, select: { type: true } });
    if (!found) throw new CityError('buildingNotFound');
    if (found.type === this.rules.firstBuilding.id) throw new CityError('cannotDemolish');
    // Without an error if another request has just removed it.
    await database.building.deleteMany({ where: building });
  }

  private async hasCity(database: Database, player: Player): Promise<boolean> {
    const count = await database.city.count({ where: { playerId: player.id, mapId: this.map.id } });
    return count > 0;
  }

  /** The tiles that every building of the map covers. */
  private async findFootprints(database: Database): Promise<(Footprint & { cityId: string })[]> {
    const buildings = await database.building.findMany({
      where: { city: { mapId: this.map.id } },
      select: { cityId: true, type: true, x: true, y: true, turn: true },
    });
    return buildings.flatMap(({ cityId, ...building }) => {
      const type = this.buildingTypes.find(({ id }) => id === building.type);
      // A type that is no longer in the rules is not drawn, so it does not take up land either.
      return type ? { cityId, ...getFootprint(type, building) } : [];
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

/** The time left is sent instead of the date, because the clock of the browser can be wrong. */
function describeBuilding({ finishedAt, ...building }: BuildingRequest & { id: string; finishedAt: Date }, now: Date): Building {
  return { ...building, secondsLeft: Math.max(0, (finishedAt.getTime() - now.getTime()) / 1000) };
}
