import type { PrismaClient } from '../../database/database.ts';
import { describeEconomy } from '../cities/logic/describeEconomy.ts';
import { lockLand } from '../cities/tables/landLock.ts';
import { findCity, openCity, saveProgress } from '../cities/tables/ownCity.ts';
import type { CityEconomy } from '../cities/types/cityTypes.ts';
import { GameError } from '../GameError.ts';
import { stopOrder } from '../items/logic/stopOrder.ts';
import { closeOrder } from '../items/tables/itemTable.ts';
import { findWorkerLimit } from '../people/logic/workerLimit.ts';
import { stopTasksAt } from '../people/tables/peopleTable.ts';
import type { Player } from '../players/types/playerTypes.ts';
import { isResearched } from '../research/logic/studies.ts';
import { deleteStudy } from '../research/tables/researchTable.ts';
import { pay } from '../resources/logic/payment.ts';
import type { World } from '../rules/types/ruleTypes.ts';
import { addSeconds } from '../shared/time.ts';
import { describeBuilding } from './logic/describeBuilding.ts';
import { improveBuilding } from './logic/improveBuilding.ts';
import { extendsCity, findGapProblem, findGroundProblem, getFootprint } from './logic/placement.ts';
import { findBuildingLevel, isUpgrading } from './logic/upgrades.ts';
import { deleteBuilding, findBuildingType, findFootprints, insertBuilding, saveUpgrade } from './tables/buildingTable.ts';
import type { Building, BuildingRequest, PlacedFootprint } from './types/buildingTypes.ts';

/** What players do with the buildings of their city. */
export class Buildings {
  private readonly world: World;

  constructor(world: World) {
    this.world = world;
  }

  /** Starts a building in the city of a player. It is finished when its time passes, without anyone having to look. */
  async build(database: PrismaClient, player: Player, request: BuildingRequest, now = new Date()): Promise<Building> {
    const { map, rules } = this.world;
    const type = rules.buildingTypes.find(({ id }) => id === request.type);
    if (!type?.buildable) throw new GameError('cannotBuildType');
    const ground = findGroundProblem(map, type, request);
    if (ground) throw new GameError(ground.problem);
    const footprint = getFootprint(type, request);
    if (type.work && findWorkerLimit(map, type, footprint) === 0) throw new GameError('nothingToGather');

    return database.$transaction(async (transaction) => {
      await lockLand(transaction);
      const city = await openCity(this.world, transaction, player, now);
      if (!isResearched(type.levels[0]!.requires, city.research, now)) throw new GameError('researchMissing');

      const buildings = await findFootprints(transaction, map.id, rules.buildingTypes);
      const isNearby = (other: PlacedFootprint) => other.cityId === city.id && extendsCity(other.type);
      const nearby = buildings.filter(isNearby);
      const others = buildings.filter((other) => !isNearby(other));
      const problem = findGapProblem(rules.cities, type, footprint, city, nearby, others);
      if (problem) throw new GameError(problem);

      const { cost, buildSeconds } = improveBuilding(type, city.modifiers, now).levels[0]!;
      pay(city.stock, cost);
      await saveProgress(transaction, city);
      const building = await insertBuilding(transaction, city.id, request, now, addSeconds(now, buildSeconds));
      return describeBuilding(building, now);
    });
  }

  /**
   * Removes a building of a player, also while it is under construction. The others stay, even if they
   * are now far from the rest: the distance only matters when building. Its people are free again.
   * What was being studied there is lost, but not what the player already knows. What was being made is cancelled.
   */
  async demolish(database: PrismaClient, player: Player, buildingId: string, now = new Date()): Promise<void> {
    await database.$transaction(async (transaction) => {
      const city = await openCity(this.world, transaction, player, now);
      // Asks the table, because the city leaves out the buildings whose type is no longer in the rules.
      const type = await findBuildingType(transaction, city.id, buildingId);
      if (type === undefined) throw new GameError('buildingNotFound');
      if (type === this.world.rules.cities.firstBuilding.id) throw new GameError('cannotDemolish');

      const stopped = stopOrder(city, this.world.rules.itemTypes, buildingId, now);
      // What it made until now stays in the city.
      await saveProgress(transaction, city);
      if (stopped) await closeOrder(transaction, city.id, stopped);
      await stopTasksAt(transaction, buildingId);
      await deleteStudy(transaction, buildingId, now);
      await deleteBuilding(transaction, buildingId);
    });
  }

  /** Starts to give a building its next level. Meanwhile, it goes on working with the one that it has. */
  async upgrade(database: PrismaClient, player: Player, buildingId: string, now = new Date()): Promise<CityEconomy> {
    return database.$transaction(async (transaction) => {
      const city = await openCity(this.world, transaction, player, now);
      const building = city.buildings.find(({ id }) => id === buildingId);
      if (!building) throw new GameError('buildingNotFound');
      if (isUpgrading(building, now)) throw new GameError('alreadyUpgrading');
      const level = findBuildingLevel(building, now);
      const upgrade = improveBuilding(building.type, city.modifiers, now, buildingId).levels[level];
      if (!upgrade || building.finishedAt > now) throw new GameError('cannotUpgrade');
      if (!isResearched(upgrade.requires, city.research, now)) throw new GameError('researchMissing');

      pay(city.stock, upgrade.cost);
      await saveProgress(transaction, city);
      await saveUpgrade(transaction, buildingId, {
        level: level + 1,
        upgradeStartedAt: now,
        upgradeFinishedAt: addSeconds(now, upgrade.buildSeconds),
      });
      return describeEconomy(await findCity(this.world, transaction, player, now), this.world.rules, now);
    });
  }

  /** Stops the upgrade of a building, which keeps the level that it has. What was paid does not come back. */
  async cancelUpgrade(database: PrismaClient, player: Player, buildingId: string, now = new Date()): Promise<CityEconomy> {
    return database.$transaction(async (transaction) => {
      const city = await openCity(this.world, transaction, player, now);
      const building = city.buildings.find(({ id }) => id === buildingId);
      if (!building) throw new GameError('buildingNotFound');
      if (!isUpgrading(building, now)) throw new GameError('notUpgrading');
      const level = findBuildingLevel(building, now);
      await saveUpgrade(transaction, buildingId, { level, upgradeStartedAt: null, upgradeFinishedAt: null });
      return describeEconomy(await findCity(this.world, transaction, player, now), this.world.rules, now);
    });
  }
}
