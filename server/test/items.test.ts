import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import { createHttpServer } from '../src/connections/http/httpServer.ts';
import type { PrismaClient } from '../src/database/database.ts';
import type { BuildingType } from '../src/game/buildings/types/buildingTypes.ts';
import type { CityEconomy } from '../src/game/cities/types/cityTypes.ts';
import type { Game } from '../src/game/Game.ts';
import type { GameProblem } from '../src/game/GameError.ts';
import type { ItemType } from '../src/game/items/types/itemTypes.ts';
import { GameMap } from '../src/game/map/GameMap.ts';
import { createPlayer } from '../src/game/players/players.ts';
import type { Player } from '../src/game/players/types/playerTypes.ts';
import { checkItems } from '../src/game/rules/logic/checkItems.ts';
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
  database = await openTestDatabase('items');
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

function make(item: string, amount: number, minutes: number, buildingId = centerId): Promise<CityEconomy> {
  return game.items.make(database, ana, buildingId, item, amount, minute(minutes));
}

function look(minutes: number): Promise<CityEconomy> {
  return game.cities.getEconomy(database, ana, minute(minutes));
}

function countOf({ items }: CityEconomy, id: string): number {
  return items.find(({ item }) => item === id)!.amount;
}

function woodOf({ stock }: CityEconomy): number {
  return stock.find(({ resource }) => resource === 'wood')!.amount;
}

async function assertProblem(action: Promise<unknown>, problem: GameProblem): Promise<void> {
  await assert.rejects(action, { name: 'GameError', problem });
}

test('items are paid at once and arrive one by one', async () => {
  const started = await make('axe', 3, 0);
  assert.equal(woodOf(started), 70);
  assert.equal(started.freePeople, 8);
  assert.equal(countOf(started, 'axe'), 0);
  assert.equal(started.secondsToNextChange, 60);
  const { current } = started.craftPlaces[0]!;
  assert.deepEqual(current, { item: 'axe', amount: 3, made: 0, secondsEach: 60, secondsLeft: 180 });

  const later = await look(1.5);
  assert.equal(countOf(later, 'axe'), 1);
  assert.equal(later.craftPlaces[0]!.current!.made, 1);
  assert.equal(later.secondsToNextChange, 30);

  const finished = await look(3);
  assert.equal(countOf(finished, 'axe'), 3);
  assert.equal(finished.freePeople, 10);
  assert.equal(finished.craftPlaces[0]!.current, null);
  assert.equal(finished.secondsToNextChange, null);
  assert.equal(countOf(await look(100), 'axe'), 3);
});

test('a new order keeps what the one before it made', async () => {
  await make('axe', 2, 0);
  await assertProblem(make('axe', 1, 1), 'alreadyMaking');
  const again = await make('axe', 1, 5);
  assert.equal(woodOf(again), 70);
  assert.equal(countOf(again, 'axe'), 2);
  assert.equal(countOf(await look(6), 'axe'), 3);
});

test('cancelling pays back what was not started, and keeps what is finished', async () => {
  await make('axe', 5, 0);
  const cancelled = await game.items.cancel(database, ana, centerId, minute(1.5));
  // One is made, one is lost and three come back.
  assert.equal(woodOf(cancelled), 80);
  assert.equal(countOf(cancelled, 'axe'), 1);
  assert.equal(cancelled.freePeople, 10);
  assert.equal(countOf(await look(10), 'axe'), 1);
  await assertProblem(game.items.cancel(database, ana, centerId, minute(10)), 'notMaking');
});

test('demolishing the building does the same as cancelling', async () => {
  const farm = await game.buildings.build(database, ana, { type: 'farm', x: 18, y: 24, turn: 0 }, START);
  await assertProblem(make('hoe', 1, 1, farm.id), 'cannotMakeThere');
  await make('hoe', 4, 2, farm.id);
  await game.buildings.demolish(database, ana, farm.id, minute(3.5));
  const left = await look(10);
  assert.equal(countOf(left, 'hoe'), 1);
  assert.equal(woodOf(left), 90);
});

test('demolishing also keeps what an order had already finished', async () => {
  const farm = await game.buildings.build(database, ana, { type: 'farm', x: 18, y: 24, turn: 0 }, START);
  await make('hoe', 2, 2, farm.id);
  await game.buildings.demolish(database, ana, farm.id, minute(20));
  const left = await look(20);
  assert.equal(countOf(left, 'hoe'), 2);
  assert.equal(woodOf(left), 90);
});

test('rejects what cannot be made', async () => {
  await assertProblem(make('hoe', 1, 0), 'cannotMakeThere');
  await assertProblem(make('wand', 1, 0), 'cannotMakeThere');
  await assertProblem(make('axe', 11, 0), 'notEnoughResources');
  await assertProblem(make('statue', 1, 0), 'notEnoughPeople');
  await assertProblem(make('bow', 1, 0), 'researchMissing');
  await game.research.start(database, ana, centerId, 'tools', START);
  assert.equal(countOf(await make('bow', 1, 2), 'bow'), 0);
  assert.equal(woodOf(await look(2)), 80);
});

test('a building can study and make items at the same time, with different people', async () => {
  await game.research.start(database, ana, centerId, 'tools', START);
  assert.equal((await make('axe', 1, 0)).freePeople, 6);
});

test('two requests at once start it only once', async () => {
  const results = await Promise.allSettled([make('axe', 1, 0), make('axe', 1, 0)]);
  assert.equal(results.filter(({ status }) => status === 'fulfilled').length, 1);
  assert.equal(woodOf(await look(0)), 90);
});

test('each player has their own items', async () => {
  const ben = await addPlayer('Ben');
  await game.cities.settle(database, ben);
  await make('axe', 1, 0);
  assert.equal(countOf(await game.cities.getEconomy(database, ben, minute(5)), 'axe'), 0);
  await assertProblem(game.items.make(database, ben, centerId, 'axe', 1, minute(5)), 'buildingNotFound');
  await assertProblem(game.items.cancel(database, ben, centerId, minute(0.5)), 'buildingNotFound');
});

test('rejects rules that name something unknown', () => {
  const item: ItemType = {
    id: 'a',
    name: 'A',
    madeAt: 'forge',
    requires: [],
    cost: {},
    craftSeconds: 1,
    crafters: 0,
    tags: [],
    attributes: {},
    modifiers: [],
    buildingLevel: 1,
  };
  const check = (changes: Partial<ItemType>) => () =>
    checkItems([{ ...item, ...changes }], [{ id: 'forge' } as BuildingType], [], []);
  check({})();
  assert.throws(check({ madeAt: 'moon' }), /"madeAt" of "a" has the unknown building "moon"/);
  assert.throws(check({ cost: { gold: 1 } }), /"cost" of "a" has the resource "gold"/);
  assert.throws(check({ requires: ['magic'] }), /unknown research "magic"/);
});

test('the player makes items through the server', async () => {
  const server = createHttpServer({ game, database, secureCookies: false });
  const signUp = await server.inject({
    method: 'POST',
    url: '/api/accounts',
    payload: { email: 'cleo@example.com', password: 'a long password', playerName: 'Cleo' },
  });
  const cookies = { session: signUp.cookies[0]!.value };
  await server.inject({ method: 'PUT', url: '/api/cities/mine', cookies });
  const economy = await server.inject({ url: '/api/cities/mine/economy', cookies });
  const { buildingId } = economy.json<CityEconomy>().craftPlaces[0]!;
  const url = `/api/cities/mine/buildings/${buildingId}/items`;
  const start = (payload: object) => server.inject({ method: 'POST', url, cookies, payload });

  for (const amount of [0, -1, 1.5, 1001]) assert.equal((await start({ item: 'axe', amount })).statusCode, 400);
  assert.equal((await start({ item: 'axe', amount: 2 })).json<CityEconomy>().freePeople, 8);
  const repeated = await start({ item: 'axe', amount: 1 });
  assert.equal(repeated.statusCode, 409);
  assert.deepEqual(repeated.json(), { problem: 'alreadyMaking' });
  const cancelled = await server.inject({ method: 'DELETE', url, cookies });
  assert.equal(cancelled.json<CityEconomy>().freePeople, 10);
  assert.equal((await server.inject({ method: 'DELETE', url })).statusCode, 401);
  await server.close();
});
