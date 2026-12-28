import type { CityState } from '../../cities/types/cityState.ts';
import type { ItemType, StoppedOrder } from '../types/itemTypes.ts';
import { countMade } from './orders.ts';

/**
 * Ends the order of a building, also if all its items are finished. What was paid for the items that were not started
 * goes back to the stock of the city, which still has to be saved. The one that was half made is lost.
 */
export function stopOrder(city: CityState, itemTypes: ItemType[], buildingId: string, now: Date): StoppedOrder | undefined {
  const order = city.orders.find((other) => other.buildingId === buildingId);
  if (!order) return undefined;
  const { item, amount } = order;
  const made = countMade(order, now);
  const notStarted = Math.max(0, amount - made - 1);
  const cost = itemTypes.find(({ id }) => id === item)?.cost ?? {};
  for (const [resource, price] of Object.entries(cost)) city.stock[resource]! += price * notStarted;
  return { buildingId, item, made };
}
