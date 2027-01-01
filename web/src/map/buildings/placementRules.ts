import type { BuildingSpot, BuildingType, GapRules, SpotProblem } from '../../api/buildingApi.ts';
import type { TileStore } from '../ground/TileStore.ts';

// The server decides whether a building can stand on a spot, in `game/buildings/logic/placement.ts`.
// This repeats its rules to answer at once while the player looks for a place.

/** The tiles that a building covers. */
export interface Footprint {
  x: number;
  y: number;
  width: number;
  height: number;
}

export function getFootprint({ size }: BuildingType, { x, y, turn }: BuildingSpot): Footprint {
  const isSideways = turn % 2 === 1;
  return { x, y, width: isSideways ? size.y : size.x, height: isSideways ? size.x : size.y };
}

/** The spot of a building whose middle is as close as possible to a point of the map. */
export function spotAround(type: BuildingType, x: number, y: number, turn: number): BuildingSpot {
  const { width, height } = getFootprint(type, { x: 0, y: 0, turn });
  return { x: Math.round(x - width / 2), y: Math.round(y - height / 2), turn };
}

/** What stands around a new building of a city. */
export interface Surroundings {
  /** The tile of the center of the city. */
  cityCenter: { x: number; y: number };
  /** The buildings that the city grows from. */
  nearby: Footprint[];
  /** All the rest of the map. */
  others: Footprint[];
}

/** Tiles that are not loaded yet count as outside the map. */
export function findSpotProblem(
  store: TileStore,
  rules: GapRules,
  type: BuildingType,
  spot: BuildingSpot,
  { cityCenter, nearby, others }: Surroundings,
): SpotProblem | undefined {
  const building = getFootprint(type, spot);
  const { terrains, resources } = store.map;
  for (let y = building.y; y < building.y + building.height; y++) {
    for (let x = building.x; x < building.x + building.width; x++) {
      if (!store.isInside(x, y) || !store.isLoaded(x, y)) return 'outsideMap';
      if (!type.terrains.includes(terrains[store.terrainAt(x, y)]!.id)) return 'wrongTerrain';
      if (resources[store.resourceAt(x, y)]!.id !== 'none') return 'resourceInTheWay';
    }
  }
  if (type.work && findWorkerLimit(store, type, building) === 0) return 'nothingToGather';
  const isTooClose = (other: Footprint) => measureGap(building, other) < rules.minGapBetweenBuildings;
  if (nearby.some(isTooClose) || others.some(isTooClose)) return 'tooClose';
  if (type.maxDistanceFromCenter !== undefined) {
    const x = building.x + building.width / 2;
    const y = building.y + building.height / 2;
    const distance = Math.hypot(x - cityCenter.x, y - cityCenter.y);
    return distance > type.maxDistanceFromCenter ? 'tooFarFromCenter' : undefined;
  }
  const isNear = nearby.some((other) => measureGap(building, other) <= rules.maxGapBetweenBuildings);
  return isNear ? undefined : 'tooFar';
}

/** How many people could work in a building. The rule of the server is in `game/people/logic/workerLimit.ts`. */
export function findWorkerLimit(store: TileStore, { work, terrains }: BuildingType, building: Footprint): number {
  if (!work) return 0;
  if (!work.gathers) return work.maxWorkers;
  const { mapResource, reach } = work.gathers;
  let found = 0;
  for (let y = building.y - reach; y < building.y + building.height + reach; y++) {
    for (let x = building.x - reach; x < building.x + building.width + reach; x++) {
      if (!store.isInside(x, y) || !store.isLoaded(x, y)) continue;
      const isReachable = terrains.includes(store.map.terrains[store.terrainAt(x, y)]!.id);
      if (isReachable && store.map.resources[store.resourceAt(x, y)]!.id === mapResource) found++;
    }
  }
  return Math.min(work.maxWorkers, found);
}

/** Free tiles between the edges of two buildings, also diagonally. It is negative if they overlap. */
export function measureGap(a: Footprint, b: Footprint): number {
  const across = Math.max(b.x - (a.x + a.width), a.x - (b.x + b.width));
  const down = Math.max(b.y - (a.y + a.height), a.y - (b.y + b.height));
  return Math.max(across, down);
}
