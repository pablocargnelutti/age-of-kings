import * as THREE from 'three';
import { shade, type ModelBuilder } from '../shared/ModelBuilder.ts';

export const HANDLE = '#a8683a';
export const LEATHER = '#7a4028';
export const STEEL = '#b9c6d4';
export const SHARP = '#eaf3fb';

/** A point of a flat shape: right and up. */
export type Point = [number, number];

/** A cut across a blade, from its left edge to its right one. */
export interface BladeRow {
  left: Point;
  right: Point;
}

export interface BladeLook {
  /** Color on the left of the ridge, and on the right. */
  colors: [THREE.ColorRepresentation, THREE.ColorRepresentation];
  /** How far the ridge stands out on both faces. */
  depth: number;
  /** Where the ridge goes, from 0, on the left edge, to 1, on the right one. */
  ridge?: number;
}

/** Two faces with a ridge along the middle, through all the rows. The first row is the lowest. */
export function addBlade(model: ModelBuilder, rows: BladeRow[], { colors, depth, ridge = 0.5 }: BladeLook): void {
  const flat = ([x, y]: Point) => new THREE.Vector3(x, y, 0);
  for (const face of [1, -1]) {
    const top = ({ left, right }: BladeRow) => {
      const point = flat(left).lerp(flat(right), ridge);
      point.z = face * depth;
      return point;
    };
    for (let i = 0; i + 1 < rows.length; i++) {
      const low = rows[i]!;
      const high = rows[i + 1]!;
      const sides = [
        [flat(low.left), top(low), top(high), flat(high.left), colors[0]],
        [top(low), flat(low.right), flat(high.right), top(high), colors[1]],
      ] as const;
      for (const [a, b, c, d, color] of sides) {
        const corners: [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3] =
          face > 0 ? [a, b, c, d] : [b, a, d, c];
        model.quad(corners, shade(color, 0.9), shade(color, 1.08));
      }
    }
  }
}

/** A stick with eight sides that stands on y = `from`. */
export function addRod(
  model: ModelBuilder,
  from: number,
  to: number,
  radius: number,
  color: THREE.ColorRepresentation,
  topRadius = radius,
): void {
  const SIDES = 8;
  const corner = (side: number, y: number, reach: number) => {
    const angle = (2 * Math.PI * side) / SIDES;
    return new THREE.Vector3(Math.cos(angle) * reach, y, Math.sin(angle) * reach);
  };
  for (let side = 0; side < SIDES; side++) {
    const next = side + 1;
    model.quad(
      [corner(next, from, radius), corner(side, from, radius), corner(side, to, topRadius), corner(next, to, topRadius)],
      shade(color, 0.8),
      shade(color, 1.1),
    );
    const middle = (y: number) => new THREE.Vector3(0, y, 0);
    model.quad([middle(to), corner(next, to, topRadius), corner(side, to, topRadius), middle(to)], shade(color, 1.2));
    model.quad([corner(side, from, radius), corner(next, from, radius), middle(from), middle(from)], shade(color, 0.6));
  }
}

/** Strips of leather around a handle. */
export function addGrip(model: ModelBuilder, from: number, to: number, radius: number, turns: number): void {
  const height = (to - from) / turns;
  for (let i = 0; i < turns; i++) {
    addRod(model, from + i * height, from + (i + 0.9) * height, radius * 1.08, LEATHER, radius);
  }
}
