import * as THREE from 'three';
import { fetchChunk, type MapSummary } from '../api/mapApi.ts';
import { MapCamera } from './MapCamera.ts';
import { ResourceModels } from './resourceMeshes.ts';
import { createTerrainMesh, disposeTerrainMesh } from './terrainMesh.ts';
import { chunkKey, TileStore } from './TileStore.ts';

const SEA_LEVEL = -0.12;
const SEA_SIZE = 4000;
const RETRY_DELAY_MS = 3000;

interface DrawnChunk {
  terrain: THREE.Mesh;
  resources: THREE.InstancedMesh[];
}

export interface MapSceneOptions {
  container: HTMLElement;
  map: MapSummary;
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
  private readonly sea: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private readonly drawnChunks = new Map<string, DrawnChunk>();
  private readonly requestedChunks = new Set<string>();
  private readonly resizeObserver: ResizeObserver;
  private readonly abortController = new AbortController();
  private readonly options: MapSceneOptions;
  private retryTimer: number | undefined;
  private viewChanged = true;
  private needsRender = true;

  constructor(options: MapSceneOptions) {
    this.options = options;
    const { container, map } = options;

    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    container.append(this.renderer.domElement);

    this.store = new TileStore(map);
    this.resourceModels = new ResourceModels(this.store);
    this.mapCamera = new MapCamera(map, this.renderer.domElement, () => this.handleViewChange());

    this.scene.background = new THREE.Color('#1d568c');
    this.scene.add(new THREE.HemisphereLight('#dcecff', '#8a7a5c', 1.55));
    const sun = new THREE.DirectionalLight('#fff0d2', 2.5);
    sun.position.set(-1, 1.35, -0.75);
    this.scene.add(sun);
    this.sea = createSea(map);
    this.scene.add(this.sea);

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(container);
    this.resize();
    this.renderer.setAnimationLoop(() => this.update());
  }

  dispose(): void {
    this.renderer.setAnimationLoop(null);
    this.abortController.abort();
    window.clearTimeout(this.retryTimer);
    this.resizeObserver.disconnect();
    this.mapCamera.dispose();
    for (const key of [...this.drawnChunks.keys()]) this.removeChunk(key);
    this.resourceModels.dispose();
    this.sea.geometry.dispose();
    this.sea.material.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }

  private update(): void {
    this.mapCamera.update();
    if (this.viewChanged) {
      this.viewChanged = false;
      this.updateChunks();
    }
    if (this.needsRender) {
      this.needsRender = false;
      this.renderer.render(this.scene, this.mapCamera.camera);
    }
  }

  private handleViewChange(): void {
    this.viewChanged = true;
    this.needsRender = true;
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

    const terrain = createTerrainMesh(this.store, chunk);
    const resources = this.resourceModels.createMeshes(chunk);
    this.scene.add(terrain, ...resources);
    this.drawnChunks.set(key, { terrain, resources });
    this.needsRender = true;
  }

  private removeChunk(key: string): void {
    const drawn = this.drawnChunks.get(key);
    if (!drawn) return;
    this.scene.remove(drawn.terrain, ...drawn.resources);
    disposeTerrainMesh(drawn.terrain);
    for (const mesh of drawn.resources) mesh.dispose();
    this.drawnChunks.delete(key);
    this.needsRender = true;
  }
}

function createSea(map: MapSummary) {
  const sea = new THREE.Mesh(
    new THREE.PlaneGeometry(map.width + SEA_SIZE, map.height + SEA_SIZE).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: '#2f7fb8', transparent: true, opacity: 0.78 }),
  );
  sea.position.set(map.width / 2, SEA_LEVEL, map.height / 2);
  return sea;
}
