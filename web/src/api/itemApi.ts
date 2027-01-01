import { type CityEconomy, requestEconomy } from './economyApi.ts';

export type { ItemType } from '../../../server/src/game/items/types/itemTypes.ts';

/** Starts to make some items in a building of the player. */
export function makeItems(buildingId: string, item: string, amount: number): Promise<CityEconomy> {
  return requestEconomy(`/api/cities/mine/buildings/${buildingId}/items`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ item, amount }),
  });
}

/** Stops what is being made in a building of the player. */
export function cancelItems(buildingId: string): Promise<CityEconomy> {
  const url = `/api/cities/mine/buildings/${buildingId}/items`;
  return requestEconomy(url, { method: 'DELETE' });
}
