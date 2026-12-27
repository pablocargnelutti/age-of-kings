import type { CityProblemAnswer } from '../../../server/src/connections/http/cityAnswers.ts';
import type {
  BuildingRequest,
  CitiesSummary as CitiesAnswer,
  City as CityAnswer,
  CityProblem,
  Building as BuildingAnswer,
} from '../../../server/src/game/cities/cityTypes.ts';
import { HttpError, requestAsPlayer } from './http.ts';

export type {
  BuildingRequest,
  BuildingSpot,
  BuildingType,
  CityProblem,
  GapRules,
  SpotProblem,
} from '../../../server/src/game/cities/cityTypes.ts';

export interface Building extends BuildingRequest {
  id: string;
  /** When its construction ends, in milliseconds of `Date.now()` in this browser. */
  finishesAt: number;
}

export interface City extends Omit<CityAnswer, 'buildings'> {
  buildings: Building[];
}

export interface CitiesSummary extends Omit<CitiesAnswer, 'cities'> {
  cities: City[];
}

/** All the cities of the world. If it is the first visit of the player, it also gives them theirs. */
export async function enterWorld(signal: AbortSignal): Promise<CitiesSummary> {
  try {
    await requestAsPlayer('/api/cities/mine', { method: 'PUT', signal });
  } catch (error) {
    // Without a city, the player can still look at the world.
    if (getCityProblem(error) !== 'worldFull') throw error;
  }
  const answer = await requestAsPlayer<CitiesAnswer>('/api/cities', { signal });
  return { ...answer, cities: answer.cities.map((city) => ({ ...city, buildings: city.buildings.map(readBuilding) })) };
}

/** Starts a building in the city of the player. */
export async function build({ type, x, y, turn }: BuildingRequest): Promise<Building> {
  const answer = await requestAsPlayer<BuildingAnswer>('/api/cities/mine/buildings', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ type, x, y, turn }),
  });
  return readBuilding(answer);
}

/** Removes a building of the player, or cancels its construction. */
export async function demolish(buildingId: string): Promise<void> {
  await requestAsPlayer(`/api/cities/mine/buildings/${buildingId}`, { method: 'DELETE' });
}

/** Why the server rejected something about a city, or `undefined` if it did not say. */
export function getCityProblem(error: unknown): CityProblem | undefined {
  if (!(error instanceof HttpError)) return undefined;
  return (error.answer as Partial<CityProblemAnswer> | undefined)?.problem;
}

function readBuilding({ secondsLeft, ...building }: BuildingAnswer): Building {
  return { ...building, finishesAt: Date.now() + secondsLeft * 1000 };
}
