import assert from 'node:assert/strict';
import { test } from 'node:test';
import { type CityEconomy, stockAt } from '../src/api/economyApi.ts';

const economy: CityEconomy = {
  people: [],
  buildings: [],
  freePeople: 4,
  stock: [
    { resource: 'food', amount: 10, capacity: 100, perMinute: 6 },
    { resource: 'wood', amount: 250, capacity: 200, perMinute: 6 },
  ],
  workplaces: [],
  studyPlaces: [],
  craftPlaces: [],
  items: [],
  researched: [],
  buildingTypes: [],
  researchTypes: [],
  countedAt: 0,
  changesAt: undefined,
};

test('the stock grows with time until it is full', () => {
  assert.equal(stockAt(economy, 'food', 0), 10);
  assert.equal(stockAt(economy, 'food', 30_000), 13);
  assert.equal(stockAt(economy, 'food', 3_600_000), 100);
  // What does not fit stays, but it does not grow.
  assert.equal(stockAt(economy, 'wood', 60_000), 250);
  assert.equal(stockAt(economy, 'stone', 60_000), 0);
});
