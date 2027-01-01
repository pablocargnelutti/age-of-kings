import * as THREE from 'three';
import type { Area } from './MapCamera.ts';

const SHADOW_SIZE = 2048;
const DISTANCE = 200;
/** Extra ground with shadows around the view, so they are not drawn again on every small move. */
const MARGIN = 1.2;

/** The light of a warm, low sun, which casts long shadows. It stays in its place when the view turns. */
export class Sun {
  /** From the map to the sun. */
  readonly direction = new THREE.Vector3(-0.8, 0.95, 0.5).normalize();
  readonly light = new THREE.DirectionalLight('#ffeccb', 3.35);

  private covered: Area | undefined;

  constructor() {
    this.light.castShadow = true;
    this.light.shadow.mapSize.set(SHADOW_SIZE, SHADOW_SIZE);
    this.light.shadow.normalBias = 0.12;
    this.light.shadow.camera.near = 1;
    this.light.shadow.camera.far = DISTANCE * 2;
  }

  /**
   * Casts shadows only around the part of the map in view, which makes them sharper.
   * Returns `false` when the shadows already there are still good.
   */
  follow(area: Area, sceneChanged: boolean): boolean {
    if (!sceneChanged && this.covers(area)) return false;

    const width = area.right - area.left;
    const height = area.bottom - area.top;
    this.covered = {
      left: area.left - width * (MARGIN - 1) * 0.5,
      right: area.right + width * (MARGIN - 1) * 0.5,
      top: area.top - height * (MARGIN - 1) * 0.5,
      bottom: area.bottom + height * (MARGIN - 1) * 0.5,
    };
    const radius = (Math.hypot(width, height) / 2) * MARGIN;
    const { camera } = this.light.shadow;
    camera.left = camera.bottom = -radius;
    camera.right = camera.top = radius;
    camera.updateProjectionMatrix();

    // Moves in whole texels of the shadow image, so the shadows do not flicker while the map moves.
    const texel = (radius * 2) / SHADOW_SIZE;
    const across = new THREE.Vector3(0, 1, 0).cross(this.direction).normalize();
    const up = this.direction.clone().cross(across);
    const center = new THREE.Vector3((area.left + area.right) / 2, 0, (area.top + area.bottom) / 2);
    for (const axis of [across, up]) {
      const position = center.dot(axis);
      center.addScaledVector(axis, Math.round(position / texel) * texel - position);
    }

    this.light.target.position.copy(center);
    this.light.position.copy(center).addScaledVector(this.direction, DISTANCE);
    return true;
  }

  dispose(): void {
    this.light.dispose();
  }

  private covers(area: Area): boolean {
    const { covered } = this;
    if (!covered) return false;
    // After zooming in, the shadows are drawn again because they can be sharper.
    const isMuchSmaller = area.right - area.left < (covered.right - covered.left) * 0.6;
    return (
      !isMuchSmaller &&
      area.left >= covered.left &&
      area.right <= covered.right &&
      area.top >= covered.top &&
      area.bottom <= covered.bottom
    );
  }
}
