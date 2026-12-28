import type { CityEconomy as EconomyAnswer } from '../../../server/src/game/cities/types/cityTypes.ts';
import type { CraftPlace as CraftPlaceAnswer } from '../../../server/src/game/items/types/itemTypes.ts';
import type { StudyPlace as StudyPlaceAnswer } from '../../../server/src/game/research/types/researchTypes.ts';
import { requestAsPlayer } from './http.ts';

export type { Workplace } from '../../../server/src/game/people/types/peopleTypes.ts';
export type { Amounts, ResourceType } from '../../../server/src/game/resources/types/resourceTypes.ts';

export interface StudyPlace extends Omit<StudyPlaceAnswer, 'current'> {
  /** What is being studied, and when it ends in milliseconds of `Date.now()` in this browser. */
  current: { research: string; finishesAt: number } | undefined;
}

export interface CraftPlace extends Omit<CraftPlaceAnswer, 'current'> {
  /** What is being made, and when the last one ends in milliseconds of `Date.now()` in this browser. */
  current: (Omit<NonNullable<CraftPlaceAnswer['current']>, 'secondsLeft'> & { finishesAt: number }) | undefined;
}

export interface CityEconomy extends Omit<EconomyAnswer, 'secondsToNextChange' | 'studyPlaces' | 'craftPlaces'> {
  studyPlaces: StudyPlace[];
  craftPlaces: CraftPlace[];
  /** When its amounts were counted, in milliseconds of `Date.now()` in this browser. */
  countedAt: number;
  /** When a building, a research or an item is finished and the rest is no longer true. `undefined` if there is none. */
  changesAt: number | undefined;
}

/** The people and resources of the player. */
export async function fetchEconomy(signal: AbortSignal): Promise<CityEconomy> {
  return readEconomy(await requestAsPlayer<EconomyAnswer>('/api/cities/mine/economy', { signal }));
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
export function readEconomy({ secondsToNextChange, studyPlaces, craftPlaces, ...economy }: EconomyAnswer): CityEconomy {
  const countedAt = Date.now();
  const changesAt = secondsToNextChange === null ? undefined : countedAt + secondsToNextChange * 1000;
  return {
    ...economy,
    studyPlaces: studyPlaces.map(({ current, ...place }) => ({
      ...place,
      current: current ? { research: current.research, finishesAt: countedAt + current.secondsLeft * 1000 } : undefined,
    })),
    craftPlaces: craftPlaces.map(({ current, ...place }) => {
      if (!current) return { ...place, current: undefined };
      const { secondsLeft, ...order } = current;
      return { ...place, current: { ...order, finishesAt: countedAt + secondsLeft * 1000 } };
    }),
    countedAt,
    changesAt,
  };
}
