import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { MapChunk } from '../src/api/mapApi.ts';
import { TileStore } from '../src/map/TileStore.ts';

/** A 3 x 1 map in chunks of 2 x 2: the second chunk is only 1 tile wide. */
function createStore() {
  return new TileStore({
    id: 'tiny',
    name: 'Tiny',
    width: 3,
    height: 1,
    chunkSize: 2,
    maxElevation: 6,
    terrains: [],
    passabilities: [],
    resources: [],
  });
}

const first: MapChunk = {
  chunkX: 0, chunkY: 0, width: 2, height: 1, terrain: [0, 1], passability: [0, 0], resources: [0, 0], elevation: [0, 2],
};
const second: MapChunk = {
  chunkX: 1, chunkY: 0, width: 1, height: 1, terrain: [2], passability: [0], resources: [0], elevation: [6],
};

test('waits for the neighbors before drawing a chunk', () => {
  const store = createStore();
  store.add(first);
  assert.equal(store.canDraw(0, 0), false);
  store.add(second);
  assert.equal(store.canDraw(0, 0), true);
});

test('finds tiles across chunks and repeats the edge outside the map', () => {
  const store = createStore();
  store.add(first);
  store.add(second);
  assert.deepEqual([-1, 0, 1, 2, 3].map((x) => store.terrainAt(x, 0)), [0, 0, 1, 2, 2]);
});

test('averages the elevation where two chunks meet', () => {
  const store = createStore();
  store.add(first);
  store.add(second);
  assert.equal(store.cornerElevation(2, 0), 4);
  assert.equal(store.elevationAt(1.5, 0.5), 2.5);
});
