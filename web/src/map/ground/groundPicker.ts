import type * as THREE from 'three';
import { SEA_LEVEL } from './GroundShape.ts';

/** Distance, in tiles, between the points of the line of sight that are checked. */
const STEP = 0.05;

/** Height of the ground at a point of the map, or `undefined` where there is no ground. */
export type HeightAt = (x: number, y: number) => number | undefined;

/** The first point of the ground, or of the water over it, that a line of sight going down meets. */
export function findGround(
  sight: THREE.Ray,
  highest: number,
  heightAt: HeightAt,
): THREE.Vector3 | undefined {
  const { origin, direction } = sight;
  const point = origin.clone().addScaledVector(direction, (highest - origin.y) / direction.y);
  for (; point.y > SEA_LEVEL - STEP; point.addScaledVector(direction, STEP)) {
    const height = heightAt(point.x, point.z);
    if (height !== undefined && point.y <= Math.max(height, SEA_LEVEL)) return point;
  }
  return undefined;
}
