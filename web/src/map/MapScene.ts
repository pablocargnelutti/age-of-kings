import * as THREE from 'three';
import { fetchChunk, type MapSummary } from '../api/mapApi.ts';
import { GroundShape } from './GroundShape.ts';
import type { MapAssets } from './mapAssets.ts';
import { MapCamera, TO_CAMERA } from './MapCamera.ts';
import { ResourceModels } from './resourceMeshes.ts';
import { Sun } from './Sun.ts';
import { createGround, type Ground } from './terrainMesh.ts';
import { chunkKey, TileStore } from './TileStore.ts';
import { Water } from './Water.ts';

const RETRY_DELAY_MS = 3000;

interface DrawnChunk {
  ground: Ground;
  water: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  resources: THREE.InstancedMesh[];
}

export interface MapSceneOptions {
  container: HTMLElement;
  map: MapSummary;
  assets: MapAssets;
  /** Called with `false` when a piece of the map cannot be loaded, and with `true` when it works again. */
  onConnectionChange: (connected: boolean) => void;
}

/**
 * Draws the map in 3D inside `container`. It asks the server only for the chunks around the
 * view, and removes from the scene the ones that are left behind.
 */
export class MapScene {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly mapCamera: MapCamera;
  private readonly store: TileStore;
  private readonly resourceModels: ResourceModels;
  private readonly sun = new Sun();
  private readonly water: Water;
  private readonly drawnChunks = new Map<string, DrawnChunk>();
  private readonly requestedChunks = new Set<string>();
  private readonly resizeObserver: ResizeObserver;
  private readonly abortController = new AbortController();
  private readonly options: MapSceneOptions;
  private retryTimer: number | undefined;
  private viewChanged = true;
  private chunksChanged = true;

  constructor(options: MapSceneOptions) {
    this.options = options;
    const { container, map, assets } = options;

    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.autoUpdate = false;
    container.append(this.renderer.domElement);

    this.store = new TileStore(map);
    this.resourceModels = new ResourceModels(this.store, assets);
    this.mapCamera = new MapCamera(map, this.renderer.domElement, () => this.handleViewChange());

    this.water = new Water({
      map,
      waterNormal: assets.waterNormal,
      toSun: this.sun.direction,
      toCamera: TO_CAMERA,
    });
    this.scene.add(new THREE.HemisphereLight('#b9d3f5', '#6b6048', 1.5));
    this.scene.add(this.sun.light, this.sun.light.target, this.water.openSea);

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
    this.mapCamera.dispose();
    for (const key of [...this.drawnChunks.keys()]) this.removeChunk(key);
    this.resourceModels.dispose();
    this.water.dispose();
    this.sun.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }

  private update(seconds: number): void {
    this.mapCamera.update();
    if (this.viewChanged) {
      this.viewChanged = false;
      this.updateChunks();
      if (this.sun.follow(this.mapCamera.visibleArea(), this.chunksChanged)) {
        this.renderer.shadowMap.needsUpdate = true;
      }
      this.chunksChanged = false;
    }
    this.water.update(seconds);
    this.renderer.render(this.scene, this.mapCamera.camera);
  }

  private handleViewChange(): void {
    this.viewChanged = true;
  }

  private resize(): void {
    const { clientWidth, clientHeight } = this.options.container;
    if (clientWidth === 0 || clientHeight === 0) return;
    this.renderer.setSize(clientWidth, clientHeight);
    this.mapCamera.resize(clientWidth, clientHeight);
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

    const chunksInView = new Set<string>();
    for (let chunkY = top; chunkY <= bottom; chunkY++) {
      for (let chunkX = left; chunkX <= right; chunkX++) {
        if (!this.store.isInsideMap(chunkX, chunkY)) continue;
        chunksInView.add(chunkKey(chunkX, chunkY));
        this.drawChunk(chunkX, chunkY);
      }
    }
    for (const key of [...this.drawnChunks.keys()]) {
      if (!chunksInView.has(key)) this.removeChunk(key);
    }
  }

  private async requestChunk(chunkX: number, chunkY: number): Promise<void> {
    const key = chunkKey(chunkX, chunkY);
    if (this.requestedChunks.has(key)) return;
    this.requestedChunks.add(key);

    const { signal } = this.abortController;
    try {
      this.store.add(await fetchChunk(chunkX, chunkY, signal));
      if (signal.aborted) return;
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

  private drawChunk(chunkX: number, chunkY: number): void {
    const key = chunkKey(chunkX, chunkY);
    const chunk = this.store.get(chunkX, chunkY);
    if (!chunk || this.drawnChunks.has(key) || !this.store.canDraw(chunkX, chunkY)) return;

    const { assets } = this.options;
    const shape = new GroundShape(this.store, assets.relief, chunk);
    const ground = createGround(this.store, assets, chunk, shape);
    const water = this.water.createMesh(ground);
    const resources = this.resourceModels.createMeshes(chunk, shape);
    this.scene.add(ground.mesh, water, ...resources);
    this.drawnChunks.set(key, { ground, water, resources });
    this.chunksChanged = true;
  }

  private removeChunk(key: string): void {
    const drawn = this.drawnChunks.get(key);
    if (!drawn) return;
    this.scene.remove(drawn.ground.mesh, drawn.water, ...drawn.resources);
    drawn.ground.dispose();
    drawn.water.material.dispose();
    for (const mesh of drawn.resources) mesh.dispose();
    this.drawnChunks.delete(key);
    this.chunksChanged = true;
  }
}
