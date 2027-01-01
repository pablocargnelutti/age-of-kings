import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Building } from '../src/api/buildingApi.ts';
import type { CityEconomy } from '../src/api/economyApi.ts';
import { findActivities } from '../src/ui/progress/findActivities.ts';

const NOW = 1000;
const names = (...ids: string[]) => ids.map((id) => ({ id, name: id.toUpperCase() })) as never[];
const world = {
  buildingTypes: names('farm', 'school'),
  researchTypes: names('saws'),
  itemTypes: names('axe'),
  trainingTypes: names('reading'),
};
const economy = {
  buildings: [
    { buildingId: '1', buildingType: 'farm', level: 1, upgrade: { finishesAt: 5000, totalSeconds: 60 } },
    { buildingId: '2', buildingType: 'school', level: 1 },
  ],
  studyPlaces: [{ buildingId: '2', buildingType: 'school', current: { research: 'saws', finishesAt: 3000, totalSeconds: 90 } }],
  craftPlaces: [
    { buildingId: '2', buildingType: 'school', current: { item: 'axe', made: 1, amount: 3, finishesAt: 4000, secondsEach: 10 } },
  ],
  people: [
    { id: 'a', name: 'Alma', task: { kind: 'training', training: 'reading', buildingId: '2', finishesAt: 2000, totalSeconds: 30 } },
    { id: 'b', name: 'Ivo', task: { kind: 'work', buildingId: '1' } },
    { id: 'c', name: 'Teo', task: null },
  ],
} as unknown as CityEconomy;
const building = (id: string, finishesAt: number) => ({ id, type: 'farm', finishesAt, buildSeconds: 120 }) as Building;

test('lists all that is going on, what ends first before the rest', () => {
  const activities = findActivities(economy, [building('1', 0), building('3', 9000)], world, NOW);
  assert.deepEqual(
    activities.map(({ kind, text, buildingId, totalSeconds }) => [kind, text, buildingId, totalSeconds]),
    [
      ['training', 'Alma: READING', '2', 30],
      ['research', 'SAWS', '2', 90],
      ['craft', 'AXE, 1 of 3', '2', 30],
      ['building', 'FARM to level 2', '1', 60],
      ['building', 'FARM', '3', 120],
    ],
  );
});

test('leaves out what has already ended', () => {
  const kinds = findActivities(economy, [], world, 4500).map(({ text }) => text);
  assert.deepEqual(kinds, ['FARM to level 2']);
});
