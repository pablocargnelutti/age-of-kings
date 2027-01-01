import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import { createHttpServer } from '../src/connections/http/httpServer.ts';
import type { PrismaClient } from '../src/database/database.ts';
import { improveBuilding } from '../src/game/buildings/logic/improveBuilding.ts';
import type { Building, BuildingRequest, BuildingType } from '../src/game/buildings/types/buildingTypes.ts';
import type { CityEconomy } from '../src/game/cities/types/cityTypes.ts';
import type { Game } from '../src/game/Game.ts';
import type { GameProblem } from '../src/game/GameError.ts';
import { GameMap } from '../src/game/map/GameMap.ts';
import { createPlayer } from '../src/game/players/players.ts';
import type { Player } from '../src/game/players/types/playerTypes.ts';
import type { ResearchEffect, ResearchType } from '../src/game/research/types/researchTypes.ts';
import { checkResearch } from '../src/game/rules/logic/checkResearch.ts';
import { loadGame } from './loadGame.ts';
import { clearDatabase, openTestDatabase } from './testDatabase.ts';

const SIZE = 60;
const START = new Date('2100-01-01T00:00:00Z');

/** All valley, with two places to start. The center of the first covers from 18 to 21. */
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

before(async () => {
  database = await openTestDatabase('research');
  game = await loadGame(createMap(), { minDistanceBetweenCities: 10 });
});

beforeEach(async () => {
  await clearDatabase(database);
  ana = await addPlayer('Ana');
  await game.cities.settle(database, ana, () => 0);
  await database.city.updateMany({ data: { stockCountedAt: START } });
  await database.building.updateMany({ data: { finishedAt: START } });
  centerId = (await database.building.findFirstOrThrow()).id;
});

after(() => database?.$disconnect());

async function addPlayer(name: string): Promise<Player> {
  const account = await database.account.create({ data: { email: `${name}@example.com`, passwordHash: '' } });
  return createPlayer(database, account.id, name);
}

function minute(minutes: number): Date {
  return new Date(START.getTime() + minutes * 60_000);
}

const FARM: BuildingRequest = { type: 'farm', x: 18, y: 24, turn: 0 };
const LIBRARY: BuildingRequest = { type: 'library', x: 24, y: 18, turn: 0 };

function build(request: BuildingRequest, minutes: number): Promise<Building> {
  return game.buildings.build(database, ana, request, minute(minutes));
}

function study(research: string, minutes: number, buildingId = centerId): Promise<CityEconomy> {
  return game.research.start(database, ana, buildingId, research, minute(minutes));
}

function look(minutes: number): Promise<CityEconomy> {
  return game.cities.getEconomy(database, ana, minute(minutes));
}

async function assertProblem(action: Promise<unknown>, problem: GameProblem): Promise<void> {
  await assert.rejects(action, { name: 'GameError', problem });
}

function assertNear(actual: number, expected: number): void {
  assert.ok(Math.abs(actual - expected) < 0.001, `${actual} is not ${expected}`);
}

test('a research costs resources and occupies people until its time passes', async () => {
  const started = await study('tools', 0);
  assert.equal(started.freePeople, 8);
  assert.equal(started.stock[1]!.amount, 80);
  assert.deepEqual(started.studyPlaces[0]!.current, { research: 'tools', secondsLeft: 120, totalSeconds: 120 });
  assert.equal(started.secondsToNextChange, 120);
  assert.deepEqual(started.researched, []);

  const finished = await look(2);
  assert.equal(finished.freePeople, 10);
  assert.equal(finished.studyPlaces[0]!.current, null);
  assert.deepEqual(finished.researched, ['tools']);
});

test('a building can need research, which has to be finished', async () => {
  await assertProblem(build(LIBRARY, 0), 'researchMissing');
  await study('tools', 0);
  await assertProblem(build(LIBRARY, 1), 'researchMissing');
  await build(LIBRARY, 2);
});

test('research can need other research', async () => {
  const farm = await build(FARM, 0);
  await assertProblem(study('barns', 2, farm.id), 'researchMissing');
  await study('tools', 2);
  await assertProblem(study('barns', 3, farm.id), 'researchMissing');
  await study('barns', 4, farm.id);
});

test('each research has its kind of building, which has to be finished', async () => {
  await assertProblem(study('barns', 0), 'cannotStudyThere');
  await assertProblem(study('magic', 0), 'cannotStudyThere');
  const farm = await build(FARM, 0);
  await assertProblem(study('barns', 1, farm.id), 'cannotStudyThere');
});

test('a building studies one thing at a time, and nothing is studied twice', async () => {
  await study('tools', 0);
  await assertProblem(study('tools', 1), 'alreadyResearched');
  await assertProblem(study('treasure', 1), 'alreadyStudying');
  await assertProblem(study('tools', 5), 'alreadyResearched');
});

test('rejects what the city cannot pay, or has no people for', async () => {
  await assertProblem(study('treasure', 0), 'notEnoughResources');
  await assertProblem(study('census', 0), 'notEnoughPeople');
  const farm = await build(FARM, 0);
  await study('tools', 2);
  await assertProblem(game.people.assignWorkers(database, ana, farm.id, 9, minute(2)), 'tooManyWorkers');
  assert.equal((await game.people.assignWorkers(database, ana, farm.id, 8, minute(2))).freePeople, 0);
});

test('two requests at once start it only once', async () => {
  const results = await Promise.allSettled([study('tools', 0), study('tools', 0)]);
  assert.equal(results.filter(({ status }) => status === 'fulfilled').length, 1);
  assert.equal((await look(0)).stock[1]!.amount, 80);
});

test('production grows from the moment when the research is finished', async () => {
  const farm = await build(FARM, 0);
  await game.people.assignWorkers(database, ana, farm.id, 1, minute(2));
  await study('tools', 2);
  // 3 per minute for 2 minutes, and then 4.5 for 10.
  const { stock, workplaces } = await look(14);
  assertNear(stock[0]!.amount, 51);
  assertNear(stock[0]!.perMinute, 4.5);
  assertNear(workplaces[0]!.perMinute, 4.5);
});

test('storage and construction improve too', async () => {
  await study('tools', 0);
  assert.equal((await build({ type: 'house', x: 24, y: 20, turn: 0 }, 1)).buildSeconds, 60);
  const farm = await build(FARM, 2);
  assert.equal(farm.buildSeconds, 60);
  const house = (await look(3)).buildingTypes.find(({ id }) => id === 'house');
  assert.equal(house!.buildSeconds, 30);

  await study('barns', 3, farm.id);
  assert.deepEqual((await look(3)).stock.map(({ capacity }) => capacity), [400, 200]);
  assert.deepEqual((await look(4)).stock.map(({ capacity }) => capacity), [500, 250]);
});

test('an effect can be only for a building, or for a resource', () => {
  const farm: BuildingType = {
    id: 'farm',
    name: 'Farm',
    model: 'farm',
    buildable: true,
    size: { x: 4, y: 4 },
    terrains: ['valley'],
    buildSeconds: 100,
    requires: [],
    upgrades: [],
    cost: { wood: 50, stone: 50 },
    storage: { food: 200, wood: 100 },
    work: { produces: 'food', maxWorkers: 8, perMinuteWithOneWorker: 3, workerExponent: 1 },
  };
  const improve = (...effects: ResearchEffect[]) =>
    improveBuilding(farm, effects.map((effect) => ({ effect, since: START })), START);

  assert.equal(improve({ type: 'buildTime', building: 'farm', percent: -5 }).buildSeconds, 95);
  assert.deepEqual(improve({ type: 'buildTime', building: 'house', percent: -5 }), farm);
  // They add up, and nothing goes below zero.
  assert.equal(improve({ type: 'buildTime', percent: -5 }, { type: 'buildTime', building: 'farm', percent: -20 }).buildSeconds, 75);
  assert.equal(improve({ type: 'buildTime', percent: -80 }, { type: 'buildTime', percent: -80 }).buildSeconds, 0);

  assert.deepEqual(improve({ type: 'cost', percent: -10 }).cost, { wood: 45, stone: 45 });
  assert.deepEqual(improve({ type: 'cost', resource: 'wood', percent: -10 }).cost, { wood: 45, stone: 50 });
  assert.deepEqual(improve({ type: 'storage', resource: 'food', percent: 10 }).storage, { food: 220, wood: 100 });
  assert.equal(improve({ type: 'maxWorkers', building: 'farm', amount: 2 }).work!.maxWorkers, 10);
  assert.equal(improve({ type: 'production', resource: 'food', percent: 50 }).work!.perMinuteWithOneWorker, 4.5);
  assert.equal(improve({ type: 'production', resource: 'wood', percent: 50 }).work!.perMinuteWithOneWorker, 3);

  const later = [{ effect: { type: 'buildTime', percent: -5 } as const, since: minute(1) }];
  assert.equal(improveBuilding(farm, later, START).buildSeconds, 100);
});

test('research lowers the cost of a building, and makes room for more people', async () => {
  const farm = await build(FARM, 0);
  await study('crews', 2, farm.id);
  await assertProblem(game.people.assignWorkers(database, ana, farm.id, 9, minute(2)), 'tooManyWorkers');
  assert.equal((await game.people.assignWorkers(database, ana, farm.id, 10, minute(3))).workplaces[0]!.maxWorkers, 10);

  // A house costs 30, and now a tenth less.
  await build({ type: 'house', x: 24, y: 20, turn: 0 }, 3);
  assert.equal((await look(3)).stock[1]!.amount, 73);
});

test('cancelling loses what was paid, and it can start again', async () => {
  await study('tools', 0);
  const { freePeople, stock } = await game.research.cancel(database, ana, centerId, minute(1));
  assert.equal(freePeople, 10);
  assert.equal(stock[1]!.amount, 80);
  assert.deepEqual((await look(10)).researched, []);
  await assertProblem(game.research.cancel(database, ana, centerId, minute(10)), 'notStudying');

  await study('tools', 10);
  await assertProblem(game.research.cancel(database, ana, centerId, minute(12)), 'notStudying');
});

test('demolishing a building loses what is being studied there, but not what is known', async () => {
  await study('tools', 0);
  const farm = await build(FARM, 0);
  await study('barns', 2, farm.id);
  await game.buildings.demolish(database, ana, farm.id, minute(2.5));
  assert.deepEqual((await look(10)).researched, ['tools']);

  const other = await build(FARM, 10);
  await study('barns', 12, other.id);
  await game.buildings.demolish(database, ana, other.id, minute(13));
  assert.deepEqual((await look(13)).researched, ['tools', 'barns']);
});

test('each player has their own research and buildings', async () => {
  const ben = await addPlayer('Ben');
  await game.cities.settle(database, ben);
  await study('tools', 0);
  assert.deepEqual((await game.cities.getEconomy(database, ben, minute(5))).researched, []);
  await assertProblem(game.research.start(database, ben, centerId, 'tools', minute(5)), 'buildingNotFound');
  await assertProblem(game.research.cancel(database, ben, centerId, minute(1)), 'buildingNotFound');
});

test('rejects rules that name something unknown, or that need each other', () => {
  const place = (id: string, requires: string[] = []): BuildingType => ({
    id,
    name: id,
    model: 'house',
    buildable: true,
    upgrades: [],
    size: { x: 1, y: 1 },
    terrains: ['valley'],
    buildSeconds: 0,
    requires,
    cost: {},
    storage: {},
  });
  const research = (id: string, changes: Partial<ResearchType> = {}): ResearchType => ({
    id,
    name: id,
    studiedAt: 'center',
    requires: [],
    cost: {},
    researchSeconds: 0,
    researchers: 0,
    effects: [],
    ...changes,
  });
  const center = place('center');
  const check = (types: ResearchType[], others: BuildingType[] = []) => () =>
    checkResearch(types, [center, ...others], [], center);

  check([research('a'), research('b', { studiedAt: 'school' })], [place('school', ['a'])])();
  assert.throws(check([research('a', { studiedAt: 'moon' })]), /unknown building "moon"/);
  const improve = (effect: ResearchEffect) => check([research('a', { effects: [effect] })]);
  assert.throws(improve({ type: 'buildTime', building: 'moon', percent: 1 }), /"effects" of "a" has the unknown building "moon"/);
  assert.throws(improve({ type: 'maxWorkers', building: 'center', amount: 1 }), /"center", where nobody works/);
  assert.throws(improve({ type: 'cost', resource: 'gold', percent: 1 }), /"a" has the resource "gold"/);
  assert.throws(check([], [place('school', ['a'])]), /unknown research "a"/);
  assert.throws(check([research('a', { cost: { gold: 1 } })]), /"a" has the resource "gold"/);
  const circle = [research('a', { requires: ['b'] }), research('b', { requires: ['a'] }), research('c')];
  assert.throws(check(circle), /"a", "b" can never be studied/);
  // It can only be studied in the building that it allows.
  assert.throws(check([research('a', { studiedAt: 'school' })], [place('school', ['a'])]), /"a" can never be studied/);
});

test('the player studies through the server', async () => {
  const server = createHttpServer({ game, database, secureCookies: false });
  const signUp = await server.inject({
    method: 'POST',
    url: '/api/accounts',
    payload: { email: 'cleo@example.com', password: 'a long password', playerName: 'Cleo' },
  });
  const cookies = { session: signUp.cookies[0]!.value };
  await server.inject({ method: 'PUT', url: '/api/cities/mine', cookies });
  const economy = await server.inject({ url: '/api/cities/mine/economy', cookies });
  const { buildingId } = economy.json<CityEconomy>().studyPlaces[0]!;
  const url = `/api/cities/mine/buildings/${buildingId}/research`;
  const start = (payload: object) => server.inject({ method: 'POST', url, cookies, payload });

  assert.equal((await start({ research: 'tools' })).json<CityEconomy>().freePeople, 8);
  const repeated = await start({ research: 'tools' });
  assert.equal(repeated.statusCode, 409);
  assert.deepEqual(repeated.json(), { problem: 'alreadyResearched' });
  assert.equal((await start({})).statusCode, 400);
  const cancelled = await server.inject({ method: 'DELETE', url, cookies });
  assert.equal(cancelled.json<CityEconomy>().freePeople, 10);
  assert.equal((await server.inject({ method: 'DELETE', url })).statusCode, 401);
  await server.close();
});
