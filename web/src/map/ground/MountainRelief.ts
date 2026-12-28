import { smoothRandomAt } from '../shared/random.ts';

/** Samples per side of `mountain-relief.bin`. */
const SIZE = 512;
/** Samples drawn on each tile, so the relief repeats every 128 tiles. */
const SAMPLES_PER_TILE = 4;

/** The shape of a real mountain range, from 0 (valley floor) to 1 (summit). It repeats without seams. */
export class MountainRelief {
  private readonly samples: Uint16Array;

  constructor(samples: Uint16Array) {
    if (samples.length !== SIZE * SIZE) throw new Error('The mountain relief has the wrong size');
    this.samples = samples;
  }

  /** Position in tiles. */
  at(x: number, y: number): number {
    const column = Math.floor(x * SAMPLES_PER_TILE);
    const row = Math.floor(y * SAMPLES_PER_TILE);
    const right = x * SAMPLES_PER_TILE - column;
    const down = y * SAMPLES_PER_TILE - row;
    const top = this.sample(column, row) * (1 - right) + this.sample(column + 1, row) * right;
    const bottom =
      this.sample(column, row + 1) * (1 - right) + this.sample(column + 1, row + 1) * right;
    return (top * (1 - down) + bottom * down) / 65535;
  }

  /** The same mountains, cut in big, flat planes, as if they were carved. Position in tiles. */
  carvedAt(x: number, y: number): number {
    return this.planeAt(x, y, 2.6, 0) * 0.42 + this.planeAt(x, y, 1.3, 1) * 0.33 + this.at(x, y) * 0.25;
  }

  /** Height on a triangle that joins three points of the relief. `size` is its side, in tiles. */
  private planeAt(x: number, y: number, size: number, layer: number): number {
    // The triangles are turned, and their sides are crooked, so they do not look like a grid.
    const bend = (seed: number) => (smoothRandomAt(x * 0.45, y * 0.45, seed + layer) - 0.5) * 1.5;
    const cos = Math.cos(0.42 + layer);
    const sin = Math.sin(0.42 + layer);
    const bentX = x + bend(60);
    const bentY = y + bend(70);
    const across = (bentX * cos + bentY * sin) / size;
    const along = (bentY * cos - bentX * sin) / size;
    const column = Math.floor(across);
    const row = Math.floor(along);
    const right = across - column;
    const down = along - row;
    const corner = (stepX: number, stepY: number) => {
      const cornerX = (column + stepX) * size;
      const cornerY = (row + stepY) * size;
      return this.at(cornerX * cos - cornerY * sin, cornerX * sin + cornerY * cos);
    };
    return right + down < 1
      ? corner(0, 0) * (1 - right - down) + corner(1, 0) * right + corner(0, 1) * down
      : corner(1, 1) * (right + down - 1) + corner(1, 0) * (1 - down) + corner(0, 1) * (1 - right);
  }

  private sample(column: number, row: number): number {
    // SIZE is a power of two, so this wraps around on both sides.
    return this.samples[(row & (SIZE - 1)) * SIZE + (column & (SIZE - 1))]!;
  }
}
