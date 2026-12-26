import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { calculateGround, SEA_LEVEL } from '../src/map/groundData.ts';
import { GroundShape, highestGround, SAMPLES_PER_TILE } from '../src/map/GroundShape.ts';
import { MountainRelief } from '../src/map/MountainRelief.ts';
import { TileStore } from '../src/map/TileStore.ts';

const CHUNK_SIZE = 20;
const MAX_ELEVATION = 6;
const VALLEY = 0;
const MOUNTAIN = 1;

const reliefFile = await readFile(new URL('../src/assets/mountain-relief.bin', import.meta.url));
const relief = new MountainRelief(new Uint16Array(new Uint8Array(reliefFile).buffer));

/** Two chunks side by side, with a mountain that crosses from one to the other. */
function createStore() {
  const store = new TileStore({
    id: 'range',
    name: 'Range',
    width: CHUNK_SIZE * 2,
    height: CHUNK_SIZE,
    chunkSize: CHUNK_SIZE,
    maxElevation: MAX_ELEVATION,
    terrains: [
      { id: 'valley', color: '#60B040', elevation: 1, passability: ['open'] },
      { id: 'mountain', color: '#806040', elevation: 6, passability: ['open'] },
    ],
    passabilities: [{ id: 'open', color: '#FFFFFF', land: true, ship: false }],
    resources: [],
  });
  const isMountain = (tile: number, chunkX: number) => {
    const x = chunkX * CHUNK_SIZE + (tile % CHUNK_SIZE);
    return x >= 12 && x < 32;
  };
  for (const chunkX of [0, 1]) {
    const tiles = Array.from({ length: CHUNK_SIZE ** 2 }, (_, tile) => isMountain(tile, chunkX));
    store.add({
      chunkX,
      chunkY: 0,
      width: CHUNK_SIZE,
      height: CHUNK_SIZE,
      terrain: tiles.map((mountain) => (mountain ? MOUNTAIN : VALLEY)),
      passability: tiles.map(() => 0),
      resources: tiles.map(() => 0),
      elevation: tiles.map((mountain) => (mountain ? MAX_ELEVATION : 1)),
    });
  }
  return store;
}

const store = createStore();
const left = GroundShape.calculate(store, relief, store.get(0, 0)!);
const right = GroundShape.calculate(store, relief, store.get(1, 0)!);

test('two chunks meet at the same height', () => {
  for (let row = 0; row < left.rows; row++) {
    assert.equal(left.sample(left.columns - 1, row), right.sample(0, row));
  }
});

test('the valley stays close to its elevation and the mountain rises above it', () => {
  assert.ok(Math.abs(left.heightAt(3, 10) - 1) < 1);
  let summit = 0;
  for (let row = 0; row < left.rows; row++) summit = Math.max(summit, left.sample(left.columns - 1, row));
  assert.ok(summit > MAX_ELEVATION);
  assert.ok(summit <= highestGround(MAX_ELEVATION));
});

test('finds the height between samples', () => {
  const x = 15 + 0.5 / SAMPLES_PER_TILE;
  const column = 15 * SAMPLES_PER_TILE;
  const middle = (left.sample(column, 8) + left.sample(column + 1, 8)) / 2;
  assert.ok(Math.abs(left.heightAt(x, 8 / SAMPLES_PER_TILE) - middle) < 0.001);
});

test('finds the smallest area with all the water of a chunk', () => {
  const wet = createStore();
  const chunk = wet.get(0, 0)!;
  assert.equal(calculateGround(wet, relief, chunk).wetArea, undefined);

  // A pond of 3 x 3 tiles with its corner at (4, 6).
  for (const y of [6, 7, 8]) chunk.elevation.fill(-2, y * CHUNK_SIZE + 4, y * CHUNK_SIZE + 7);
  const { shape, wetArea } = calculateGround(wet, relief, chunk);
  assert.ok(wetArea && wetArea.right - wetArea.left < 7 && wetArea.bottom - wetArea.top < 7);
  const ground = new GroundShape(shape);
  for (let x = 0; x < CHUNK_SIZE; x += 0.25) {
    for (let y = 0; y < CHUNK_SIZE; y += 0.25) {
      if (ground.heightAt(x, y) >= SEA_LEVEL) continue;
      assert.ok(x >= wetArea.left && x <= wetArea.right && y >= wetArea.top && y <= wetArea.bottom);
    }
  }
});
