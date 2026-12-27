import type { Database, PrismaClient } from '../../database/database.ts';
import { GameFileError } from '../files/GameFileError.ts';
import type { GameMap } from '../map/GameMap.ts';
import type { MapPlace } from '../map/mapTypes.ts';
import { findPlayerNames } from '../players/players.ts';
import type { Player } from '../players/playerTypes.ts';
import type { BuildingType, CitiesSummary, City, CityProblem, CityRules } from './cityTypes.ts';
import { findGroundProblem, placeAround } from './placement.ts';

/** Any number, as long as nothing else in the game uses it to lock the database. */
const FOUNDING_LOCK = 1;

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
      const problem = findGroundProblem(map, type, placeAround(start, type));
      if (problem) {
        throw new GameFileError(
          `${map.id}/starts.json: "${type.id}" does not fit at (${start.x}, ${start.y}), because ${problem}`,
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
        buildings: { orderBy: { id: 'asc' }, select: { id: true, type: true, x: true, y: true } },
      },
    });
    const names = await findPlayerNames(database, found.map(({ playerId }) => playerId));
    const cities = found.map((city): City => ({ ...city, playerName: names.get(city.playerId)! }));
    return { buildingTypes: this.buildingTypes, cities };
  }

  /**
   * Gives a player their city the first time they enter the game. Does nothing if they already have it.
   * `random` returns a number from 0 to 1, without reaching 1.
   */
  async settle(database: PrismaClient, player: Player, random: () => number = Math.random): Promise<void> {
    if (await this.hasCity(database, player)) return;
    await database.$transaction(async (transaction) => {
      // One at a time, so that two new players never get the same place.
      await transaction.$executeRaw`SELECT pg_advisory_xact_lock(${FOUNDING_LOCK})`;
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

  private async hasCity(database: Database, player: Player): Promise<boolean> {
    const count = await database.city.count({ where: { playerId: player.id, mapId: this.map.id } });
    return count > 0;
  }

  /** The starts of the map that are far enough from every city. */
  private async findFreeStarts(database: Database): Promise<MapPlace[]> {
    const cities = await database.city.findMany({ where: { mapId: this.map.id }, select: { x: true, y: true } });
    return this.map.starts.filter((start) =>
      cities.every(
        ({ x, y }) => Math.hypot(x - start.x, y - start.y) >= this.rules.minDistanceBetweenCities,
      ),
    );
  }
}
