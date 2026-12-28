import { TileBlend, type TileArea } from '../ground/GroundShape.ts';
import { type Footprint, measureGap } from './placementRules.ts';

/** Detail of the texture that says where the stones are. */
export const PAVING_TEXELS_PER_TILE = 4;
/** Extra tiles around a chunk, because a stone on its border can have its center in the next one. */
export const PAVING_MARGIN = 1;

/** One value per texel, row by row: 0 where there is no path and 255 in the middle of one. */
export interface PavingTexels {
  values: Uint8Array<ArrayBuffer>;
  width: number;
  height: number;
}

/** Tiles by their position in the map. */
export class TileSet {
  private readonly keys = new Set<string>();

  add(x: number, y: number): void {
    this.keys.add(`${x},${y}`);
  }

  has(x: number, y: number): boolean {
    return this.keys.has(`${x},${y}`);
  }
}

/**
 * The tiles of a city that belong to its stone path: the ones on the way between two buildings with at most
 * `maxGap` free tiles between them, and the ones under the buildings, so that the path reaches their walls.
 */
export function findPavedTiles(buildings: Footprint[], maxGap: number): TileSet {
  const paved = new TileSet();
  for (const building of buildings) {
    const near = buildings.filter((other) => other !== building && measureGap(building, other) <= maxGap);
    if (near.length === 0) continue;
    for (let y = building.y - maxGap; y < building.y + building.height + maxGap; y++) {
      for (let x = building.x - maxGap; x < building.x + building.width + maxGap; x++) {
        const tile = { x, y, width: 1, height: 1 };
        const gap = measureGap(tile, building);
        // The tile itself is one of the free tiles between both.
        if (gap < 0 || near.some((other) => gap + 1 + measureGap(tile, other) <= maxGap)) paved.add(x, y);
      }
    }
  }
  return paved;
}

/** The texture of a chunk, or `undefined` if no tile of it is paved. */
export function createPavingTexels(area: TileArea, isPaved: (x: number, y: number) => boolean): PavingTexels | undefined {
  let isEmpty = true;
  const blend = new TileBlend(area, (x, y) => {
    if (!isPaved(x, y)) return 0;
    isEmpty = false;
    return 1;
  });
  if (isEmpty) return undefined;

  const width = (area.width + PAVING_MARGIN * 2) * PAVING_TEXELS_PER_TILE + 1;
  const height = (area.height + PAVING_MARGIN * 2) * PAVING_TEXELS_PER_TILE + 1;
  const values = new Uint8Array(width * height);
  let index = 0;
  for (let row = 0; row < height; row++) {
    for (let column = 0; column < width; column++) {
      const x = area.left - PAVING_MARGIN + column / PAVING_TEXELS_PER_TILE;
      const y = area.top - PAVING_MARGIN + row / PAVING_TEXELS_PER_TILE;
      values[index++] = Math.round(blend.at(x, y) * 255);
    }
  }
  return { values, width, height };
}
