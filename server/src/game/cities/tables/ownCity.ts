import type { Database } from '../../../database/database.ts';
import { improveBuilding } from '../../buildings/logic/improveBuilding.ts';
import { getFootprint } from '../../buildings/logic/placement.ts';
import { GameError } from '../../GameError.ts';
import { findCityModifiers } from '../../modifiers/logic/modifiers.ts';
import { findWorkerLimit } from '../../people/logic/workerLimit.ts';
import { findPeople, saveExperience } from '../../people/tables/peopleTable.ts';
import type { Person } from '../../people/types/peopleTypes.ts';
import type { Player } from '../../players/types/playerTypes.ts';
import { findPlayerResearch } from '../../research/tables/researchTable.ts';
import { replaceStock } from '../../resources/tables/stockTable.ts';
import type { World } from '../../rules/types/ruleTypes.ts';
import { addWorkers, advanceCity } from '../logic/advanceCity.ts';
import type { CityBuilding, CityState } from '../types/cityState.ts';

/** The city of a player as it is now. Fails if they have none in this map. */
export async function findCity(
  { map, rules }: World,
  database: Database,
  player: Player,
  now: Date,
): Promise<CityState> {
  const found = await database.city.findUnique({
    where: { playerId_mapId: { playerId: player.id, mapId: map.id } },
    include: { stock: true, items: true, buildings: { orderBy: { id: 'asc' }, include: { craftOrder: true } } },
  });
  if (!found) throw new GameError('noCity');

  const research = await findPlayerResearch(database, player);
  const known = found.buildings.flatMap(({ id, type: typeId, x, y, turn, finishedAt, ...building }) => {
    const type = rules.buildingTypes.find((other) => other.id === typeId);
    if (!type) return [];
    const { level, upgradeStartedAt, upgradeFinishedAt } = building;
    const footprint = getFootprint(type, { x, y, turn });
    return [{ id, type, footprint, finishedAt, level, upgradeStartedAt, upgradeFinishedAt }];
  });
  const modifiers = findCityModifiers(rules.researchTypes, research, known);
  const buildings = known.map(({ footprint, ...building }) => ({
    ...building,
    workerLimit: findWorkerLimit(map, improveBuilding(building.type, modifiers, now, building.id), footprint),
  }));
  const saved = new Map(found.stock.map(({ resource, amount }) => [resource, amount]));
  const stock = Object.fromEntries(
    rules.resources.map(({ id, startingAmount }) => [id, saved.get(id) ?? startingAmount]),
  );
  const { id, x, y, stockCountedAt } = found;
  // Another request that started later may have been saved first.
  const countedAt = stockCountedAt > now ? stockCountedAt : now;
  const before = { stock, people: findRightTasks(await findPeople(database, id), buildings) };
  const progress = advanceCity(before, buildings, modifiers, rules, stockCountedAt, countedAt);
  return {
    id,
    x,
    y,
    ...progress,
    buildings: addWorkers(buildings, progress.people, rules, modifiers, now),
    research,
    modifiers,
    items: Object.fromEntries(found.items.map(({ item, amount }) => [item, amount])),
    orders: found.buildings.flatMap(({ craftOrder }) => craftOrder ?? []),
    countedAt,
  };
}

/** Like `findCity`, for changing it: until the transaction ends, nobody else can. */
export async function openCity(world: World, transaction: Database, player: Player, now: Date): Promise<CityState> {
  await transaction.$executeRaw`
    SELECT 1 FROM cities WHERE player_id = ${player.id}::uuid AND map_id = ${world.map.id} FOR UPDATE`;
  return findCity(world, transaction, player, now);
}

/**
 * Saves what a city has and what its people know. It has to happen before anything that changes what the city makes
 * or keeps, or what somebody is doing or holding.
 */
export async function saveProgress(transaction: Database, { id, stock, people, countedAt }: CityState): Promise<void> {
  await transaction.city.update({ where: { id }, data: { stockCountedAt: countedAt } });
  await replaceStock(transaction, id, stock);
  await saveExperience(transaction, id, people, countedAt);
}

/** The rules may have changed since people were assigned: whoever no longer fits in their building is free. */
function findRightTasks(people: Person[], buildings: Pick<CityBuilding, 'id' | 'type' | 'workerLimit'>[]): Person[] {
  const places = new Map(buildings.map(({ id, workerLimit }) => [id, workerLimit]));
  return people.map((person): Person => {
    if (person.task?.kind !== 'work') return person;
    const { buildingId } = person.task;
    const left = places.get(buildingId) ?? 0;
    if (left === 0) return { ...person, task: null };
    places.set(buildingId, left - 1);
    const skill = buildings.find(({ id }) => id === buildingId)!.type.work?.skill ?? null;
    return { ...person, task: { ...person.task, skill } };
  });
}
