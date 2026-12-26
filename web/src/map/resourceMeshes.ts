import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { MapChunk } from '../api/mapApi.ts';
import { randomAt } from './random.ts';
import type { TileStore } from './TileStore.ts';

/** Draws the resources of the map. Keeps one model per resource and repeats it on every tile. */
export class ResourceModels {
  private readonly material = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  /** In the order of `MapSummary.resources`. Empty for the resource "none". */
  private readonly models: (THREE.BufferGeometry | undefined)[];
  private readonly store: TileStore;

  constructor(store: TileStore) {
    this.store = store;
    this.models = store.map.resources.map(({ id, color }) => {
      if (id === 'none') return undefined;
      return id === 'wood' ? createTree() : createRocks(color);
    });
  }

  /** One mesh for each resource found in the chunk, placed in map coordinates. */
  createMeshes(chunk: MapChunk): THREE.InstancedMesh[] {
    const tilesByResource = new Map<number, number[]>();
    chunk.resources.forEach((resource, tile) => {
      const tiles = tilesByResource.get(resource);
      if (tiles) tiles.push(tile);
      else tilesByResource.set(resource, [tile]);
    });

    const meshes: THREE.InstancedMesh[] = [];
    for (const [resource, tiles] of tilesByResource) {
      const model = this.models[resource];
      if (model) meshes.push(this.createMesh(chunk, model, tiles));
    }
    return meshes;
  }

  dispose(): void {
    for (const model of this.models) model?.dispose();
    this.material.dispose();
  }

  private createMesh(chunk: MapChunk, model: THREE.BufferGeometry, tiles: number[]) {
    const mesh = new THREE.InstancedMesh(model, this.material, tiles.length);
    const placement = new THREE.Object3D();

    tiles.forEach((tile, instance) => {
      const column = chunk.chunkX * this.store.map.chunkSize + (tile % chunk.width);
      const row = chunk.chunkY * this.store.map.chunkSize + Math.floor(tile / chunk.width);
      const x = column + 0.3 + randomAt(column, row, 4) * 0.4;
      const y = row + 0.3 + randomAt(column, row, 5) * 0.4;
      placement.position.set(x, this.store.elevationAt(x, y), y);
      placement.rotation.y = randomAt(column, row, 6) * Math.PI * 2;
      placement.scale.setScalar(0.8 + randomAt(column, row, 7) * 0.5);
      placement.updateMatrix();
      mesh.setMatrixAt(instance, placement.matrix);
    });

    mesh.computeBoundingSphere();
    return mesh;
  }
}

function createTree(): THREE.BufferGeometry {
  return combine([
    paint(new THREE.CylinderGeometry(0.07, 0.1, 0.4, 5).translate(0, 0.2, 0), '#5b3d25'),
    paint(new THREE.ConeGeometry(0.52, 0.95, 7).translate(0, 0.8, 0), '#2f6a3a'),
    paint(new THREE.ConeGeometry(0.38, 0.8, 7).translate(0, 1.35, 0), '#3a7c43'),
  ]);
}

function createRocks(color: string): THREE.BufferGeometry {
  return combine([
    paint(new THREE.IcosahedronGeometry(0.42).scale(1, 0.8, 0.9).translate(0, 0.15, 0), color),
    paint(new THREE.IcosahedronGeometry(0.24).translate(0.38, 0.08, 0.22), color),
  ]);
}

function paint(geometry: THREE.BufferGeometry, color: string): THREE.BufferGeometry {
  const { r, g, b } = new THREE.Color(color);
  const vertices = geometry.getAttribute('position').count;
  const colors = Float32Array.from({ length: vertices * 3 }, (_, i) => [r, g, b][i % 3]!);
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geometry;
}

function combine(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  // Some three.js shapes have an index and others do not, and only equal ones can be merged.
  const plain = parts.map((part) => (part.index ? part.toNonIndexed() : part));
  const model = mergeGeometries(plain);
  for (const part of [...parts, ...plain]) part.dispose();
  return model;
}
