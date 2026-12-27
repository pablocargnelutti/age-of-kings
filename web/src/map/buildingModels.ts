import * as THREE from 'three';
import { randomAt } from './random.ts';

const WOOD = '#87522b';
const STONE = '#cdbfab';
const PLASTER = '#f3e2c0';
const RED_TILES = '#cc6a48';
const BLUE_TILES = '#4d7f9c';
const GOLD = '#ffc552';

/** How far the foundations go down, in tiles, so that a building on a slope never floats. */
const FOUNDATION_DEPTH = 1.5;

/** Collects flat quads with one color per corner, and places groups of them. */
class ModelBuilder {
  private readonly positions: number[] = [];
  private readonly normals: number[] = [];
  private readonly colors: number[] = [];
  private readonly uvs: number[] = [];
  private placement = new THREE.Matrix4();

  /** Whatever `build` adds is moved, and then turned around the vertical axis and tilted sideways. */
  at(x: number, y: number, z: number, build: () => void, turn = 0, tilt = 0): void {
    const before = this.placement;
    const rotation = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0, turn, tilt));
    this.placement = before.clone().multiply(new THREE.Matrix4().makeTranslation(x, y, z)).multiply(rotation);
    build();
    this.placement = before;
  }

  /** Corners go around the quad, counterclockwise from outside. The first two are the ones below. */
  quad(corners: [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3], below: THREE.Color, above = below): void {
    const [a, b, c, d] = corners.map((corner) => corner.clone().applyMatrix4(this.placement)) as typeof corners;
    const normal = b.clone().sub(a).cross(d.clone().sub(a)).normalize();
    const width = a.distanceTo(b) * 0.5;
    const height = a.distanceTo(d) * 0.5;
    // Each quad shows another part of the brush strokes.
    const shift = randomAt(this.positions.length, 1, 70);
    const points = [
      { position: a, color: below, u: 0, v: 0 },
      { position: b, color: below, u: width, v: 0 },
      { position: c, color: above, u: width, v: height },
      { position: d, color: above, u: 0, v: height },
    ] as const;
    for (const index of [0, 1, 2, 0, 2, 3] as const) {
      const { position, color, u, v } = points[index];
      this.positions.push(...position);
      this.normals.push(...normal);
      this.colors.push(color.r, color.g, color.b);
      this.uvs.push(u + shift, v + shift);
    }
  }

  /** A box centered on (x, z) that can be narrower at the top. It is darker at the bottom. */
  box(x: number, y: number, z: number, bottom: [number, number], height: number, color: THREE.ColorRepresentation, top = bottom): void {
    const corner = (right: number, front: number, up: 0 | 1) => {
      const [width, depth] = up ? top : bottom;
      return new THREE.Vector3(x + (right * width) / 2, y + up * height, z + (front * depth) / 2);
    };
    const below = shade(color, 0.75);
    const above = shade(color, 1.06);
    const sides = [[-1, 1, 1, 1], [1, 1, 1, -1], [1, -1, -1, -1], [-1, -1, -1, 1]] as const;
    for (const [x0, z0, x1, z1] of sides) {
      this.quad([corner(x0, z0, 0), corner(x1, z1, 0), corner(x1, z1, 1), corner(x0, z0, 1)], below, above);
    }
    this.quad([corner(-1, 1, 1), corner(1, 1, 1), corner(1, -1, 1), corner(-1, -1, 1)], shade(color, 1.15));
  }

  build(): THREE.BufferGeometry {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(this.normals, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(this.uvs, 2));
    return geometry;
  }
}

function shade(color: THREE.ColorRepresentation, light: number): THREE.Color {
  return new THREE.Color(color).multiplyScalar(light);
}

/** A great hall with a bell tower, on 4 x 4 tiles. Its door looks to positive z. */
export function createTownCenter(): THREE.BufferGeometry {
  const model = new ModelBuilder();
  model.box(0, -FOUNDATION_DEPTH, 0, [3.9, 3.9], FOUNDATION_DEPTH + 0.16, '#a99b8c', [3.75, 3.75]);
  model.box(0, 0.16, 0, [3.5, 3.5], 0.14, STONE, [3.4, 3.4]);

  model.at(0.3, 0.3, -0.35, () => addHall(model));
  model.at(-1.05, 0.3, 0.95, () => addTower(model));

  // Steps up to the door, and a banner on each side.
  model.box(0.5, 0, 1.62, [1.3, 0.5], 0.24, STONE, [1.24, 0.46]);
  model.box(0.5, 0, 1.8, [1.5, 0.36], 0.12, STONE, [1.44, 0.32]);
  for (const x of [-0.25, 1.4]) {
    model.at(x, 0.3, 1.4, () => {
      model.box(0, 0, 0, [0.1, 0.1], 1.5, WOOD, [0.07, 0.07]);
      model.box(0, 1.5, 0, [0.16, 0.16], 0.12, GOLD, [0.04, 0.04]);
      model.box(0.22, 0.75, 0, [0.4, 0.04], 0.68, '#c8453a');
      model.box(0.22, 1.02, 0, [0.18, 0.06], 0.18, GOLD);
    });
  }
  return model.build();
}

function addHall(model: ModelBuilder): void {
  const width = 2.5;
  const depth = 2.1;
  const lower = 0.75;
  const height = 1.55;
  model.box(0, 0, 0, [width, depth], lower, STONE, [width * 0.97, depth * 0.97]);
  model.box(0, lower, 0, [width * 0.98, depth * 0.98], height - lower, PLASTER, [width * 1.02, depth * 1.02]);

  // Timber frame.
  for (const side of [-1, 1]) {
    for (const x of [-1, -0.34, 0.34, 1]) {
      model.box((x * width) / 2, 0.02, (side * depth) / 2, [0.17, 0.17], height, WOOD, [0.15, 0.15]);
    }
    for (const y of [lower, height - 0.12]) {
      model.box(0, y, side * (depth / 2 + 0.02), [width + 0.16, 0.12], 0.13, WOOD);
      model.box(side * (width / 2 + 0.02), y, 0, [0.12, depth + 0.16], 0.13, WOOD);
    }
  }

  for (const x of [-0.84, 0.84]) model.at(x, 1.13, depth / 2 + 0.02, () => addWindow(model));
  model.at(0.2, 0, depth / 2 + 0.02, () => addDoor(model));
  model.at(0, 0, 0, () => {
    for (const x of [-0.84, 0, 0.84]) model.at(x, 1.13, depth / 2 + 0.02, () => addWindow(model));
  }, Math.PI);
  for (const turn of [Math.PI / 2, -Math.PI / 2]) {
    model.at(0, 0, 0, () => {
      for (const x of [-0.5, 0.5]) model.at(x, 1.13, width / 2 + 0.02, () => addWindow(model));
    }, turn);
  }

  model.at(0, height, 0, () => addGableRoof(model, width * 1.02, depth * 1.02, 1.45));
  model.box(0.75, height + 0.5, -0.45, [0.36, 0.36], 1.15, STONE, [0.28, 0.28]);
  model.box(0.75, height + 1.65, -0.45, [0.36, 0.36], 0.12, '#ddcfba', [0.4, 0.4]);
}

function addTower(model: ModelBuilder): void {
  const height = 2.75;
  model.box(0, 0, 0, [1.22, 1.22], height, STONE, [1, 1]);
  // Corner stones.
  for (const x of [-1, 1]) {
    for (const z of [-1, 1]) {
      for (let i = 0; i < 7; i++) {
        const y = i * 0.38;
        const reach = 0.61 - (y / height) * 0.11 - 0.09;
        const size = i % 2 ? 0.26 : 0.34;
        model.box(x * reach, y, z * reach, [size, size], 0.34, shade('#ddd0bb', 0.88 + randomAt(i, x, z + 80) * 0.24));
      }
    }
  }
  for (let side = 0; side < 4; side++) {
    model.at(0, 0, 0, () => {
      model.at(0, 1.2, 0.58, () => addWindow(model));
      // The opening of the bell.
      model.box(0, 2.02, 0.5, [0.5, 0.06], 0.52, '#3a2a30');
      model.box(0, 2.1, 0.53, [0.22, 0.05], 0.26, GOLD, [0.12, 0.05]);
      model.box(0, 1.94, 0.55, [0.66, 0.14], 0.09, WOOD);
      model.box(0, 2.54, 0.55, [0.66, 0.14], 0.09, WOOD);
    }, (side * Math.PI) / 2);
  }
  model.box(0, height - 0.05, 0, [1.2, 1.2], 0.13, WOOD, [1.28, 1.28]);
  model.at(0, height + 0.06, 0, () => addPointedRoof(model, 1.5, 1.6));
}

function addWindow(model: ModelBuilder): void {
  model.box(0, -0.18, 0, [0.28, 0.06], 0.36, '#ffb545');
  model.box(0, -0.18, 0.03, [0.04, 0.04], 0.36, WOOD);
  model.box(0, -0.02, 0.03, [0.28, 0.04], 0.04, WOOD);
  model.box(0, -0.26, 0.04, [0.44, 0.14], 0.08, WOOD);
  model.box(0, 0.18, 0.03, [0.42, 0.12], 0.08, WOOD);
  for (const side of [-1, 1]) model.box(side * 0.23, -0.18, 0.03, [0.14, 0.05], 0.36, '#4f8a80');
}

function addDoor(model: ModelBuilder): void {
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
function addGableRoof(model: ModelBuilder, wallWidth: number, wallDepth: number, height: number): void {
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
      addTiles(model, ROWS, COLUMNS, RED_TILES, point);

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
      model.box(0, 0, 0, [length * 0.97, 0.28], 0.18, shade(RED_TILES, 0.95 + randomAt(i, 5, 83) * 0.25), [length * 0.9, 0.14]);
    }, 0, slope);
  }
}

/** Four sides of tiles that end in a golden point. */
function addPointedRoof(model: ModelBuilder, width: number, height: number): void {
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
