import * as THREE from 'three';
import { MapControls } from 'three/addons/controls/MapControls.js';
import type { MapSummary } from '../../api/mapApi.ts';
import { highestGround } from '../ground/GroundShape.ts';

/** Zoom limits, in screen pixels per tile. */
const MIN_ZOOM = 20;
const MAX_ZOOM = 90;
const INITIAL_ZOOM = 24;

/** Angle of a true isometric view: the three axes look equally long. */
const ISOMETRIC_TILT = Math.atan(Math.SQRT1_2);
const DISTANCE = 500;
/** How much shorter the ground looks from the bottom to the top of the screen than across it. */
export const FORESHORTENING = Math.sin(ISOMETRIC_TILT);

/** Direction of the camera around the map. At first it looks from the bottom right corner. */
const INITIAL_ANGLE = Math.PI / 4;
/** Each turn stops with a corner of the map at the top, so tiles always look like diamonds. */
const TURN = Math.PI / 2;
/** Seconds that a turn takes. */
const TURN_TIME = 0.35;

/** Area of the map in tiles. */
export interface Area {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** What the screen shows, as a rectangle on flat ground. Everything is in tiles. */
export interface View {
  /** Center of the screen. */
  x: number;
  y: number;
  /** Direction of the camera around the map, in radians. */
  angle: number;
  /** Size of the ground across the screen, and from its bottom to its top. */
  width: number;
  depth: number;
}

/** Isometric view of the map. Drag to move it, use the wheel or two fingers to zoom, and `turn` to turn it. */
export class MapCamera {
  readonly camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, DISTANCE * 2);
  /** Direction from any point of the map to the camera. It changes when the view turns. */
  readonly toCamera = new THREE.Vector3();
  private readonly controls: MapControls;
  private readonly map: MapSummary;
  private readonly onMove: () => void;
  private angle = INITIAL_ANGLE;
  private turning: { from: number; to: number; start: number | undefined } | undefined;

  constructor(map: MapSummary, element: HTMLElement, start: { x: number; y: number }, onMove: () => void) {
    this.map = map;
    this.onMove = onMove;
    this.controls = new MapControls(this.camera, element);
    this.controls.enableRotate = false;
    this.controls.touches.TWO = THREE.TOUCH.DOLLY_PAN;
    this.controls.zoomToCursor = true;
    this.controls.minZoom = MIN_ZOOM;
    this.controls.maxZoom = MAX_ZOOM;

    this.controls.target.set(start.x, 0, start.y);
    this.placeCamera();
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

  /** Moves the camera while it turns. Call it on every frame. */
  update(seconds: number): void {
    if (this.turning) {
      this.turning.start ??= seconds;
      const { from, to, start } = this.turning;
      const progress = Math.min(1, (seconds - start) / TURN_TIME);
      this.angle = THREE.MathUtils.lerp(from, to, THREE.MathUtils.smoothstep(progress, 0, 1));
      if (progress === 1) this.turning = undefined;
      this.placeCamera();
    }
    this.controls.update();
  }

  /** Turns the view a quarter: 1 turns the map clockwise on the screen, and -1 the other way. */
  turn(direction: 1 | -1): void {
    const to = (this.turning?.to ?? this.angle) + direction * TURN;
    this.turning = { from: this.angle, to, start: undefined };
    this.onMove();
  }

  /** Puts a point of the map in the center of the screen. */
  moveTo(x: number, y: number): void {
    this.controls.target.set(x, 0, y);
    this.keepInsideMap();
    this.controls.update();
  }

  view(): View {
    const { target } = this.controls;
    const { right, top, zoom } = this.camera;
    return {
      x: target.x,
      y: target.z,
      angle: this.angle,
      width: (right * 2) / zoom,
      depth: (top * 2) / zoom / FORESHORTENING,
    };
  }

  /** The line of sight through a point of the screen, in pixels from its top left corner. */
  rayThrough(screenX: number, screenY: number): THREE.Ray {
    const { right, top } = this.camera;
    this.camera.updateMatrixWorld();
    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(new THREE.Vector2(screenX / right - 1, 1 - screenY / top), this.camera);
    return raycaster.ray;
  }

  /** Where a point of the scene is on the screen, in pixels from its top left corner. */
  screenPosition(point: THREE.Vector3): { x: number; y: number } {
    const { right, top } = this.camera;
    this.camera.updateMatrixWorld();
    const { x, y } = point.clone().project(this.camera);
    return { x: (x + 1) * right, y: (1 - y) * top };
  }

  /** Whether any part of the screen shows what is around the map. */
  seesBeyondMap(): boolean {
    const { left, top, right, bottom } = this.areaFrom(this.angle, 0);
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

  /**
   * The tiles that can be on screen, counting mountains whose base is below the bottom of the screen.
   * During a turn it covers both ends of it, so the ground of the new view starts to load at once.
   */
  visibleArea(): Area {
    const highest = highestGround(this.map.maxElevation);
    if (!this.turning) return this.areaFrom(this.angle, highest);
    const before = this.areaFrom(this.turning.from, highest);
    const after = this.areaFrom(this.turning.to, highest);
    return {
      left: Math.min(before.left, after.left),
      top: Math.min(before.top, after.top),
      right: Math.max(before.right, after.right),
      bottom: Math.max(before.bottom, after.bottom),
    };
  }

  /** The part of the map on screen from one direction, for any ground between 0 and a height. */
  private areaFrom(angle: number, highest: number): Area {
    const { x, y, width, depth } = this.view();
    const sin = Math.sin(angle);
    const cos = Math.cos(angle);
    // High ground is seen in the place of the flat ground that is this far behind it.
    const hidden = highest / Math.tan(ISOMETRIC_TILT);
    const area: Area = { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity };
    for (const across of [-width / 2, width / 2]) {
      for (const towardsCamera of [-depth / 2, depth / 2 + hidden]) {
        const cornerX = x + across * cos + towardsCamera * sin;
        const cornerY = y - across * sin + towardsCamera * cos;
        area.left = Math.min(area.left, cornerX);
        area.right = Math.max(area.right, cornerX);
        area.top = Math.min(area.top, cornerY);
        area.bottom = Math.max(area.bottom, cornerY);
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
    this.placeCamera();
  }

  private placeCamera(): void {
    this.toCamera.setFromSphericalCoords(1, Math.PI / 2 - ISOMETRIC_TILT, this.angle);
    this.camera.position.copy(this.controls.target).addScaledVector(this.toCamera, DISTANCE);
  }
}
