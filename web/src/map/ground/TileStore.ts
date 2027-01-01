import type { MapChunk, MapSummary } from '../../api/mapApi.ts';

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

  isInside(x: number, y: number): boolean {
    return x >= 0 && y >= 0 && x < this.map.width && y < this.map.height;
  }

  /** Whether a tile inside the map has been received. */
  isLoaded(x: number, y: number): boolean {
    const { chunkSize } = this.map;
    return this.get(Math.floor(x / chunkSize), Math.floor(y / chunkSize)) !== undefined;
  }

  terrainAt(x: number, y: number): number {
    const { chunk, index } = this.locate(x, y);
    return chunk.terrain[index]!;
  }

  passabilityAt(x: number, y: number): number {
    const { chunk, index } = this.locate(x, y);
    return chunk.passability[index]!;
  }

  resourceAt(x: number, y: number): number {
    const { chunk, index } = this.locate(x, y);
    return chunk.resources[index]!;
  }

  elevationAt(x: number, y: number): number {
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
