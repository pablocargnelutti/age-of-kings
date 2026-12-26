import * as THREE from 'three';
import { MapControls } from 'three/addons/controls/MapControls.js';
import type { MapSummary } from '../api/mapApi.ts';
import { highestGround } from './GroundShape.ts';

/** Zoom limits, in screen pixels per tile. */
const MIN_ZOOM = 20;
const MAX_ZOOM = 90;
const INITIAL_ZOOM = 24;

/** Angle of a true isometric view: the three axes look equally long. */
const ISOMETRIC_TILT = Math.atan(Math.SQRT1_2);
const DISTANCE = 500;
const DIRECTION = new THREE.Vector3().setFromSphericalCoords(
  DISTANCE,
  Math.PI / 2 - ISOMETRIC_TILT,
  Math.PI / 4,
);

/** Direction from any point of the map to the camera. */
export const TO_CAMERA = DIRECTION.clone().normalize();

/** Area of the map in tiles. */
export interface Area {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** Isometric view of the map. Drag to move it, use the wheel or two fingers to zoom. */
export class MapCamera {
  readonly camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, DISTANCE * 2);
  private readonly controls: MapControls;
  private readonly map: MapSummary;

  constructor(map: MapSummary, element: HTMLElement, onMove: () => void) {
    this.map = map;
    this.controls = new MapControls(this.camera, element);
    this.controls.enableRotate = false;
    this.controls.touches.TWO = THREE.TOUCH.DOLLY_PAN;
    this.controls.zoomToCursor = true;
    this.controls.minZoom = MIN_ZOOM;
    this.controls.maxZoom = MAX_ZOOM;

    this.controls.target.set(map.width / 2, 0, map.height / 2);
    this.camera.position.copy(this.controls.target).add(DIRECTION);
    this.camera.zoom = INITIAL_ZOOM;
    this.controls.update();

    this.controls.addEventListener('change', () => {
      this.keepInsideMap();
      onMove();
    });
  }

  resize(width: number, height: number): void {
    this.camera.left = -width / 2;
    this.camera.right = width / 2;
    this.camera.top = height / 2;
    this.camera.bottom = -height / 2;
    this.camera.updateProjectionMatrix();
  }

  /** Moves the camera a bit further while it slows down after a drag. Call it on every frame. */
  update(): void {
    this.controls.update();
  }

  /** Whether any part of the screen shows what is around the map. */
  seesBeyondMap(): boolean {
    const { left, top, right, bottom } = this.areaBetween(0, 0);
    // The view is a rectangle turned 45 degrees, so its corners are the farthest points.
    return left < 0 || top < 0 || right > this.map.width || bottom > this.map.height;
  }

  /** Whether any of the objects can be on screen. */
  seesAny(objects: THREE.Mesh[]): boolean {
    this.camera.updateMatrixWorld();
    const view = new THREE.Frustum().setFromProjectionMatrix(
      new THREE.Matrix4().multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse),
    );
    return objects.some((object) => view.intersectsBox(new THREE.Box3().setFromObject(object)));
  }

  /** The tiles that can be on screen, counting mountains whose base is below the bottom of the screen. */
  visibleArea(): Area {
    return this.areaBetween(0, highestGround(this.map.maxElevation));
  }

  /** The part of the map on screen for any ground between two heights. */
  private areaBetween(lowest: number, highest: number): Area {
    this.camera.updateMatrixWorld();
    const forward = this.camera.getWorldDirection(new THREE.Vector3());
    const area: Area = { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity };

    for (const [screenX, screenY] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
      const corner = new THREE.Vector3(screenX, screenY, -1).unproject(this.camera);
      for (const elevation of [lowest, highest]) {
        const point = corner.clone().addScaledVector(forward, (elevation - corner.y) / forward.y);
        area.left = Math.min(area.left, point.x);
        area.right = Math.max(area.right, point.x);
        area.top = Math.min(area.top, point.z);
        area.bottom = Math.max(area.bottom, point.z);
      }
    }
    return area;
  }

  dispose(): void {
    this.controls.dispose();
  }

  private keepInsideMap(): void {
    const { target } = this.controls;
    target.x = THREE.MathUtils.clamp(target.x, 0, this.map.width);
    target.z = THREE.MathUtils.clamp(target.z, 0, this.map.height);
    this.camera.position.copy(target).add(DIRECTION);
  }
}
