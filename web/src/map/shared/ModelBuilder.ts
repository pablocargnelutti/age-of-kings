import * as THREE from 'three';
import { randomAt } from './random.ts';

/** Collects flat quads with one color per corner, and places groups of them. */
export class ModelBuilder {
  private readonly positions: number[] = [];
  private readonly normals: number[] = [];
  private readonly colors: number[] = [];
  private readonly uvs: number[] = [];
  private placement = new THREE.Matrix4();

  /** Whatever `build` adds is moved, and then turned around the vertical axis and tilted sideways. */
  at(x: number, y: number, z: number, build: () => void, turn = 0, tilt = 0): void {
    const before = this.placement;
    const rotation = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0, turn, tilt));
    this.placement = before.clone().multiply(new THREE.Matrix4().makeTranslation(x, y, z)).multiply(rotation);
    build();
    this.placement = before;
  }

  /** Corners go around the quad, counterclockwise from outside. The first two are the ones below. */
  quad(corners: [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3], below: THREE.Color, above = below): void {
    const [a, b, c, d] = corners.map((corner) => corner.clone().applyMatrix4(this.placement)) as typeof corners;
    const normal = b.clone().sub(a).cross(d.clone().sub(a)).normalize();
    const width = a.distanceTo(b) * 0.5;
    const height = a.distanceTo(d) * 0.5;
    // Each quad shows another part of the brush strokes.
    const shift = randomAt(this.positions.length, 1, 70);
    const points = [
      { position: a, color: below, u: 0, v: 0 },
      { position: b, color: below, u: width, v: 0 },
      { position: c, color: above, u: width, v: height },
      { position: d, color: above, u: 0, v: height },
    ] as const;
    for (const index of [0, 1, 2, 0, 2, 3] as const) {
      const { position, color, u, v } = points[index];
      this.positions.push(...position);
      this.normals.push(...normal);
      this.colors.push(color.r, color.g, color.b);
      this.uvs.push(u + shift, v + shift);
    }
  }

  /** A box centered on (x, z) that can be narrower at the top. It is darker at the bottom. */
  box(x: number, y: number, z: number, bottom: [number, number], height: number, color: THREE.ColorRepresentation, top = bottom): void {
    const corner = (right: number, front: number, up: 0 | 1) => {
      const [width, depth] = up ? top : bottom;
      return new THREE.Vector3(x + (right * width) / 2, y + up * height, z + (front * depth) / 2);
    };
    const below = shade(color, 0.75);
    const above = shade(color, 1.06);
    const sides = [[-1, 1, 1, 1], [1, 1, 1, -1], [1, -1, -1, -1], [-1, -1, -1, 1]] as const;
    for (const [x0, z0, x1, z1] of sides) {
      this.quad([corner(x0, z0, 0), corner(x1, z1, 0), corner(x1, z1, 1), corner(x0, z0, 1)], below, above);
    }
    this.quad([corner(-1, 1, 1), corner(1, 1, 1), corner(1, -1, 1), corner(-1, -1, 1)], shade(color, 1.15));
  }

  build(): THREE.BufferGeometry {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(this.normals, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(this.uvs, 2));
    return geometry;
  }
}

export function shade(color: THREE.ColorRepresentation, light: number): THREE.Color {
  return new THREE.Color(color).multiplyScalar(light);
}
