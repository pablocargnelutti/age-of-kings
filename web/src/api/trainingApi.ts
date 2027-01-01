import type { CityEconomy as EconomyAnswer } from '../../../server/src/game/cities/types/cityTypes.ts';
import { type CityEconomy, readEconomy } from './economyApi.ts';
import { requestAsPlayer } from './http.ts';

export type { TrainingType } from '../../../server/src/game/training/types/trainingTypes.ts';

/** Puts somebody in a training of a building of the player. */
export async function startTraining(buildingId: string, training: string, personId: string): Promise<CityEconomy> {
  const answer = await requestAsPlayer<EconomyAnswer>(`/api/cities/mine/buildings/${buildingId}/training`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ training, personId }),
  });
  return readEconomy(answer);
}

/** Takes somebody out of their training. */
export async function cancelTraining(personId: string): Promise<CityEconomy> {
  const url = `/api/cities/mine/people/${personId}/training`;
  return readEconomy(await requestAsPlayer<EconomyAnswer>(url, { method: 'DELETE' }));
}
