import type { CityEconomy as EconomyAnswer } from '../../../server/src/game/cities/types/cityTypes.ts';
import { type CityEconomy, readEconomy } from './economyApi.ts';
import { requestAsPlayer } from './http.ts';

export type { ItemType } from '../../../server/src/game/items/types/itemTypes.ts';

/** Starts to make some items in a building of the player. */
export async function makeItems(buildingId: string, item: string, amount: number): Promise<CityEconomy> {
  const answer = await requestAsPlayer<EconomyAnswer>(`/api/cities/mine/buildings/${buildingId}/items`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ item, amount }),
  });
  return readEconomy(answer);
}

/** Stops what is being made in a building of the player. */
export async function cancelItems(buildingId: string): Promise<CityEconomy> {
  const url = `/api/cities/mine/buildings/${buildingId}/items`;
  return readEconomy(await requestAsPlayer<EconomyAnswer>(url, { method: 'DELETE' }));
}
