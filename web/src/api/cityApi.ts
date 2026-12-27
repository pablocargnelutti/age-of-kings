import type { CityProblemAnswer } from '../../../server/src/connections/http/cityAnswers.ts';
import type { CitiesSummary } from '../../../server/src/game/cities/cityTypes.ts';
import { HttpError, requestAsPlayer } from './http.ts';

export type { Building, BuildingType, CitiesSummary, City } from '../../../server/src/game/cities/cityTypes.ts';

/** All the cities of the world. If it is the first visit of the player, it also gives them theirs. */
export async function enterWorld(signal: AbortSignal): Promise<CitiesSummary> {
  try {
    await requestAsPlayer('/api/cities/mine', { method: 'PUT', signal });
  } catch (error) {
    // Without a city, the player can still look at the world.
    if (!isWorldFull(error)) throw error;
  }
  return requestAsPlayer('/api/cities', { signal });
}

function isWorldFull(error: unknown): boolean {
  if (!(error instanceof HttpError)) return false;
  return (error.answer as Partial<CityProblemAnswer> | undefined)?.problem === 'worldFull';
}
