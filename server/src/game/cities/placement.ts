import type { GameMap } from '../map/GameMap.ts';
import type { MapPlace } from '../map/mapTypes.ts';
import type { BuildingSpot, BuildingType, GapRules, SpotProblem } from './cityTypes.ts';

/** The tiles that a building covers. */
export interface Footprint extends MapPlace {
  width: number;
  height: number;
}

/** Where a building goes so that a tile is in its middle. */
export function placeAround({ x, y }: MapPlace, { size }: BuildingType): BuildingSpot {
  return { x: x - Math.floor(size.x / 2), y: y - Math.floor(size.y / 2), turn: 0 };
}

export function getFootprint({ size }: BuildingType, { x, y, turn }: BuildingSpot): Footprint {
  const isSideways = turn % 2 === 1;
  return { x, y, width: isSideways ? size.y : size.x, height: isSideways ? size.x : size.y };
}

/** Free tiles between the edges of two buildings, also diagonally. It is negative if they overlap. */
export function measureGap(a: Footprint, b: Footprint): number {
  const across = Math.max(b.x - (a.x + a.width), a.x - (b.x + b.width));
  const down = Math.max(b.y - (a.y + a.height), a.y - (b.y + b.height));
  return Math.max(across, down);
}

/** Why the ground does not admit a building, and the first tile to blame, or `undefined` if it does. */
export function findGroundProblem(
  map: GameMap,
  type: BuildingType,
  spot: BuildingSpot,
): { problem: SpotProblem; tile: MapPlace } | undefined {
  const { x: left, y: top, width, height } = getFootprint(type, spot);
  for (let y = top; y < top + height; y++) {
    for (let x = left; x < left + width; x++) {
      const tile = map.getTile(x, y);
      if (!tile) return { problem: 'outsideMap', tile: { x, y } };
      if (!type.terrains.includes(tile.terrain.id)) return { problem: 'wrongTerrain', tile: { x, y } };
      if (tile.resource.id !== 'none') return { problem: 'resourceInTheWay', tile: { x, y } };
    }
  }
  return undefined;
}

/**
 * Whether a building is too close to any other, or too far from its city. `nearby` are the buildings
 * that the city grows from, and `others` all the rest of the map.
 */
export function findGapProblem(
  rules: GapRules,
  type: BuildingType,
  building: Footprint,
  cityCenter: MapPlace,
  nearby: Footprint[],
  others: Footprint[],
): SpotProblem | undefined {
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

/** Whether the city grows from a building of this type. */
export function extendsCity({ maxDistanceFromCenter }: BuildingType): boolean {
  return maxDistanceFromCenter === undefined;
}
