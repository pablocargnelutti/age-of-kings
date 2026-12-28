import { secondsUntil } from '../../shared/time.ts';
import type { Building, SavedBuilding } from '../types/buildingTypes.ts';

/** The time left is sent instead of the date, because the clock of the browser can be wrong. */
export function describeBuilding({ createdAt, finishedAt, ...building }: SavedBuilding, now: Date): Building {
  return {
    ...building,
    secondsLeft: secondsUntil(finishedAt, now),
    buildSeconds: secondsUntil(finishedAt, createdAt),
  };
}
