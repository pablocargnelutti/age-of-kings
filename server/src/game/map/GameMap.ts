import type { MapChunk, MapSummary, Passability, Resource, Terrain } from './mapTypes.ts';

export const CHUNK_SIZE = 50;

export interface GameMapData {
  id: string;
  name: string;
  width: number;
  height: number;
  terrains: Terrain[];
  passabilities: Passability[];
  resources: Resource[];
  /** One value per tile, row by row: a position in `terrains`. */
  terrainLayer: Uint8Array;
  /** One value per tile, row by row: a position in `passabilities`. */
  passabilityLayer: Uint8Array;
  /** One value per tile, row by row: a position in `resources`. */
  resourceLayer: Uint8Array;
  /** One value per tile, row by row: elevation in tiles. */
  elevationLayer: Float32Array;
}

/** The map as the game uses it: numbers in memory, with no trace of the images it came from. */
export class GameMap {
  readonly id: string;
  readonly width: number;
  readonly height: number;
  private readonly data: GameMapData;
  private readonly maxElevation: number;

  constructor(data: GameMapData) {
    this.id = data.id;
    this.width = data.width;
    this.height = data.height;
    this.data = data;
    this.maxElevation = data.elevationLayer.reduce((highest, value) => Math.max(highest, value), 0);
  }

  getSummary(): MapSummary {
    const { id, name, width, height, terrains, passabilities, resources } = this.data;
    return {
      id,
      name,
      width,
      height,
      chunkSize: CHUNK_SIZE,
      maxElevation: this.maxElevation,
      terrains,
      passabilities,
      resources,
    };
  }

  /** Returns `undefined` when the chunk is outside the map. */
  getChunk(chunkX: number, chunkY: number): MapChunk | undefined {
    const left = chunkX * CHUNK_SIZE;
    const top = chunkY * CHUNK_SIZE;
    if (left < 0 || top < 0 || left >= this.width || top >= this.height) return undefined;

    const width = Math.min(CHUNK_SIZE, this.width - left);
    const height = Math.min(CHUNK_SIZE, this.height - top);

    const cut = (layer: Uint8Array | Float32Array): number[] => {
      const tiles: number[] = [];
      for (let row = top; row < top + height; row++) {
        const start = row * this.width + left;
        tiles.push(...layer.subarray(start, start + width));
      }
      return tiles;
    };

    return {
      chunkX,
      chunkY,
      width,
      height,
      terrain: cut(this.data.terrainLayer),
      passability: cut(this.data.passabilityLayer),
      resources: cut(this.data.resourceLayer),
      elevation: cut(this.data.elevationLayer).map((value) => Math.round(value * 100) / 100),
    };
  }
}
