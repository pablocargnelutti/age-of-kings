import type { PrismaClient } from '../../database/database.ts';
import { findBuildingLevel } from '../buildings/logic/upgrades.ts';
import { describeEconomy } from '../cities/logic/describeEconomy.ts';
import { findCity, openCity, saveProgress } from '../cities/tables/ownCity.ts';
import type { CityEconomy } from '../cities/types/cityTypes.ts';
import { GameError } from '../GameError.ts';
import { rankPeople } from '../people/logic/choosePeople.ts';
import { findPerformanceModifiers, measureTaskSeconds } from '../people/logic/skills.ts';
import { findFreePeople } from '../people/logic/workforce.ts';
import { startTask, stopTasksAt } from '../people/tables/peopleTable.ts';
import type { Player } from '../players/types/playerTypes.ts';
import { isResearched } from '../research/logic/studies.ts';
import { pay } from '../resources/logic/payment.ts';
import type { World } from '../rules/types/ruleTypes.ts';
import { addSeconds } from '../shared/time.ts';
import { improveItem } from './logic/improveItem.ts';
import { findOrder } from './logic/orders.ts';
import { stopOrder } from './logic/stopOrder.ts';
import { closeOrder, insertOrder } from './tables/itemTable.ts';

/** What players make in the buildings of their city: tools, weapons and whatever `rules/items.json` has. */
export class Items {
  private readonly world: World;

  constructor(world: World) {
    this.world = world;
  }

  /** Starts to make some items in a building, one after another, with the best people for it. All of them are paid now. */
  async make(
    database: PrismaClient,
    player: Player,
    buildingId: string,
    itemId: string,
    amount: number,
    now = new Date(),
  ): Promise<CityEconomy> {
    const { rules } = this.world;
    const type = rules.itemTypes.find(({ id }) => id === itemId);
    return database.$transaction(async (transaction) => {
      const city = await openCity(this.world, transaction, player, now);
      const building = city.buildings.find(({ id }) => id === buildingId);
      if (!building) throw new GameError('buildingNotFound');
      if (type?.madeAt !== building.type.id || building.finishedAt > now) throw new GameError('cannotMakeThere');
      if (findBuildingLevel(building, now) < type.buildingLevel) throw new GameError('buildingLevelTooLow');
      if (findOrder(city.orders, buildingId, now)) throw new GameError('alreadyMaking');
      if (!isResearched(type.requires, city.research, now)) throw new GameError('researchMissing');
      const crafters = rankPeople(findFreePeople(city.people), type.skill, rules).slice(0, type.crafters);
      if (crafters.length < type.crafters) throw new GameError('notEnoughPeople');

      // The order before this one is finished, but its items are still not with the others.
      const finished = stopOrder(city, rules.itemTypes, buildingId, now);
      if (finished) await closeOrder(transaction, city.id, finished);
      const { cost, craftSeconds } = improveItem(type, city.modifiers, now, buildingId);
      pay(city.stock, Object.fromEntries(Object.entries(cost).map(([resource, price]) => [resource, price * amount])));
      await saveProgress(transaction, city);
      const gained = findPerformanceModifiers(city.modifiers, building, now);
      const secondsEach = measureTaskSeconds(craftSeconds, crafters, type.skill, rules, gained);
      await insertOrder(transaction, { buildingId, item: type.id, amount, startedAt: now, secondsEach });
      await startTask(transaction, crafters, {
        kind: 'craft',
        buildingId,
        skill: type.skill ?? null,
        training: null,
        startedAt: now,
        endsAt: addSeconds(now, amount * secondsEach),
      });
      return describeEconomy(await findCity(this.world, transaction, player, now), rules, now);
    });
  }

  /** Stops what is being made in a building. What is finished stays, and what was not started is paid back. */
  async cancel(database: PrismaClient, player: Player, buildingId: string, now = new Date()): Promise<CityEconomy> {
    const { rules } = this.world;
    return database.$transaction(async (transaction) => {
      const city = await openCity(this.world, transaction, player, now);
      if (!city.buildings.some(({ id }) => id === buildingId)) throw new GameError('buildingNotFound');
      if (!findOrder(city.orders, buildingId, now)) throw new GameError('notMaking');
      await closeOrder(transaction, city.id, stopOrder(city, rules.itemTypes, buildingId, now)!);
      await saveProgress(transaction, city);
      await stopTasksAt(transaction, buildingId, 'craft');
      return describeEconomy(await findCity(this.world, transaction, player, now), rules, now);
    });
  }
}
