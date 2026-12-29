import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import { createHttpServer } from '../src/connections/http/httpServer.ts';
import type { PrismaClient } from '../src/database/database.ts';
import type { Building } from '../src/game/buildings/types/buildingTypes.ts';
import type { CityEconomy } from '../src/game/cities/types/cityTypes.ts';
import type { Game } from '../src/game/Game.ts';
import type { GameProblem } from '../src/game/GameError.ts';
import { GameMap } from '../src/game/map/GameMap.ts';
import { pickNames } from '../src/game/people/logic/choosePeople.ts';
import { createPlayer } from '../src/game/players/players.ts';
import type { Player } from '../src/game/players/types/playerTypes.ts';
import { checkSkills } from '../src/game/rules/logic/checkSkills.ts';
import { checkTraining } from '../src/game/rules/logic/checkTraining.ts';
import { readGameRules } from '../src/game/rules/gameRules.ts';
import { loadGame, testRules } from './loadGame.ts';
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
    starts: [{ x: 20, y: 20 }, { x: 40, y: 20 }],
  });
}

let database: PrismaClient;
let game: Game;
let ana: Player;
let centerId: string;
let farm: Building;

before(async () => {
  database = await openTestDatabase('people');
  game = await loadGame(createMap(), { minDistanceBetweenCities: 10 });
});

beforeEach(async () => {
  await clearDatabase(database);
  ana = await addPlayer('Ana');
  await game.cities.settle(database, ana, () => 0);
  await database.city.updateMany({ data: { stockCountedAt: START } });
  await database.building.updateMany({ data: { finishedAt: START } });
  centerId = (await database.building.findFirstOrThrow()).id;
  farm = await game.buildings.build(database, ana, { type: 'farm', x: 18, y: 24, turn: 0 }, minute(-2));
});

after(() => database?.$disconnect());

async function addPlayer(name: string): Promise<Player> {
  const account = await database.account.create({ data: { email: `${name}@example.com`, passwordHash: '' } });
  return createPlayer(database, account.id, name);
}

function minute(minutes: number): Date {
  return new Date(START.getTime() + minutes * 60_000);
}

function look(minutes: number): Promise<CityEconomy> {
  return game.cities.getEconomy(database, ana, minute(minutes));
}

async function idOf(name: string): Promise<string> {
  return (await database.person.findFirstOrThrow({ where: { name } })).id;
}

function personIn({ people }: CityEconomy, name: string) {
  return people.find((person) => person.name === name)!;
}

function amountOf({ stock }: CityEconomy, id: string): number {
  return stock.find(({ resource }) => resource === id)!.amount;
}

function workersOf({ people }: CityEconomy, buildingId = farm.id): string[] {
  return people.filter(({ task }) => task?.kind === 'work' && task.buildingId === buildingId).map(({ name }) => name);
}

async function put(name: string, minutes: number, buildingId: string | null = farm.id): Promise<CityEconomy> {
  return game.people.assignPerson(database, ana, await idOf(name), buildingId, minute(minutes));
}

function assign(workers: number, minutes: number): Promise<CityEconomy> {
  return game.people.assignWorkers(database, ana, farm.id, workers, minute(minutes));
}

async function give(name: string, item: string | null, minutes: number): Promise<CityEconomy> {
  return game.people.giveTool(database, ana, await idOf(name), item, minute(minutes));
}

async function train(name: string, training: string, minutes: number, buildingId = farm.id): Promise<CityEconomy> {
  return game.training.start(database, ana, buildingId, training, await idOf(name), minute(minutes));
}

async function assertProblem(action: Promise<unknown>, problem: GameProblem): Promise<void> {
  await assert.rejects(action, { name: 'GameError', problem });
}

function assertNear(actual: number, expected: number): void {
  assert.ok(Math.abs(actual - expected) < 0.001, `${actual} is not ${expected}`);
}

test('people have different names until there are none left', () => {
  assert.deepEqual(pickNames(['A', 'B'], 5, () => 0.99), ['B', 'A', 'B', 'A', 'B']);
});

test('a player chooses who works where', async () => {
  const economy = await put('Dora', 0);
  assert.deepEqual(workersOf(economy), ['Dora']);
  assert.equal(economy.freePeople, 9);
  assert.deepEqual(workersOf(await put('Dora', 1, null)), []);
  await assertProblem(put('Dora', 1, centerId), 'cannotWorkThere');
  await assign(8, 1);
  const { people } = await look(1);
  await assertProblem(put(people.find(({ task }) => !task)!.name, 1), 'tooManyWorkers');
  await assertProblem(game.people.assignPerson(database, ana, centerId, null, minute(1)), 'personNotFound');
});

test('people get better with practice, exactly when they reach a level', async () => {
  const started = await put('Dora', 0);
  assert.equal(started.secondsToNextChange, 100 * 60);
  // 100 minutes as a novice make 300, and then 3.6 per minute.
  const later = await look(110);
  assertNear(amountOf(later, 'food'), 336);
  assert.deepEqual(personIn(later, 'Dora').skills, [{ skill: 'farming', level: 2, minutes: 110 }]);
  assertNear(later.workplaces[0]!.perMinute, 3.6);

  // Looking or changing something in the middle gives the same.
  await put('Abel', 50);
  await put('Abel', 50, null);
  assertNear(amountOf(await look(110), 'food'), 336);

  // What they learned stays, but it does not grow while they are free.
  await put('Dora', 120, null);
  assert.equal(personIn(await look(500), 'Dora').skills[0]!.minutes, 120);
});

test('with a number, the best ones go in and the worst ones go out', async () => {
  await put('Judy', 0);
  await put('Judy', 100, null);
  await put('Ivan', 100);
  await put('Ivan', 130, null);
  // Judy is good. Between the others, Ivan has practised something, so he is kept for that.
  assert.deepEqual(workersOf(await assign(2, 130)), ['Abel', 'Judy']);
  assert.deepEqual(workersOf(await assign(1, 130)), ['Judy']);
});

test('a tool of the inventory helps whoever holds it, in its skill', async () => {
  await assertProblem(give('Dora', 'hoe', 0), 'noToolLeft');
  await assertProblem(give('Dora', 'axe', 0), 'notATool');
  await game.items.make(database, ana, farm.id, 'hoe', 1, minute(0));
  await put('Dora', 1);
  // The order is finished, even if nobody has closed it.
  const armed = await give('Dora', 'hoe', 1);
  assert.equal(personIn(armed, 'Dora').tool, 'hoe');
  assert.equal(armed.workplaces[0]!.perMinute, 4.5);
  assert.deepEqual(armed.items.find(({ item }) => item === 'hoe'), { item: 'hoe', amount: 1, inUse: 1 });
  await assertProblem(give('Abel', 'hoe', 1), 'noToolLeft');

  // What was made before keeps the tool of before.
  await give('Dora', null, 11);
  assertNear(amountOf(await look(21), 'food'), 45 + 30);
  assert.equal(personIn(await give('Abel', 'hoe', 21), 'Abel').tool, 'hoe');
  assert.deepEqual(workersOf(await assign(2, 21)), ['Abel', 'Dora']);
  assert.deepEqual(workersOf(await assign(1, 21)), ['Abel']);
});

test('two requests at once cannot give the same tool', async () => {
  await game.items.make(database, ana, farm.id, 'hoe', 1, minute(0));
  const results = await Promise.allSettled([give('Dora', 'hoe', 5), give('Abel', 'hoe', 5)]);
  assert.equal(results.filter(({ status }) => status === 'fulfilled').length, 1);
});

test('who makes items learns, and the good ones are faster', async () => {
  const started = await game.items.make(database, ana, centerId, 'axe', 5, minute(0));
  const crafters = started.people.filter(({ task }) => task?.kind === 'craft').map(({ name }) => name);
  assert.deepEqual(crafters, ['Abel', 'Bea']);
  await assertProblem(put('Abel', 1), 'personBusy');
  await game.items.cancel(database, ana, centerId, minute(2));
  const stopped = await look(50);
  assert.equal(stopped.freePeople, 10);
  assert.deepEqual(personIn(stopped, 'Bea').skills, [{ skill: 'crafting', level: 1, minutes: 2 }]);

  await database.experienceEntry.updateMany({ data: { minutes: 100 } });
  const faster = await game.items.make(database, ana, centerId, 'axe', 1, minute(50));
  assert.equal(faster.craftPlaces[0]!.current!.secondsEach, 50);
});

test('research occupies people until it ends, or until it is cancelled', async () => {
  await game.research.start(database, ana, centerId, 'tools', minute(0));
  assert.equal((await look(1)).people.filter(({ task }) => task?.kind === 'research').length, 2);
  assert.equal((await look(2)).freePeople, 10);
  await game.research.start(database, ana, farm.id, 'barns', minute(2));
  assert.equal((await game.research.cancel(database, ana, farm.id, minute(2.5))).freePeople, 10);
});

test('a training gives its level at the end, also while nobody looks', async () => {
  await put('Dora', 0);
  const started = await train('Dora', 'lesson', 10);
  assert.equal(amountOf(started, 'wood'), 90);
  assert.deepEqual(workersOf(started), []);
  assert.equal(started.secondsToNextChange, 300);
  assert.equal(personIn(started, 'Dora').task!.totalSeconds, 300);
  assert.deepEqual(personIn(await look(14), 'Dora').skills, [{ skill: 'farming', level: 1, minutes: 10 }]);

  const trained = personIn(await look(15), 'Dora');
  assert.equal(trained.task, null);
  assert.deepEqual(trained.skills, [{ skill: 'farming', level: 2, minutes: 100 }]);
  await assertProblem(train('Dora', 'lesson', 15), 'alreadyTrained');
});

test('a cancelled training teaches nothing, and what it cost is lost', async () => {
  await train('Dora', 'lesson', 0);
  const id = await idOf('Dora');
  const cancelled = await game.training.cancel(database, ana, id, minute(4));
  assert.equal(cancelled.freePeople, 10);
  assert.equal(amountOf(cancelled, 'wood'), 90);
  assert.deepEqual(personIn(await look(100), 'Dora').skills, []);
  await assertProblem(game.training.cancel(database, ana, id, minute(4)), 'notTraining');
});

test('rejects the trainings that cannot be done', async () => {
  await assertProblem(train('Dora', 'lesson', 0, centerId), 'cannotTrainThere');
  await assertProblem(train('Dora', 'guild', 0, centerId), 'researchMissing');
  await assertProblem(train('Dora', 'masterclass', 0), 'buildingLevelTooLow');
  await train('Abel', 'lesson', 0);
  await assertProblem(train('Abel', 'lesson', 0), 'personBusy');
  await train('Bea', 'lesson', 0);
  await assertProblem(train('Carl', 'lesson', 0), 'noPlaceLeft');
});

test('a building of a higher level gives better trainings', async () => {
  const upgrading = await game.buildings.upgrade(database, ana, farm.id, minute(0));
  assert.equal(amountOf(upgrading, 'wood'), 60);
  const stateOf = (economy: CityEconomy) => economy.buildings.find(({ buildingId }) => buildingId === farm.id)!;
  assert.deepEqual(stateOf(upgrading).upgrade, { secondsLeft: 120, totalSeconds: 120 });
  assert.equal(stateOf(upgrading).level, 1);
  // It goes on working meanwhile.
  await put('Dora', 0);
  await assertProblem(game.buildings.upgrade(database, ana, farm.id, minute(1)), 'alreadyUpgrading');

  assert.deepEqual(stateOf(await look(2)), { buildingId: farm.id, buildingType: 'farm', level: 2, upgrade: null });
  await assertProblem(train('Abel', 'masterclass', 2), 'notSkilledEnough');
  await train('Dora', 'masterclass', 100);
  assert.equal(personIn(await look(101), 'Dora').skills[0]!.level, 3);

  await assertProblem(game.buildings.upgrade(database, ana, farm.id, minute(101)), 'researchMissing');
  await game.research.start(database, ana, centerId, 'tools', minute(101));
  await game.buildings.upgrade(database, ana, farm.id, minute(103));
  // The research halves the time: 30 seconds instead of 60.
  assert.equal(stateOf(await look(103.5)).level, 3);
  await assertProblem(game.buildings.upgrade(database, ana, farm.id, minute(104)), 'cannotUpgrade');
  await assertProblem(game.buildings.upgrade(database, ana, centerId, minute(104)), 'cannotUpgrade');
});

test('a cancelled upgrade keeps the level of before', async () => {
  await game.buildings.upgrade(database, ana, farm.id, minute(0));
  await game.buildings.cancelUpgrade(database, ana, farm.id, minute(1));
  const { buildings, stock } = await look(10);
  assert.equal(buildings.find(({ buildingId }) => buildingId === farm.id)!.level, 1);
  assert.equal(stock.find(({ resource }) => resource === 'wood')!.amount, 60);
  await assertProblem(game.buildings.cancelUpgrade(database, ana, farm.id, minute(10)), 'notUpgrading');
});

test('demolishing a building frees everybody, and they keep what they know', async () => {
  await put('Dora', 0);
  await train('Abel', 'lesson', 0);
  await game.buildings.demolish(database, ana, farm.id, minute(3));
  const left = await look(50);
  assert.equal(left.freePeople, 10);
  assert.equal(personIn(left, 'Dora').skills[0]!.minutes, 3);
  assert.deepEqual(personIn(left, 'Abel').skills, []);
});

test('nobody can give orders to the people of another player', async () => {
  const ben = await addPlayer('Ben');
  await game.cities.settle(database, ben, () => 0);
  const [person] = (await look(0)).people;
  await assertProblem(game.people.assignPerson(database, ben, person!.id, null, minute(0)), 'personNotFound');
  await assertProblem(game.people.giveTool(database, ben, person!.id, null, minute(0)), 'personNotFound');
  await assertProblem(game.training.cancel(database, ben, person!.id, minute(0)), 'personNotFound');
  await assertProblem(game.buildings.upgrade(database, ben, farm.id, minute(0)), 'buildingNotFound');
});

test('rejects rules that name something unknown', async () => {
  const rules = await readGameRules(testRules);
  const [training] = rules.trainingTypes;
  const check = (changes: object) => () => checkTraining({ ...rules, trainingTypes: [{ ...training!, ...changes }] });
  check({})();
  assert.throws(check({ skill: 'magic' }), /unknown skill "magic"/);
  assert.throws(check({ toLevel: 4 }), /skills.json has 3 levels/);
  assert.throws(check({ taughtAt: 'moon' }), /unknown building "moon"/);
  assert.throws(check({ buildingLevel: 4 }), /the last level of "farm" is 3/);
  assert.throws(check({ requires: ['magic'] }), /unknown research "magic"/);
  assert.throws(check({ cost: { gold: 1 } }), /resource "gold"/);
  const tool = { skill: 'magic', percent: 1 };
  assert.throws(() => checkSkills({ ...rules, itemTypes: [{ ...rules.itemTypes[0]!, tool }] }), /items.json.*"magic"/);
});

test('the player manages people through the server', async () => {
  const server = createHttpServer({ game, database, secureCookies: false });
  const signUp = await server.inject({
    method: 'POST',
    url: '/api/accounts',
    payload: { email: 'cleo@example.com', password: 'a long password', playerName: 'Cleo' },
  });
  const cookies = { session: signUp.cookies[0]!.value };
  await server.inject({ method: 'PUT', url: '/api/cities/mine', cookies });
  const cityId = (await database.city.findFirstOrThrow({ where: { player: { name: 'Cleo' } } })).id;
  const { id: farmId } = await database.building.create({ data: { cityId, type: 'farm', x: 38, y: 26 } });
  const { id } = await database.person.findFirstOrThrow({ where: { cityId } });
  const send = (method: 'PUT' | 'POST' | 'DELETE', path: string, payload?: object) =>
    server.inject({ method, url: `/api/cities/mine/${path}`, cookies, ...(payload && { payload }) });

  assert.equal((await send('PUT', `people/${id}/work`, { buildingId: farmId })).json<CityEconomy>().freePeople, 9);
  assert.equal((await send('PUT', `people/${id}/work`, { buildingId: null })).json<CityEconomy>().freePeople, 10);
  assert.equal((await send('PUT', `people/${id}/work`, { buildingId: 'x' })).statusCode, 400);
  assert.deepEqual((await send('PUT', `people/${id}/tool`, { item: 'hoe' })).json(), { problem: 'noToolLeft' });
  assert.equal((await send('PUT', `people/${id}/tool`, { item: null })).statusCode, 200);
  const training = { training: 'lesson', personId: id };
  assert.equal((await send('POST', `buildings/${farmId}/training`, training)).json<CityEconomy>().freePeople, 9);
  assert.equal((await send('DELETE', `people/${id}/training`)).json<CityEconomy>().freePeople, 10);
  assert.equal((await send('POST', `buildings/${farmId}/upgrade`)).statusCode, 200);
  assert.equal((await send('DELETE', `buildings/${farmId}/upgrade`)).statusCode, 200);
  assert.equal((await server.inject({ method: 'DELETE', url: `/api/cities/mine/people/${id}/training` })).statusCode, 401);
  await server.close();
});
