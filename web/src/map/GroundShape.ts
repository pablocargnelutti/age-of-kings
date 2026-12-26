import type { MapChunk } from '../api/mapApi.ts';
import type { MountainRelief } from './MountainRelief.ts';
import { smoothRandomAt } from './random.ts';
import type { TileStore } from './TileStore.ts';

/** Heights kept for each tile side. */
export const SAMPLES_PER_TILE = 4;
/** Height, in tiles, that the relief adds to the tallest summits. */
const RELIEF_HEIGHT = 13;
/** Height, in tiles, of the gentle hills that the relief adds to the rest of the land. */
const HILL_HEIGHT = 0.8;
/** Part of the elevation of the map that remains under the relief. */
const BASE_IN_MOUNTAINS = 0.65;
/** How far from its border, in tiles, a mountain reaches its full height. */
const FOOTHILLS = 4;
/** How far, in tiles, the borders of the terrains wander away from the grid. */
const BORDER_WANDER = 0.8;
/** Height of the sea. All the water is drawn at this level. */
export const SEA_LEVEL = -0.12;
/** Rise or fall of the ground, in tiles, that any shore has at least. */
const SHORE_HEIGHT = 0.5;
/** Elevation of the passes through the mountains, unless the map has them lower. */
const PASS_ELEVATION = 0.8;
/**
 * How far from a pass, in tiles, the mountains reach their full height. They do it sooner behind the
 * pass than in front of it, because there they would hide it from the camera.
 */
const PASS_REACH_BEHIND = 6;
const PASS_REACH_IN_FRONT = 24;

/** Extra samples around the chunk, to compare each point with its surroundings. */
const SAMPLE_MARGIN = 8;
/** Extra tiles around the chunk: the sample margin, and room to blend and wander. */
const TILE_MARGIN = SAMPLE_MARGIN / SAMPLES_PER_TILE + 3;

/** The highest point that can be drawn on a map. */
export function highestGround(maxElevation: number): number {
  const highestBase = maxElevation + HILL_HEIGHT;
  return Math.max(highestBase, highestBase * BASE_IN_MOUNTAINS + RELIEF_HEIGHT);
}

/** What a `GroundShape` is made of. It can be sent from one thread to another. */
export interface GroundShapeData {
  left: number;
  top: number;
  columns: number;
  rows: number;
  heights: Float32Array<ArrayBuffer>;
}

/**
 * The shape of the ground of one chunk. It smooths the elevation of the tiles and raises real
 * mountains on the mountain tiles. The rules of the game use the tiles, and the ground follows them:
 * at the center of each tile, there is water if ships can cross it, there is dry and gentle ground if
 * only people can, and there is mountain if nobody can.
 */
export class GroundShape {
  readonly left: number;
  readonly top: number;
  /** Samples per side, without the margin. The last ones are shared with the next chunk. */
  readonly columns: number;
  readonly rows: number;
  readonly data: GroundShapeData;
  private readonly stride: number;
  private readonly heights: Float32Array;

  constructor(data: GroundShapeData) {
    this.data = data;
    this.left = data.left;
    this.top = data.top;
    this.columns = data.columns;
    this.rows = data.rows;
    this.stride = data.columns + SAMPLE_MARGIN * 2;
    this.heights = data.heights;
  }

  static calculate(store: TileStore, relief: MountainRelief, chunk: MapChunk): GroundShape {
    const left = chunk.chunkX * store.map.chunkSize;
    const top = chunk.chunkY * store.map.chunkSize;
    const columns = chunk.width * SAMPLES_PER_TILE + 1;
    const rows = chunk.height * SAMPLES_PER_TILE + 1;

    const { terrains, passabilities } = store.map;
    const isMountain = (x: number, y: number) => terrains[store.terrainAt(x, y)]!.id === 'mountain';
    const isWater = (x: number, y: number) => passabilities[store.passabilityAt(x, y)]!.ship;
    const area = { left, top, width: chunk.width, height: chunk.height };

    const elevation = new TileBlend(area, (x, y) => store.elevationAt(x, y));
    const water = new TileBlend(area, (x, y) => (isWater(x, y) ? 1 : 0));
    const blocked = new TileBlend(area, (x, y) => (isBlocked(store, x, y) ? 1 : 0));
    const mountains = TileBlend.averaged(area, FOOTHILLS, (x, y) => (isMountain(x, y) ? 1 : 0));
    // The hills rise little by little from the shore.
    const inland = TileBlend.averaged(area, 2, (x, y) => (isWater(x, y) ? 0 : 1));
    const distanceToPass = measureDistanceToPass(store, area);
    const awayFromPass = new TileBlend(area, distanceToPass);

    const heights = new Float32Array((columns + SAMPLE_MARGIN * 2) * (rows + SAMPLE_MARGIN * 2));
    let index = 0;
    for (let row = -SAMPLE_MARGIN; row < rows + SAMPLE_MARGIN; row++) {
      for (let column = -SAMPLE_MARGIN; column < columns + SAMPLE_MARGIN; column++) {
        const x = left + column / SAMPLES_PER_TILE;
        const y = top + row / SAMPLES_PER_TILE;
        const [wanderX, wanderY] = wander(x, y);
        const away = awayFromPass.at(x, y);
        const mapElevation = elevation.at(wanderX, wanderY);
        const passElevation = Math.min(mapElevation, PASS_ELEVATION);
        const hills = smoothstep(0.5, 1, inland.at(wanderX, wanderY)) * relief.at(x, y) * HILL_HEIGHT;
        const base = passElevation + (mapElevation - passElevation) * away + hills;

        // Half of the tiles around the border of a mountain are mountain: the climb starts there.
        const climb =
          smoothstep(0.42, 0.95, mountains.at(wanderX, wanderY)) *
          smoothstep(0.45, 0.9, blocked.at(wanderX, wanderY)) *
          away;
        const height =
          base * (1 - climb * (1 - BASE_IN_MOUNTAINS)) + climb * relief.at(x, y) * RELIEF_HEIGHT;
        heights[index++] = shapeShore(height, water.at(wanderX, wanderY));
      }
    }
    return new GroundShape({ left, top, columns, rows, heights });
  }

  /** Height of a sample, counted from the corner of the chunk. */
  sample(column: number, row: number): number {
    return this.heights[(row + SAMPLE_MARGIN) * this.stride + column + SAMPLE_MARGIN]!;
  }

  /** Height of any point of the chunk, in map coordinates. */
  heightAt(x: number, y: number): number {
    const exactColumn = (x - this.left) * SAMPLES_PER_TILE;
    const exactRow = (y - this.top) * SAMPLES_PER_TILE;
    const column = Math.floor(exactColumn);
    const row = Math.floor(exactRow);
    const right = exactColumn - column;
    const down = exactRow - row;
    const top = this.sample(column, row) * (1 - right) + this.sample(column + 1, row) * right;
    const bottom =
      this.sample(column, row + 1) * (1 - right) + this.sample(column + 1, row + 1) * right;
    return top * (1 - down) + bottom * down;
  }

  /** How much any point of the chunk climbs, in tiles of height for each tile of distance. */
  steepnessAt(x: number, y: number): number {
    const step = 0.5;
    return Math.hypot(
      this.heightAt(x + step, y) - this.heightAt(x - step, y),
      this.heightAt(x, y + step) - this.heightAt(x, y - step),
    );
  }

  /** How much a sample sinks (negative) or stands out (positive) from its surroundings, in tiles. */
  prominence(column: number, row: number): number {
    let around = 0;
    for (const distance of [3, SAMPLE_MARGIN]) {
      around +=
        this.sample(column - distance, row) +
        this.sample(column + distance, row) +
        this.sample(column, row - distance) +
        this.sample(column, row + distance);
    }
    return this.sample(column, row) - around / 8;
  }
}

/** Whether nobody can cross a tile. These are the tiles that have to look like a mountain. */
export function isBlocked(store: TileStore, x: number, y: number): boolean {
  const { land, ship } = store.map.passabilities[store.passabilityAt(x, y)]!;
  return !land && !ship;
}

/** Whether a tile is a way through the mountains. */
export function isPass(store: TileStore, x: number, y: number): boolean {
  const { id } = store.map.terrains[store.terrainAt(x, y)]!;
  return id === 'mountain' && !isBlocked(store, x, y);
}

/** Bends the ground so that it crosses the sea level exactly where water and land have the same share. */
function shapeShore(height: number, water: number): number {
  // From 0 on the shore to 1 where everything around is the same.
  const away = Math.abs(water - 0.5) * 2;
  const natural = Math.max(0, water > 0.5 ? SEA_LEVEL - height : height - SEA_LEVEL);
  const distance = Math.max(natural * smoothstep(0, 1, away), SHORE_HEIGHT * away);
  return water > 0.5 ? SEA_LEVEL - distance : SEA_LEVEL + distance;
}

/** Tells how far a tile is from the closest pass: from 0 in the pass to 1 where it has no effect. */
function measureDistanceToPass(store: TileStore, area: TileArea): (x: number, y: number) => number {
  // The tiles this far are loaded, because a chunk waits for its neighbors and is bigger than this.
  const reach = TILE_MARGIN + PASS_REACH_IN_FRONT;
  const passes: { x: number; y: number }[] = [];
  for (let y = area.top - reach; y < area.top + area.height + reach; y++) {
    for (let x = area.left - reach; x < area.left + area.width + reach; x++) {
      if (store.isInside(x, y) && isPass(store, x, y)) passes.push({ x, y });
    }
  }

  return (x, y) => {
    let closest = 1;
    for (const pass of passes) {
      const right = x - pass.x;
      const down = y - pass.y;
      const distance = Math.hypot(right, down);
      if (distance === 0) return 0;
      // The camera looks from the bottom right of the map: 1 is towards it.
      const towardsCamera = Math.max(0, (right + down) / (distance * Math.SQRT2));
      const passReach =
        PASS_REACH_BEHIND + (PASS_REACH_IN_FRONT - PASS_REACH_BEHIND) * towardsCamera;
      closest = Math.min(closest, (distance - 0.5) / passReach);
    }
    return closest;
  };
}

/**
 * Moves a point a little, always in the same way, so the borders do not follow the grid of tiles.
 * The center of each tile stays in its place, so it always shows its own terrain.
 */
export function wander(x: number, y: number): [number, number] {
  const fromCenter = (value: number) => Math.abs(value - Math.floor(value) - 0.5) * 2;
  const freedom = Math.max(fromCenter(x), fromCenter(y)) * BORDER_WANDER;
  const move = (seed: number) =>
    ((smoothRandomAt(x / 3, y / 3, seed) - 0.5) * 0.7 + (smoothRandomAt(x, y, seed) - 0.5) * 0.3) *
    freedom;
  return [x + move(11), y + move(12)];
}

export function smoothstep(from: number, to: number, value: number): number {
  const progress = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return progress * progress * (3 - 2 * progress);
}

export interface TileArea {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** One value for each tile of an area and its surroundings, blended softly between tiles. */
export class TileBlend {
  private readonly left: number;
  private readonly top: number;
  private readonly width: number;
  private readonly height: number;
  private values: Float32Array;

  constructor(
    area: TileArea,
    valueAt: (x: number, y: number) => number,
    margin = TILE_MARGIN,
  ) {
    this.left = area.left - margin;
    this.top = area.top - margin;
    this.width = area.width + margin * 2;
    this.height = area.height + margin * 2;
    this.values = new Float32Array(this.width * this.height);
    for (let row = 0; row < this.height; row++) {
      for (let column = 0; column < this.width; column++) {
        this.values[row * this.width + column] = valueAt(this.left + column, this.top + row);
      }
    }
  }

  /** Each tile gets the average of the tiles up to `radius` away. */
  static averaged(
    area: TileArea,
    radius: number,
    valueAt: (x: number, y: number) => number,
  ): TileBlend {
    const blend = new TileBlend(area, valueAt, TILE_MARGIN + radius);
    blend.averageAlong(radius, 1, 0);
    blend.averageAlong(radius, 0, 1);
    return blend;
  }

  /** The value at a point in map coordinates. It has no steps or creases between tiles. */
  at(x: number, y: number): number {
    const column = Math.floor(x);
    const row = Math.floor(y);
    const [left, middle, right] = blendWeights(x - column);
    const [above, center, below] = blendWeights(y - row);
    const index = (row - this.top) * this.width + (column - this.left);
    const across = (start: number) =>
      this.values[start - 1]! * left + this.values[start]! * middle + this.values[start + 1]! * right;
    return (
      across(index - this.width) * above + across(index) * center + across(index + this.width) * below
    );
  }

  private averageAlong(radius: number, stepX: number, stepY: number): void {
    const averaged = new Float32Array(this.values.length);
    for (let row = 0; row < this.height; row++) {
      for (let column = 0; column < this.width; column++) {
        let sum = 0;
        for (let step = -radius; step <= radius; step++) {
          const x = Math.min(this.width - 1, Math.max(0, column + step * stepX));
          const y = Math.min(this.height - 1, Math.max(0, row + step * stepY));
          sum += this.values[y * this.width + x]!;
        }
        averaged[row * this.width + column] = sum / (radius * 2 + 1);
      }
    }
    this.values = averaged;
  }
}

/** Weights of the previous, current and next tile for a position inside the current one. */
function blendWeights(position: number): [number, number, number] {
  return [
    0.5 * (1 - position) ** 2,
    0.75 - (position - 0.5) ** 2,
    0.5 * position ** 2,
  ];
}
