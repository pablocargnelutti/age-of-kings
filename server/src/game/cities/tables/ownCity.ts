import type { Database } from '../../../database/database.ts';
import { improveBuilding } from '../../buildings/logic/improveBuilding.ts';
import { getFootprint } from '../../buildings/logic/placement.ts';
import { GameError } from '../../GameError.ts';
import { findWorkerLimit } from '../../people/logic/workerLimit.ts';
import type { Player } from '../../players/types/playerTypes.ts';
import { findEffects } from '../../research/logic/effects.ts';
import { findPlayerResearch } from '../../research/tables/researchTable.ts';
import { countStock } from '../../resources/logic/production.ts';
import { replaceStock } from '../../resources/tables/stockTable.ts';
import type { World } from '../../rules/types/ruleTypes.ts';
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
  const effects = findEffects(rules.researchTypes, research);
  const buildings = found.buildings.flatMap((building): CityBuilding[] => {
    const type = rules.buildingTypes.find(({ id }) => id === building.type);
    if (!type) return [];
    const workerLimit = findWorkerLimit(map, improveBuilding(type, effects, now), getFootprint(type, building));
    // The rules may have changed since they were assigned.
    const workers = Math.min(building.workers, workerLimit);
    return [{ id: building.id, type, finishedAt: building.finishedAt, workers, workerLimit }];
  });
  const saved = new Map(found.stock.map(({ resource, amount }) => [resource, amount]));
  const stock = Object.fromEntries(
    rules.resources.map(({ id, startingAmount }) => [id, saved.get(id) ?? startingAmount]),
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
    items: Object.fromEntries(found.items.map(({ item, amount }) => [item, amount])),
    orders: found.buildings.flatMap(({ craftOrder }) => craftOrder ?? []),
    countedAt,
    stock: countStock(stock, buildings, effects, stockCountedAt, countedAt),
  };
}

/** Like `findCity`, for changing it: until the transaction ends, nobody else can. */
export async function openCity(world: World, transaction: Database, player: Player, now: Date): Promise<CityState> {
  await transaction.$executeRaw`
    SELECT 1 FROM cities WHERE player_id = ${player.id}::uuid AND map_id = ${world.map.id} FOR UPDATE`;
  return findCity(world, transaction, player, now);
}

/** Saves what a city has. It has to happen before anything that changes what it makes or keeps. */
export async function saveStock(transaction: Database, { id, stock, countedAt }: CityState): Promise<void> {
  await transaction.city.update({ where: { id }, data: { stockCountedAt: countedAt } });
  await replaceStock(transaction, id, stock);
}
