import type { Database } from '../../../database/database.ts';
import type { CraftOrder, StoppedOrder } from '../types/itemTypes.ts';

export async function insertOrder(database: Database, order: CraftOrder): Promise<void> {
  await database.craftOrder.create({ data: order });
}

/** Moves what an order made to the items of the city, and forgets the order. */
export async function closeOrder(database: Database, cityId: string, { buildingId, item, made }: StoppedOrder): Promise<void> {
  await database.craftOrder.delete({ where: { buildingId } });
  if (made === 0) return;
  await database.itemEntry.upsert({
    where: { cityId_item: { cityId, item } },
    create: { cityId, item, amount: made },
    update: { amount: { increment: made } },
  });
}
