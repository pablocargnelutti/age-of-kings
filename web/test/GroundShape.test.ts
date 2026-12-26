import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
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
      { id: 'valley', color: '#60B040', elevation: 1 },
      { id: 'mountain', color: '#806040', elevation: 6 },
    ],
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
      resources: tiles.map(() => 0),
      elevation: tiles.map((mountain) => (mountain ? MAX_ELEVATION : 1)),
    });
  }
  return store;
}

const store = createStore();
const left = new GroundShape(store, relief, store.get(0, 0)!);
const right = new GroundShape(store, relief, store.get(1, 0)!);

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
