import * as THREE from 'three';
import { GOLD, STRAW, WOOD } from '../buildings/buildingParts.ts';
import { ModelBuilder, shade } from '../shared/ModelBuilder.ts';
import { randomAt } from '../shared/random.ts';
import { addBlade, addGrip, addRod, type BladeRow, HANDLE, LEATHER, type Point, SHARP, STEEL } from './itemParts.ts';

/** The models that an item can use, by the name that `rules/items.json` gives them. They stand up and look to positive z. */
const MODELS: Record<string, () => THREE.BufferGeometry> = {
  axe: createAxe,
  sickle: createSickle,
  shovel: createShovel,
  pickaxe: createPickaxe,
  spear: createSpear,
  sword: createSword,
  bow: createBow,
  shield: createShield,
};

/** Returns `undefined` if there is no model with that name. */
export function createItemModel(name: string): THREE.BufferGeometry | undefined {
  return MODELS[name]?.();
}

/** A wooden crate, for the items without a model. */
export function createCrate(): THREE.BufferGeometry {
  const model = new ModelBuilder();
  model.at(0, 0, 0, () => {
    model.box(0, 0, 0, [1.5, 1.5], 1.4, '#b98146');
    for (const y of [0, 1.2]) model.box(0, y, 0, [1.66, 1.66], 0.22, WOOD);
    for (const x of [-1, 1]) for (const z of [-1, 1]) model.box(x * 0.74, 0, z * 0.74, [0.2, 0.2], 1.4, WOOD);
  }, 0.6);
  return model.build();
}

function createAxe(): THREE.BufferGeometry {
  const model = new ModelBuilder();
  addRod(model, 0, 3, 0.13, HANDLE, 0.11);
  addGrip(model, 0.15, 0.85, 0.15, 4);
  // The iron goes around the handle and opens towards its edge.
  model.box(0.02, 2.2, 0, [0.42, 0.36], 0.56, shade(STEEL, 0.72), [0.38, 0.32]);
  const rows: BladeRow[] = [
    { left: [-1.02, 1.62], right: [-0.86, 1.76] },
    { left: [-1.2, 1.95], right: [-0.18, 2.24] },
    { left: [-1.26, 2.42], right: [-0.18, 2.48] },
    { left: [-1.18, 2.86], right: [-0.18, 2.72] },
    { left: [-0.96, 3.2], right: [-0.82, 3.04] },
  ];
  addBlade(model, rows, { colors: [SHARP, shade(STEEL, 0.85)], depth: 0.17, ridge: 0.28 });
  return model.build();
}

function createSickle(): THREE.BufferGeometry {
  const model = new ModelBuilder();
  addRod(model, 0, 0.95, 0.15, HANDLE, 0.13);
  addGrip(model, 0.12, 0.7, 0.16, 4);
  addRod(model, 0.92, 1.1, 0.18, GOLD, 0.14);
  const STEPS = 14;
  const rows: BladeRow[] = [];
  for (let i = 0; i <= STEPS; i++) {
    const progress = i / STEPS;
    // Most of a circle, thinner and thinner towards its point.
    const angle = -Math.PI * 0.42 + progress * Math.PI * 1.28;
    const width = 0.36 * (1 - progress ** 2.2) + 0.01;
    const at = (radius: number): Point => [-0.25 + Math.cos(angle) * radius, 2.1 + Math.sin(angle) * radius];
    rows.push({ left: at(1.08 - width), right: at(1.08) });
  }
  addBlade(model, rows, { colors: [SHARP, shade(STEEL, 0.8)], depth: 0.1, ridge: 0.45 });
  return model.build();
}

function createShovel(): THREE.BufferGeometry {
  const model = new ModelBuilder();
  // The iron points down, as when digging.
  const rows: BladeRow[] = [
    { left: [-0.02, 0], right: [0.02, 0] },
    { left: [-0.34, 0.25], right: [0.34, 0.25] },
    { left: [-0.52, 0.62], right: [0.52, 0.62] },
    { left: [-0.54, 1.12], right: [0.54, 1.12] },
    { left: [-0.48, 1.24], right: [0.48, 1.24] },
  ];
  addBlade(model, rows, { colors: [shade(SHARP, 0.95), shade(STEEL, 0.85)], depth: 0.14 });
  model.box(0, 1.18, 0, [1.04, 0.16], 0.1, shade(STEEL, 0.75));
  addRod(model, 0.85, 1.55, 0.17, shade(STEEL, 0.8), 0.14);
  addRod(model, 1.5, 3.1, 0.11, HANDLE);
  model.box(0, 3.05, 0, [0.76, 0.22], 0.22, WOOD, [0.7, 0.2]);
  return model.build();
}

function createPickaxe(): THREE.BufferGeometry {
  const model = new ModelBuilder();
  addRod(model, 0, 3, 0.13, HANDLE, 0.12);
  addGrip(model, 0.15, 0.85, 0.15, 4);
  for (const side of [-1, 1]) {
    const STEPS = 6;
    const rows: BladeRow[] = [];
    for (let i = 0; i <= STEPS; i++) {
      const progress = i / STEPS;
      const x = side * (0.1 + 1.35 * progress);
      const y = 2.72 - 0.62 * progress ** 2;
      const half = 0.22 * (1 - progress) + 0.015;
      const above: Point = [x + side * half * 0.5, y + half];
      const below: Point = [x - side * half * 0.5, y - half];
      rows.push(side > 0 ? { left: above, right: below } : { left: below, right: above });
    }
    const [top, bottom] = [shade(SHARP, 0.97), shade(STEEL, 0.7)];
    addBlade(model, rows, { colors: side > 0 ? [top, bottom] : [bottom, top], depth: 0.16 });
  }
  model.box(0, 2.44, 0, [0.42, 0.42], 0.56, shade(STEEL, 0.75), [0.38, 0.38]);
  return model.build();
}

function createSpear(): THREE.BufferGeometry {
  const model = new ModelBuilder();
  addRod(model, 0.5, 3.3, 0.11, HANDLE, 0.1);
  addGrip(model, 1.45, 2.1, 0.13, 4);
  addRod(model, 3.1, 3.4, 0.17, GOLD, 0.13);
  // Two ribbons below the point.
  for (const [side, length] of [[-1, 0.62], [1, 0.48]] as const) {
    model.at(side * 0.08, 3.12, 0.06, () => model.box(0, -length, 0, [0.2, 0.05], length, '#c8453a', [0.1, 0.05]), 0, side * 0.35);
  }
  const rows: BladeRow[] = [
    { left: [-0.08, 3.34], right: [0.08, 3.34] },
    { left: [-0.36, 3.72], right: [0.36, 3.68] },
    { left: [-0.24, 4.15], right: [0.24, 4.1] },
    { left: [-0.01, 4.6], right: [0.01, 4.6] },
  ];
  addBlade(model, rows, { colors: [SHARP, shade(STEEL, 0.8)], depth: 0.14 });
  return model.build();
}

function createSword(): THREE.BufferGeometry {
  const model = new ModelBuilder();
  addRod(model, 0, 0.26, 0.15, GOLD, 0.2);
  addGrip(model, 0.26, 0.86, 0.11, 4);
  model.box(0, 0.84, 0, [1.05, 0.26], 0.2, GOLD, [1.18, 0.24]);
  model.box(0, 0.86, 0.12, [0.2, 0.08], 0.16, '#c8453a');
  const rows: BladeRow[] = [
    { left: [-0.24, 1.02], right: [0.24, 1.02] },
    { left: [-0.22, 2.2], right: [0.22, 2.2] },
    { left: [-0.25, 3], right: [0.25, 3] },
    { left: [-0.01, 3.55], right: [0.01, 3.55] },
  ];
  addBlade(model, rows, { colors: [SHARP, shade(STEEL, 0.8)], depth: 0.1 });
  return model.build();
}

function createBow(): THREE.BufferGeometry {
  const model = new ModelBuilder();
  const STEPS = 18;
  const curve = (progress: number): Point => {
    const up = progress * 2 - 1;
    // It bends to the left, and its ends turn back a little.
    return [-0.95 * (1 - up * up) + 0.22 * Math.max(0, Math.abs(up) - 0.8) * 5, up * 1.75];
  };
  const rows: BladeRow[] = [];
  for (let i = 0; i <= STEPS; i++) {
    const [x, y] = curve(i / STEPS);
    const half = 0.15 - 0.09 * Math.abs((i / STEPS) * 2 - 1);
    rows.push({ left: [x - half, y], right: [x + half, y] });
  }
  addBlade(model, rows, { colors: [shade(HANDLE, 1.15), shade(WOOD, 0.95)], depth: 0.13 });
  model.at(curve(0.5)[0], -0.36, 0, () => addGrip(model, 0, 0.72, 0.2, 5));
  const string = curve(0)[0];
  for (const y of [-1.72, 1.6]) model.box(string, y, 0, [0.24, 0.2], 0.12, GOLD);
  model.box(string, -1.7, 0, [0.045, 0.045], 3.4, '#f3e8d0');

  // An arrow ready to go to the left.
  model.at(string, 0.02, 0.2, () => {
    addRod(model, 0, 1.95, 0.05, STRAW);
    const point: BladeRow[] = [
      { left: [-0.17, 1.9], right: [0.17, 1.9] },
      { left: [-0.01, 2.35], right: [0.01, 2.35] },
    ];
    addBlade(model, point, { colors: [SHARP, shade(STEEL, 0.8)], depth: 0.07 });
    for (const side of [-1, 1]) {
      model.at(side * 0.1, 0.05, 0, () => model.box(0, 0, 0, [0.16, 0.04], 0.42, '#c8453a', [0.08, 0.04]), 0, side * 0.2);
    }
  }, 0, Math.PI / 2);
  return model.build();
}

function createShield(): THREE.BufferGeometry {
  const model = new ModelBuilder();
  const RADIUS = 1.4;
  const BOARDS = 7;
  const BOSS = 0.42;
  const point = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

  // Painted boards, by turns, and the plain wood behind.
  for (let i = 0; i < BOARDS; i++) {
    const left = RADIUS * (-1 + (2 * i) / BOARDS) + 0.015;
    const right = RADIUS * (-1 + (2 * (i + 1)) / BOARDS) - 0.015;
    const reach = (x: number) => Math.sqrt(Math.max(0, RADIUS ** 2 - x ** 2));
    const middle = (left + right) / 2;
    const color = shade(i % 2 === 0 ? '#c8453a' : '#f0dcb4', 0.92 + randomAt(i, 3, 91) * 0.16);
    for (const [from, to] of [[left, middle], [middle, right]] as const) {
      model.quad(
        [point(from, -reach(from), 0.1), point(to, -reach(to), 0.1), point(to, reach(to), 0.1), point(from, reach(from), 0.1)],
        shade(color, 0.8),
        shade(color, 1.1),
      );
      model.quad(
        [point(to, -reach(to), 0), point(from, -reach(from), 0), point(from, reach(from), 0), point(to, reach(to), 0)],
        shade(HANDLE, 0.8),
      );
    }
  }

  const SIDES = 28;
  const around = (side: number, radius: number, z: number) => {
    const angle = (2 * Math.PI * side) / SIDES;
    return point(Math.cos(angle) * radius, Math.sin(angle) * radius, z);
  };
  /** Rings of quads from one circle to the next one, from outside to inside. */
  const addRings = (circles: [radius: number, z: number][], color: THREE.ColorRepresentation) => {
    for (let ring = 0; ring + 1 < circles.length; ring++) {
      const [outer, inner] = [circles[ring]!, circles[ring + 1]!];
      for (let side = 0; side < SIDES; side++) {
        model.quad([around(side, ...outer), around(side + 1, ...outer), around(side + 1, ...inner), around(side, ...inner)], shade(color, 1));
      }
    }
  };
  addRings([[RADIUS - 0.08, -0.06], [RADIUS + 0.1, 0], [RADIUS + 0.08, 0.2], [RADIUS - 0.06, 0.26], [RADIUS - 0.16, 0.1]], shade(STEEL, 0.85));
  addRings([[BOSS + 0.16, 0.1], [BOSS + 0.14, 0.2], [BOSS, 0.22]], GOLD);
  addRings([[BOSS, 0.22], [BOSS * 0.85, 0.42], [BOSS * 0.5, 0.56], [0, 0.62]], STEEL);
  for (let i = 0; i < 8; i++) {
    const angle = (2 * Math.PI * (i + 0.5)) / 8;
    model.box(Math.cos(angle) * (RADIUS + 0.01), Math.sin(angle) * (RADIUS + 0.01) - 0.06, 0.25, [0.12, 0.1], 0.12, GOLD);
  }
  model.box(0, -0.4, -0.1, [0.2, 0.12], 0.8, LEATHER);
  return model.build();
}
