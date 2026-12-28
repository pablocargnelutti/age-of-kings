import * as THREE from 'three';
import type { BuildingRequest, BuildingType, SpotProblem } from '../../api/buildingApi.ts';
import type { CitiesSummary } from '../../api/cityApi.ts';
import type { HeightAt } from '../ground/groundPicker.ts';
import { SEA_LEVEL } from '../ground/GroundShape.ts';
import type { TileStore } from '../ground/TileStore.ts';
import type { MapAssets } from '../shared/mapAssets.ts';
import { createPaintedMaterial } from '../shared/paintedMaterial.ts';
import { type CityModels, modelRotation } from './CityModels.ts';
import { findSpotProblem, findWorkerLimit, type Footprint, getFootprint, spotAround, type Surroundings } from './placementRules.ts';

const GOOD = new THREE.Color('#7dff6a');
const BAD = new THREE.Color('#ff5a4a');
/** Pieces per tile of the patch that marks the ground, so that it follows the slopes. */
const PATCH_STEPS = 2;
/** How far from the middle of the screen, in tiles, a new building looks for a good place to appear. */
const SEARCH_REACH = 14;

/** A building that the player is about to build, and why it cannot be there, if so. */
export interface Placement extends BuildingRequest {
  problem: SpotProblem | undefined;
  /** How many people could work there, or `undefined` if it is not a place to work. */
  workerLimit: number | undefined;
}

/** The building that the player moves over the map before building it: green where it can stand, and red elsewhere. */
export class BuildingPlacer {
  readonly group = new THREE.Group();
  private readonly store: TileStore;
  private readonly world: CitiesSummary;
  private readonly playerId: string;
  private readonly models: CityModels;
  private readonly model: THREE.Mesh<THREE.BufferGeometry, THREE.MeshLambertMaterial>;
  private readonly patch: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private type: BuildingType | undefined;
  private current: Placement | undefined;

  constructor(store: TileStore, world: CitiesSummary, playerId: string, models: CityModels, assets: MapAssets) {
    this.store = store;
    this.world = world;
    this.playerId = playerId;
    this.models = models;

    const material = createPaintedMaterial(assets.wallBrushes);
    material.transparent = true;
    material.opacity = 0.85;
    this.model = new THREE.Mesh(new THREE.BufferGeometry(), material);
    // The patch is drawn over the ground, and the building over the patch.
    this.model.renderOrder = 2;
    this.patch = new THREE.Mesh(
      new THREE.BufferGeometry(),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.4, depthTest: false, toneMapped: false }),
    );
    this.patch.renderOrder = 1;
    this.group.add(this.patch, this.model);
    this.group.visible = false;
  }

  get placement(): Placement | undefined {
    return this.current;
  }

  /** Where the building is drawn in the scene. */
  get position(): THREE.Vector3 {
    return this.model.position;
  }

  /** Shows a building in the closest good place to a point, or right there if there is none. */
  start(type: BuildingType, x: number, y: number, heightAt: HeightAt): void {
    const geometry = this.models.getGeometry(type.id);
    if (!geometry) return;
    this.type = type;
    this.model.geometry = geometry;
    this.group.visible = true;
    const goodPlace = this.findGoodPlace(type, x, y) ?? { x, y };
    this.place(goodPlace.x, goodPlace.y, 0, heightAt);
  }

  stop(): void {
    this.type = undefined;
    this.current = undefined;
    this.group.visible = false;
  }

  /** Puts the middle of the building on a point of the map. */
  moveTo(x: number, y: number, heightAt: HeightAt): void {
    this.place(x, y, this.current?.turn ?? 0, heightAt);
  }

  /** Turns the building a quarter, clockwise seen from above. */
  turn(heightAt: HeightAt): void {
    if (!this.type || !this.current) return;
    const { x, y, width, height } = getFootprint(this.type, this.current);
    this.place(x + width / 2, y + height / 2, (this.current.turn + 1) % 4, heightAt);
  }

  /** Checks the place again and follows the ground, after either of them changed. */
  refresh(heightAt: HeightAt): void {
    if (!this.type || !this.current) return;
    const { x, y, width, height } = getFootprint(this.type, this.current);
    this.place(x + width / 2, y + height / 2, this.current.turn, heightAt);
  }

  dispose(): void {
    // The geometry of the model belongs to `CityModels`.
    this.model.material.dispose();
    this.patch.geometry.dispose();
    this.patch.material.dispose();
  }

  private place(x: number, y: number, turn: number, heightAt: HeightAt): void {
    if (!this.type) return;
    const spot = spotAround(this.type, x, y, turn);
    const problem = findSpotProblem(this.store, this.world.gapRules, this.type, spot, this.findSurroundings());
    const footprint = getFootprint(this.type, spot);
    const workerLimit = this.type.work && findWorkerLimit(this.store, this.type, footprint);
    this.current = { type: this.type.id, ...spot, problem, workerLimit };

    const floor = this.drawPatch(footprint, heightAt);
    this.model.position.set(footprint.x + footprint.width / 2, floor, footprint.y + footprint.height / 2);
    this.model.rotation.y = modelRotation(turn);
    const color = problem ? BAD : GOOD;
    this.model.material.color.copy(color).lerp(new THREE.Color('white'), 0.2);
    this.model.material.emissive.copy(color).multiplyScalar(0.18);
    this.patch.material.color.copy(color);
  }

  /** Returns the highest ground under the building. */
  private drawPatch({ x, y, width, height }: Footprint, heightAt: HeightAt): number {
    const columns = width * PATCH_STEPS;
    const rows = height * PATCH_STEPS;
    const positions: number[] = [];
    const indices: number[] = [];
    let highest = SEA_LEVEL;
    for (let row = 0; row <= rows; row++) {
      for (let column = 0; column <= columns; column++) {
        const pointX = x + column / PATCH_STEPS;
        const pointY = y + row / PATCH_STEPS;
        const ground = Math.max(heightAt(pointX, pointY) ?? SEA_LEVEL, SEA_LEVEL);
        highest = Math.max(highest, ground);
        positions.push(pointX, ground, pointY);
        if (row === rows || column === columns) continue;
        const corner = row * (columns + 1) + column;
        const below = corner + columns + 1;
        indices.push(corner, below, corner + 1, corner + 1, below, below + 1);
      }
    }
    this.patch.geometry.dispose();
    this.patch.geometry = new THREE.BufferGeometry();
    this.patch.geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    this.patch.geometry.setIndex(indices);
    return highest;
  }

  private findGoodPlace(type: BuildingType, x: number, y: number): { x: number; y: number } | undefined {
    const surroundings = this.findSurroundings();
    let best: { x: number; y: number } | undefined;
    let bestDistance = Infinity;
    let mostWorkers = 0;
    for (let down = -SEARCH_REACH; down <= SEARCH_REACH; down++) {
      for (let right = -SEARCH_REACH; right <= SEARCH_REACH; right++) {
        const distance = Math.hypot(right, down);
        const spot = spotAround(type, x + right, y + down, 0);
        // A place with room for more workers is better than a closer one.
        const workers = findWorkerLimit(this.store, type, getFootprint(type, spot));
        if (workers < mostWorkers || (workers === mostWorkers && distance >= bestDistance)) continue;
        if (findSpotProblem(this.store, this.world.gapRules, type, spot, surroundings)) continue;
        best = { x: x + right, y: y + down };
        bestDistance = distance;
        mostWorkers = workers;
      }
    }
    return best;
  }

  private findSurroundings(): Surroundings {
    const { x, y } = this.world.cities.find((city) => city.playerId === this.playerId)!;
    const nearby: Footprint[] = [];
    const others: Footprint[] = [];
    for (const { building, city } of this.models.placedBuildings) {
      const type = this.world.buildingTypes.find(({ id }) => id === building.type);
      if (!type) continue;
      const isNearby = city.playerId === this.playerId && type.maxDistanceFromCenter === undefined;
      (isNearby ? nearby : others).push(getFootprint(type, building));
    }
    return { cityCenter: { x, y }, nearby, others };
  }
}
