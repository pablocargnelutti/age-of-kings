import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { calculateGround } from '../src/map/ground/groundData.ts';
import { GroundShape, highestGround, SAMPLES_PER_TILE, SEA_LEVEL } from '../src/map/ground/GroundShape.ts';
import { MountainRelief } from '../src/map/ground/MountainRelief.ts';
import { TileStore } from '../src/map/ground/TileStore.ts';

const CHUNK_SIZE = 20;
const MAX_ELEVATION = 6;

const reliefFile = await readFile(new URL('../src/assets/mountain-relief.bin', import.meta.url));
const relief = new MountainRelief(new Uint16Array(new Uint8Array(reliefFile).buffer));

/** One letter per kind of tile: valley, mountain, pass and water. */
const TILES = {
  v: { terrain: 0, passability: 1, elevation: 1 },
  m: { terrain: 1, passability: 0, elevation: MAX_ELEVATION },
  p: { terrain: 1, passability: 1, elevation: MAX_ELEVATION },
  w: { terrain: 2, passability: 2, elevation: -1 },
};
type Letter = keyof typeof TILES;

/** A map of two chunks side by side, painted tile by tile. */
function createStore(letterAt: (x: number, y: number) => Letter): TileStore {
  const store = new TileStore({
    id: 'range',
    name: 'Range',
    width: CHUNK_SIZE * 2,
    height: CHUNK_SIZE,
    chunkSize: CHUNK_SIZE,
    maxElevation: MAX_ELEVATION,
    terrains: [
      { id: 'valley', color: '#60B040', elevation: 1, passability: ['land'] },
      { id: 'mountain', color: '#806040', elevation: 6, passability: ['none', 'land'] },
      { id: 'water', color: '#2060C0', elevation: -1, passability: ['ship'] },
    ],
    passabilities: [
      { id: 'none', color: '#000000', land: false, ship: false },
      { id: 'land', color: '#00C000', land: true, ship: false },
      { id: 'ship', color: '#0000FF', land: false, ship: true },
    ],
    resources: [],
  });
  for (const chunkX of [0, 1]) {
    const tiles = Array.from(
      { length: CHUNK_SIZE ** 2 },
      (_, tile) =>
        TILES[letterAt(chunkX * CHUNK_SIZE + (tile % CHUNK_SIZE), Math.floor(tile / CHUNK_SIZE))],
    );
    store.add({
      chunkX,
      chunkY: 0,
      width: CHUNK_SIZE,
      height: CHUNK_SIZE,
      terrain: tiles.map(({ terrain }) => terrain),
      passability: tiles.map(({ passability }) => passability),
      resources: tiles.map(() => 0),
      elevation: tiles.map(({ elevation }) => elevation),
    });
  }
  return store;
}

function shapesOf(store: TileStore): [GroundShape, GroundShape] {
  return [
    GroundShape.calculate(store, relief, store.get(0, 0)!),
    GroundShape.calculate(store, relief, store.get(1, 0)!),
  ];
}

/** A mountain that crosses from one chunk to the other. */
const isMountain = (x: number) => x >= 8 && x < 36;

test('two chunks meet at the same height', () => {
  const [left, right] = shapesOf(createStore((x, y) => (!isMountain(x) ? 'v' : y === 10 ? 'p' : 'm')));
  for (let row = 0; row < left.rows; row++) {
    assert.equal(left.sample(left.columns - 1, row), right.sample(0, row));
  }
});

test('the valley stays close to its elevation and the mountain rises above it', () => {
  const [left] = shapesOf(createStore((x) => (isMountain(x) ? 'm' : 'v')));
  assert.ok(Math.abs(left.heightAt(3, 10) - 1) < 1);
  let summit = 0;
  for (let row = 0; row < left.rows; row++) summit = Math.max(summit, left.sample(left.columns - 1, row));
  assert.ok(summit > MAX_ELEVATION);
  assert.ok(summit <= highestGround(MAX_ELEVATION));
});

test('a pass is low and gentle all the way through the mountain', () => {
  const isInPass = (y: number) => y >= 9 && y <= 11;
  const [left] = shapesOf(createStore((x, y) => (!isMountain(x) ? 'v' : isInPass(y) ? 'p' : 'm')));
  for (let x = 1.5; x < CHUNK_SIZE; x++) {
    assert.ok(left.heightAt(x, 10.5) < 2.5, `the pass is too high at ${x}`);
    assert.ok(left.steepnessAt(x, 10.5) < 0.6, `the pass is too steep at ${x}`);
  }
  assert.ok(left.heightAt(18.5, 2.5) > 4);
});

test('the mountains do not hide a pass from any side', () => {
  const isInPass = (y: number) => y >= 9 && y <= 11;
  const [left] = shapesOf(createStore((x, y) => (!isMountain(x) ? 'v' : isInPass(y) ? 'p' : 'm')));
  const pass = left.heightAt(10, 10.5);
  for (const side of [-1, 1]) {
    // The line of sight from the camera, which looks along the diagonals of the tiles
    // and rises as much as it advances along each side of them.
    for (let distance = 0.5; distance < 8; distance += 0.25) {
      const sight = pass + distance;
      const ground = left.heightAt(10 + distance, 10.5 + side * distance);
      assert.ok(ground < sight + 0.3, `hidden from side ${side} at ${distance}`);
    }
  }
});

test('the center of each tile shows water only where ships can cross', () => {
  // A diagonal coast, a pond of one tile and an island of one tile.
  const isWater = (x: number, y: number) =>
    (x + y < 14 && !(x === 4 && y === 4)) || (x === 15 && y === 12);
  const store = createStore((x, y) => (isWater(x, y) ? 'w' : 'v'));
  // The elevation of the map does not have to be exact.
  store.get(0, 0)!.elevation.fill(0.1);
  const [left] = shapesOf(store);
  for (let y = 0; y < CHUNK_SIZE; y++) {
    for (let x = 0; x < CHUNK_SIZE; x++) {
      assert.equal(left.heightAt(x + 0.5, y + 0.5) < SEA_LEVEL, isWater(x, y), `tile (${x}, ${y})`);
    }
  }
});

test('finds the height between samples', () => {
  const [left] = shapesOf(createStore((x) => (isMountain(x) ? 'm' : 'v')));
  const column = 15 * SAMPLES_PER_TILE;
  const middle = (left.sample(column, 8) + left.sample(column + 1, 8)) / 2;
  assert.ok(Math.abs(left.heightAt(15 + 0.5 / SAMPLES_PER_TILE, 8 / SAMPLES_PER_TILE) - middle) < 0.001);
});

test('finds the smallest area with all the water of a chunk', () => {
  const dry = createStore(() => 'v');
  assert.equal(calculateGround(dry, relief, dry.get(0, 0)!).wetArea, undefined);

  const isPond = (x: number, y: number) => x >= 4 && x < 7 && y >= 6 && y < 9;
  const wet = createStore((x, y) => (isPond(x, y) ? 'w' : 'v'));
  const { shape, wetArea } = calculateGround(wet, relief, wet.get(0, 0)!);
  assert.ok(wetArea && wetArea.right - wetArea.left < 7 && wetArea.bottom - wetArea.top < 7);
  const ground = new GroundShape(shape);
  for (let x = 0; x < CHUNK_SIZE; x += 0.25) {
    for (let y = 0; y < CHUNK_SIZE; y += 0.25) {
      if (ground.heightAt(x, y) >= SEA_LEVEL) continue;
      assert.ok(x >= wetArea.left && x <= wetArea.right && y >= wetArea.top && y <= wetArea.bottom);
    }
  }
});
