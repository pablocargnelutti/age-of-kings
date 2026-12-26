import * as THREE from 'three';
import type { MapChunk } from '../api/mapApi.ts';
import { randomAt } from './random.ts';
import type { TileStore } from './TileStore.ts';

/** Ground colors. A terrain that is not here uses the color it has in the map images. */
const GROUND_COLORS: Record<string, string> = {
  valley: '#70a042',
  snow: '#e8eef3',
  mountain: '#8b7052',
  river: '#5c8460',
  water: '#285c8c',
};

const TEXELS_PER_TILE = 4;
/** How far, in tiles, the border between two terrains wanders. */
const BORDER_ROUGHNESS = 1.3;
/** How much the brightness of the ground varies, from 0 to 255. */
const GRAIN = 9;

/** The ground of a chunk, placed in map coordinates: x goes right, z goes down and y is the elevation. */
export function createTerrainMesh(store: TileStore, chunk: MapChunk): THREE.Mesh {
  const texture = createGroundTexture(store, chunk);
  const mesh = new THREE.Mesh(
    createGroundGeometry(store, chunk),
    new THREE.MeshLambertMaterial({ map: texture }),
  );
  mesh.position.set(chunk.chunkX * store.map.chunkSize, 0, chunk.chunkY * store.map.chunkSize);
  return mesh;
}

export function disposeTerrainMesh(mesh: THREE.Mesh): void {
  const material = mesh.material as THREE.MeshLambertMaterial;
  material.map?.dispose();
  material.dispose();
  mesh.geometry.dispose();
}

function createGroundGeometry(store: TileStore, chunk: MapChunk): THREE.BufferGeometry {
  const left = chunk.chunkX * store.map.chunkSize;
  const top = chunk.chunkY * store.map.chunkSize;
  const columns = chunk.width + 1;
  const rows = chunk.height + 1;

  const positions = new Float32Array(columns * rows * 3);
  const normals = new Float32Array(columns * rows * 3);
  const uvs = new Float32Array(columns * rows * 2);
  const normal = new THREE.Vector3();

  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const vertex = row * columns + column;
      const x = left + column;
      const y = top + row;
      positions.set([column, store.cornerElevation(x, y), row], vertex * 3);
      uvs.set([column / chunk.width, row / chunk.height], vertex * 2);
      // Taken from the map and not from the triangles, so the light has no seams between chunks.
      normal
        .set(
          store.cornerElevation(x - 1, y) - store.cornerElevation(x + 1, y),
          2,
          store.cornerElevation(x, y - 1) - store.cornerElevation(x, y + 1),
        )
        .normalize();
      normal.toArray(normals, vertex * 3);
    }
  }

  const indices: number[] = [];
  for (let row = 0; row < chunk.height; row++) {
    for (let column = 0; column < chunk.width; column++) {
      const corner = row * columns + column;
      const below = corner + columns;
      indices.push(corner, below, corner + 1, corner + 1, below, below + 1);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  return geometry;
}

function createGroundTexture(store: TileStore, chunk: MapChunk): THREE.DataTexture {
  const palette = store.map.terrains.map(({ id, color }) => hexToRgb(GROUND_COLORS[id] ?? color));
  const left = chunk.chunkX * store.map.chunkSize * TEXELS_PER_TILE;
  const top = chunk.chunkY * store.map.chunkSize * TEXELS_PER_TILE;
  const width = chunk.width * TEXELS_PER_TILE;
  const height = chunk.height * TEXELS_PER_TILE;
  const texels = new Uint8ClampedArray(width * height * 4);

  for (let row = 0; row < height; row++) {
    for (let column = 0; column < width; column++) {
      const x = left + column;
      const y = top + row;
      const wander = (seed: number) => (randomAt(x, y, seed) - 0.5) * BORDER_ROUGHNESS;
      const terrain = store.terrainAt(
        Math.floor(x / TEXELS_PER_TILE + wander(0)),
        Math.floor(y / TEXELS_PER_TILE + wander(1)),
      );
      const [red, green, blue] = palette[terrain]!;
      const grain =
        (randomAt(x >> 3, y >> 3, 2) - 0.5) * GRAIN + (randomAt(x >> 1, y >> 1, 3) - 0.5) * GRAIN;
      texels.set([red + grain, green + grain, blue + grain, 255], (row * width + column) * 4);
    }
  }

  const texture = new THREE.DataTexture(new Uint8Array(texels.buffer), width, height);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

function hexToRgb(hex: string): [number, number, number] {
  const value = Number.parseInt(hex.slice(1), 16);
  return [value >> 16, (value >> 8) & 255, value & 255];
}
