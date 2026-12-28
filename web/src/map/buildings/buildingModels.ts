import type * as THREE from 'three';
import { ModelBuilder, shade } from '../shared/ModelBuilder.ts';
import { randomAt } from '../shared/random.ts';
import {
  addDoor,
  addGableRoof,
  addPointedRoof,
  addWindow,
  BLUE_TILES,
  GOLD,
  PLASTER,
  STONE,
  STRAW,
  WOOD,
} from './buildingParts.ts';

/** How far the foundations go down, in tiles, so that a building on a slope never floats. */
const FOUNDATION_DEPTH = 1.5;

const EARTH = '#8a5a3a';
const IRON = '#4a4c58';
const HAY = '#e8bd55';
const BARK = '#7a4b2c';
const CUT_WOOD = '#ecc58c';
const MOSS_TILES = '#6f9150';

/** The models that `rules/buildings.json` can use, by the name it gives them in "model". They look to positive z. */
const MODELS: Record<string, () => THREE.BufferGeometry> = {
  townCenter: createTownCenter,
  house: createHouse,
  workshop: createWorkshop,
  farm: createFarm,
  lumberCamp: createLumberCamp,
  watchtower: createWatchtower,
};

/** Returns `undefined` if there is no model with that name. */
export function createBuildingModel(name: string): THREE.BufferGeometry | undefined {
  return MODELS[name]?.();
}

/** The wooden frame around a building under construction. */
export function createScaffold(width: number, depth: number, height: number): THREE.BufferGeometry {
  const model = new ModelBuilder();
  const LEVEL = 0.85;
  const levels = Math.max(1, Math.round(height / LEVEL));
  const top = levels * LEVEL;
  for (const [length, distance, turn] of [
    [width, depth, 0],
    [depth, width, Math.PI / 2],
    [width, depth, Math.PI],
    [depth, width, -Math.PI / 2],
  ] as const) {
    model.at(0, 0, 0, () => {
      const front = distance / 2 - 0.08;
      const reach = length / 2 - 0.08;
      const posts = Math.max(1, Math.round(length / 1.4));
      for (let i = 0; i < posts; i++) {
        const x = -reach + (2 * reach * i) / posts;
        model.box(x, -FOUNDATION_DEPTH, front, [0.1, 0.1], FOUNDATION_DEPTH + top + 0.2, WOOD, [0.08, 0.08]);
      }
      for (let level = 1; level <= levels; level++) {
        const y = level * LEVEL - 0.1;
        model.box(0, y, front, [reach * 2, 0.07], 0.07, '#a5713f');
        // Boards to walk on, a little uneven.
        if (level < levels) model.box(0, y + 0.07, front - 0.12, [reach * 1.9, 0.26], 0.05, '#c99a5e');
      }
      // A beam across each side keeps it straight.
      const slope = Math.atan2(LEVEL, reach * 2);
      model.at(0, LEVEL / 2 - 0.06, front + 0.05, () => {
        model.box(0, 0, 0, [Math.hypot(LEVEL, reach * 2) * 0.96, 0.05], 0.07, '#a5713f');
      }, 0, slope);
    }, turn);
  }
  return model.build();
}

/** A great hall with a bell tower, on 4 x 4 tiles. Its door looks to positive z. */
function createTownCenter(): THREE.BufferGeometry {
  const model = new ModelBuilder();
  model.box(0, -FOUNDATION_DEPTH, 0, [3.9, 3.9], FOUNDATION_DEPTH + 0.16, '#a99b8c', [3.75, 3.75]);
  model.box(0, 0.16, 0, [3.5, 3.5], 0.14, STONE, [3.4, 3.4]);

  model.at(0.3, 0.3, -0.35, () => addHall(model));
  model.at(-1.05, 0.3, 0.95, () => addTower(model));

  // Steps up to the door, and a banner on each side.
  model.box(0.5, 0, 1.62, [1.3, 0.5], 0.24, STONE, [1.24, 0.46]);
  model.box(0.5, 0, 1.8, [1.5, 0.36], 0.12, STONE, [1.44, 0.32]);
  for (const x of [-0.25, 1.4]) {
    model.at(x, 0.3, 1.4, () => {
      model.box(0, 0, 0, [0.1, 0.1], 1.5, WOOD, [0.07, 0.07]);
      model.box(0, 1.5, 0, [0.16, 0.16], 0.12, GOLD, [0.04, 0.04]);
      model.box(0.22, 0.75, 0, [0.4, 0.04], 0.68, '#c8453a');
      model.box(0.22, 1.02, 0, [0.18, 0.06], 0.18, GOLD);
    });
  }
  return model.build();
}

function addHall(model: ModelBuilder): void {
  const width = 2.5;
  const depth = 2.1;
  const lower = 0.75;
  const height = 1.55;
  model.box(0, 0, 0, [width, depth], lower, STONE, [width * 0.97, depth * 0.97]);
  model.box(0, lower, 0, [width * 0.98, depth * 0.98], height - lower, PLASTER, [width * 1.02, depth * 1.02]);

  // Timber frame.
  for (const side of [-1, 1]) {
    for (const x of [-1, -0.34, 0.34, 1]) {
      model.box((x * width) / 2, 0.02, (side * depth) / 2, [0.17, 0.17], height, WOOD, [0.15, 0.15]);
    }
    for (const y of [lower, height - 0.12]) {
      model.box(0, y, side * (depth / 2 + 0.02), [width + 0.16, 0.12], 0.13, WOOD);
      model.box(side * (width / 2 + 0.02), y, 0, [0.12, depth + 0.16], 0.13, WOOD);
    }
  }

  for (const x of [-0.84, 0.84]) model.at(x, 1.13, depth / 2 + 0.02, () => addWindow(model));
  model.at(0.2, 0, depth / 2 + 0.02, () => addDoor(model));
  model.at(0, 0, 0, () => {
    for (const x of [-0.84, 0, 0.84]) model.at(x, 1.13, depth / 2 + 0.02, () => addWindow(model));
  }, Math.PI);
  for (const turn of [Math.PI / 2, -Math.PI / 2]) {
    model.at(0, 0, 0, () => {
      for (const x of [-0.5, 0.5]) model.at(x, 1.13, width / 2 + 0.02, () => addWindow(model));
    }, turn);
  }

  model.at(0, height, 0, () => addGableRoof(model, width * 1.02, depth * 1.02, 1.45));
  model.box(0.75, height + 0.5, -0.45, [0.36, 0.36], 1.15, STONE, [0.28, 0.28]);
  model.box(0.75, height + 1.65, -0.45, [0.36, 0.36], 0.12, '#ddcfba', [0.4, 0.4]);
}

function addTower(model: ModelBuilder): void {
  const height = 2.75;
  model.box(0, 0, 0, [1.22, 1.22], height, STONE, [1, 1]);
  // Corner stones.
  for (const x of [-1, 1]) {
    for (const z of [-1, 1]) {
      for (let i = 0; i < 7; i++) {
        const y = i * 0.38;
        const reach = 0.61 - (y / height) * 0.11 - 0.09;
        const size = i % 2 ? 0.26 : 0.34;
        model.box(x * reach, y, z * reach, [size, size], 0.34, shade('#ddd0bb', 0.88 + randomAt(i, x, z + 80) * 0.24));
      }
    }
  }
  for (let side = 0; side < 4; side++) {
    model.at(0, 0, 0, () => {
      model.at(0, 1.2, 0.58, () => addWindow(model));
      // The opening of the bell.
      model.box(0, 2.02, 0.5, [0.5, 0.06], 0.52, '#3a2a30');
      model.box(0, 2.1, 0.53, [0.22, 0.05], 0.26, GOLD, [0.12, 0.05]);
      model.box(0, 1.94, 0.55, [0.66, 0.14], 0.09, WOOD);
      model.box(0, 2.54, 0.55, [0.66, 0.14], 0.09, WOOD);
    }, (side * Math.PI) / 2);
  }
  model.box(0, height - 0.05, 0, [1.2, 1.2], 0.13, WOOD, [1.28, 1.28]);
  model.at(0, height + 0.06, 0, () => addPointedRoof(model, 1.5, 1.6));
}

/** A cottage on 2 x 2 tiles. */
function createHouse(): THREE.BufferGeometry {
  const model = new ModelBuilder();
  addFoundation(model, 1.9, 1.9);
  model.at(0, 0.1, -0.08, () => {
    addTimberWalls(model, 1.3, 1.1, 0.3, 1.24);
    model.at(0.28, 0, 0.57, () => addDoor(model));
    model.at(-0.36, 0.68, 0.57, () => addWindow(model));
    for (const turn of [Math.PI / 2, -Math.PI / 2]) {
      model.at(0, 0, 0, () => model.at(0, 0.68, 0.67, () => addWindow(model)), turn);
    }
    model.at(0, 0, 0, () => model.at(0, 0.68, 0.57, () => addWindow(model)), Math.PI);
    model.at(0, 1.28, 0, () => addGableRoof(model, 1.32, 1.12, 1));
    model.box(-0.38, 1.5, -0.26, [0.26, 0.26], 0.95, STONE, [0.21, 0.21]);
    model.box(-0.38, 2.45, -0.26, [0.28, 0.28], 0.09, '#ddcfba', [0.3, 0.3]);
  });
  model.box(0.28, 0, 0.78, [0.8, 0.3], 0.13, STONE, [0.74, 0.28]);
  model.at(-0.72, 0.1, 0.72, () => addBarrel(model));
  return model.build();
}

/** A smithy with its forge under a side roof, on 3 x 3 tiles. */
function createWorkshop(): THREE.BufferGeometry {
  const model = new ModelBuilder();
  addFoundation(model, 2.9, 2.9);
  model.at(-0.5, 0.1, -0.35, () => {
    addTimberWalls(model, 1.6, 1.7, 0.85, 1.3);
    model.at(0.1, 0, 0.87, () => addDoor(model));
    model.at(-0.52, 0.8, 0.87, () => addWindow(model));
    model.at(0, 0, 0, () => {
      for (const x of [-0.45, 0.45]) model.at(x, 0.8, 0.82, () => addWindow(model));
    }, -Math.PI / 2);
    model.at(0, 0, 0, () => {
      for (const x of [-0.45, 0.45]) model.at(x, 0.8, 0.87, () => addWindow(model));
    }, Math.PI);
    model.at(0, 1.36, 0, () => addGableRoof(model, 1.62, 1.72, 1.15, BLUE_TILES));
  });

  // The forge, with its chimney and the fire inside.
  model.box(0.82, 0.1, -0.85, [0.85, 0.75], 0.75, STONE, [0.8, 0.7]);
  model.box(0.82, 0.85, -0.85, [0.8, 0.7], 0.6, STONE, [0.42, 0.42]);
  model.box(0.82, 1.45, -0.85, [0.42, 0.42], 1.35, STONE, [0.34, 0.34]);
  model.box(0.82, 2.8, -0.85, [0.44, 0.44], 0.12, '#ddcfba', [0.48, 0.48]);
  model.box(0.82, 0.3, -0.48, [0.5, 0.06], 0.42, '#3a2a30');
  model.box(0.82, 0.3, -0.45, [0.4, 0.06], 0.24, '#ff9a35', [0.2, 0.06]);

  // Its roof of boards, on two posts.
  for (const z of [-0.4, 0.62]) model.box(1.28, 0.1, z, [0.13, 0.13], 1.05, WOOD, [0.11, 0.11]);
  model.at(0.88, 1.27, 0.1, () => {
    for (let i = 0; i < 5; i++) {
      model.box(0, 0, -0.5 + i * 0.27, [1.12, 0.25], 0.08, shade('#a5713f', 0.85 + randomAt(i, 1, 90) * 0.35));
    }
  }, 0, -0.22);

  // An anvil on a log, and the work in progress.
  model.box(0.85, 0.1, 0.25, [0.3, 0.3], 0.26, WOOD);
  model.box(0.85, 0.36, 0.25, [0.18, 0.16], 0.12, IRON);
  model.box(0.85, 0.48, 0.25, [0.46, 0.2], 0.12, IRON, [0.52, 0.2]);
  model.at(0.15, 0.1, 1.12, () => addCrate(model));
  model.at(1.05, 0.1, 1.05, () => addBarrel(model));
  model.at(-0.85, 0.1, 1.1, () => {
    for (const [x, y] of [[-0.24, 0], [0, 0], [0.24, 0], [-0.12, 0.2], [0.12, 0.2]] as const) {
      model.box(x, y, 0, [0.2, 0.62], 0.2, shade('#a5713f', 0.8 + randomAt(x * 100, y * 10, 91) * 0.4), [0.16, 0.6]);
    }
  });
  return model.build();
}

/** A barn next to its fields, on 4 x 4 tiles. */
function createFarm(): THREE.BufferGeometry {
  const model = new ModelBuilder();
  model.box(0, -FOUNDATION_DEPTH, 0, [3.9, 3.9], FOUNDATION_DEPTH + 0.08, '#a98a55', [3.85, 3.85]);

  model.at(-0.85, 0.08, -0.85, () => {
    model.box(0, 0, 0, [1.85, 1.75], 0.14, STONE, [1.8, 1.7]);
    model.at(0, 0.1, 0, () => {
      addTimberWalls(model, 1.55, 1.4, 0.3, 1.15, '#b5623c');
      // A gate of two leaves, with a cross on each one.
      for (const side of [-1, 1]) {
        model.box(side * 0.24, 0, 0.73, [0.45, 0.07], 0.86, '#8f4a2a');
        for (const y of [0.04, 0.72]) model.box(side * 0.24, y, 0.77, [0.45, 0.04], 0.09, PLASTER);
        model.at(side * 0.24, 0.42, 0.77, () => model.box(0, 0, 0, [0.68, 0.04], 0.07, PLASTER), 0, side * 0.92);
      }
      model.at(0, 0, 0, () => model.at(0, 0.7, 0.79, () => addWindow(model)), -Math.PI / 2);
      model.at(0, 1.15, 0, () => addGableRoof(model, 1.57, 1.42, 1.2, STRAW));
    });
  });

  // Wheat in front, and vegetables on the side.
  model.box(0, 0.08, 1.12, [3.4, 1.25], 0.08, EARTH, [3.3, 1.15]);
  for (let row = 0; row < 4; row++) {
    for (let i = 0; i < 13; i++) {
      const chance = randomAt(i, row, 92);
      const height = 0.36 + chance * 0.16;
      model.box(-1.5 + i * 0.25, 0.14, 0.7 + row * 0.28, [0.1, 0.1], height, shade('#c9a03c', 0.85 + chance * 0.3), [0.2, 0.17]);
    }
  }
  model.box(1.12, 0.08, -0.72, [1.3, 2.05], 0.08, EARTH, [1.2, 1.95]);
  for (let row = 0; row < 4; row++) {
    for (let i = 0; i < 6; i++) {
      const chance = randomAt(i, row, 93);
      const size = 0.2 + chance * 0.07;
      model.box(0.68 + row * 0.3, 0.14, -1.55 + i * 0.33, [size, size], 0.18, shade('#5fa344', 0.85 + chance * 0.35), [size * 0.5, size * 0.5]);
    }
  }

  // The fence leaves a way in next to the barn.
  for (const [length, turn] of [[3.7, 0], [3.7, Math.PI / 2], [3.7, Math.PI]] as const) {
    model.at(0, 0.08, 0, () => model.at(0, 0, 1.86, () => addFence(model, length)), turn);
  }
  model.box(-1.5, 0.08, 0.26, [0.5, 0.36], 0.34, HAY, [0.46, 0.33]);
  model.box(-1.02, 0.08, 0.28, [0.4, 0.34], 0.3, shade(HAY, 0.92), [0.37, 0.31]);
  return model.build();
}

/** An open shed next to its piles of logs, on 3 x 3 tiles. */
function createLumberCamp(): THREE.BufferGeometry {
  const model = new ModelBuilder();
  model.box(0, -FOUNDATION_DEPTH, 0, [2.9, 2.9], FOUNDATION_DEPTH + 0.08, '#a07a4c', [2.8, 2.8]);

  // The shed: boards behind and on the sides, and open in front.
  model.at(-0.45, 0.08, -0.62, () => {
    const width = 1.7;
    const depth = 1.25;
    const height = 1.25;
    for (const x of [-1, 0, 1]) {
      for (const z of [-1, 1]) {
        if (x === 0 && z === 1) continue;
        model.box((x * width) / 2, 0, (z * depth) / 2, [0.17, 0.17], height, WOOD, [0.14, 0.14]);
      }
    }
    for (let i = 0; i < 4; i++) {
      const y = 0.06 + i * 0.27;
      model.box(0, y, -depth / 2, [width, 0.08], 0.24, shade('#a5713f', 0.85 + randomAt(i, 0, 97) * 0.35));
      if (i > 1) continue;
      for (const side of [-1, 1]) {
        const color = shade('#a5713f', 0.85 + randomAt(i, side, 98) * 0.35);
        model.box((side * width) / 2, y, 0, [0.08, depth], 0.24, color);
      }
    }
    model.box(0, height - 0.12, depth / 2, [width + 0.2, 0.12], 0.13, WOOD);
    model.at(0, height, 0, () => addGableRoof(model, width, depth, 0.95, MOSS_TILES));
    // Boards already cut, under the roof.
    for (let i = 0; i < 5; i++) {
      model.box(-0.3, i * 0.11, -0.12, [0.9 - (i % 2) * 0.08, 0.6], 0.09, shade('#dcae6e', 0.9 + randomAt(i, 1, 99) * 0.2));
    }
  });

  // Two piles of logs, with their ends to the front.
  model.at(0.95, 0.08, -0.5, () => addLogs(model, 1.7, 3));
  model.at(0.72, 0.08, 0.95, () => addLogs(model, 0.8, 2), Math.PI / 2);

  // A stump with an axe in it.
  model.at(-0.75, 0.08, 0.85, () => {
    model.box(0, 0, 0, [0.48, 0.48], 0.32, BARK, [0.4, 0.4]);
    model.box(0, 0.32, 0, [0.36, 0.36], 0.03, CUT_WOOD);
    model.at(0.02, 0.36, 0, () => {
      model.box(0, 0, 0, [0.07, 0.07], 0.62, '#c99a5e');
      model.box(-0.09, 0, 0, [0.28, 0.09], 0.2, IRON, [0.2, 0.09]);
    }, 0.5, -0.45);
  });
  return model.build();
}

/** Logs along the z axis, with one less in each row than in the one below. */
function addLogs(model: ModelBuilder, length: number, rows: number): void {
  const SIZE = 0.3;
  for (let row = 0; row < rows; row++) {
    for (let i = 0; i < rows - row; i++) {
      const x = (i - (rows - row - 1) / 2) * SIZE * 1.04;
      const chance = randomAt(i, row, 100);
      const reach = length * (0.92 + chance * 0.08);
      model.at(x, row * SIZE * 0.86, (chance - 0.5) * 0.12, () => {
        // Two boxes make each log rounder: one is wide and the other one is tall.
        model.box(0, SIZE * 0.2, 0, [SIZE, reach], SIZE * 0.6, shade(BARK, 0.85 + chance * 0.35));
        model.box(0, 0, 0, [SIZE * 0.64, reach], SIZE, shade(BARK, 0.85 + chance * 0.35));
        model.box(0, SIZE * 0.2, 0, [SIZE * 0.66, reach + 0.03], SIZE * 0.6, CUT_WOOD);
      });
    }
  }
}

/** A stone tower with a covered platform, on 2 x 2 tiles. */
function createWatchtower(): THREE.BufferGeometry {
  const model = new ModelBuilder();
  const height = 3;
  addFoundation(model, 1.9, 1.9);
  model.box(0, 0.1, 0, [1.5, 1.5], 0.35, '#b3a591', [1.36, 1.36]);
  model.box(0, 0.45, 0, [1.3, 1.3], height - 0.45, STONE, [1.02, 1.02]);

  for (const x of [-1, 1]) {
    for (const z of [-1, 1]) {
      for (let i = 0; i < 7; i++) {
        const y = 0.45 + i * 0.36;
        const reach = 0.65 - ((y - 0.45) / (height - 0.45)) * 0.14 - 0.1;
        const size = i % 2 ? 0.24 : 0.32;
        model.box(x * reach, y, z * reach, [size, size], 0.32, shade('#ddd0bb', 0.88 + randomAt(i, x, z + 94) * 0.24));
      }
    }
  }
  model.at(0, 0.1, 0.68, () => addDoor(model));
  for (let side = 0; side < 4; side++) {
    model.at(0, 0, 0, () => {
      // Arrow slits, higher on each side.
      model.box(0, 1.45 + side * 0.15, 0.56, [0.13, 0.12], 0.42, '#3a2a30');
      // Beams under the platform, its parapet, and the posts of the roof.
      for (const x of [-0.4, 0.4]) model.box(x, height - 0.2, 0.62, [0.14, 0.3], 0.2, WOOD);
      for (const x of [-0.6, 0, 0.6]) {
        model.box(x, height + 0.12, 0.72, [0.32, 0.12], 0.4, shade('#a5713f', 0.9 + randomAt(x * 10, side, 95) * 0.25));
      }
      model.box(0, height + 0.12, 0.7, [1.5, 0.1], 0.26, '#8f5c30');
      model.box(0.7, height + 0.1, 0.7, [0.14, 0.14], 1.05, WOOD);
    }, (side * Math.PI) / 2);
  }
  model.box(0, height, 0, [1.52, 1.52], 0.12, '#a5713f');
  model.at(0, height + 1.12, 0, () => addPointedRoof(model, 1.85, 1.15));

  // A banner over the door.
  model.box(0, 1.98, 0.61, [0.5, 0.08], 0.07, WOOD);
  model.box(0, 1.35, 0.63, [0.4, 0.04], 0.64, '#c8453a');
  model.box(0, 1.58, 0.65, [0.17, 0.04], 0.18, GOLD);
  return model.build();
}

function addFoundation(model: ModelBuilder, width: number, depth: number): void {
  model.box(0, -FOUNDATION_DEPTH, 0, [width, depth], FOUNDATION_DEPTH + 0.1, '#a99b8c', [width - 0.1, depth - 0.1]);
}

/** Walls of stone up to `lower`, and then of plaster or another color, with posts and beams of wood. */
function addTimberWalls(
  model: ModelBuilder,
  width: number,
  depth: number,
  lower: number,
  height: number,
  color = PLASTER,
): void {
  model.box(0, 0, 0, [width, depth], lower, STONE, [width * 0.98, depth * 0.98]);
  // It ends below the beams, so that it never shows through the roof.
  model.box(0, lower, 0, [width * 0.98, depth * 0.98], height - 0.1 - lower, color);
  for (const side of [-1, 1]) {
    for (const x of [-1, 1]) {
      model.box((x * width) / 2, 0, (side * depth) / 2, [0.15, 0.15], height, WOOD, [0.13, 0.13]);
    }
    for (const y of [lower, height - 0.11]) {
      model.box(0, y, side * (depth / 2 + 0.01), [width, 0.08], 0.11, WOOD);
      model.box(side * (width / 2 + 0.01), y, 0, [0.08, depth], 0.11, WOOD);
    }
  }
}

function addBarrel(model: ModelBuilder): void {
  model.box(0, 0, 0, [0.24, 0.24], 0.18, '#a5713f', [0.32, 0.32]);
  model.box(0, 0.18, 0, [0.32, 0.32], 0.18, '#a5713f', [0.24, 0.24]);
  model.box(0, 0.15, 0, [0.34, 0.34], 0.06, IRON);
}

function addCrate(model: ModelBuilder): void {
  model.box(0, 0, 0, [0.4, 0.4], 0.38, '#c99a5e');
  for (const y of [0, 0.31]) model.box(0, y, 0, [0.44, 0.44], 0.07, WOOD);
}

function addFence(model: ModelBuilder, length: number): void {
  const posts = Math.round(length / 0.62);
  for (let i = 0; i <= posts; i++) {
    const x = -length / 2 + (length * i) / posts;
    model.box(x, 0, 0, [0.1, 0.1], 0.42 + randomAt(i, length, 96) * 0.08, WOOD, [0.08, 0.08]);
  }
  for (const y of [0.13, 0.29]) model.box(0, y, 0, [length, 0.05], 0.07, '#a5713f');
}
