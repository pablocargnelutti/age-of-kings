import type { CityEconomy as EconomyAnswer } from '../../../server/src/game/cities/types/cityTypes.ts';
import { type CityEconomy, readEconomy } from './economyApi.ts';
import { requestAsPlayer } from './http.ts';

export type { ResearchEffect, ResearchType } from '../../../server/src/game/research/types/researchTypes.ts';

/** Starts to study something in a building of the player. */
export async function startResearch(buildingId: string, research: string): Promise<CityEconomy> {
  const answer = await requestAsPlayer<EconomyAnswer>(`/api/cities/mine/buildings/${buildingId}/research`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ research }),
  });
  return readEconomy(answer);
}

/** Stops what is being studied in a building of the player. */
export async function cancelResearch(buildingId: string): Promise<CityEconomy> {
  const url = `/api/cities/mine/buildings/${buildingId}/research`;
  return readEconomy(await requestAsPlayer<EconomyAnswer>(url, { method: 'DELETE' }));
}
