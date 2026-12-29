import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { CityEconomy, CraftPlace } from '../src/api/economyApi.ts';
import type { ItemType } from '../src/api/itemApi.ts';
import { countAffordable, findCraftObstacle, multiplyCost } from '../src/ui/items/craftState.ts';

const axe: ItemType = {
  id: 'axe',
  name: 'Axe',
  madeAt: 'workshop',
  requires: [],
  cost: { wood: 20, food: 5 },
  craftSeconds: 60,
  crafters: 1,
  tags: [],
  attributes: {},
  modifiers: [],
  buildingLevel: 1,
};
const economy: CityEconomy = {
  people: [],
  buildings: [],
  freePeople: 1,
  stock: [
    { resource: 'wood', amount: 50, capacity: 100, perMinute: 60 },
    { resource: 'food', amount: 100, capacity: 100, perMinute: 0 },
  ],
  workplaces: [],
  studyPlaces: [],
  items: [],
  craftPlaces: [],
  researched: [],
  buildingTypes: [],
  researchTypes: [],
  countedAt: 0,
  changesAt: undefined,
};
const place: CraftPlace = { buildingId: '1', buildingType: 'workshop', current: undefined, itemTypes: [] };

test('counts how many items the city can pay, with what is made meanwhile', () => {
  assert.equal(countAffordable(axe, economy, 0), 2);
  assert.equal(countAffordable(axe, economy, 10_000), 3);
  assert.equal(countAffordable({ ...axe, cost: {} }, economy, 0), 1000);
  assert.deepEqual(multiplyCost(axe.cost, 3), { wood: 60, food: 15 });
});

test('says why an item cannot be made', () => {
  const find = (type: Partial<ItemType>, city: Partial<CityEconomy> = {}, at = place) =>
    findCraftObstacle({ ...axe, ...type }, at, { ...economy, ...city }, [{ id: 'saws', name: 'Saws' }], 0);
  assert.equal(find({}), undefined);
  assert.equal(find({ requires: ['saws'] }), 'Needs Saws');
  assert.equal(find({ requires: ['saws'] }, { researched: ['saws'] }), undefined);
  assert.equal(find({ buildingLevel: 2 }), 'Needs level 2 of the building');
  assert.match(find({ cost: { wood: 51 } })!, /not have enough resources/);
  assert.match(find({}, { freePeople: 0 })!, /no more free people/);
  const current = { item: 'axe', amount: 1, made: 0, secondsEach: 60, finishesAt: 60_000 };
  assert.match(find({}, {}, { ...place, current })!, /being made there/);
});
