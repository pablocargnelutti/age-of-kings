import type { Database } from '../../../database/database.ts';
import type { Amounts } from '../types/resourceTypes.ts';

export async function replaceStock(database: Database, cityId: string, stock: Amounts): Promise<void> {
  await database.stockEntry.deleteMany({ where: { cityId } });
  await database.stockEntry.createMany({
    data: Object.entries(stock).map(([resource, amount]) => ({ cityId, resource, amount })),
  });
}
