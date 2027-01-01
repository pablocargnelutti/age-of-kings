import { type CityEconomy, requestEconomy } from './economyApi.ts';

export type { ResearchType } from '../../../server/src/game/research/types/researchTypes.ts';

/** Starts to study something in a building of the player. */
export function startResearch(buildingId: string, research: string): Promise<CityEconomy> {
  return requestEconomy(`/api/cities/mine/buildings/${buildingId}/research`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ research }),
  });
}

/** Stops what is being studied in a building of the player. */
export function cancelResearch(buildingId: string): Promise<CityEconomy> {
  const url = `/api/cities/mine/buildings/${buildingId}/research`;
  return requestEconomy(url, { method: 'DELETE' });
}
