import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, before, beforeEach, test } from 'node:test';
import type { PrismaClient } from '../src/database/database.ts';
import { improveBuilding } from '../src/game/buildings/logic/improveBuilding.ts';
import type { Building, BuildingLevel, BuildingType } from '../src/game/buildings/types/buildingTypes.ts';
import type { CityEconomy } from '../src/game/cities/types/cityTypes.ts';
import { Game } from '../src/game/Game.ts';
import type { GameProblem } from '../src/game/GameError.ts';
import { improveItem } from '../src/game/items/logic/improveItem.ts';
import { GameMap } from '../src/game/map/GameMap.ts';
import { readModifiers } from '../src/game/modifiers/files/modifierFiles.ts';
import type { Modifier } from '../src/game/modifiers/types/modifierTypes.ts';
import { createPlayer } from '../src/game/players/players.ts';
import type { Player } from '../src/game/players/types/playerTypes.ts';
import { readGameRules } from '../src/game/rules/gameRules.ts';
import { checkModifiers } from '../src/game/rules/logic/checkModifiers.ts';
import { applyUnlocks } from '../src/game/rules/logic/unlocks.ts';
import type { GameRules } from '../src/game/rules/types/ruleTypes.ts';
import { testRules } from './loadGame.ts';
import { clearDatabase, openTestDatabase } from './testDatabase.ts';

const SIZE = 60;
const START = new Date('2100-01-01T00:00:00Z');

/** All valley. The center of the city covers from 18 to 21. */
function createMap(): GameMap {
  const tiles = SIZE * SIZE;
  return new GameMap({
    id: 'field',
    name: 'Field',
    width: SIZE,
    height: SIZE,
    terrains: ['valley', 'snow'].map((id) => ({ id, color: '#000000', elevation: 0, passability: ['land'] })),
    passabilities: [{ id: 'land', color: '#000000', land: true, ship: false }],
    resources: ['none', 'wood'].map((id) => ({ id, color: '#000000' })),
    terrainLayer: new Uint8Array(tiles),
    passabilityLayer: new Uint8Array(tiles),
    resourceLayer: new Uint8Array(tiles),
    elevationLayer: new Float32Array(tiles),
    starts: [{ x: 20, y: 20 }],
  });
}

let rules: GameRules;
let database: PrismaClient;
let ana: Player;

before(async () => {
  rules = await readGameRules(testRules);
  database = await openTestDatabase('modifiers');
});

beforeEach(async () => {
  await clearDatabase(database);
  const account = await database.account.create({ data: { email: 'ana@example.com', passwordHash: '' } });
  ana = await createPlayer(database, account.id, 'Ana');
});

after(() => database?.$disconnect());

function minute(minutes: number): Date {
  return new Date(START.getTime() + minutes * 60_000);
}

/** The rules of the tests with some changes in a level of a building. The first one is 1. */
function changeLevel(building: string, level: number, changes: Partial<BuildingLevel>): GameRules {
  const change = (type: BuildingType): BuildingType => ({
    ...type,
    levels: type.levels.map((other, index) => (index === level - 1 ? { ...other, ...changes } : other)),
  });
  const buildingTypes = rules.buildingTypes.map((type) => (type.id === building ? change(type) : type));
  return applyUnlocks({ ...rules, buildingTypes });
}

/** A game where the city of Ana has two farms, which are finished at the start. */
async function play(changed: GameRules): Promise<{ game: Game; farms: Building[] }> {
  const game = new Game(createMap(), changed);
  await game.cities.settle(database, ana, () => 0);
  await database.city.updateMany({ data: { stockCountedAt: START } });
  await database.building.updateMany({ data: { finishedAt: START } });
  const farms: Building[] = [];
  for (const y of [24, 30]) {
    farms.push(await game.buildings.build(database, ana, { type: 'farm', x: 18, y, turn: 0 }, minute(-2)));
  }
  return { game, farms };
}

async function assertProblem(action: Promise<unknown>, problem: GameProblem): Promise<void> {
  await assert.rejects(action, { name: 'GameError', problem });
}

function assertNear(actual: number, expected: number): void {
  assert.ok(Math.abs(actual - expected) < 0.001, `${actual} is not ${expected}`);
}

function foodOf({ stock }: CityEconomy) {
  return stock.find(({ resource }) => resource === 'food')!;
}

function buildingOf({ buildings }: CityEconomy, id: string) {
  return buildings.find(({ buildingId }) => buildingId === id)!;
}

test('a modifier changes what it names, and the ones of the same attribute add up', () => {
  const farm: BuildingType = {
    ...rules.buildingTypes.find(({ id }) => id === 'farm')!,
    tags: ['rural'],
    levels: [{ requires: [], cost: { wood: 50, stone: 50 }, buildSeconds: 100, modifiers: [], unlocks: { items: [], research: [], training: [] } }],
    storage: { food: 200, wood: 100 },
    attributes: { defense: 15 },
  };
  const improve = (...modifiers: Modifier[]) =>
    improveBuilding(farm, modifiers.map((modifier) => ({ modifier, since: START })), START);
  const secondsWith = (...modifiers: Modifier[]) => improve(...modifiers).levels[0]!.buildSeconds;

  assert.equal(secondsWith({ attribute: 'buildTime', target: { building: 'farm' }, percent: -5 }), 95);
  assert.deepEqual(improve({ attribute: 'buildTime', target: { building: 'house' }, percent: -5 }), farm);
  assert.equal(secondsWith({ attribute: 'buildTime', percent: -5 }, { attribute: 'buildTime', percent: -20 }), 75);
  assert.equal(secondsWith({ attribute: 'buildTime', percent: -80 }, { attribute: 'buildTime', percent: -80 }), 0);

  assert.deepEqual(improve({ attribute: 'buildCost', percent: -10 }).levels[0]!.cost, { wood: 45, stone: 45 });
  assert.deepEqual(improve({ attribute: 'buildCost', resource: 'wood', percent: -10 }).levels[0]!.cost, { wood: 45, stone: 50 });
  assert.deepEqual(improve({ attribute: 'storage', resource: 'food', percent: 10 }).storage, { food: 220, wood: 100 });
  assert.equal(improve({ attribute: 'maxWorkers', amount: 2 }).work!.maxWorkers, 10);
  assert.equal(improve({ attribute: 'production', resource: 'food', percent: 50 }).work!.perMinuteWithOneWorker, 4.5);
  assert.equal(improve({ attribute: 'production', resource: 'wood', percent: 50 }).work!.perMinuteWithOneWorker, 3);

  // An attribute that only the rules know works the same way. The amounts go before the percents.
  assert.equal(improve({ attribute: 'defense', percent: 10 }).attributes.defense, 16.5);
  assert.equal(improve({ attribute: 'defense', percent: 10 }, { attribute: 'defense', amount: 5 }).attributes.defense, 22);
  assert.equal(improve({ attribute: 'defense', percent: 10, target: { tag: 'rural' } }).attributes.defense, 16.5);
  assert.equal(improve({ attribute: 'defense', percent: 10, target: { tag: 'military' } }).attributes.defense, 15);

  const later = [{ modifier: { attribute: 'buildTime', percent: -5 }, since: minute(1) }];
  assert.equal(improveBuilding(farm, later, START).levels[0]!.buildSeconds, 100);
});

test('what a building gives to the items made there does not change what they are', () => {
  const hoe = { ...rules.itemTypes.find(({ id }) => id === 'hoe')!, tags: ['iron'], attributes: { defense: 10 } };
  const improve = (modifier: Modifier, buildingId?: string) =>
    improveItem(hoe, [{ modifier, since: START, ...(buildingId && { buildingId }) }], START, '1');
  assert.equal(improve({ attribute: 'craftTime', percent: -50 }, '1').craftSeconds, 30);
  assert.equal(improve({ attribute: 'craftTime', percent: -50 }, '2').craftSeconds, 60);
  assert.equal(improve({ attribute: 'craftTime', percent: -100 }).craftSeconds, 1);
  assert.deepEqual(improve({ attribute: 'craftCost', percent: 100, target: { building: 'farm' } }).cost, { wood: 10 });
  assert.equal(improve({ attribute: 'defense', percent: 10, target: { tag: 'iron' } }).attributes.defense, 11);
  assert.equal(improve({ attribute: 'defense', percent: 10, target: { building: 'farm' } }).attributes.defense, 10);
});

test('a level improves its building from the moment when it is reached, also while nobody looks', async () => {
  const modifiers: Modifier[] = [{ attribute: 'production', percent: 50 }, { attribute: 'storage', percent: 25 }];
  const { game, farms: [farm, other] } = await play(changeLevel('farm', 2, { modifiers }));
  await game.people.assignWorkers(database, ana, farm!.id, 1, minute(0));
  await game.people.assignWorkers(database, ana, other!.id, 1, minute(0));
  await game.buildings.upgrade(database, ana, farm!.id, minute(0));
  const before = await game.cities.getEconomy(database, ana, minute(1));
  assert.equal(foodOf(before).perMinute, 6);
  assert.deepEqual(buildingOf(before, farm!.id).nextLevel!.modifiers, modifiers);

  // Two minutes of 6, and then two of 7.5. The other farm stays as it was.
  const economy = await game.cities.getEconomy(database, ana, minute(4));
  assertNear(foodOf(economy).amount, 27);
  assertNear(foodOf(economy).perMinute, 7.5);
  assert.equal(foodOf(economy).capacity, 200 + 250 + 200);
  assert.deepEqual(economy.workplaces.map(({ perMinute }) => perMinute).sort(), [3, 4.5]);
  // What a new farm would be like does not change either.
  assert.equal(economy.buildingTypes.find(({ id }) => id === 'farm')!.work!.perMinuteWithOneWorker, 3);
});

test('a level can improve the whole city, until its building is gone', async () => {
  const modifiers: Modifier[] = [{ attribute: 'storage', percent: 100, target: { building: 'farm' }, scope: 'city' }];
  const { game, farms: [farm] } = await play(changeLevel('farm', 1, { modifiers }));
  assert.equal(foodOf(await game.cities.getEconomy(database, ana, minute(0))).capacity, 200 + 4 * 200 + 4 * 200 - 400);
  await game.buildings.demolish(database, ana, farm!.id, minute(0));
  assert.equal(foodOf(await game.cities.getEconomy(database, ana, minute(0))).capacity, 200 + 400);
});

test('a level improves what happens in its building: people, items, research and trainings', async () => {
  const { game, farms: [farm, other] } = await play(
    changeLevel('farm', 2, {
      modifiers: [
        { attribute: 'performance', percent: 50, skill: 'farming' },
        { attribute: 'craftTime', percent: -50 },
        { attribute: 'craftCost', percent: -20 },
        { attribute: 'researchTime', percent: -50 },
        { attribute: 'trainingTime', percent: -10 },
        { attribute: 'trainingPlaces', amount: 1 },
      ],
    }),
  );
  await game.buildings.upgrade(database, ana, farm!.id, minute(0));
  await game.people.assignWorkers(database, ana, farm!.id, 1, minute(2));
  const economy = await game.items.make(database, ana, farm!.id, 'hoe', 5, minute(2));
  assertNear(foodOf(economy).perMinute, 4.5);
  assert.equal(economy.stock.find(({ resource }) => resource === 'wood')!.amount, 100 - 40 - 5 * 4);
  const place = economy.craftPlaces.find(({ buildingId }) => buildingId === farm!.id)!;
  assert.equal(place.current!.secondsEach, 30);
  assert.equal(place.itemTypes[0]!.cost.wood, 4);

  const lessonOf = (id: string) => buildingOf(economy, id).trainingTypes.find((training) => training.id === 'lesson')!;
  assert.deepEqual([lessonOf(farm!.id).trainingSeconds, lessonOf(farm!.id).places], [270, 3]);
  assert.deepEqual([lessonOf(other!.id).trainingSeconds, lessonOf(other!.id).places], [300, 2]);

  const studying = await game.research.start(database, ana, farm!.id, 'crews', minute(2));
  assert.equal(studying.studyPlaces.find(({ buildingId }) => buildingId === farm!.id)!.current!.totalSeconds, 30);
});

test('a level allows items, research and trainings', async () => {
  const unlocks = { items: ['hoe'], research: ['crews'], training: ['masterclass'] };
  const { game, farms: [farm] } = await play(changeLevel('farm', 2, { unlocks }));
  const make = (at: number) => game.items.make(database, ana, farm!.id, 'hoe', 1, minute(at));
  const study = (at: number) => game.research.start(database, ana, farm!.id, 'crews', minute(at));
  await assertProblem(make(0), 'buildingLevelTooLow');
  await assertProblem(study(0), 'buildingLevelTooLow');
  await game.buildings.upgrade(database, ana, farm!.id, minute(0));
  await assertProblem(make(1), 'buildingLevelTooLow');
  await make(2);
  await study(2);
});

test('rejects levels that allow what they cannot', () => {
  const unlock = (building: string, level: number, unlocks: object) => () =>
    changeLevel(building, level, { unlocks: { items: [], research: [], training: [], ...unlocks } });
  assert.throws(unlock('farm', 2, { items: ['moon'] }), /level 2 of "farm" unlocks "moon", which is not in items.json/);
  assert.throws(unlock('farm', 2, { items: ['axe'] }), /items.json says that its building is "townCenter"/);
  assert.throws(unlock('farm', 3, { training: ['masterclass'] }), /already in level 2/);
});

test('rejects modifiers that name something unknown, or that change nothing', () => {
  const research = (modifier: Modifier) => () =>
    checkModifiers({ ...rules, researchTypes: [{ ...rules.researchTypes[0]!, modifiers: [modifier] }] });
  const level = (building: string, modifier: Modifier) => () =>
    checkModifiers(changeLevel(building, 1, { modifiers: [modifier] }));
  const tool = (modifier: Modifier) => () =>
    checkModifiers({ ...rules, itemTypes: [{ ...rules.itemTypes[0]!, modifiers: [modifier] }] });

  assert.throws(research({ attribute: 'magic', percent: 1 }), /unknown attribute "magic". It can be: production/);
  assert.throws(research({ attribute: 'buildTime', percent: 1, target: { building: 'moon' } }), /unknown building "moon"/);
  assert.throws(research({ attribute: 'buildCost', percent: 1, resource: 'gold' }), /unknown resource "gold"/);
  assert.throws(research({ attribute: 'performance', percent: 1, skill: 'magic' }), /unknown skill "magic"/);
  assert.throws(research({ attribute: 'performance', amount: 1 }), /needs a "percent"/);
  assert.throws(research({ attribute: 'maxWorkers', amount: 1, target: { building: 'house' } }), /changes nothing/);
  assert.throws(research({ attribute: 'craftTime', percent: 1, target: { tag: 'wooden' } }), /changes nothing/);
  assert.throws(research({ attribute: 'defense', percent: 10 }), /changes nothing.*has "defense"/);

  level('farm', { attribute: 'production', percent: 1 })();
  level('house', { attribute: 'production', percent: 1, scope: 'city' })();
  assert.throws(level('house', { attribute: 'production', percent: 1 }), /level 1 of "house".*changes nothing/);
  assert.throws(tool({ attribute: 'production', percent: 1 }), /items.json.*can only have "performance"/);

  const [farm] = rules.buildingTypes;
  const withAttribute = { ...farm!, attributes: { magic: 1 } };
  assert.throws(() => checkModifiers({ ...rules, buildingTypes: [withAttribute] }), /"magic", which is not in attributes.json/);
  const attributeTypes = [{ id: 'storage', name: 'Storage' }];
  assert.throws(() => checkModifiers({ ...rules, attributeTypes }), /"storage" is already an attribute/);
});

test('rejects modifiers that are badly written', () => {
  const read = (modifier: object, options?: { hasScope: boolean }) => () => readModifiers([modifier], 'x.json', options);
  assert.deepEqual(read({ attribute: 'defense', percent: 2.5 })(), [{ attribute: 'defense', percent: 2.5 }]);
  assert.throws(read({ attribute: 'defense' }), /must have "percent" or "amount"/);
  assert.throws(read({ attribute: 'defense', percent: 1, amount: 1 }), /not both/);
  assert.throws(read({ attribute: 'defense', percent: -101 }), /-100 or more/);
  assert.throws(read({ attribute: 'defense', percent: 1, building: 'farm' }), /unknown property "building"/);
  assert.throws(read({ attribute: 'defense', percent: 1, target: { buildin: 'farm' } }), /unknown property "buildin"/);
  assert.throws(read({ attribute: 'defense', percent: 1, scope: 'city' }), /unknown property "scope"/);
  assert.throws(read({ attribute: 'defense', percent: 1, scope: 'world' }, { hasScope: true }), /can only be "city"/);
});

test('a new attribute only needs the files of the rules', async () => {
  const directory = await mkdtemp(path.join(tmpdir(), 'rules-'));
  const write = (file: string, content: unknown) => writeFile(path.join(directory, file), JSON.stringify(content));
  try {
    for (const file of ['resources', 'items', 'skills', 'training', 'names', 'cities', 'research']) {
      await write(`${file}.json`, (await import(path.join(testRules, `${file}.json`), { with: { type: 'json' } })).default);
    }
    const { default: buildings } = await import(path.join(testRules, 'buildings.json'), { with: { type: 'json' } });
    const [center, ...others] = buildings;
    const modifiers = [{ attribute: 'beauty', percent: 10 }];
    await write('buildings.json', [{ ...center, attributes: { beauty: 40 }, levels: [{ buildSeconds: 0, modifiers }] }, ...others]);
    await write('attributes.json', [{ id: 'beauty', name: 'Beauty' }]);
    const { game } = await play(await readGameRules(directory));
    const { buildings: finished } = await game.cities.getEconomy(database, ana, minute(0));
    assert.deepEqual(finished.find(({ buildingType }) => buildingType === 'townCenter')!.attributes, { beauty: 44 });
  } finally {
    await rm(directory, { recursive: true });
  }
});
