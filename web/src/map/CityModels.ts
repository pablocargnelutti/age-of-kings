import * as THREE from 'three';
import type { Building, BuildingType, CitiesSummary, City } from '../api/cityApi.ts';
import type { MapChunk } from '../api/mapApi.ts';
import { createTownCenter } from './buildingModels.ts';
import type { GroundShape } from './GroundShape.ts';
import type { MapAssets } from './mapAssets.ts';
import { createPaintedMaterial } from './paintedMaterial.ts';

/** The model of each type of building. A type that is not here is not drawn. */
const MODELS: Record<string, () => THREE.BufferGeometry> = {
  townCenter: createTownCenter,
};

/** How far a building can go out of the chunk of its center, in tiles, and still find the height of the ground. */
const REACH = 1.75;

/** A building that the player selected, and the city it belongs to. */
export interface PlacedBuilding {
  building: Building;
  city: City;
}

/** Draws the buildings of the cities. */
export class CityModels {
  private readonly types: Map<string, BuildingType>;
  private readonly geometries = new Map<string, THREE.BufferGeometry>();
  private readonly material: THREE.Material;
  private readonly placedBuildings: PlacedBuilding[];
  private readonly drawn = new Map<THREE.Object3D, PlacedBuilding>();

  constructor({ buildingTypes, cities }: CitiesSummary, assets: MapAssets) {
    this.types = new Map(buildingTypes.map((type) => [type.id, type]));
    this.material = createPaintedMaterial(assets.wallBrushes);
    this.placedBuildings = cities.flatMap((city) => city.buildings.map((building) => ({ building, city })));
    for (const { id } of buildingTypes) {
      const createModel = MODELS[id];
      if (createModel) this.geometries.set(id, createModel());
    }
  }

  /** One mesh for each building whose center is in the chunk. */
  createMeshes(chunk: MapChunk, ground: GroundShape): THREE.Mesh[] {
    const meshes: THREE.Mesh[] = [];
    for (const placed of this.placedBuildings) {
      const { building } = placed;
      const type = this.types.get(building.type);
      const geometry = this.geometries.get(building.type);
      if (!type || !geometry) continue;
      const x = building.x + type.size.x / 2;
      const y = building.y + type.size.y / 2;
      const isInChunk = x >= ground.left && y >= ground.top && x < ground.left + chunk.width && y < ground.top + chunk.height;
      if (!isInChunk) continue;

      const mesh = new THREE.Mesh(geometry, this.material);
      mesh.position.set(x, highestUnder(building, type, chunk, ground), y);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      meshes.push(mesh);
      this.drawn.set(mesh, placed);
    }
    return meshes;
  }

  /** Forgets a mesh that is no longer in the scene. */
  remove(mesh: THREE.Mesh): void {
    this.drawn.delete(mesh);
  }

  /** The first building that a line of sight meets, and how far it is. */
  findAlong(ray: THREE.Ray): (PlacedBuilding & { distance: number }) | undefined {
    const [hit] = new THREE.Raycaster(ray.origin, ray.direction).intersectObjects([...this.drawn.keys()], false);
    return hit && { ...this.drawn.get(hit.object)!, distance: hit.distance };
  }

  dispose(): void {
    for (const geometry of this.geometries.values()) geometry.dispose();
    this.material.dispose();
  }
}

/** The floor of a building is at the highest ground it covers. Its foundations hide the rest. */
function highestUnder(building: Building, { size }: BuildingType, chunk: MapChunk, ground: GroundShape): number {
  const { clamp } = THREE.MathUtils;
  let highest = -Infinity;
  for (let down = 0; down <= size.y; down += 0.5) {
    for (let right = 0; right <= size.x; right += 0.5) {
      const x = clamp(building.x + right, ground.left - REACH, ground.left + chunk.width + REACH);
      const y = clamp(building.y + down, ground.top - REACH, ground.top + chunk.height + REACH);
      highest = Math.max(highest, ground.heightAt(x, y));
    }
  }
  return highest;
}
