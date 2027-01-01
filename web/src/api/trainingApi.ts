import { type CityEconomy, requestEconomy } from './economyApi.ts';

export type { TrainingType } from '../../../server/src/game/training/types/trainingTypes.ts';

/** Puts somebody in a training of a building of the player. */
export function startTraining(buildingId: string, training: string, personId: string): Promise<CityEconomy> {
  return requestEconomy(`/api/cities/mine/buildings/${buildingId}/training`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ training, personId }),
  });
}

/** Takes somebody out of their training. */
export function cancelTraining(personId: string): Promise<CityEconomy> {
  const url = `/api/cities/mine/people/${personId}/training`;
  return requestEconomy(url, { method: 'DELETE' });
}
