import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { MapChunk } from '../api/mapApi.ts';
import type { GroundShape } from './GroundShape.ts';
import type { MapAssets } from './mapAssets.ts';
import { randomAt } from './random.ts';
import type { TileStore } from './TileStore.ts';

interface ResourceModel {
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
}

/** Ground that climbs more than this many tiles in one tile is already the slope of a mountain. */
const STEEP = 0.55;
/** Steep ground below this height, in tiles, is only the bank of a river. */
const BANK_HEIGHT = 1.5;

/** Draws the resources of the map. Keeps one model per resource and repeats it on every tile. */
export class ResourceModels {
  /** In the order of `MapSummary.resources`. Empty for the resource "none". */
  private readonly models: (ResourceModel | undefined)[];
  private readonly store: TileStore;
  private readonly mountain: number;

  constructor(store: TileStore, assets: MapAssets) {
    this.store = store;
    this.mountain = store.map.terrains.findIndex(({ id }) => id === 'mountain');
    this.models = store.map.resources.map(({ id, color }) => {
      if (id === 'none') return undefined;
      return id === 'wood' ? createTree() : createRocks(assets.rockModel, color);
    });
  }

  /**
   * One mesh for each resource found in the chunk, placed in map coordinates.
   * Nothing is drawn on the mountains: trees and loose rocks spoil the look of the slopes and summits.
   */
  createMeshes(chunk: MapChunk, ground: GroundShape): THREE.InstancedMesh[] {
    const tilesByResource = new Map<number, number[]>();
    chunk.resources.forEach((resource, tile) => {
      if (chunk.terrain[tile] === this.mountain) return;
      const { x, y } = this.placeOf(chunk, tile);
      if (ground.heightAt(x, y) > BANK_HEIGHT && ground.steepnessAt(x, y) > STEEP) return;
      const tiles = tilesByResource.get(resource);
      if (tiles) tiles.push(tile);
      else tilesByResource.set(resource, [tile]);
    });

    const meshes: THREE.InstancedMesh[] = [];
    for (const [resource, tiles] of tilesByResource) {
      const model = this.models[resource];
      if (model) meshes.push(this.createMesh(chunk, ground, model, tiles));
    }
    return meshes;
  }

  dispose(): void {
    for (const model of this.models) {
      model?.geometry.dispose();
      model?.material.dispose();
    }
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

/** A fir: a trunk and several layers of branches that hang down, with darker gaps between them. */
function createTree(): ResourceModel {
  const layers = [
    { bottom: 0.28, top: 1.0, radius: 0.5 },
    { bottom: 0.6, top: 1.3, radius: 0.43 },
    { bottom: 0.92, top: 1.6, radius: 0.35 },
    { bottom: 1.24, top: 1.86, radius: 0.26 },
    { bottom: 1.52, top: 2.15, radius: 0.16 },
  ];
  const parts = [
    createTrunk(),
    ...layers.map((layer, index) => createBranches(layer, index)),
  ];
  const geometry = mergeGeometries(parts);
  for (const part of parts) part.dispose();
  return { geometry, material: new THREE.MeshLambertMaterial({ vertexColors: true }) };
}

function createTrunk(): THREE.BufferGeometry {
  const trunk = new THREE.CylinderGeometry(0.05, 0.08, 0.5, 5, 1, true).translate(0, 0.25, 0);
  trunk.deleteAttribute('uv');
  const { r, g, b } = new THREE.Color('#4a3626');
  const vertices = trunk.getAttribute('position').count;
  const colors = Float32Array.from({ length: vertices * 3 }, (_, i) => [r, g, b][i % 3]!);
  trunk.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const plain = trunk.toNonIndexed();
  trunk.dispose();
  return plain;
}

const BRANCHES = 8;

function createBranches(
  { bottom, top, radius }: { bottom: number; top: number; radius: number },
  layer: number,
): THREE.BufferGeometry {
  const inside = new THREE.Color('#16240f');
  const tip = new THREE.Color('#4c6a2f');
  const positions: number[] = [];
  const normals: number[] = [];
  const colors: number[] = [];

  // Long and short points take turns around the trunk.
  const addPoint = (point: number) => {
    const isTip = point % 2 === 0;
    const angle = ((point + layer * 0.7) / (BRANCHES * 2)) * Math.PI * 2;
    const length = radius * (isTip ? 0.85 + randomAt(point % (BRANCHES * 2), layer) * 0.3 : 0.6);
    positions.push(Math.cos(angle) * length, bottom + (isTip ? 0 : 0.1), Math.sin(angle) * length);
    normals.push(Math.cos(angle) * 0.8, 0.6, Math.sin(angle) * 0.8);
    (isTip ? tip : inside).toArray(colors, colors.length);
  };
  for (let point = 0; point < BRANCHES * 2; point++) {
    positions.push(0, top, 0);
    normals.push(0, 1, 0);
    inside.toArray(colors, colors.length);
    addPoint(point + 1);
    addPoint(point);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  return geometry;
}

/** A big rock with two small ones, tinted with the color of the resource. */
function createRocks({ geometry, photo }: MapAssets['rockModel'], color: string): ResourceModel {
  const parts = [
    geometry.clone(),
    geometry.clone().scale(0.55, 0.6, 0.55).rotateY(2).translate(0.42, 0, 0.2),
    geometry.clone().scale(0.4, 0.45, 0.4).rotateY(4).translate(-0.1, 0, 0.45),
  ];
  const rocks = mergeGeometries(parts);
  for (const part of parts) part.dispose();
  // The photo is a mid gray, so the tint is made brighter than the color of the resource.
  const tint = new THREE.Color(color).multiplyScalar(2);
  return { geometry: rocks, material: new THREE.MeshLambertMaterial({ map: photo, color: tint }) };
}
