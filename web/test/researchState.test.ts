import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { CityEconomy } from '../src/api/economyApi.ts';
import type { ResearchType } from '../src/api/researchApi.ts';
import { arrangeInSteps, findResearchState } from '../src/ui/research/researchState.ts';

const research = (id: string, changes: Partial<ResearchType> = {}): ResearchType => ({
  id,
  name: id,
  studiedAt: 'workshop',
  requires: [],
  cost: { wood: 50 },
  researchSeconds: 60,
  researchers: 2,
  modifiers: [],
  buildingLevel: 1,
  ...changes,
});

const idle = { buildingId: '1', buildingType: 'workshop', current: undefined, researchTypes: [] };
const busy = { buildingId: '2', buildingType: 'workshop', current: { research: 'saws', finishesAt: 9000, totalSeconds: 60 }, researchTypes: [] };
const economy: CityEconomy = {
  people: [],
  buildings: [],
  freePeople: 2,
  stock: [{ resource: 'wood', amount: 40, capacity: 100, perMinute: 60 }],
  workplaces: [],
  studyPlaces: [busy, idle],
  craftPlaces: [],
  items: [],
  researched: ['tools'],
  buildingTypes: [],
  researchTypes: [],
  countedAt: 0,
  changesAt: undefined,
};
/** When there is enough wood. */
const LATER = 10_000;

test('says what a player can do about each research', () => {
  const find = (changes: Partial<ResearchType>, other: Partial<CityEconomy> = {}, buildingId?: string) =>
    findResearchState(research('carts', changes), { ...economy, ...other }, LATER, buildingId);
  assert.deepEqual(find({}), { kind: 'ready', place: idle });
  assert.deepEqual(find({ id: 'tools' }), { kind: 'done' });
  assert.deepEqual(find({ id: 'saws' }), { kind: 'current', place: busy, finishesAt: 9000, totalSeconds: 60 });
  assert.deepEqual(find({ requires: ['tools', 'saws'] }), { kind: 'missingResearch', missing: ['saws'] });
  assert.deepEqual(find({ studiedAt: 'school' }), { kind: 'missingBuilding' });
  assert.deepEqual(find({}, { studyPlaces: [busy] }), { kind: 'busyBuilding' });
  assert.deepEqual(find({}, {}, '2'), { kind: 'busyBuilding' });
  assert.deepEqual(find({ buildingLevel: 2 }), { kind: 'lowBuilding', level: 2 });
  const upgraded = { buildingId: '1', buildingType: 'workshop', level: 2, upgrade: undefined, nextLevel: null, attributes: {}, trainingTypes: [] };
  assert.equal(find({ buildingLevel: 2 }, { buildings: [upgraded] }).kind, 'ready');
  // What it costs there is what counts.
  const cheap = { ...idle, researchTypes: [research('carts', { cost: { wood: 10 } })] };
  assert.equal(find({ cost: { wood: 90 } }, { studyPlaces: [cheap] }).kind, 'ready');
  assert.deepEqual(find({ researchers: 3 }), { kind: 'missingPeople' });
  assert.deepEqual(findResearchState(research('carts'), economy, 0), { kind: 'missingResources' });
});

test('each step only needs what is before it', () => {
  const types = [
    research('c', { requires: ['a', 'b'] }),
    research('b', { requires: ['a'] }),
    research('a'),
    research('d', { requires: ['a'] }),
  ];
  assert.deepEqual(arrangeInSteps(types).map((step) => step.map(({ id }) => id)), [['a'], ['b', 'd'], ['c']]);
  assert.equal(arrangeInSteps([research('a', { requires: ['a'] })]).length, 1);
});
