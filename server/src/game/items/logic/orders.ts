import type { CityState } from '../../cities/types/cityState.ts';
import { countHeld } from '../../people/logic/tools.ts';
import { addSeconds, secondsUntil } from '../../shared/time.ts';
import type { CraftOrder, CraftPlace, ItemStock, ItemType } from '../types/itemTypes.ts';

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
  return itemTypes.map(({ id }) => ({ item: id, amount: countItem(city, id, now), inUse: countHeld(city.people, id) }));
}

/** How many items of a type a city has, also the ones that people hold. */
export function countItem({ items, orders }: CityState, id: string, now: Date): number {
  const made = orders.filter(({ item }) => item === id).reduce((total, order) => total + countMade(order, now), 0);
  return (items[id] ?? 0) + made;
}

/** The finished buildings of a city where items can be made. */
export function describeCraftPlaces(city: CityState, itemTypes: ItemType[], now: Date): CraftPlace[] {
  return city.buildings.flatMap(({ id, type, finishedAt }): CraftPlace[] => {
    if (finishedAt > now || !itemTypes.some(({ madeAt }) => madeAt === type.id)) return [];
    const order = findOrder(city.orders, id, now);
    if (!order) return [{ buildingId: id, buildingType: type.id, current: null }];
    const { item, amount, startedAt, secondsEach } = order;
    const secondsLeft = secondsUntil(addSeconds(startedAt, amount * secondsEach), now);
    const current = { item, amount, made: countMade(order, now), secondsEach, secondsLeft };
    return [{ buildingId: id, buildingType: type.id, current }];
  });
}
