import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { BuildingType } from '../src/api/buildingApi.ts';
import { findSpotProblem, findWorkerLimit, getFootprint, spotAround } from '../src/map/buildings/placementRules.ts';
import { TileStore } from '../src/map/ground/TileStore.ts';

const SIZE = 20;
const house: BuildingType = { id: 'house', name: 'House', model: 'house', buildable: true, size: { x: 2, y: 2 }, terrains: ['valley'], buildSeconds: 60, requires: [], cost: {}, storage: {}, upgrades: [] };
const rules = { minGapBetweenBuildings: 1, maxGapBetweenBuildings: 3 };
/** Covers from 8 to 11. */
const center = { x: 8, y: 8, width: 4, height: 4 };

const cityCenter = { x: 10, y: 10 };

/** All valley, with water at x = 15 and a tree at (9, 14). Only the first of its two chunks is loaded. */
function createStore() {
  const store = new TileStore({
    id: 'field',
    name: 'Field',
    width: SIZE * 2,
    height: SIZE,
    chunkSize: SIZE,
    maxElevation: 0,
    terrains: ['valley', 'water'].map((id) => ({ id, color: '', elevation: 0, passability: [] })),
    passabilities: [],
    resources: ['none', 'wood'].map((id) => ({ id, color: '' })),
  });
  const tiles = Array.from({ length: SIZE * SIZE }, (_, index) => ({ x: index % SIZE, y: Math.floor(index / SIZE) }));
  store.add({
    chunkX: 0,
    chunkY: 0,
    width: SIZE,
    height: SIZE,
    terrain: tiles.map(({ x }) => (x === 15 ? 1 : 0)),
    passability: tiles.map(() => 0),
    resources: tiles.map(({ x, y }) => (x === 9 && y === 14 ? 1 : 0)),
    elevation: tiles.map(() => 0),
  });
  return store;
}

test('says the same as the server about each place', () => {
  const store = createStore();
  const problemAt = (x: number, y: number) => findSpotProblem(store, rules, house, { x, y, turn: 0 }, { cityCenter, nearby: [center], others: [] });
  assert.equal(problemAt(5, 8), undefined);
  assert.equal(problemAt(3, 3), undefined);
  assert.equal(problemAt(6, 8), 'tooClose');
  assert.equal(problemAt(2, 8), 'tooFar');
  assert.equal(problemAt(14, 8), 'wrongTerrain');
  assert.equal(problemAt(8, 13), 'resourceInTheWay');
  assert.equal(problemAt(-1, 8), 'outsideMap');
  assert.equal(problemAt(19, 8), 'outsideMap');
});

test('the buildings of others are in the way, but do not make a place close', () => {
  const store = createStore();
  const find = (x: number) =>
    findSpotProblem(store, rules, house, { x, y: 8, turn: 0 }, {
      cityCenter,
      nearby: [center],
      others: [{ x: 0, y: 8, width: 2, height: 2 }],
    });
  assert.equal(find(3), undefined);
  assert.equal(find(2), 'tooClose');
  const onlyOthers = { cityCenter, nearby: [], others: [center] };
  assert.equal(findSpotProblem(store, rules, house, { x: 5, y: 8, turn: 0 }, onlyOthers), 'tooFar');
});

test('puts the middle of a building on a point, also turned', () => {
  const long = { ...house, size: { x: 4, y: 2 } };
  assert.deepEqual(spotAround(long, 10, 10, 0), { x: 8, y: 9, turn: 0 });
  assert.deepEqual(spotAround(long, 10, 10, 1), { x: 9, y: 8, turn: 1 });
  assert.deepEqual(getFootprint(long, { x: 9, y: 8, turn: 1 }), { x: 9, y: 8, width: 2, height: 4 });
});

test('a building that gathers can be far from the others, but needs its resource nearby', () => {
  const store = createStore();
  const camp: BuildingType = {
    ...house,
    maxDistanceFromCenter: 8,
    work: {
      produces: 'wood',
      maxWorkers: 8,
      perMinuteWithOneWorker: 3,
      workerExponent: 1,
      gathers: { mapResource: 'wood', reach: 2 },
    },
  };
  const problemAt = (x: number, y: number) =>
    findSpotProblem(store, rules, camp, { x, y, turn: 0 }, { cityCenter, nearby: [center], others: [] });
  // The tree is at (9, 14).
  assert.equal(problemAt(9, 16), undefined);
  assert.equal(problemAt(9, 17), 'nothingToGather');
  assert.equal(findWorkerLimit(store, camp, { x: 9, y: 16, width: 2, height: 2 }), 1);
  assert.equal(findWorkerLimit(store, camp, { x: 9, y: 17, width: 2, height: 2 }), 0);
  const close = { ...camp, maxDistanceFromCenter: 5 };
  const surroundings = { cityCenter, nearby: [center], others: [] };
  assert.equal(findSpotProblem(store, rules, close, { x: 9, y: 16, turn: 0 }, surroundings), 'tooFarFromCenter');
});
