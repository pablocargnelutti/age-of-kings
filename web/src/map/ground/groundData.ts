import type { MapChunk } from '../../api/mapApi.ts';
import {
  GroundShape,
  type GroundShapeData,
  isBlocked,
  isPass,
  SAMPLES_PER_TILE,
  SEA_LEVEL,
  TileBlend,
  wander,
} from './GroundShape.ts';
import type { MountainRelief } from './MountainRelief.ts';
import type { TileStore } from './TileStore.ts';

/** Samples of the ground between two vertices. */
const VERTEX_STEP = 2;
const COVER_TEXELS_PER_TILE = 2;

/** Heights that fit in the shape texture. The water needs them to know how deep it is. */
export const DEEPEST = -4;
export const SHALLOWEST = 1;

/**
 * What covers each terrain. A terrain that is not here is covered with grass,
 * except the tiles that nobody can cross, which are rock, and the passes, which are earth and gravel.
 */
const COVERS: Record<string, 'snow' | 'shore'> = {
  snow: 'snow',
  river: 'shore',
  water: 'shore',
};

/** The pixels of a texture, with four values each. */
export interface Texels {
  values: Uint8ClampedArray<ArrayBuffer>;
  width: number;
  height: number;
}

/** The smallest rectangle, in map coordinates, with all the ground below the sea. */
export interface WetArea {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** All the numbers needed to draw the ground of a chunk. */
export interface GroundData {
  shape: GroundShapeData;
  mesh: {
    positions: Float32Array<ArrayBuffer>;
    normals: Float32Array<ArrayBuffer>;
    indices: Uint16Array<ArrayBuffer>;
  };
  shapeTexels: Texels;
  coverTexels: Texels;
  /** Empty when the whole chunk is dry. */
  wetArea: WetArea | undefined;
}

/** Slow: it is meant to run away from the thread that draws. */
export function calculateGround(
  store: TileStore,
  relief: MountainRelief,
  chunk: MapChunk,
): GroundData {
  const shape = GroundShape.calculate(store, relief, chunk);
  return {
    shape: shape.data,
    mesh: calculateMesh(shape),
    shapeTexels: calculateShapeTexels(shape),
    coverTexels: calculateCoverTexels(store, chunk, shape),
    wetArea: findWetArea(shape),
  };
}

function calculateMesh(shape: GroundShape): GroundData['mesh'] {
  const columns = (shape.columns - 1) / VERTEX_STEP + 1;
  const rows = (shape.rows - 1) / VERTEX_STEP + 1;
  const positions = new Float32Array(columns * rows * 3);
  const normals = new Float32Array(columns * rows * 3);

  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const sampleColumn = column * VERTEX_STEP;
      const sampleRow = row * VERTEX_STEP;
      const index = (row * columns + column) * 3;
      positions[index] = sampleColumn / SAMPLES_PER_TILE;
      positions[index + 1] = shape.sample(sampleColumn, sampleRow);
      positions[index + 2] = sampleRow / SAMPLES_PER_TILE;
      normals.set(normalAt(shape, sampleColumn, sampleRow), index);
    }
  }

  const indices = new Uint16Array((columns - 1) * (rows - 1) * 6);
  let next = 0;
  for (let row = 0; row < rows - 1; row++) {
    for (let column = 0; column < columns - 1; column++) {
      const corner = row * columns + column;
      const below = corner + columns;
      indices.set([corner, below, corner + 1, corner + 1, below, below + 1], next);
      next += 6;
    }
  }

  return { positions, normals, indices };
}

/** Keeps more detail of the ground than its triangles, so the light shows every ridge. */
function calculateShapeTexels(shape: GroundShape): Texels {
  const texels = new Uint8ClampedArray(shape.columns * shape.rows * 4);
  let index = 0;
  for (let row = 0; row < shape.rows; row++) {
    for (let column = 0; column < shape.columns; column++) {
      const [normalX, , normalZ] = normalAt(shape, column, row);
      const depth = (shape.sample(column, row) - DEEPEST) / (SHALLOWEST - DEEPEST);
      texels[index++] = (normalX * 0.5 + 0.5) * 255;
      texels[index++] = (normalZ * 0.5 + 0.5) * 255;
      texels[index++] = (shape.prominence(column, row) * 0.5 + 0.5) * 255;
      texels[index++] = depth * 255;
    }
  }
  return { values: texels, width: shape.columns, height: shape.rows };
}

function calculateCoverTexels(store: TileStore, chunk: MapChunk, shape: GroundShape): Texels {
  const covers = store.map.terrains.map(({ id }) => COVERS[id]);
  const wood = store.map.resources.findIndex(({ id }) => id === 'wood');
  const area = { left: shape.left, top: shape.top, width: chunk.width, height: chunk.height };
  const blend = (shareAt: (x: number, y: number) => number | boolean) =>
    new TileBlend(area, (x, y) => Number(shareAt(x, y)));
  const layers = [
    blend((x, y) => covers[store.terrainAt(x, y)] === 'snow'),
    blend((x, y) => isBlocked(store, x, y)),
    // The passes are half gravel and half earth.
    blend((x, y) => (isPass(store, x, y) ? 0.5 : covers[store.terrainAt(x, y)] === 'shore')),
    // There are no trees on the mountains, so only their passes look like the ground of a forest.
    blend((x, y) => isPass(store, x, y) || (store.resourceAt(x, y) === wood && !isBlocked(store, x, y))),
  ];

  const columns = chunk.width * COVER_TEXELS_PER_TILE + 1;
  const rows = chunk.height * COVER_TEXELS_PER_TILE + 1;
  const texels = new Uint8ClampedArray(columns * rows * 4);
  let index = 0;
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const [x, y] = wander(
        shape.left + column / COVER_TEXELS_PER_TILE,
        shape.top + row / COVER_TEXELS_PER_TILE,
      );
      for (const layer of layers) texels[index++] = layer.at(x, y) * 255;
    }
  }
  return { values: texels, width: columns, height: rows };
}

function findWetArea(shape: GroundShape): WetArea | undefined {
  let left = Infinity;
  let top = Infinity;
  let right = -Infinity;
  let bottom = -Infinity;
  for (let row = 0; row < shape.rows; row++) {
    for (let column = 0; column < shape.columns; column++) {
      if (shape.sample(column, row) >= SEA_LEVEL) continue;
      left = Math.min(left, column);
      right = Math.max(right, column);
      top = Math.min(top, row);
      bottom = Math.max(bottom, row);
    }
  }
  if (left > right) return undefined;

  // The triangles between samples can go one vertex further.
  return {
    left: shape.left + Math.max(0, left - VERTEX_STEP) / SAMPLES_PER_TILE,
    top: shape.top + Math.max(0, top - VERTEX_STEP) / SAMPLES_PER_TILE,
    right: shape.left + Math.min(shape.columns - 1, right + VERTEX_STEP) / SAMPLES_PER_TILE,
    bottom: shape.top + Math.min(shape.rows - 1, bottom + VERTEX_STEP) / SAMPLES_PER_TILE,
  };
}

function normalAt(shape: GroundShape, column: number, row: number): [number, number, number] {
  const x = shape.sample(column - 1, row) - shape.sample(column + 1, row);
  const y = 2 / SAMPLES_PER_TILE;
  const z = shape.sample(column, row - 1) - shape.sample(column, row + 1);
  const length = Math.hypot(x, y, z);
  return [x / length, y / length, z / length];
}
