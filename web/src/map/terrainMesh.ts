import * as THREE from 'three';
import type { MapChunk } from '../api/mapApi.ts';
import { createGroundMaterial } from './groundMaterial.ts';
import { type GroundShape, SAMPLES_PER_TILE, TileBlend, wander } from './GroundShape.ts';
import type { MapAssets } from './mapAssets.ts';
import type { TileStore } from './TileStore.ts';

/** Samples of the ground between two vertices. */
const VERTEX_STEP = 2;
const COVER_TEXELS_PER_TILE = 2;

/** Heights that fit in the shape texture. The water needs them to know how deep it is. */
export const DEEPEST = -4;
export const SHALLOWEST = 1;

/** What covers each terrain. A terrain that is not here is covered with grass. */
const COVERS: Record<string, 'snow' | 'mountain' | 'shore'> = {
  snow: 'snow',
  mountain: 'mountain',
  river: 'shore',
  water: 'shore',
};

/** The ground of one chunk, in map coordinates: x goes right, z goes down and y is the height. */
export interface Ground {
  mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshLambertMaterial>;
  shapeTexture: THREE.DataTexture;
  area: THREE.Vector4;
  dispose(): void;
}

export function createGround(
  store: TileStore,
  assets: MapAssets,
  chunk: MapChunk,
  shape: GroundShape,
): Ground {
  const area = new THREE.Vector4(shape.left, shape.top, chunk.width, chunk.height);
  const shapeTexture = createShapeTexture(shape);
  const coverTexture = createCoverTexture(store, chunk, shape);
  const geometry = createGeometry(shape);
  const material = createGroundMaterial(assets, { shape: shapeTexture, cover: coverTexture }, area);

  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(shape.left, 0, shape.top);
  mesh.castShadow = true;
  mesh.receiveShadow = true;

  return {
    mesh,
    shapeTexture,
    area,
    dispose() {
      geometry.dispose();
      material.dispose();
      shapeTexture.dispose();
      coverTexture.dispose();
    },
  };
}

function createGeometry(shape: GroundShape): THREE.BufferGeometry {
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
      normalAt(shape, sampleColumn, sampleRow).toArray(normals, index);
    }
  }

  const indices: number[] = [];
  for (let row = 0; row < rows - 1; row++) {
    for (let column = 0; column < columns - 1; column++) {
      const corner = row * columns + column;
      const below = corner + columns;
      indices.push(corner, below, corner + 1, corner + 1, below, below + 1);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geometry.setIndex(indices);
  return geometry;
}

/** Keeps more detail of the ground than its triangles, so the light shows every ridge. */
function createShapeTexture(shape: GroundShape): THREE.DataTexture {
  const texels = new Uint8ClampedArray(shape.columns * shape.rows * 4);
  let index = 0;
  for (let row = 0; row < shape.rows; row++) {
    for (let column = 0; column < shape.columns; column++) {
      const normal = normalAt(shape, column, row);
      const depth = (shape.sample(column, row) - DEEPEST) / (SHALLOWEST - DEEPEST);
      texels[index++] = (normal.x * 0.5 + 0.5) * 255;
      texels[index++] = (normal.z * 0.5 + 0.5) * 255;
      texels[index++] = (shape.prominence(column, row) * 0.5 + 0.5) * 255;
      texels[index++] = depth * 255;
    }
  }
  return createTexture(texels, shape.columns, shape.rows);
}

function createCoverTexture(store: TileStore, chunk: MapChunk, shape: GroundShape): THREE.DataTexture {
  const covers = store.map.terrains.map(({ id }) => COVERS[id]);
  const wood = store.map.resources.findIndex(({ id }) => id === 'wood');
  const area = { left: shape.left, top: shape.top, width: chunk.width, height: chunk.height };
  const blend = (matches: (x: number, y: number) => boolean) =>
    new TileBlend(area, (x, y) => (matches(x, y) ? 1 : 0));
  const layers = [
    blend((x, y) => covers[store.terrainAt(x, y)] === 'snow'),
    blend((x, y) => covers[store.terrainAt(x, y)] === 'mountain'),
    blend((x, y) => covers[store.terrainAt(x, y)] === 'shore'),
    blend((x, y) => store.resourceAt(x, y) === wood),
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
  return createTexture(texels, columns, rows);
}

function normalAt(shape: GroundShape, column: number, row: number): THREE.Vector3 {
  return new THREE.Vector3(
    shape.sample(column - 1, row) - shape.sample(column + 1, row),
    2 / SAMPLES_PER_TILE,
    shape.sample(column, row - 1) - shape.sample(column, row + 1),
  ).normalize();
}

function createTexture(texels: Uint8ClampedArray, width: number, height: number): THREE.DataTexture {
  const texture = new THREE.DataTexture(new Uint8Array(texels.buffer), width, height);
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}
