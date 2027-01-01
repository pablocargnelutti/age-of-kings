import type { Database, PrismaClient } from '../../database/database.ts';
import { describeBuilding } from '../buildings/logic/describeBuilding.ts';
import { placeAround } from '../buildings/logic/placement.ts';
import { findFootprints, insertFinishedBuilding } from '../buildings/tables/buildingTable.ts';
import { GameError } from '../GameError.ts';
import { pickNames } from '../people/logic/choosePeople.ts';
import { insertPeople } from '../people/tables/peopleTable.ts';
import { findPlayerNames } from '../players/tables/playerTable.ts';
import type { Player } from '../players/types/playerTypes.ts';
import type { World } from '../rules/types/ruleTypes.ts';
import { describeEconomy } from './logic/describeEconomy.ts';
import { findFreeStarts } from './logic/freeStarts.ts';
import { findCitiesOfMap, findCityCenters, hasCity, insertCity } from './tables/cityTable.ts';
import { lockLand } from './tables/landLock.ts';
import { findCity } from './tables/ownCity.ts';
import type { CitiesSummary, City, CityEconomy } from './types/cityTypes.ts';

/** The cities of the map that is being played. */
export class Cities {
  private readonly world: World;

  constructor(world: World) {
    this.world = world;
  }

  /** All the cities of the map, with what is needed to draw them. */
  async getSummary(database: Database): Promise<CitiesSummary> {
    const { map, rules } = this.world;
    const found = await findCitiesOfMap(database, map.id);
    const names = await findPlayerNames(database, found.map(({ playerId }) => playerId));
    const now = new Date();
    const cities = found.map((city): City => ({
      ...city,
      playerName: names.get(city.playerId)!,
      buildings: city.buildings.map((building) => describeBuilding(building, now)),
    }));
    const { minGapBetweenBuildings, maxGapBetweenBuildings, firstBuilding } = rules.cities;
    return {
      buildingTypes: rules.buildingTypes,
      researchTypes: rules.researchTypes,
      resources: rules.resources,
      itemTypes: rules.itemTypes,
      skillRules: rules.skills,
      trainingTypes: rules.trainingTypes,
      attributeTypes: rules.attributeTypes,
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
    const { map, rules } = this.world;
    if (await hasCity(database, player, map.id)) return;
    await database.$transaction(async (transaction) => {
      await lockLand(transaction);
      if (await hasCity(transaction, player, map.id)) return;

      const centers = await findCityCenters(transaction, map.id);
      const buildings = await findFootprints(transaction, map.id, rules.buildingTypes);
      const free = findFreeStarts(map.starts, rules.cities, centers, buildings);
      const start = free[Math.floor(random() * free.length)];
      if (!start) throw new GameError('worldFull');

      const { firstBuilding } = rules.cities;
      const cityId = await insertCity(transaction, player, map.id, start);
      await insertPeople(transaction, cityId, pickNames(rules.names, rules.cities.people, random));
      await insertFinishedBuilding(transaction, cityId, { type: firstBuilding.id, ...placeAround(start, firstBuilding) });
    });
  }

  /** The people and the resources of the city of a player. */
  async getEconomy(database: Database, player: Player, now = new Date()): Promise<CityEconomy> {
    return describeEconomy(await findCity(this.world, database, player, now), this.world.rules, now);
  }
}
