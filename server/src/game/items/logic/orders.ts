import type { CityState } from '../../cities/types/cityState.ts';
import { countHeld } from '../../people/logic/tools.ts';
import { addSeconds, secondsUntil } from '../../shared/time.ts';
import type { CraftOrder, CraftPlace, ItemStock, ItemType } from '../types/itemTypes.ts';
import { improveItem } from './improveItem.ts';

/** How many items of an order are finished at a moment. Nobody has to be playing meanwhile. */
export function countMade({ amount, startedAt, secondsEach }: CraftOrder, now: Date): number {
  return Math.min(amount, Math.floor(secondsUntil(now, startedAt) / secondsEach));
}

/** What is being made in a building. */
export function findOrder(orders: CraftOrder[], buildingId: string, now: Date): CraftOrder | undefined {
  return orders.find((order) => order.buildingId === buildingId && countMade(order, now) < order.amount);
}

/** When the next item of an order is finished. If there are none left, when the last one was. */
export function findNextItemTime(order: CraftOrder, now: Date): Date {
  const next = Math.min(order.amount, countMade(order, now) + 1);
  return addSeconds(order.startedAt, next * order.secondsEach);
}

/** What a city has of every type of item. */
export function countItems(city: CityState, itemTypes: ItemType[], now: Date): ItemStock[] {
  return itemTypes.map((type) => ({
    item: type.id,
    amount: countItem(city, type.id, now),
    inUse: countHeld(city.people, type.id),
    attributes: improveItem(type, city.modifiers, now).attributes,
  }));
}

/** How many items of a type a city has, also the ones that people hold. */
export function countItem({ items, orders }: CityState, id: string, now: Date): number {
  const made = orders.filter(({ item }) => item === id).reduce((total, order) => total + countMade(order, now), 0);
  return (items[id] ?? 0) + made;
}

/** The finished buildings of a city where items can be made. */
export function describeCraftPlaces(city: CityState, itemTypes: ItemType[], now: Date): CraftPlace[] {
  return city.buildings.flatMap(({ id, type, finishedAt }): CraftPlace[] => {
    const made = itemTypes.filter(({ madeAt }) => madeAt === type.id);
    if (finishedAt > now || made.length === 0) return [];
    const place = {
      buildingId: id,
      buildingType: type.id,
      itemTypes: made.map((itemType) => improveItem(itemType, city.modifiers, now, id)),
    };
    const order = findOrder(city.orders, id, now);
    if (!order) return [{ ...place, current: null }];
    const { item, amount, startedAt, secondsEach } = order;
    const secondsLeft = secondsUntil(addSeconds(startedAt, amount * secondsEach), now);
    const current = { item, amount, made: countMade(order, now), secondsEach, secondsLeft };
    return [{ ...place, current }];
  });
}
