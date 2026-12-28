import type { CityEconomy as EconomyAnswer } from '../../../server/src/game/cities/types/cityTypes.ts';
import { type CityEconomy, readEconomy } from './economyApi.ts';
import { requestAsPlayer } from './http.ts';

/** Changes how many people work in a building of the player. */
export async function assignWorkers(buildingId: string, workers: number): Promise<CityEconomy> {
  const answer = await requestAsPlayer<EconomyAnswer>(`/api/cities/mine/buildings/${buildingId}/workers`, {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ workers }),
  });
  return readEconomy(answer);
}
