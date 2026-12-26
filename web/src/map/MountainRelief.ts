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

  private sample(column: number, row: number): number {
    // SIZE is a power of two, so this wraps around on both sides.
    return this.samples[(row & (SIZE - 1)) * SIZE + (column & (SIZE - 1))]!;
  }
}
