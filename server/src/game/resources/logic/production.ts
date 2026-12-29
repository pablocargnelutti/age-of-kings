import { improveBuilding } from '../../buildings/logic/improveBuilding.ts';
import type { Work } from '../../buildings/types/buildingTypes.ts';
import { averageOf } from '../../people/logic/skills.ts';
import type { TimedEffect } from '../../research/types/researchTypes.ts';
import type { Amounts, StockBuilding, StockItem } from '../types/resourceTypes.ts';

/**
 * Each extra worker adds a little less than the one before if `workerExponent` is below 1.
 * `workers` has what each one does compared to a beginner, so with 25 % more in all of them, there is 25 % more.
 */
export function measureProduction(work: Work, workers: number[]): number {
  if (workers.length === 0) return 0;
  return work.perMinuteWithOneWorker * workers.length ** work.workerExponent * averageOf(workers);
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

/** What a city has after some minutes, if nothing else changes in all that time. */
export function addProduction(
  stock: Amounts,
  buildings: StockBuilding[],
  effects: TimedEffect[],
  since: Date,
  minutes: number,
): Amounts {
  return Object.fromEntries(
    Object.entries(stock).map(([resource, before]) => {
      const made = before + measureCityProduction(resource, buildings, effects, since) * minutes;
      // What no longer fits after demolishing a building is not lost, but it does not grow either.
      return [resource, Math.max(before, Math.min(made, measureCapacity(resource, buildings, effects, since)))];
    }),
  );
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
