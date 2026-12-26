import type { MapChunk, MapSummary } from '../api/mapApi.ts';

/** The part of the map received so far. Looks up tiles by their position in the whole map. */
export class TileStore {
  readonly map: MapSummary;
  private readonly chunks = new Map<string, MapChunk>();

  constructor(map: MapSummary) {
    this.map = map;
  }

  add(chunk: MapChunk): void {
    this.chunks.set(chunkKey(chunk.chunkX, chunk.chunkY), chunk);
  }

  get(chunkX: number, chunkY: number): MapChunk | undefined {
    return this.chunks.get(chunkKey(chunkX, chunkY));
  }

  isInsideMap(chunkX: number, chunkY: number): boolean {
    const { width, height, chunkSize } = this.map;
    return chunkX >= 0 && chunkY >= 0 && chunkX * chunkSize < width && chunkY * chunkSize < height;
  }

  /** A chunk can be drawn once its neighbors are here too, because its edges blend with theirs. */
  canDraw(chunkX: number, chunkY: number): boolean {
    for (let y = chunkY - 1; y <= chunkY + 1; y++) {
      for (let x = chunkX - 1; x <= chunkX + 1; x++) {
        if (this.isInsideMap(x, y) && !this.get(x, y)) return false;
      }
    }
    return true;
  }

  terrainAt(x: number, y: number): number {
    const { chunk, index } = this.locate(x, y);
    return chunk.terrain[index]!;
  }

  /** Elevation of a tile corner: the average of the four tiles that touch it. */
  cornerElevation(x: number, y: number): number {
    return (
      (this.tileElevation(x - 1, y - 1) +
        this.tileElevation(x, y - 1) +
        this.tileElevation(x - 1, y) +
        this.tileElevation(x, y)) /
      4
    );
  }

  /** Elevation of any point of the ground. */
  elevationAt(x: number, y: number): number {
    const column = Math.floor(x);
    const row = Math.floor(y);
    const right = x - column;
    const down = y - row;
    const top =
      this.cornerElevation(column, row) * (1 - right) + this.cornerElevation(column + 1, row) * right;
    const bottom =
      this.cornerElevation(column, row + 1) * (1 - right) +
      this.cornerElevation(column + 1, row + 1) * right;
    return top * (1 - down) + bottom * down;
  }

  private tileElevation(x: number, y: number): number {
    const { chunk, index } = this.locate(x, y);
    return chunk.elevation[index]!;
  }

  /** Positions outside the map use the closest tile of its edge. */
  private locate(x: number, y: number): { chunk: MapChunk; index: number } {
    const { width, height, chunkSize } = this.map;
    const column = Math.min(width - 1, Math.max(0, x));
    const row = Math.min(height - 1, Math.max(0, y));
    const chunkX = Math.floor(column / chunkSize);
    const chunkY = Math.floor(row / chunkSize);
    const chunk = this.get(chunkX, chunkY);
    if (!chunk) throw new Error(`Chunk (${chunkX}, ${chunkY}) has not been loaded`);
    return {
      chunk,
      index: (row - chunkY * chunkSize) * chunk.width + (column - chunkX * chunkSize),
    };
  }
}

export function chunkKey(chunkX: number, chunkY: number): string {
  return `${chunkX},${chunkY}`;
}
