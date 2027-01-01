import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { randomAt } from '../shared/random.ts';

/** Collects quads with one color and one normal per corner. */
class ShapePainter {
  private readonly positions: number[] = [];
  private readonly normals: number[] = [];
  private readonly colors: number[] = [];
  private readonly uvs: number[] = [];

  /** Corners go around the quad, counterclockwise from outside. */
  addQuad(corners: Corner[]): void {
    const [a, b, c, d] = corners as [Corner, Corner, Corner, Corner];
    for (const { position, normal, color } of [a, b, c, a, c, d]) {
      this.positions.push(...position);
      this.normals.push(...normal);
      this.colors.push(color.r, color.g, color.b);
      // The strokes wrap around the trunk and go up with the height.
      const angle = Math.atan2(position.x, position.z);
      this.uvs.push(angle / Math.PI, position.y * 0.6 + Math.hypot(position.x, position.z) * 0.6);
    }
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

interface Corner {
  position: THREE.Vector3;
  normal: THREE.Vector3;
  color: THREE.Color;
}

const SCALLOPS = 7;

/** A fir: thick skirts of branches, light on the tips and dark below the next skirt. */
export function createFir(): THREE.BufferGeometry {
  const painter = new ShapePainter();
  const dark = new THREE.Color('#22534a');
  const middle = new THREE.Color('#417d48');
  const light = new THREE.Color('#94b058');
  const skirts = [
    { bottom: 0.3, top: 1.2, radius: 0.6 },
    { bottom: 0.78, top: 1.68, radius: 0.46 },
    { bottom: 1.24, top: 2.15, radius: 0.31 },
  ];

  skirts.forEach(({ bottom, top, radius }, layer) => {
    const points = SCALLOPS * 2;
    const createRing = (share: number, height: number, waviness: number, color: (tip: boolean) => THREE.Color) =>
      Array.from({ length: points }, (_, point): Corner => {
        const isTip = point % 2 === 0;
        const angle = ((point + layer * 0.7) / points) * Math.PI * 2;
        const wave = isTip ? 0.06 + randomAt(point, layer) * 0.12 : -0.2;
        const length = radius * share * (1 + wave * waviness);
        const position = new THREE.Vector3(
          Math.sin(angle) * length,
          height + (isTip ? -0.03 : 0.09) * waviness,
          Math.cos(angle) * length,
        );
        const normal = new THREE.Vector3(Math.sin(angle), 0.55, Math.cos(angle)).normalize();
        return { position, normal, color: color(isTip) };
      });
    const isLast = layer === skirts.length - 1;
    const rings = [
      createRing(1, bottom, 1, (isTip) => (isTip ? light.clone().lerp(middle, 0.3) : middle.clone().lerp(dark, 0.4))),
      createRing(0.6, bottom + (top - bottom) * 0.28, 0.4, () => middle),
      createRing(0.02, top, 0, () => (isLast ? light : dark)),
    ];
    for (let ring = 0; ring < rings.length - 1; ring++) {
      for (let point = 0; point < points; point++) {
        const next = (point + 1) % points;
        painter.addQuad([rings[ring]![point]!, rings[ring]![next]!, rings[ring + 1]![next]!, rings[ring + 1]![point]!]);
      }
    }
  });
  return merge([createTrunk(0.5, 0.13), painter.build()]);
}

const PUFF_SIDES = 7;
const PUFF_ROWS = 4;

/** A tree with a round top made of several puffs of leaves. */
export function createBroadleaf(): THREE.BufferGeometry {
  const painter = new ShapePainter();
  const top = new THREE.Vector3(0, 1.1, 0);
  addPuff(painter, new THREE.Vector3(0, 1.32, 0), 0.47, top, 0);
  for (let i = 0; i < 3; i++) {
    const angle = (i / 3) * Math.PI * 2 + 0.6;
    const center = new THREE.Vector3(Math.sin(angle) * 0.36, 0.98 + randomAt(i, 1) * 0.12, Math.cos(angle) * 0.36);
    addPuff(painter, center, 0.42, top, i + 1);
  }
  return merge([createTrunk(0.85, 0.16), painter.build()]);
}

function addPuff(painter: ShapePainter, center: THREE.Vector3, radius: number, treeTop: THREE.Vector3, seed: number): void {
  const dark = new THREE.Color('#2a5b48');
  const middle = new THREE.Color('#568a42');
  const light = new THREE.Color('#b0bf58');

  const createCorner = (side: number, row: number): Corner => {
    const isPole = row === 0 || row === PUFF_ROWS;
    const angle = ((side + (row % 2) * 0.5) / PUFF_SIDES) * Math.PI * 2;
    const tilt = (row / PUFF_ROWS - 0.5) * Math.PI;
    const length = radius * (0.9 + randomAt(isPole ? 0 : side % PUFF_SIDES, row, seed + 40) * 0.22);
    const fromCenter = new THREE.Vector3(
      Math.cos(tilt) * Math.sin(angle) * length,
      Math.sin(tilt) * length * 0.88,
      Math.cos(tilt) * Math.cos(angle) * length,
    );
    const position = center.clone().add(fromCenter);
    // The light goes around the whole tree, not only around each puff.
    const normal = fromCenter
      .clone()
      .normalize()
      .multiplyScalar(0.75)
      .add(position.clone().sub(treeTop).normalize().multiplyScalar(0.5))
      .normalize();
    const lift = (fromCenter.y / radius) * 0.65 + (center.y - treeTop.y) * 0.7 + 0.1;
    const color = middle.clone().lerp(lift < 0 ? dark : light, Math.min(1, Math.abs(lift) * 1.5));
    return { position, normal, color };
  };

  for (let row = 0; row < PUFF_ROWS; row++) {
    for (let side = 0; side < PUFF_SIDES; side++) {
      painter.addQuad([
        createCorner(side, row),
        createCorner(side + 1, row),
        createCorner(side + 1, row + 1),
        createCorner(side, row + 1),
      ]);
    }
  }
}

function createTrunk(height: number, radius: number): THREE.BufferGeometry {
  const trunk = new THREE.CylinderGeometry(radius * 0.55, radius, height, 5, 1, true).translate(0, height / 2, 0);
  const color = new THREE.Color('#a0693c');
  const vertices = trunk.getAttribute('position').count;
  const colors = Array.from({ length: vertices }, () => color.toArray()).flat();
  trunk.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  const plain = trunk.toNonIndexed();
  trunk.dispose();
  return plain;
}

function merge(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const merged = mergeGeometries(parts);
  for (const part of parts) part.dispose();
  return merged;
}

/** A big rock with two small ones, cut in flat faces. White, to be tinted by the material. */
export function createRocks(): THREE.BufferGeometry {
  const painter = new ShapePainter();
  const tones = ['#7d7890', '#b3abb0', '#f0e6da'].map((color) => new THREE.Color(color));
  const sides = 6;
  const rocks = [
    { x: 0, z: 0, radius: 0.42 },
    { x: 0.42, z: 0.2, radius: 0.26 },
    { x: -0.3, z: 0.34, radius: 0.2 },
  ];
  rocks.forEach(({ x, z, radius }, rock) => {
    const pointAt = (side: number, row: number) => {
      const angle = (side / sides) * Math.PI * 2 + rock;
      const tilt = -0.5 + ((Math.PI / 2 + 0.5) * row) / 3;
      const length = radius * (0.86 + randomAt(row === 3 ? 0 : side % sides, row, rock + 50) * 0.3);
      return new THREE.Vector3(
        x + Math.cos(tilt) * Math.sin(angle) * length,
        Math.sin(tilt) * length * 0.95 + radius * 0.25,
        z + Math.cos(tilt) * Math.cos(angle) * length,
      );
    };
    for (let row = 0; row < 3; row++) {
      for (let side = 0; side < sides; side++) {
        const points = [pointAt(side, row), pointAt(side + 1, row), pointAt(side + 1, row + 1), pointAt(side, row + 1)];
        const across = points[1]!.clone().sub(points[0]!);
        const normal = across.cross(points[3]!.clone().sub(points[0]!)).normalize();
        const colors = [row, row, Math.min(2, row + 1), Math.min(2, row + 1)];
        painter.addQuad(points.map((position, i) => ({ position, normal, color: tones[colors[i]!]! })));
      }
    }
  });
  return painter.build();
}
