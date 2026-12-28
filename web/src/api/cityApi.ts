import type { CitiesSummary as CitiesAnswer, City as CityAnswer } from '../../../server/src/game/cities/types/cityTypes.ts';
import { type Building, readBuilding } from './buildingApi.ts';
import { getGameProblem } from './gameProblems.ts';
import { requestAsPlayer } from './http.ts';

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
    if (getGameProblem(error) !== 'worldFull') throw error;
  }
  const answer = await requestAsPlayer<CitiesAnswer>('/api/cities', { signal });
  return { ...answer, cities: answer.cities.map((city) => ({ ...city, buildings: city.buildings.map(readBuilding) })) };
}
