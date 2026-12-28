import { improveBuilding } from '../../buildings/logic/improveBuilding.ts';
import type { Work } from '../../buildings/types/buildingTypes.ts';
import type { TimedEffect } from '../../research/types/researchTypes.ts';
import type { Amounts, StockBuilding, StockItem } from '../types/resourceTypes.ts';

const MINUTE = 60_000;

/** Each extra worker adds a little less than the one before if `workerExponent` is below 1. */
export function measureProduction(work: Work, workers: number): number {
  return workers > 0 ? work.perMinuteWithOneWorker * workers ** work.workerExponent : 0;
}

/** How much of a resource a city can keep at a moment. */
export function measureCapacity(resource: string, buildings: StockBuilding[], effects: TimedEffect[], at: Date): number {
  return findWorking(buildings, effects, at).reduce((total, { type }) => total + (type.storage[resource] ?? 0), 0);
}

/** How much of a resource a city makes per minute at a moment, while there is room for it. */
export function measureCityProduction(
  resource: string,
  buildings: StockBuilding[],
  effects: TimedEffect[],
  at: Date,
): number {
  return findWorking(buildings, effects, at).reduce(
    (total, { type: { work }, workers }) =>
      work?.produces === resource ? total + measureProduction(work, workers) : total,
    0,
  );
}

/**
 * What a city has now, from what it had at `since`. Nobody has to be playing meanwhile.
 * It only works if the workers, the buildings and the research were the same all that time, except for what was finished.
 */
export function countStock(
  stock: Amounts,
  buildings: StockBuilding[],
  effects: TimedEffect[],
  since: Date,
  now: Date,
): Amounts {
  const counted = { ...stock };
  // The capacity and the production change when something is finished, so the time before and after is counted apart.
  const ends = [...buildings.map(({ finishedAt }) => finishedAt), ...effects.map((effect) => effect.since)];
  const changes = ends.filter((time) => time > since && time < now);
  const times = [since, ...changes.sort((a, b) => a.getTime() - b.getTime()), now];
  for (let i = 0; i + 1 < times.length; i++) {
    const start = times[i]!;
    const minutes = Math.max(0, times[i + 1]!.getTime() - start.getTime()) / MINUTE;
    for (const resource of Object.keys(counted)) {
      const before = counted[resource]!;
      const made = before + measureCityProduction(resource, buildings, effects, start) * minutes;
      // What no longer fits after demolishing a building is not lost, but it does not grow either.
      counted[resource] = Math.max(before, Math.min(made, measureCapacity(resource, buildings, effects, start)));
    }
  }
  return counted;
}

/** What the player sees of the stock of their city. */
export function describeStock(
  stock: Amounts,
  buildings: StockBuilding[],
  effects: TimedEffect[],
  now: Date,
): StockItem[] {
  return Object.entries(stock).map(([resource, amount]) => ({
    resource,
    amount,
    capacity: measureCapacity(resource, buildings, effects, now),
    perMinute: measureCityProduction(resource, buildings, effects, now),
  }));
}

/** The buildings that are finished at a moment, as good as they were then. */
function findWorking(buildings: StockBuilding[], effects: TimedEffect[], at: Date): StockBuilding[] {
  return buildings
    .filter(({ finishedAt }) => finishedAt <= at)
    .map((building) => ({ ...building, type: improveBuilding(building.type, effects, at) }));
}
