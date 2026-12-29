import type { PrismaClient } from '../../database/database.ts';
import { describeEconomy } from '../cities/logic/describeEconomy.ts';
import { findCity, openCity, saveProgress } from '../cities/tables/ownCity.ts';
import type { CityBuilding, CityState } from '../cities/types/cityState.ts';
import type { CityEconomy } from '../cities/types/cityTypes.ts';
import { GameError } from '../GameError.ts';
import { countItem } from '../items/logic/orders.ts';
import type { Player } from '../players/types/playerTypes.ts';
import type { World } from '../rules/types/ruleTypes.ts';
import { rankPeople } from './logic/choosePeople.ts';
import { countHeld } from './logic/tools.ts';
import { findFreePeople, findPeopleAt } from './logic/workforce.ts';
import { saveTool, startTask, stopTask } from './tables/peopleTable.ts';
import type { Task } from './types/peopleTypes.ts';

/** What players do with the people of their city. */
export class People {
  private readonly world: World;

  constructor(world: World) {
    this.world = world;
  }

  /**
   * Changes how many people work in a building. They stop or start at once.
   * The best ones of the free people go in, and the worst ones of the building go out.
   */
  async assignWorkers(
    database: PrismaClient,
    player: Player,
    buildingId: string,
    workers: number,
    now = new Date(),
  ): Promise<CityEconomy> {
    const { rules } = this.world;
    return database.$transaction(async (transaction) => {
      const city = await openCity(this.world, transaction, player, now);
      const building = findOpenWorkplace(city, buildingId, now);
      if (workers > building.workerLimit) throw new GameError('tooManyWorkers');
      const skill = building.type.work!.skill;
      const current = rankPeople(findPeopleAt(city.people, buildingId, 'work'), skill, rules);
      const free = rankPeople(findFreePeople(city.people), skill, rules);
      const missing = Math.max(0, workers - current.length);
      if (missing > free.length) throw new GameError('notEnoughPeople');

      // Until now, the ones who made the stock were the workers of before.
      await saveProgress(transaction, city);
      await stopTask(transaction, current.slice(workers));
      await startTask(transaction, free.slice(0, missing), workAt(building, now));
      return describeEconomy(await findCity(this.world, transaction, player, now), rules, now);
    });
  }

  /** Puts somebody to work in a building, also if they were working in another. Without a building, they are free. */
  async assignPerson(
    database: PrismaClient,
    player: Player,
    personId: string,
    buildingId: string | null,
    now = new Date(),
  ): Promise<CityEconomy> {
    return database.$transaction(async (transaction) => {
      const city = await openCity(this.world, transaction, player, now);
      const person = city.people.find(({ id }) => id === personId);
      if (!person) throw new GameError('personNotFound');
      if (person.task && person.task.kind !== 'work') throw new GameError('personBusy');
      if (person.task?.buildingId !== (buildingId ?? undefined)) {
        const building = buildingId === null ? undefined : findOpenWorkplace(city, buildingId, now);
        if (building && building.workers.length >= building.workerLimit) throw new GameError('tooManyWorkers');
        await saveProgress(transaction, city);
        if (building) await startTask(transaction, [person], workAt(building, now));
        else await stopTask(transaction, [person]);
      }
      return describeEconomy(await findCity(this.world, transaction, player, now), this.world.rules, now);
    });
  }

  /** Gives somebody a tool of the inventory, instead of the one that they hold. With `null`, they give it back. */
  async giveTool(
    database: PrismaClient,
    player: Player,
    personId: string,
    itemId: string | null,
    now = new Date(),
  ): Promise<CityEconomy> {
    const { rules } = this.world;
    return database.$transaction(async (transaction) => {
      const city = await openCity(this.world, transaction, player, now);
      const person = city.people.find(({ id }) => id === personId);
      if (!person) throw new GameError('personNotFound');
      if (itemId !== null && itemId !== person.tool) {
        if (!rules.itemTypes.some(({ id, modifiers }) => id === itemId && modifiers.length > 0)) throw new GameError('notATool');
        if (countItem(city, itemId, now) <= countHeld(city.people, itemId)) throw new GameError('noToolLeft');
      }

      // What was made until now was made with the tool of before.
      await saveProgress(transaction, city);
      await saveTool(transaction, personId, itemId);
      return describeEconomy(await findCity(this.world, transaction, player, now), rules, now);
    });
  }
}

/** A finished building of the city where people can work. */
function findOpenWorkplace(city: CityState, buildingId: string, now: Date): CityBuilding {
  const building = city.buildings.find(({ id }) => id === buildingId);
  if (!building) throw new GameError('buildingNotFound');
  if (!building.type.work || building.finishedAt > now) throw new GameError('cannotWorkThere');
  return building;
}

function workAt({ id, type }: CityBuilding, now: Date): Task {
  return { kind: 'work', buildingId: id, skill: type.work!.skill ?? null, training: null, startedAt: now, endsAt: null };
}
