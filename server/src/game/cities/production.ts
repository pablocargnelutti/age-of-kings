import type { GameMap } from '../map/GameMap.ts';
import type { TimedEffect } from '../research/researchTypes.ts';
import type { Amounts, BuildingType, Work } from './cityTypes.ts';
import { improveBuilding } from './improveBuilding.ts';
import type { Footprint } from './placement.ts';

const MINUTE = 60_000;

/** What a building does for the stock of its city. */
export interface StockBuilding {
  type: BuildingType;
  /** Before this moment it neither stores nor produces. */
  finishedAt: Date;
  workers: number;
}

/** Each extra worker adds a little less than the one before if `workerExponent` is below 1. */
export function measureProduction(work: Work, workers: number): number {
  return workers > 0 ? work.perMinuteWithOneWorker * workers ** work.workerExponent : 0;
}

/** How many people a building admits. One that gathers from the map needs one tile of its resource for each. */
export function findWorkerLimit(map: GameMap, { work, terrains }: BuildingType, building: Footprint): number {
  if (!work) return 0;
  if (!work.gathers) return work.maxWorkers;
  const { mapResource, reach } = work.gathers;
  let found = 0;
  for (let y = building.y - reach; y < building.y + building.height + reach; y++) {
    for (let x = building.x - reach; x < building.x + building.width + reach; x++) {
      const tile = map.getTile(x, y);
      // What grows on other terrains, such as the mountains, is out of reach, and it is not drawn either.
      if (tile?.resource.id === mapResource && terrains.includes(tile.terrain.id)) found++;
    }
  }
  return Math.min(work.maxWorkers, found);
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

/** The buildings that are finished at a moment, as good as they were then. */
function findWorking(buildings: StockBuilding[], effects: TimedEffect[], at: Date): StockBuilding[] {
  return buildings
    .filter(({ finishedAt }) => finishedAt <= at)
    .map((building) => ({ ...building, type: improveBuilding(building.type, effects, at) }));
}
