import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { CityEconomy, FinishedBuilding, Person } from '../src/api/economyApi.ts';
import type { SkillRules } from '../src/api/peopleApi.ts';
import type { TrainingType } from '../src/api/trainingApi.ts';
import { findPossibleWorkers, findSkillProgress, findWorkers } from '../src/ui/people/personState.ts';
import { nameBuilding } from '../src/ui/shared/names.ts';
import { findCandidates, findTrainees, findTrainingObstacle } from '../src/ui/training/trainingState.ts';

const rules: SkillRules = {
  skills: [{ id: 'farming', name: 'Farming' }],
  levels: [
    { name: 'Novice', minutes: 0, modifiers: [] },
    { name: 'Good', minutes: 10, modifiers: [{ attribute: 'performance', percent: 20 }] },
  ],
};

function person(name: string, kind?: 'work' | 'training' | 'craft', minutes = 0): Person {
  const task = kind && {
    kind,
    buildingId: '1',
    skill: kind === 'work' ? 'farming' : null,
    training: kind === 'training' ? 'lesson' : null,
    totalSeconds: null,
    finishesAt: undefined,
  };
  const skills = minutes > 0 ? [{ skill: 'farming', level: minutes >= 10 ? 2 : 1, minutes }] : [];
  return { id: name, name, tool: null, skills, task };
}

const economy: CityEconomy = {
  people: [person('Working', 'work', 5), person('Free'), person('Learning', 'training'), person('Making', 'craft'), person('Good', undefined, 10)],
  buildings: [],
  freePeople: 2,
  stock: [{ resource: 'food', amount: 10, capacity: 100, perMinute: 0 }],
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
const lesson: TrainingType = {
  id: 'lesson',
  name: 'Lesson',
  skill: 'farming',
  fromLevel: 1,
  toLevel: 2,
  taughtAt: 'farm',
  buildingLevel: 1,
  requires: [],
  cost: { food: 10 },
  trainingSeconds: 60,
  places: 2,
};
const farm: FinishedBuilding = { buildingId: '1', buildingType: 'farm', level: 1, upgrade: undefined, nextLevel: null, attributes: {}, trainingTypes: [] };

test('the experience grows on the screen only while it is practised', () => {
  const progressOf = (who: Person, now: number) => findSkillProgress(who, 'farming', rules, economy, now).progress;
  assert.equal(progressOf(economy.people[0]!, 0), 0.5);
  assert.equal(progressOf(economy.people[0]!, 120_000), 0.7);
  // The server says when it is the next level.
  assert.equal(progressOf(economy.people[0]!, 3_600_000), 1);
  assert.equal(progressOf(economy.people[1]!, 120_000), 0);
  assert.equal(findSkillProgress(economy.people[4]!, 'farming', rules, economy, 0).rank.name, 'Good');
});

test('those who can learn are free or working, and do not know it yet', () => {
  assert.deepEqual(findCandidates(lesson, economy.people).map(({ name }) => name), ['Free', 'Working']);
  assert.deepEqual(findTrainees(economy.people, '1').map(({ name }) => name), ['Learning']);
  assert.deepEqual(findTrainees(economy.people, '2'), []);
});

test('whoever is free or works in another building can be chosen, the best free ones first', () => {
  const namesAt = (buildingId: string) => findPossibleWorkers(economy.people, buildingId, 'farming').map(({ name }) => name);
  assert.deepEqual(namesAt('2'), ['Good', 'Free', 'Working']);
  // Who already works there is not offered again.
  assert.deepEqual(namesAt('1'), ['Good', 'Free']);
  assert.deepEqual(findWorkers(economy.people, '1').map(({ name }) => name), ['Working']);
});

test('says why nobody can begin a training', () => {
  const find = (type: Partial<TrainingType>, city: Partial<CityEconomy> = {}) =>
    findTrainingObstacle({ ...lesson, ...type }, farm, { ...economy, ...city }, [{ id: 'books', name: 'Books' }], 0);
  assert.equal(find({}), undefined);
  assert.match(find({ buildingLevel: 2 })!, /level 2/);
  assert.equal(find({ requires: ['books'] }), 'Needs Books');
  assert.match(find({ places: 1 })!, /no place left/);
  assert.match(find({}, { people: [person('Good', undefined, 10)] })!, /Nobody/);
  assert.match(find({ cost: { food: 11 } })!, /not have enough resources/);
});

test('the buildings of the same type have a number', () => {
  const types = [{ id: 'farm', name: 'Farm' }];
  assert.equal(nameBuilding([farm], types, '1'), 'Farm');
  assert.equal(nameBuilding([farm, { ...farm, buildingId: '2' }], types, '2'), 'Farm 2');
});
