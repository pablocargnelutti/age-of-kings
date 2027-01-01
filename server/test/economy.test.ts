import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import { createHttpServer } from '../src/connections/http/httpServer.ts';
import type { PrismaClient } from '../src/database/database.ts';
import type { Building, BuildingRequest, BuildingType } from '../src/game/buildings/types/buildingTypes.ts';
import type { CityEconomy } from '../src/game/cities/types/cityTypes.ts';
import type { Game } from '../src/game/Game.ts';
import type { GameProblem } from '../src/game/GameError.ts';
import { GameMap } from '../src/game/map/GameMap.ts';
import { createPlayer } from '../src/game/players/players.ts';
import type { Player } from '../src/game/players/types/playerTypes.ts';
import { advanceCity } from '../src/game/cities/logic/advanceCity.ts';
import type { Amounts } from '../src/game/resources/types/resourceTypes.ts';
import { measureProduction } from '../src/game/resources/logic/production.ts';
import { readGameRules } from '../src/game/rules/gameRules.ts';
import { loadGame, testRules } from './loadGame.ts';
import { clearDatabase, openTestDatabase } from './testDatabase.ts';

const SIZE = 100;
const START = new Date('2100-01-01T00:00:00Z');

/** Three trees around (30, 20), a forest from (45, 0) to (59, 9), a row of them at x = 71 and a mountain with trees from x = 80. */
function createMap(): GameMap {
  const tiles = SIZE * SIZE;
  const terrainLayer = new Uint8Array(tiles);
  const resourceLayer = new Uint8Array(tiles);
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const isMountain = x >= 80;
      if (isMountain) terrainLayer[y * SIZE + x] = 1;
      if (isMountain || (x >= 45 && x < 60 && y < 10) || (x === 30 && y >= 20 && y < 23) || (x === 71 && y >= 40)) resourceLayer[y * SIZE + x] = 1;
    }
  }
  return new GameMap({
    id: 'woods',
    name: 'Woods',
    width: SIZE,
    height: SIZE,
    terrains: ['valley', 'mountain', 'snow'].map((id) => ({ id, color: '#000000', elevation: 0, passability: ['land'] })),
    passabilities: [{ id: 'land', color: '#000000', land: true, ship: false }],
    resources: ['none', 'wood'].map((id) => ({ id, color: '#000000' })),
    terrainLayer,
    passabilityLayer: new Uint8Array(tiles),
    resourceLayer,
    elevationLayer: new Float32Array(tiles),
    // Its center covers from 38 to 41, and from 20 to 23.
    starts: [{ x: 40, y: 22 }],
  });
}

let database: PrismaClient;
let game: Game;
let ana: Player;

before(async () => {
  database = await openTestDatabase('economy');
  game = await loadGame(createMap());
});

beforeEach(async () => {
  await clearDatabase(database);
  const account = await database.account.create({ data: { email: 'ana@example.com', passwordHash: '' } });
  ana = await createPlayer(database, account.id, 'Ana');
  await game.cities.settle(database, ana);
  await database.city.updateMany({ data: { stockCountedAt: START } });
  await database.building.updateMany({ data: { finishedAt: START } });
});

after(() => database?.$disconnect());

function minute(minutes: number): Date {
  return new Date(START.getTime() + minutes * 60_000);
}

const FARM: BuildingRequest = { type: 'farm', x: 38, y: 26, turn: 0 };
const CAMP: BuildingRequest = { type: 'lumberCamp', x: 50, y: 11, turn: 0 };

function build(request: BuildingRequest, minutes = 0): Promise<Building> {
  return game.buildings.build(database, ana, request, minute(minutes));
}

function assign({ id }: Building, workers: number, minutes: number): Promise<CityEconomy> {
  return game.people.assignWorkers(database, ana, id, workers, minute(minutes));
}

async function amountOf(resource: string, minutes: number): Promise<number> {
  const { stock } = await game.cities.getEconomy(database, ana, minute(minutes));
  return stock.find((item) => item.resource === resource)!.amount;
}

async function assertProblem(action: Promise<unknown>, problem: GameProblem): Promise<void> {
  await assert.rejects(action, { name: 'GameError', problem });
}

function assertNear(actual: number, expected: number): void {
  assert.ok(Math.abs(actual - expected) < 0.001, `${actual} is not ${expected}`);
}

test('a new city has its people free and its starting stock', async () => {
  const [center] = (await game.cities.getSummary(database)).cities[0]!.buildings;
  const { buildingTypes, researchTypes, itemTypes, trainingTypes } = await game.cities.getSummary(database);
  const place = { buildingId: center!.id, buildingType: 'townCenter' };
  const economy = await game.cities.getEconomy(database, ana, minute(5));
  assert.equal(economy.people.length, 10);
  assert.deepEqual(economy, {
    people: economy.people,
    freePeople: 10,
    buildings: [
      {
        ...place,
        level: 1,
        upgrade: null,
        nextLevel: null,
        attributes: {},
        trainingTypes: trainingTypes.filter(({ taughtAt }) => taughtAt === 'townCenter'),
      },
    ],
    stock: [
      { resource: 'food', amount: 0, capacity: 200, perMinute: 0 },
      { resource: 'wood', amount: 100, capacity: 200, perMinute: 0 },
    ],
    workplaces: [],
    studyPlaces: [
      { ...place, current: null, researchTypes: researchTypes.filter(({ studiedAt }) => studiedAt === 'townCenter') },
    ],
    items: ['axe', 'bow', 'hoe', 'statue'].map((item) => ({ item, amount: 0, inUse: 0, attributes: {} })),
    craftPlaces: [{ ...place, current: null, itemTypes: itemTypes.filter(({ madeAt }) => madeAt === 'townCenter') }],
    researched: [],
    buildingTypes,
    researchTypes,
    secondsToNextChange: null,
  });
});

test('each extra worker adds a little less', () => {
  const work = { produces: 'food', maxWorkers: 8, perMinuteWithOneWorker: 3, workerExponent: 0.85 };
  const made = [0, 1, 4, 8].map((workers) => Math.round(measureProduction(work, Array(workers).fill(1)) * 10) / 10);
  assert.deepEqual(made, [0, 3, 9.7, 17.6]);
});

test('a farm makes food for the people who work in it, also while nobody looks', async () => {
  const farm = await build(FARM);
  const economy = await assign(farm, 1, 2);
  assert.equal(economy.freePeople, 9);
  assert.deepEqual(economy.workplaces, [
    { buildingId: farm.id, produces: 'food', workers: 1, maxWorkers: 8, typeMaxWorkers: 8, perMinute: 3 },
  ]);
  assertNear(await amountOf('food', 12), 30);

  // The time before the change counts with the workers of before.
  await assign(farm, 0, 22);
  assertNear(await amountOf('food', 100), 60);
});

test('the stock stops at the capacity, which includes only finished buildings', async () => {
  const farm = await build(FARM);
  const during = await game.cities.getEconomy(database, ana, minute(1));
  assert.equal(during.stock[0]!.capacity, 200);
  assert.deepEqual(during.workplaces, []);
  assert.equal(during.secondsToNextChange, 60);

  const { stock } = await assign(farm, 8, 2);
  assert.equal(stock[0]!.capacity, 400);
  assert.equal(await amountOf('food', 10_000), 400);
});

test('counts apart the time before and after a building that makes room', async () => {
  const rules = await readGameRules(testRules);
  const type = (changes: Partial<BuildingType>): BuildingType => ({
    id: '',
    name: '',
    model: '',
    buildable: true,
    size: { x: 1, y: 1 },
    terrains: [],
    tags: [],
    levels: [],
    storage: {},
    attributes: {},
    ...changes,
  });
  const work = { produces: 'food', maxWorkers: 1, perMinuteWithOneWorker: 10, workerExponent: 1 };
  const buildings = [
    { id: 'farm', type: type({ storage: { food: 50 }, work }), finishedAt: minute(0) },
    { id: 'barn', type: type({ storage: { food: 100 } }), finishedAt: minute(20) },
  ];
  const task = { kind: 'work', buildingId: 'farm', skill: null, training: null, startedAt: minute(0), endsAt: null } as const;
  const people = [{ id: 'ada', name: 'Ada', experience: {}, tool: null, task }];
  const count = (stock: Amounts, now: Date) =>
    advanceCity({ stock, people }, buildings, [], rules, minute(0), now).stock;
  // Full from minute 5 to 20, and then 10 per minute again.
  assert.deepEqual(count({ food: 0 }, minute(22)), { food: 70 });
  // What does not fit stays, but it does not grow.
  assert.deepEqual(count({ food: 80 }, minute(10)), { food: 80 });
});

test('rejects workers that do not fit, or that the city does not have', async () => {
  const farm = await build(FARM);
  await assertProblem(assign(farm, 1, 1), 'cannotWorkThere');
  await assertProblem(assign(farm, 9, 2), 'tooManyWorkers');
  await assign(farm, 8, 2);

  const camp = await build(CAMP, 2);
  await assertProblem(assign(camp, 3, 4), 'notEnoughPeople');
  assert.equal((await assign(camp, 2, 4)).freePeople, 0);

  const [center] = (await game.cities.getSummary(database)).cities[0]!.buildings;
  await assertProblem(assign(center!, 1, 4), 'cannotWorkThere');
});

test('two requests at once cannot use the same people', async () => {
  const farms = [await build(FARM), await build({ ...FARM, y: 32 })];
  const results = await Promise.allSettled(farms.map((farm) => assign(farm, 8, 3)));
  assert.equal(results.filter(({ status }) => status === 'fulfilled').length, 1);
});

test('building costs wood', async () => {
  const house = { type: 'house', x: 43, y: 20, turn: 0 };
  await build(house);
  assert.equal(await amountOf('wood', 0), 70);
  await assertProblem(build({ type: 'watchtower', x: 43, y: 24, turn: 0 }), 'notEnoughResources');
  // A rejected building costs nothing.
  await assertProblem(build(house), 'tooClose');
  assert.equal(await amountOf('wood', 0), 70);
});

test('two requests at once cannot spend the same wood', async () => {
  const places = [{ x: 43, y: 18 }, { x: 43, y: 22 }];
  const results = await Promise.allSettled(places.map((place) => build({ type: 'workshop', ...place, turn: 0 })));
  assert.equal(results.filter(({ status }) => status === 'fulfilled').length, 1);
  assert.equal(await amountOf('wood', 0), 40);
});

test('a lumber camp can be far from the city, but not too far, and the city does not grow from it', async () => {
  await build(CAMP);
  await assertProblem(build({ type: 'house', x: 54, y: 11, turn: 0 }), 'tooFar');
  // The trees are close to both, but the middle of the second is more than 40 tiles away from the center.
  await build({ ...CAMP, x: 72, y: 40 });
  await assertProblem(build({ ...CAMP, x: 72, y: 48 }), 'tooFarFromCenter');
});

test('a lumber camp admits one worker for each tree nearby', async () => {
  // Three trees, all of them next to it.
  const camp = await build({ ...CAMP, x: 31, y: 20 });
  assert.equal((await assign(camp, 3, 2)).workplaces[0]!.maxWorkers, 3);
  await assertProblem(assign(camp, 4, 2), 'tooManyWorkers');
  // The trees on a mountain do not count.
  await assertProblem(build({ ...CAMP, x: 75, y: 30 }), 'nothingToGather');
});

test('demolishing frees the workers and keeps what they made', async () => {
  const farm = await build(FARM);
  await assign(farm, 8, 2);
  await game.buildings.demolish(database, ana, farm.id, minute(1000));
  const { freePeople, stock } = await game.cities.getEconomy(database, ana, minute(2000));
  assert.equal(freePeople, 10);
  assert.deepEqual(stock[0], { resource: 'food', amount: 400, capacity: 200, perMinute: 0 });
});

test('the player sees their economy and changes it', async () => {
  const server = createHttpServer({ game, database, secureCookies: false });
  await clearDatabase(database);
  const signUp = await server.inject({
    method: 'POST',
    url: '/api/accounts',
    payload: { email: 'cleo@example.com', password: 'a long password', playerName: 'Cleo' },
  });
  const cookies = { session: signUp.cookies[0]!.value };
  const url = '/api/cities/mine/economy';
  assert.deepEqual((await server.inject({ url, cookies })).json(), { problem: 'noCity' });
  await server.inject({ method: 'PUT', url: '/api/cities/mine', cookies });
  assert.equal((await server.inject({ url, cookies })).json<CityEconomy>().freePeople, 10);

  const farm = await database.building.create({
    data: { cityId: (await database.city.findFirstOrThrow()).id, type: 'farm', x: 38, y: 26 },
  });
  const assignTo = (workers: unknown) =>
    server.inject({ method: 'PUT', url: `/api/cities/mine/buildings/${farm.id}/workers`, cookies, payload: { workers } });
  assert.equal((await assignTo(3)).json<CityEconomy>().freePeople, 7);
  assert.equal((await assignTo(-1)).statusCode, 400);
  const rejected = await assignTo(9);
  assert.equal(rejected.statusCode, 409);
  assert.deepEqual(rejected.json(), { problem: 'tooManyWorkers' });
  await server.close();
});
