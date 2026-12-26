import * as THREE from 'three';
import type { MapChunk } from '../api/mapApi.ts';
import type { GroundShape } from './GroundShape.ts';
import type { MapAssets } from './mapAssets.ts';
import { randomAt, smoothRandomAt } from './random.ts';
import type { TileStore } from './TileStore.ts';
import { createBroadleaf, createFir, createRocks } from './natureModels.ts';

interface ResourceModel {
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
}

/** Ground that climbs more than this many tiles in one tile is already the slope of a mountain. */
const STEEP = 0.55;
/** Steep ground below this height, in tiles, is only the bank of a river. */
const BANK_HEIGHT = 1.5;

/** Draws the resources of the map. Keeps a few models per resource and repeats them on every tile. */
export class ResourceModels {
  /** The models of each resource, in the order of `MapSummary.resources`. Empty for "none". */
  private readonly models: ResourceModel[][];
  private readonly store: TileStore;
  private readonly mountain: number;
  private readonly snow: number;

  constructor(store: TileStore, assets: MapAssets) {
    this.store = store;
    this.mountain = store.map.terrains.findIndex(({ id }) => id === 'mountain');
    this.snow = store.map.terrains.findIndex(({ id }) => id === 'snow');
    const leaves = createPaintedMaterial(assets.leafBrushes);
    const trees = [createFir(), createBroadleaf()].map((geometry) => ({ geometry, material: leaves }));
    const rocks = createRocks();
    this.models = store.map.resources.map(({ id, color }) => {
      if (id === 'none') return [];
      if (id === 'wood') return trees;
      // The painted rock is darker than white, so the tint is made brighter than the resource.
      const tint = new THREE.Color(color).multiplyScalar(2);
      return [{ geometry: rocks, material: createPaintedMaterial(assets.leafBrushes, tint) }];
    });
  }

  /**
   * One mesh for each model found in the chunk, placed in map coordinates.
   * Nothing is drawn on the mountains: trees and loose rocks spoil the look of the slopes and summits.
   */
  createMeshes(chunk: MapChunk, ground: GroundShape): THREE.InstancedMesh[] {
    const tilesByModel = new Map<ResourceModel, number[]>();
    chunk.resources.forEach((resource, tile) => {
      if (chunk.terrain[tile] === this.mountain) return;
      const model = this.modelFor(chunk, resource, tile);
      if (!model) return;
      const { x, y } = this.placeOf(chunk, tile);
      if (ground.heightAt(x, y) > BANK_HEIGHT && ground.steepnessAt(x, y) > STEEP) return;
      const tiles = tilesByModel.get(model);
      if (tiles) tiles.push(tile);
      else tilesByModel.set(model, [tile]);
    });

    const meshes: THREE.InstancedMesh[] = [];
    for (const [model, tiles] of tilesByModel) {
      meshes.push(this.createMesh(chunk, ground, model, tiles));
    }
    return meshes;
  }

  dispose(): void {
    // Some models share their parts. Disposing of them twice does no harm.
    for (const model of this.models.flat()) {
      model.geometry.dispose();
      model.material.dispose();
    }
  }

  /** Trees of the same kind grow together, and only firs grow in the snow. */
  private modelFor(chunk: MapChunk, resource: number, tile: number): ResourceModel | undefined {
    const models = this.models[resource]!;
    if (models.length < 2) return models[0];
    if (chunk.terrain[tile] === this.snow) return models[0];
    const { column, row } = this.placeOf(chunk, tile);
    const share = smoothRandomAt(column / 7, row / 7, 10) + (randomAt(column, row, 11) - 0.5) * 0.3;
    return models[share < 0.55 ? 0 : 1];
  }

  /** The tile in the whole map, and a point near its center that is not the same in every tile. */
  private placeOf(chunk: MapChunk, tile: number) {
    const column = chunk.chunkX * this.store.map.chunkSize + (tile % chunk.width);
    const row = chunk.chunkY * this.store.map.chunkSize + Math.floor(tile / chunk.width);
    const x = column + 0.3 + randomAt(column, row, 4) * 0.4;
    const y = row + 0.3 + randomAt(column, row, 5) * 0.4;
    return { column, row, x, y };
  }

  private createMesh(
    chunk: MapChunk,
    ground: GroundShape,
    model: ResourceModel,
    tiles: number[],
  ) {
    const mesh = new THREE.InstancedMesh(model.geometry, model.material, tiles.length);
    const placement = new THREE.Object3D();
    const tint = new THREE.Color();

    tiles.forEach((tile, instance) => {
      const { column, row, x, y } = this.placeOf(chunk, tile);
      placement.position.set(x, ground.heightAt(x, y), y);
      placement.rotation.y = randomAt(column, row, 6) * Math.PI * 2;
      placement.scale.setScalar(0.75 + randomAt(column, row, 7) * 0.6);
      placement.updateMatrix();
      mesh.setMatrixAt(instance, placement.matrix);
      const light = 0.75 + randomAt(column, row, 8) * 0.5;
      mesh.setColorAt(instance, tint.setRGB(light * (0.9 + randomAt(column, row, 9) * 0.25), light, light));
    });

    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.computeBoundingSphere();
    return mesh;
  }
}

/** Light on the outline, which separates each tree and rock from what is behind. */
const OUTLINE_LIGHT = /* glsl */ `
  float outline = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 2.5);
  outgoingLight += diffuseColor.rgb * (vec3(0.05, 0.04, 0.095) + vec3(0.34, 0.34, 0.42) * outline);
  #include <opaque_fragment>
`;

/** Brush strokes over the colors of the model. */
function createPaintedMaterial(brushes: THREE.Texture, tint = new THREE.Color('white')): THREE.Material {
  const material = new THREE.MeshLambertMaterial({ map: brushes, vertexColors: true, color: tint });
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', OUTLINE_LIGHT);
  };
  material.customProgramCacheKey = () => 'painted';
  return material;
}
