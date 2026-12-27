import type { CityProblemAnswer } from '../../../server/src/connections/http/cityAnswers.ts';
import type {
  BuildingRequest,
  CitiesSummary as CitiesAnswer,
  City as CityAnswer,
  CityEconomy as EconomyAnswer,
  CityProblem,
  Building as BuildingAnswer,
  StudyPlace as StudyPlaceAnswer,
} from '../../../server/src/game/cities/cityTypes.ts';
import { HttpError, requestAsPlayer } from './http.ts';

export type {
  Amounts,
  BuildingRequest,
  BuildingSpot,
  BuildingType,
  CityProblem,
  GapRules,
  ResourceType,
  SpotProblem,
  Workplace,
} from '../../../server/src/game/cities/cityTypes.ts';
export type { ResearchEffect, ResearchType } from '../../../server/src/game/research/researchTypes.ts';

export interface Building extends BuildingRequest {
  id: string;
  /** What its whole construction takes, or took. */
  buildSeconds: number;
  /** When its construction ends, in milliseconds of `Date.now()` in this browser. */
  finishesAt: number;
}

export interface City extends Omit<CityAnswer, 'buildings'> {
  buildings: Building[];
}

export interface CitiesSummary extends Omit<CitiesAnswer, 'cities'> {
  cities: City[];
}

export interface StudyPlace extends Omit<StudyPlaceAnswer, 'current'> {
  /** What is being studied, and when it ends in milliseconds of `Date.now()` in this browser. */
  current: { research: string; finishesAt: number } | undefined;
}

export interface CityEconomy extends Omit<EconomyAnswer, 'secondsToNextChange' | 'studyPlaces'> {
  studyPlaces: StudyPlace[];
  /** When its amounts were counted, in milliseconds of `Date.now()` in this browser. */
  countedAt: number;
  /** When a building or a research is finished and the rest is no longer true. `undefined` if there is none. */
  changesAt: number | undefined;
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

/** The people and resources of the player. */
export async function fetchEconomy(signal: AbortSignal): Promise<CityEconomy> {
  return readEconomy(await requestAsPlayer<EconomyAnswer>('/api/cities/mine/economy', { signal }));
}

/** Changes how many people work in a building of the player. */
export async function assignWorkers(buildingId: string, workers: number): Promise<CityEconomy> {
  const answer = await requestAsPlayer<EconomyAnswer>(`/api/cities/mine/buildings/${buildingId}/workers`, {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ workers }),
  });
  return readEconomy(answer);
}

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

/** How much of a resource there is at a moment, in milliseconds of `Date.now()`. */
export function stockAt({ stock, countedAt }: CityEconomy, resource: string, now: number): number {
  const item = stock.find((other) => other.resource === resource);
  if (!item) return 0;
  const { amount, capacity, perMinute } = item;
  const made = amount + (perMinute * Math.max(0, now - countedAt)) / 60_000;
  // After demolishing a building there can be more than what fits.
  return Math.max(amount, Math.min(made, capacity));
}

/** Why the server rejected something about a city, or `undefined` if it did not say. */
export function getCityProblem(error: unknown): CityProblem | undefined {
  if (!(error instanceof HttpError)) return undefined;
  return (error.answer as Partial<CityProblemAnswer> | undefined)?.problem;
}

function readBuilding({ secondsLeft, ...building }: BuildingAnswer): Building {
  return { ...building, finishesAt: Date.now() + secondsLeft * 1000 };
}

function readEconomy({ secondsToNextChange, studyPlaces, ...economy }: EconomyAnswer): CityEconomy {
  const countedAt = Date.now();
  const changesAt = secondsToNextChange === null ? undefined : countedAt + secondsToNextChange * 1000;
  return {
    ...economy,
    studyPlaces: studyPlaces.map(({ current, ...place }) => ({
      ...place,
      current: current ? { research: current.research, finishesAt: countedAt + current.secondsLeft * 1000 } : undefined,
    })),
    countedAt,
    changesAt,
  };
}
