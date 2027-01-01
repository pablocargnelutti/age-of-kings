import * as THREE from 'three';
import { shade, type ModelBuilder } from '../shared/ModelBuilder.ts';
import { randomAt } from '../shared/random.ts';

export const WOOD = '#87522b';
export const STONE = '#cdbfab';
export const PLASTER = '#f3e2c0';
export const RED_TILES = '#cc6a48';
export const BLUE_TILES = '#4d7f9c';
export const STRAW = '#d8a945';
export const GOLD = '#ffc552';

export function addWindow(model: ModelBuilder): void {
  model.box(0, -0.18, 0, [0.28, 0.06], 0.36, '#ffb545');
  model.box(0, -0.18, 0.03, [0.04, 0.04], 0.36, WOOD);
  model.box(0, -0.02, 0.03, [0.28, 0.04], 0.04, WOOD);
  model.box(0, -0.26, 0.04, [0.44, 0.14], 0.08, WOOD);
  model.box(0, 0.18, 0.03, [0.42, 0.12], 0.08, WOOD);
  for (const side of [-1, 1]) model.box(side * 0.23, -0.18, 0.03, [0.14, 0.05], 0.36, '#4f8a80');
}

export function addDoor(model: ModelBuilder): void {
  model.box(0, 0, 0.02, [0.7, 0.08], 0.78, '#a4552c');
  model.box(0, 0.78, 0.02, [0.7, 0.08], 0.17, '#a4552c', [0.4, 0.08]);
  for (const y of [0.18, 0.6]) model.box(0, y, 0.06, [0.66, 0.05], 0.07, '#3a3b46');
  model.box(0.18, 0.4, 0.07, [0.08, 0.06], 0.08, GOLD);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const color = shade('#ddd0bb', 0.85 + randomAt(i, side, 81) * 0.25);
      model.box(side * 0.43, i * 0.26, 0.05, [0.19, 0.18], 0.25, color, [0.17, 0.16]);
    }
  }
  for (let i = 0; i < 7; i++) {
    const angle = (Math.PI * (i + 0.5)) / 7;
    const color = shade('#ddd0bb', 0.85 + randomAt(i, 2, 82) * 0.25);
    model.at(Math.cos(angle) * 0.42, 0.76 + Math.sin(angle) * 0.24, 0.05, () => {
      model.box(0, 0, 0, [0.18, 0.18], 0.17, color, [0.21, 0.16]);
    }, 0, angle - Math.PI / 2);
  }
}

/** Height of a roof from its eaves, at 0, to its ridge, at 1. It is flatter near the eaves. */
function roofCurve(progress: number): number {
  return 0.5 * progress + 0.5 * progress ** 2;
}

/** Two sides of thick tiles, with a ridge that sinks a little in the middle. */
export function addGableRoof(model: ModelBuilder, wallWidth: number, wallDepth: number, height: number, color = RED_TILES): void {
  const width = wallWidth + 0.5;
  const depth = wallDepth + 0.7;
  const rise = (x: number, progress: number) =>
    -0.2 + height * roofCurve(progress) + height * 0.13 * x * x * (0.25 + 0.75 * progress);
  const ROWS = 6;
  const COLUMNS = 12;

  for (const turn of [0, Math.PI]) {
    model.at(0, 0, 0, () => {
      const point = (x: number, progress: number, thickness = 0) =>
        new THREE.Vector3(
          (x * width * (1 + 0.06 * progress)) / 2,
          rise(x, progress) + thickness,
          (depth / 2) * (1 - progress) + thickness * 0.6,
        );
      addTiles(model, ROWS, COLUMNS, color, point);

      // The wall below the roof, and the boards on its edge.
      for (const side of [-1, 1]) {
        const x = (side * wallWidth) / width;
        const wall = (progress: number, z: number) => new THREE.Vector3((side * wallWidth) / 2, rise(x, progress) - 0.04, z);
        for (let i = 0; i < 5; i++) {
          const from = i / 5;
          const to = (i + 1) / 5;
          const front = [(depth / 2) * (1 - from), (depth / 2) * (1 - to)] as const;
          const low = wall(from, 0);
          const corners: [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3] =
            side > 0
              ? [wall(from, front[0]), low, wall(to, 0), wall(to, front[1])]
              : [low, wall(from, front[0]), wall(to, front[1]), wall(to, 0)];
          model.quad(corners, shade('#a9713f', 0.7 + from * 0.3), shade('#a9713f', 0.7 + to * 0.3));

          const edge = (progress: number, thickness: number, out: number) =>
            point(side, progress, thickness).add(new THREE.Vector3(side * out, 0, 0));
          const outside = (thickness: number, progress: number) => edge(progress, thickness, 0.05);
          model.quad(
            side > 0
              ? [outside(-0.12, from), outside(-0.12, to), outside(0.14, to), outside(0.14, from)]
              : [outside(-0.12, to), outside(-0.12, from), outside(0.14, from), outside(0.14, to)],
            shade(WOOD, 0.85),
            shade(WOOD, 1.2),
          );
          model.quad(
            side > 0
              ? [edge(from, 0.14, -0.06), edge(from, 0.14, 0.05), edge(to, 0.14, 0.05), edge(to, 0.14, -0.06)]
              : [edge(from, 0.14, 0.05), edge(from, 0.14, -0.06), edge(to, 0.14, -0.06), edge(to, 0.14, 0.05)],
            shade(WOOD, 1.35),
          );
        }
      }
    }, turn);
  }

  const RIDGE_TILES = 8;
  for (let i = 0; i < RIDGE_TILES; i++) {
    const x = -1 + (2 * (i + 0.5)) / RIDGE_TILES;
    const length = (width * 1.06) / RIDGE_TILES;
    const slope = Math.atan((rise(x + 0.1, 1) - rise(x - 0.1, 1)) / (0.1 * width));
    model.at((x * width * 1.06) / 2, rise(x, 1) - 0.02, 0, () => {
      model.box(0, 0, 0, [length * 0.97, 0.28], 0.18, shade(color, 0.95 + randomAt(i, 5, 83) * 0.25), [length * 0.9, 0.14]);
    }, 0, slope);
  }
}

/** Four sides of tiles that end in a golden point. */
export function addPointedRoof(model: ModelBuilder, width: number, height: number): void {
  for (let side = 0; side < 4; side++) {
    model.at(0, 0, 0, () => {
      const point = (x: number, progress: number, thickness = 0) => {
        const reach = (width / 2) * (1 - progress) ** 1.25;
        const out = reach + thickness * 0.6;
        return new THREE.Vector3(x * out, height * progress - 0.08 + thickness, out);
      };
      addTiles(model, 6, 5, BLUE_TILES, point);
    }, (side * Math.PI) / 2);
  }
  model.box(0, height - 0.2, 0, [0.16, 0.16], 0.16, GOLD, [0.1, 0.1]);
  model.box(0, height - 0.04, 0, [0.06, 0.06], 0.42, GOLD, [0.02, 0.02]);
}

/** Rows of tiles over a side of a roof. `point` goes across it, from -1 to 1, and up, from 0 to 1. */
function addTiles(
  model: ModelBuilder,
  rows: number,
  columns: number,
  color: string,
  point: (x: number, progress: number, thickness?: number) => THREE.Vector3,
): void {
  for (let row = 0; row < rows; row++) {
    const shift = (row % 2) * 0.5;
    for (let column = -(row % 2); column < columns; column++) {
      const left = Math.max(-1, -1 + (2 * (column + shift)) / columns);
      const right = Math.min(1, -1 + (2 * (column + 1 + shift)) / columns);
      if (right - left < 0.01) continue;
      const chance = randomAt(row, column + 1, 84);
      const bottom = Math.max(0, (row - chance * 0.2) / rows);
      const top = Math.min(1, (row + 1.15) / rows);
      const thickness = 0.09 + chance * 0.03;
      const tile = shade(color, 0.86 + chance * 0.3);
      model.quad(
        [point(left, bottom, thickness), point(right, bottom, thickness), point(right, top, 0.02), point(left, top, 0.02)],
        shade(tile, 1.15),
        shade(tile, 0.72),
      );
      // Its thick lower edge.
      model.quad(
        [point(left, bottom), point(right, bottom), point(right, bottom, thickness), point(left, bottom, thickness)],
        shade(tile, 0.45),
      );
    }
  }
}
