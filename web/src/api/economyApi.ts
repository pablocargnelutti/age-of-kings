import type { CityEconomy as EconomyAnswer } from '../../../server/src/game/cities/types/cityTypes.ts';
import type { CraftPlace as CraftPlaceAnswer } from '../../../server/src/game/items/types/itemTypes.ts';
import type { FinishedBuilding as FinishedBuildingAnswer } from '../../../server/src/game/buildings/types/buildingTypes.ts';
import type { PersonSummary } from '../../../server/src/game/people/types/peopleTypes.ts';
import type { StudyPlace as StudyPlaceAnswer } from '../../../server/src/game/research/types/researchTypes.ts';
import { requestAsPlayer } from './http.ts';

export type { Workplace } from '../../../server/src/game/people/types/peopleTypes.ts';
export type { Amounts, ResourceType } from '../../../server/src/game/resources/types/resourceTypes.ts';

export interface StudyPlace extends Omit<StudyPlaceAnswer, 'current'> {
  /** What is being studied, and when it ends in milliseconds of `Date.now()` in this browser. */
  current: { research: string; finishesAt: number; totalSeconds: number } | undefined;
}

export interface CraftPlace extends Omit<CraftPlaceAnswer, 'current'> {
  /** What is being made, and when the last one ends in milliseconds of `Date.now()` in this browser. */
  current: (Omit<NonNullable<CraftPlaceAnswer['current']>, 'secondsLeft'> & { finishesAt: number }) | undefined;
}

type PersonTask = NonNullable<PersonSummary['task']>;

export interface Person extends Omit<PersonSummary, 'task'> {
  /** What they are doing, and when it ends in milliseconds of `Date.now()` in this browser. Work has no end. */
  task: (Omit<PersonTask, 'secondsLeft'> & { finishesAt: number | undefined }) | undefined;
}

export interface FinishedBuilding extends Omit<FinishedBuildingAnswer, 'upgrade'> {
  /** The upgrade to the next level, and when it ends in milliseconds of `Date.now()` in this browser. */
  upgrade: { finishesAt: number; totalSeconds: number } | undefined;
}

type ChangedParts = 'secondsToNextChange' | 'studyPlaces' | 'craftPlaces' | 'people' | 'buildings';

export interface CityEconomy extends Omit<EconomyAnswer, ChangedParts> {
  people: Person[];
  buildings: FinishedBuilding[];
  studyPlaces: StudyPlace[];
  craftPlaces: CraftPlace[];
  /** When its amounts were counted, in milliseconds of `Date.now()` in this browser. */
  countedAt: number;
  /** When something is finished, or somebody reaches a level, and the rest is no longer true. `undefined` if there is none. */
  changesAt: number | undefined;
}

/** The people and resources of the player. */
export function fetchEconomy(signal: AbortSignal): Promise<CityEconomy> {
  return requestEconomy('/api/cities/mine/economy', { signal });
}

let lastRequest: Promise<unknown> = Promise.resolve();

/**
 * For every request that answers with the economy. They go one by one, in the order that they were made: if two went
 * together, the older answer could arrive last, and the player would see people as free who are already working.
 */
export function requestEconomy(url: string, options?: RequestInit): Promise<CityEconomy> {
  const request = lastRequest.then(async () => readEconomy(await requestAsPlayer<EconomyAnswer>(url, options)));
  // One that fails does not stop the ones after it.
  lastRequest = request.catch(() => undefined);
  return request;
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

/** Changes the seconds left for the moments when things end. */
function readEconomy(answer: EconomyAnswer): CityEconomy {
  const { secondsToNextChange, studyPlaces, craftPlaces, people, buildings, ...economy } = answer;
  const countedAt = Date.now();
  const momentIn = (seconds: number) => countedAt + seconds * 1000;
  return {
    ...economy,
    people: people.map(({ task, ...person }) => {
      if (!task) return { ...person, task: undefined };
      const { secondsLeft, ...rest } = task;
      return { ...person, task: { ...rest, finishesAt: secondsLeft === null ? undefined : momentIn(secondsLeft) } };
    }),
    buildings: buildings.map(({ upgrade, ...building }) => ({
      ...building,
      upgrade: upgrade
        ? { finishesAt: momentIn(upgrade.secondsLeft), totalSeconds: upgrade.totalSeconds }
        : undefined,
    })),
    studyPlaces: studyPlaces.map(({ current, ...place }) => {
      if (!current) return { ...place, current: undefined };
      const { secondsLeft, ...study } = current;
      return { ...place, current: { ...study, finishesAt: momentIn(secondsLeft) } };
    }),
    craftPlaces: craftPlaces.map(({ current, ...place }) => {
      if (!current) return { ...place, current: undefined };
      const { secondsLeft, ...order } = current;
      return { ...place, current: { ...order, finishesAt: momentIn(secondsLeft) } };
    }),
    countedAt,
    changesAt: secondsToNextChange === null ? undefined : momentIn(secondsToNextChange),
  };
}
