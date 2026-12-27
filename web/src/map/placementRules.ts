import type { BuildingSpot, BuildingType, GapRules, SpotProblem } from '../api/cityApi.ts';
import type { TileStore } from './TileStore.ts';

// The server decides whether a building can stand on a spot, in `game/cities/placement.ts`.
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

/** Tiles that are not loaded yet count as outside the map. */
export function findSpotProblem(
  store: TileStore,
  rules: GapRules,
  type: BuildingType,
  spot: BuildingSpot,
  ownBuildings: Footprint[],
  otherBuildings: Footprint[],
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
  const isTooClose = (other: Footprint) => measureGap(building, other) < rules.minGapBetweenBuildings;
  if (ownBuildings.some(isTooClose) || otherBuildings.some(isTooClose)) return 'tooClose';
  const isNear = ownBuildings.some((own) => measureGap(building, own) <= rules.maxGapBetweenBuildings);
  return isNear ? undefined : 'tooFar';
}

/** Free tiles between the edges of two buildings, also diagonally. It is negative if they overlap. */
export function measureGap(a: Footprint, b: Footprint): number {
  const across = Math.max(b.x - (a.x + a.width), a.x - (b.x + b.width));
  const down = Math.max(b.y - (a.y + a.height), a.y - (b.y + b.height));
  return Math.max(across, down);
}
