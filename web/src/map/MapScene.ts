import * as THREE from 'three';
import type { Building, BuildingType } from '../api/buildingApi.ts';
import type { CitiesSummary } from '../api/cityApi.ts';
import {
  fetchChunk,
  type MapOverview,
  type MapSummary,
  type Passability,
  type Terrain,
} from '../api/mapApi.ts';
import { BuildingPlacer, type Placement } from './buildings/BuildingPlacer.ts';
import { CityLabels } from './buildings/CityLabels.ts';
import { CityModels, type PlacedBuilding } from './buildings/CityModels.ts';
import { createPavingTexels, findPavedTiles, type TileSet } from './buildings/paving.ts';
import { GroundCalculator } from './ground/GroundCalculator.ts';
import { findGround } from './ground/groundPicker.ts';
import { GroundShape, highestGround, isBlocked } from './ground/GroundShape.ts';
import type { GroundAnswer } from './ground/groundWorkerMessages.ts';
import { createGround, type Ground } from './ground/terrainMesh.ts';
import { chunkKey, TileStore } from './ground/TileStore.ts';
import { Water } from './ground/Water.ts';
import { ResourceModels } from './nature/ResourceModels.ts';
import type { MapAssets } from './shared/mapAssets.ts';
import { FrameCounter } from './view/FrameCounter.ts';
import { MapCamera } from './view/MapCamera.ts';
import { Minimap } from './view/Minimap.ts';
import { Sun } from './view/Sun.ts';
import { TapListener } from './view/TapListener.ts';
import { TileMarker } from './view/TileMarker.ts';

const RETRY_DELAY_MS = 3000;
/** Part of each side of the screen, in pixels, where a new building would be hard to see. */
const EDGE = 120;
/** Seconds between two frames when only the water moves. */
const CALM_FRAME_TIME = 1 / 30;
/** Longest time, in seconds, that new ground waits for its shadows while more ground arrives. */
const SHADOW_DELAY = 0.25;

interface DrawnChunk {
  shape: GroundShape;
  ground: Ground;
  /** Dry chunks have none. */
  water: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial> | undefined;
  resources: THREE.InstancedMesh[];
  buildings: THREE.Mesh[];
}

/** A tile that the player selected. */
export interface Tile {
  x: number;
  y: number;
  terrain: Terrain;
  passability: Passability;
}

export type Selection = { tile: Tile } | { building: PlacedBuilding };

export interface MapSceneOptions {
  container: HTMLElement;
  /** Where the minimap is drawn. Its size on the page decides the size of the minimap. */
  minimap: HTMLCanvasElement;
  map: MapSummary;
  overview: MapOverview;
  world: CitiesSummary;
  /** Id of the player who is looking. */
  playerId: string;
  assets: MapAssets;
  /** Called with `false` when a piece of the map cannot be loaded, and with `true` when it works again. */
  onConnectionChange: (connected: boolean) => void;
  /** Called when the player taps a building, or a tile that can be crossed. The other tiles do not answer. */
  onSelect: (selection: Selection) => void;
  /** Called when the building that the player is placing moves, and with `undefined` when there is no longer one. */
  onPlacementChange: (placement: Placement | undefined) => void;
  /** Called when the player clicks with the mouse on a good place for the building. */
  onPlacementConfirm: (placement: Placement) => void;
}

/**
 * Draws the map in 3D inside `container`. It asks the server only for the chunks around the
 * view, and removes from the scene the ones that are left behind.
 */
export class MapScene {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly mapCamera: MapCamera;
  private readonly minimap: Minimap;
  private readonly tapListener: TapListener;
  private readonly tileMarker = new TileMarker();
  private readonly store: TileStore;
  private readonly groundCalculator: GroundCalculator;
  private readonly resourceModels: ResourceModels;
  private readonly cityModels: CityModels;
  /** The stone path of each city, by the id of the city. */
  private readonly pavedTiles = new Map<string, TileSet>();
  private readonly cityLabels: CityLabels;
  private readonly placer: BuildingPlacer;
  private readonly sun = new Sun();
  private readonly water: Water;
  private readonly drawnChunks = new Map<string, DrawnChunk>();
  private readonly requestedChunks = new Set<string>();
  private readonly frameCounter: FrameCounter | undefined;
  private readonly resizeObserver: ResizeObserver;
  private readonly abortController = new AbortController();
  private readonly options: MapSceneOptions;
  private retryTimer: number | undefined;
  private readonly chunksInView = new Set<string>();
  /** The camera moved, or a chunk arrived from the server. */
  private viewChanged = true;
  private markerChanged = false;
  /** Where the mouse is, in pixels, if it moved since the last frame while a building is being placed. */
  private mouse: { x: number; y: number } | undefined;
  /** The ground changed and the shadows do not show it yet. */
  private shadowsAreOld = true;
  private lastShadows = 0;
  private lastFrame = 0;
  private waterInView = true;

  constructor(options: MapSceneOptions) {
    this.options = options;
    const { container, map, overview, world, playerId, assets } = options;

    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.localClippingEnabled = true;
    container.append(this.renderer.domElement);

    this.store = new TileStore(map);
    this.groundCalculator = new GroundCalculator(map, assets.relief);
    this.resourceModels = new ResourceModels(this.store, assets);
    this.cityModels = new CityModels(world, assets);
    for (const { id } of world.cities) this.updatePavedTiles(id);
    this.cityLabels = new CityLabels(container, world.cities, playerId);
    this.placer = new BuildingPlacer(this.store, world, playerId, this.cityModels, assets);
    const start = this.ownCity() ?? { x: map.width / 2, y: map.height / 2 };
    this.mapCamera = new MapCamera(map, this.renderer.domElement, start, () => this.handleViewChange());
    this.minimap = new Minimap(options.minimap, map, overview, world.cities, playerId, (x, y) =>
      this.mapCamera.moveTo(x, y),
    );
    this.tapListener = new TapListener(this.renderer.domElement, (x, y, isMouse) => {
      if (this.placer.placement) this.placeAt(x, y, isMouse);
      else this.selectAt(x, y);
    });
    this.renderer.domElement.addEventListener('pointermove', (event) => this.handlePointerMove(event), {
      signal: this.abortController.signal,
    });

    this.water = new Water(map);
    this.scene.add(new THREE.HemisphereLight('#b4c6ff', '#b89a86', 2.1));
    this.scene.add(this.sun.light, this.sun.light.target, this.water.openSea, this.tileMarker.mesh, this.placer.group);

    if (FrameCounter.isWanted()) this.frameCounter = new FrameCounter(container);
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(container);
    this.resize();
    this.renderer.setAnimationLoop((milliseconds) => this.update(milliseconds / 1000));
  }

  dispose(): void {
    this.renderer.setAnimationLoop(null);
    this.abortController.abort();
    window.clearTimeout(this.retryTimer);
    this.resizeObserver.disconnect();
    this.tapListener.dispose();
    this.minimap.dispose();
    this.mapCamera.dispose();
    this.tileMarker.dispose();
    for (const key of [...this.drawnChunks.keys()]) this.removeChunk(key);
    this.groundCalculator.dispose();
    this.resourceModels.dispose();
    this.placer.dispose();
    this.cityModels.dispose();
    this.cityLabels.dispose();
    this.water.dispose();
    this.frameCounter?.dispose();
    this.sun.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }

  /** Turns the view a quarter: 1 turns the map clockwise on the screen, and -1 the other way. */
  turn(direction: 1 | -1): void {
    this.mapCamera.turn(direction);
  }

  /** Puts the city of the player in the center of the screen, if they have one. */
  goToOwnCity(): void {
    const city = this.ownCity();
    if (city) this.mapCamera.moveTo(city.x, city.y);
  }

  clearSelection(): void {
    this.tileMarker.hide();
    this.markerChanged = true;
  }

  /** Shows a building that the player can move over the map. */
  startPlacing(type: BuildingType): void {
    this.clearSelection();
    const { x, y } = this.mapCamera.view();
    this.placer.start(type, x, y, this.heightAt);
    this.showPlacement();
    this.handlePlacementChange();
  }

  /** Moves the view to the building that is being placed, if it appeared near the edge of the screen or out of it. */
  private showPlacement(): void {
    const { clientWidth, clientHeight } = this.options.container;
    const { position } = this.placer;
    const { x, y } = this.mapCamera.screenPosition(position);
    const isInView = x > EDGE && x < clientWidth - EDGE && y > EDGE && y < clientHeight - EDGE;
    if (this.placer.placement && !isInView) this.mapCamera.moveTo(position.x, position.z);
  }

  /** Turns the building that is being placed. */
  turnPlacement(): void {
    this.placer.turn(this.heightAt);
    this.handlePlacementChange();
  }

  stopPlacing(): void {
    this.placer.stop();
    this.mouse = undefined;
    this.handlePlacementChange();
  }

  /** Draws a new building in the city of the player. */
  addBuilding(building: Building): PlacedBuilding | undefined {
    const city = this.ownCity();
    const center = this.cityModels.centerOf(building);
    if (!city || !center) return undefined;
    const placed = { building, city };
    this.cityModels.add(placed);

    const { chunkSize } = this.store.map;
    const chunkX = Math.floor(center.x / chunkSize);
    const chunkY = Math.floor(center.y / chunkSize);
    const drawn = this.drawnChunks.get(chunkKey(chunkX, chunkY));
    const mesh = drawn && this.cityModels.createMesh(placed, this.store.get(chunkX, chunkY)!, drawn.shape);
    if (mesh) {
      drawn.buildings.push(mesh);
      this.scene.add(mesh);
      this.shadowsAreOld = true;
    }
    this.repave(city.id);
    return placed;
  }

  /** Takes a building of the player off the map. */
  removeBuilding(buildingId: string): void {
    const mesh = this.cityModels.removeBuilding(buildingId);
    if (mesh) {
      this.scene.remove(mesh);
      for (const drawn of this.drawnChunks.values()) {
        drawn.buildings = drawn.buildings.filter((other) => other !== mesh);
      }
      this.shadowsAreOld = true;
    }
    const city = this.ownCity();
    if (city) this.repave(city.id);
  }

  /** Lays the stone path of a city again, after its buildings changed. */
  private repave(cityId: string): void {
    this.updatePavedTiles(cityId);
    for (const drawn of this.drawnChunks.values()) this.pave(drawn.ground);
    this.markerChanged = true;
  }

  private updatePavedTiles(cityId: string): void {
    const { maxGapBetweenBuildings } = this.options.world.gapRules;
    this.pavedTiles.set(cityId, findPavedTiles(this.cityModels.footprintsOf(cityId), maxGapBetweenBuildings));
  }

  private pave(ground: Ground): void {
    const [left, top, width, height] = ground.area.toArray() as [number, number, number, number];
    const cities = [...this.pavedTiles.values()];
    ground.pave(
      createPavingTexels(
        { left, top, width, height },
        (x, y) => cities.some((tiles) => tiles.has(x, y)) && canBePaved(this.store, x, y),
      ),
    );
  }

  /** Draws a frame only if something changed since the last one. */
  private update(seconds: number): void {
    this.mapCamera.update(seconds);
    this.followMouse();
    const { viewChanged, markerChanged } = this;
    this.markerChanged = false;
    if (viewChanged) {
      this.viewChanged = false;
      this.updateChunks();
      this.minimap.draw(this.mapCamera.view());
    }
    const groundChanged = this.drawNextChunk();
    if (viewChanged || groundChanged) {
      this.waterInView = this.isWaterInView();
      this.cityLabels.update(this.mapCamera, this.heightAt);
    }
    if (groundChanged && this.placer.placement) {
      this.placer.refresh(this.heightAt);
      this.handlePlacementChange();
    }
    if (this.cityModels.update()) this.shadowsAreOld = true;

    const shadowsChanged = this.updateShadows(seconds);
    const waterMoves = this.waterInView && seconds - this.lastFrame > CALM_FRAME_TIME * 0.9;
    const draw = viewChanged || groundChanged || shadowsChanged || markerChanged || waterMoves;
    this.frameCounter?.update(seconds, draw, viewChanged);
    if (!draw) return;

    this.lastFrame = seconds;
    this.water.update(seconds);
    this.renderer.render(this.scene, this.mapCamera.camera);
  }

  private updateShadows(seconds: number): boolean {
    // Several chunks tend to arrive together, and drawing the shadows once is enough for all.
    const groundIsReady = !this.groundCalculator.isBusy || seconds - this.lastShadows > SHADOW_DELAY;
    const redraw = this.shadowsAreOld && groundIsReady;
    if (!this.sun.follow(this.mapCamera.visibleArea(), redraw)) return false;
    this.shadowsAreOld = false;
    this.lastShadows = seconds;
    this.renderer.shadowMap.needsUpdate = true;
    return true;
  }

  private isWaterInView(): boolean {
    if (this.mapCamera.seesBeyondMap()) return true;
    const waters = [...this.drawnChunks.values()].flatMap(({ water }) => water ?? []);
    return this.mapCamera.seesAny(waters);
  }

  private ownCity() {
    const { world, playerId } = this.options;
    return world.cities.find((city) => city.playerId === playerId);
  }

  private handleViewChange(): void {
    this.viewChanged = true;
  }

  private handlePlacementChange(): void {
    this.markerChanged = true;
    this.options.onPlacementChange(this.placer.placement);
  }

  private handlePointerMove({ pointerType, clientX, clientY }: PointerEvent): void {
    // A finger that moves is dragging the map.
    if (pointerType !== 'mouse' || !this.placer.placement) return;
    const { left, top } = this.renderer.domElement.getBoundingClientRect();
    this.mouse = { x: clientX - left, y: clientY - top };
  }

  /** Takes the building to the mouse, once per frame at most. */
  private followMouse(): void {
    if (!this.mouse) return;
    const { x, y } = this.mouse;
    this.mouse = undefined;
    this.placeAt(x, y, false);
  }

  private placeAt(screenX: number, screenY: number, confirm: boolean): void {
    const before = this.placer.placement;
    const point = this.findGroundAt(this.mapCamera.rayThrough(screenX, screenY));
    if (!before || !point) return;
    this.placer.moveTo(point.x, point.z, this.heightAt);
    const placement = this.placer.placement!;
    if (placement.x !== before.x || placement.y !== before.y) this.handlePlacementChange();
    if (confirm && !placement.problem) this.options.onPlacementConfirm(placement);
  }

  private findGroundAt(ray: THREE.Ray): THREE.Vector3 | undefined {
    return findGround(ray, highestGround(this.store.map.maxElevation), this.heightAt);
  }

  private selectAt(screenX: number, screenY: number): void {
    const ray = this.mapCamera.rayThrough(screenX, screenY);
    const point = this.findGroundAt(ray);
    const building = this.cityModels.findAlong(ray);
    if (building && (!point || building.distance < ray.origin.distanceTo(point))) {
      this.clearSelection();
      this.options.onSelect({ building });
      return;
    }
    if (!point) return;

    const x = Math.floor(point.x);
    const y = Math.floor(point.z);
    if (isBlocked(this.store, x, y)) return;

    const { terrains, passabilities } = this.store.map;
    this.tileMarker.show(x, y, this.heightAt);
    this.markerChanged = true;
    this.options.onSelect({
      tile: {
        x,
        y,
        terrain: terrains[this.store.terrainAt(x, y)]!,
        passability: passabilities[this.store.passabilityAt(x, y)]!,
      },
    });
  }

  /** Height of the ground at any point of the map, if it is drawn. */
  private readonly heightAt = (x: number, y: number): number | undefined => {
    const { chunkSize } = this.store.map;
    const key = chunkKey(Math.floor(x / chunkSize), Math.floor(y / chunkSize));
    return this.drawnChunks.get(key)?.shape.heightAt(x, y);
  };

  private resize(): void {
    const { clientWidth, clientHeight } = this.options.container;
    if (clientWidth === 0 || clientHeight === 0) return;
    this.renderer.setSize(clientWidth, clientHeight);
    this.mapCamera.resize(clientWidth, clientHeight);
    this.minimap.resize();
    this.handleViewChange();
  }

  /** Requests and draws the chunks in view, and removes the rest from the scene. */
  private updateChunks(): void {
    const { chunkSize } = this.store.map;
    const area = this.mapCamera.visibleArea();
    const left = Math.floor(area.left / chunkSize);
    const right = Math.floor(area.right / chunkSize);
    const top = Math.floor(area.top / chunkSize);
    const bottom = Math.floor(area.bottom / chunkSize);

    // One more on each side, because a chunk is drawn only when its neighbors are loaded.
    for (let chunkY = top - 1; chunkY <= bottom + 1; chunkY++) {
      for (let chunkX = left - 1; chunkX <= right + 1; chunkX++) {
        if (this.store.isInsideMap(chunkX, chunkY)) void this.requestChunk(chunkX, chunkY);
      }
    }

    this.chunksInView.clear();
    for (let chunkY = top; chunkY <= bottom; chunkY++) {
      for (let chunkX = left; chunkX <= right; chunkX++) {
        if (!this.store.isInsideMap(chunkX, chunkY)) continue;
        const key = chunkKey(chunkX, chunkY);
        this.chunksInView.add(key);
        if (!this.drawnChunks.has(key) && this.store.canDraw(chunkX, chunkY)) {
          this.groundCalculator.request(chunkX, chunkY);
        }
      }
    }
    for (const key of [...this.drawnChunks.keys()]) {
      if (!this.chunksInView.has(key)) this.removeChunk(key);
    }
  }

  private async requestChunk(chunkX: number, chunkY: number): Promise<void> {
    const key = chunkKey(chunkX, chunkY);
    if (this.requestedChunks.has(key)) return;
    this.requestedChunks.add(key);

    const { signal } = this.abortController;
    try {
      const chunk = await fetchChunk(chunkX, chunkY, signal);
      if (signal.aborted) return;
      this.store.add(chunk);
      this.groundCalculator.add(chunk);
      this.options.onConnectionChange(true);
      this.viewChanged = true;
    } catch (error) {
      if (signal.aborted) return;
      console.error(error);
      this.options.onConnectionChange(false);
      window.setTimeout(() => this.requestedChunks.delete(key), RETRY_DELAY_MS);
      window.clearTimeout(this.retryTimer);
      this.retryTimer = window.setTimeout(() => {
        this.viewChanged = true;
      }, RETRY_DELAY_MS);
    }
  }

  /** Adds at most one chunk to the scene, to share the work between frames. */
  private drawNextChunk(): boolean {
    let answer = this.groundCalculator.take();
    // The camera may have moved away while the ground was being calculated.
    while (answer && !this.chunksInView.has(chunkKey(answer.chunkX, answer.chunkY))) {
      answer = this.groundCalculator.take();
    }
    if (!answer) return false;
    this.drawChunk(answer);
    return true;
  }

  private drawChunk({ chunkX, chunkY, data }: GroundAnswer): void {
    const chunk = this.store.get(chunkX, chunkY)!;
    const ground = createGround(this.options.assets, data, chunk, this.sun.direction);
    this.pave(ground);
    const water = data.wetArea && this.water.createMesh(ground, data.wetArea);
    const shape = new GroundShape(data.shape);
    const resources = this.resourceModels.createMeshes(chunk, shape);
    const buildings = this.cityModels.createMeshes(chunk, shape);
    this.scene.add(ground.mesh, ...resources, ...buildings);
    if (water) this.scene.add(water);
    this.drawnChunks.set(chunkKey(chunkX, chunkY), { shape, ground, water, resources, buildings });
    this.shadowsAreOld = true;
  }

  private removeChunk(key: string): void {
    const drawn = this.drawnChunks.get(key);
    if (!drawn) return;
    this.scene.remove(drawn.ground.mesh, ...drawn.resources, ...drawn.buildings);
    if (drawn.water) this.scene.remove(drawn.water);
    drawn.ground.dispose();
    drawn.water?.material.dispose();
    for (const mesh of drawn.resources) mesh.dispose();
    for (const mesh of drawn.buildings) this.cityModels.remove(mesh);
    this.drawnChunks.delete(key);
    this.shadowsAreOld = true;
  }
}

/** The path goes around trees, rocks and water. */
function canBePaved(store: TileStore, x: number, y: number): boolean {
  if (!store.isInside(x, y)) return false;
  const { passabilities, resources } = store.map;
  const { land, ship } = passabilities[store.passabilityAt(x, y)]!;
  return land && !ship && resources[store.resourceAt(x, y)]!.id === 'none';
}
