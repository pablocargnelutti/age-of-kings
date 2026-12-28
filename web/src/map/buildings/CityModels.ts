import * as THREE from 'three';
import type { Building, BuildingType } from '../../api/buildingApi.ts';
import type { CitiesSummary, City } from '../../api/cityApi.ts';
import type { MapChunk } from '../../api/mapApi.ts';
import type { GroundShape } from '../ground/GroundShape.ts';
import type { MapAssets } from '../shared/mapAssets.ts';
import { createPaintedMaterial } from '../shared/paintedMaterial.ts';
import { createBuildingModel, createScaffold } from './buildingModels.ts';
import { type Footprint, getFootprint } from './placementRules.ts';

/** How far a building can go out of the chunk of its center, in tiles, and still find the height of the ground. */
const REACH = 1.75;
/** A building under construction rises in this many steps, because each one draws the shadows again. */
const CONSTRUCTION_STEPS = 60;

/** A building that the player selected, and the city it belongs to. */
export interface PlacedBuilding {
  building: Building;
  city: City;
}

/** What a mesh needs while its building is under construction. */
interface Construction {
  building: Building;
  scaffold: THREE.Mesh;
  /** Hides the part of the model that is not built yet. */
  cut: THREE.Plane;
  material: THREE.Material;
  height: number;
  milliseconds: number;
  step: number;
}

/** Draws the buildings of the cities. */
export class CityModels {
  readonly placedBuildings: PlacedBuilding[];
  private readonly types: Map<string, BuildingType>;
  private readonly geometries = new Map<string, THREE.BufferGeometry>();
  private readonly material: THREE.Material;
  private readonly assets: MapAssets;
  private readonly drawn = new Map<THREE.Mesh, PlacedBuilding>();
  private readonly constructions = new Map<THREE.Mesh, Construction>();

  constructor({ buildingTypes, cities }: CitiesSummary, assets: MapAssets) {
    this.types = new Map(buildingTypes.map((type) => [type.id, type]));
    this.assets = assets;
    this.material = createPaintedMaterial(assets.wallBrushes);
    this.placedBuildings = cities.flatMap((city) => city.buildings.map((building) => ({ building, city })));
    for (const { id, model } of buildingTypes) {
      const geometry = createBuildingModel(model);
      if (geometry) this.geometries.set(id, geometry);
      else console.error(`The model "${model}" of the building "${id}" does not exist`);
    }
  }

  /** The model of a type of building, or `undefined` if it does not exist and nothing is drawn. */
  getGeometry(typeId: string): THREE.BufferGeometry | undefined {
    return this.geometries.get(typeId);
  }

  /** Adds a building that was not there at the beginning. It still needs its mesh. */
  add(placed: PlacedBuilding): void {
    this.placedBuildings.push(placed);
  }

  /** Forgets a building. Returns its mesh, if it was drawn. */
  removeBuilding(buildingId: string): THREE.Mesh | undefined {
    const index = this.placedBuildings.findIndex(({ building }) => building.id === buildingId);
    if (index !== -1) this.placedBuildings.splice(index, 1);
    for (const [mesh, { building }] of this.drawn) {
      if (building.id !== buildingId) continue;
      this.remove(mesh);
      return mesh;
    }
    return undefined;
  }

  /** The tiles that the buildings of a city cover. */
  footprintsOf(cityId: string): Footprint[] {
    return this.placedBuildings.flatMap(({ building, city }) => {
      const type = city.id === cityId && this.types.get(building.type);
      return type ? getFootprint(type, building) : [];
    });
  }

  /** The point in the middle of a building, which decides the chunk it belongs to. */
  centerOf(building: Building): { x: number; y: number } | undefined {
    const type = this.types.get(building.type);
    if (!type) return undefined;
    const { x, y, width, height } = getFootprint(type, building);
    return { x: x + width / 2, y: y + height / 2 };
  }

  /** One mesh for each building whose center is in the chunk. */
  createMeshes(chunk: MapChunk, ground: GroundShape): THREE.Mesh[] {
    return this.placedBuildings.flatMap((placed) => {
      const center = this.centerOf(placed.building);
      if (!center) return [];
      const { x, y } = center;
      const isInChunk = x >= ground.left && y >= ground.top && x < ground.left + chunk.width && y < ground.top + chunk.height;
      return (isInChunk && this.createMesh(placed, chunk, ground)) || [];
    });
  }

  /** The mesh of a building whose center is in the chunk, or `undefined` if its type has no model. */
  createMesh(placed: PlacedBuilding, chunk: MapChunk, ground: GroundShape): THREE.Mesh | undefined {
    const { building } = placed;
    const type = this.types.get(building.type);
    const geometry = this.geometries.get(building.type);
    if (!type || !geometry) return undefined;

    const footprint = getFootprint(type, building);
    const mesh = new THREE.Mesh(geometry, this.material);
    mesh.position.set(
      footprint.x + footprint.width / 2,
      highestUnder(footprint, chunk, ground),
      footprint.y + footprint.height / 2,
    );
    mesh.rotation.y = modelRotation(building.turn);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.drawn.set(mesh, placed);
    if (building.finishesAt > Date.now()) this.startConstruction(mesh, building, type);
    return mesh;
  }

  /** Raises the buildings under construction. Returns whether any of them looks different. */
  update(): boolean {
    let changed = false;
    for (const [mesh, construction] of this.constructions) {
      const { building, cut, height, milliseconds } = construction;
      const progress = 1 - (building.finishesAt - Date.now()) / milliseconds;
      if (progress >= 1) {
        this.endConstruction(mesh);
        changed = true;
        continue;
      }
      const step = Math.max(0, Math.floor(progress * CONSTRUCTION_STEPS));
      if (step === construction.step) continue;
      construction.step = step;
      // The foundations are there from the beginning.
      cut.constant = mesh.position.y + 0.15 + (height * step) / CONSTRUCTION_STEPS;
      changed = true;
    }
    return changed;
  }

  /** Forgets a mesh that is no longer in the scene. */
  remove(mesh: THREE.Mesh): void {
    this.endConstruction(mesh);
    this.drawn.delete(mesh);
  }

  /** The first building that a line of sight meets, and how far it is. */
  findAlong(ray: THREE.Ray): (PlacedBuilding & { distance: number }) | undefined {
    const [hit] = new THREE.Raycaster(ray.origin, ray.direction).intersectObjects([...this.drawn.keys()], false);
    return hit && { ...this.drawn.get(hit.object as THREE.Mesh)!, distance: hit.distance };
  }

  dispose(): void {
    for (const mesh of [...this.constructions.keys()]) this.endConstruction(mesh);
    for (const geometry of this.geometries.values()) geometry.dispose();
    this.material.dispose();
  }

  private startConstruction(mesh: THREE.Mesh, building: Building, { size }: BuildingType): void {
    if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
    const height = mesh.geometry.boundingBox!.max.y;
    const scaffold = new THREE.Mesh(createScaffold(size.x, size.y, height), this.material);
    scaffold.castShadow = true;
    scaffold.receiveShadow = true;
    mesh.add(scaffold);

    const cut = new THREE.Plane(new THREE.Vector3(0, -1, 0));
    const material = createPaintedMaterial(this.assets.wallBrushes);
    material.clippingPlanes = [cut];
    material.clipShadows = true;
    // Without a roof, the inside of the walls can be seen.
    material.side = THREE.DoubleSide;
    mesh.material = material;
    const milliseconds = Math.max(1, building.buildSeconds * 1000);
    this.constructions.set(mesh, { building, scaffold, cut, material, height, milliseconds, step: -1 });
  }

  private endConstruction(mesh: THREE.Mesh): void {
    const construction = this.constructions.get(mesh);
    if (!construction) return;
    this.constructions.delete(mesh);
    mesh.remove(construction.scaffold);
    construction.scaffold.geometry.dispose();
    construction.material.dispose();
    mesh.material = this.material;
  }
}

/** The angle of a model around the vertical axis for a number of quarters of a turn, clockwise seen from above. */
export function modelRotation(turn: number): number {
  return (-turn * Math.PI) / 2;
}

/** The floor of a building is at the highest ground it covers. Its foundations hide the rest. */
function highestUnder(footprint: Footprint, chunk: MapChunk, ground: GroundShape): number {
  const { clamp } = THREE.MathUtils;
  let highest = -Infinity;
  for (let down = 0; down <= footprint.height; down += 0.5) {
    for (let right = 0; right <= footprint.width; right += 0.5) {
      const x = clamp(footprint.x + right, ground.left - REACH, ground.left + chunk.width + REACH);
      const y = clamp(footprint.y + down, ground.top - REACH, ground.top + chunk.height + REACH);
      highest = Math.max(highest, ground.heightAt(x, y));
    }
  }
  return highest;
}
