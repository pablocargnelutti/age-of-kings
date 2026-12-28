import assert from 'node:assert/strict';
import path from 'node:path';
import { after, before, beforeEach, test } from 'node:test';
import { createHttpServer } from '../src/connections/http/httpServer.ts';
import type { PrismaClient } from '../src/database/database.ts';
import { getFootprint, measureGap } from '../src/game/buildings/logic/placement.ts';
import type { Building, BuildingRequest } from '../src/game/buildings/types/buildingTypes.ts';
import type { Game } from '../src/game/Game.ts';
import type { GameProblem } from '../src/game/GameError.ts';
import { GameMap } from '../src/game/map/GameMap.ts';
import { createPlayer } from '../src/game/players/players.ts';
import type { Player } from '../src/game/players/types/playerTypes.ts';
import { loadGame } from './loadGame.ts';
import { clearDatabase, openTestDatabase } from './testDatabase.ts';

const SIZE = 60;
const NOW = new Date('2027-01-01T00:00:00Z');

/** All valley, with a column of water at x = 24, a tree at (18, 25) and two places to start. */
function createMap(): GameMap {
  const tiles = SIZE * SIZE;
  const terrainLayer = new Uint8Array(tiles);
  for (let y = 0; y < SIZE; y++) terrainLayer[y * SIZE + 24] = 1;
  const resourceLayer = new Uint8Array(tiles);
  resourceLayer[25 * SIZE + 18] = 1;
  return new GameMap({
    id: 'field',
    name: 'Field',
    width: SIZE,
    height: SIZE,
    terrains: ['valley', 'water', 'snow'].map((id) => ({ id, color: '#000000', elevation: 0, passability: ['land'] })),
    passabilities: [{ id: 'land', color: '#000000', land: true, ship: false }],
    resources: ['none', 'wood'].map((id) => ({ id, color: '#000000' })),
    terrainLayer,
    passabilityLayer: new Uint8Array(tiles),
    resourceLayer,
    elevationLayer: new Float32Array(tiles),
    // Their centers cover from 18 to 21, and from 34 to 37.
    starts: [{ x: 20, y: 20 }, { x: 36, y: 20 }],
  });
}

let database: PrismaClient;
let game: Game;
let ana: Player;

before(async () => {
  database = await openTestDatabase('building');
  game = await loadGame(createMap(), { minDistanceBetweenCities: 10 });
});

beforeEach(async () => {
  await clearDatabase(database);
  ana = await addPlayer('Ana');
  await game.cities.settle(database, ana, () => 0);
});

after(() => database?.$disconnect());

async function addPlayer(name: string): Promise<Player> {
  const account = await database.account.create({ data: { email: `${name}@example.com`, passwordHash: '' } });
  return createPlayer(database, account.id, name);
}

function house(x: number, y: number): BuildingRequest {
  return { type: 'house', x, y, turn: 0 };
}

async function assertRejected(request: BuildingRequest, problem: GameProblem, player = ana): Promise<void> {
  await assert.rejects(game.buildings.build(database, player, request), { name: 'GameError', problem });
}

test('a building is under construction until its time passes', async () => {
  const built = await game.buildings.build(database, ana, { ...house(15, 20), turn: 3 }, NOW);
  assert.deepEqual(built, { id: built.id, type: 'house', x: 15, y: 20, turn: 3, secondsLeft: 60, buildSeconds: 60 });

  const finishAt = (date: Date) => database.building.update({ where: { id: built.id }, data: { finishedAt: date } });
  await finishAt(new Date(Date.now() + 15_000));
  const [, building] = (await game.cities.getSummary(database)).cities[0]!.buildings;
  assert.ok(building!.secondsLeft > 0 && building!.secondsLeft <= 15);

  await finishAt(new Date(Date.now() - 1));
  const [, finished] = (await game.cities.getSummary(database)).cities[0]!.buildings;
  assert.equal(finished!.secondsLeft, 0);
});

test('leaves from 1 to 3 free tiles to the closest building of the city', async () => {
  await assertRejected(house(17, 20), 'tooClose');
  await assertRejected(house(16, 20), 'tooClose');
  await assertRejected(house(12, 20), 'tooFar');
  // Diagonally it counts the same.
  await assertRejected(house(16, 16), 'tooClose');
  await assertRejected(house(12, 12), 'tooFar');
  await game.buildings.build(database, ana, house(13, 13));
});

test('the city grows from any of its buildings', async () => {
  await assertRejected(house(8, 20), 'tooFar');
  await game.buildings.build(database, ana, house(13, 20));
  await game.buildings.build(database, ana, house(8, 20));
});

test('rejects water, resources and the outside of the map', async () => {
  await assertRejected(house(23, 20), 'wrongTerrain');
  await assertRejected(house(18, 24), 'resourceInTheWay');
  await assertRejected(house(-1, 20), 'outsideMap');
});

test('rejects what cannot be built', async () => {
  await assertRejected({ ...house(15, 20), type: 'townCenter' }, 'cannotBuildType');
  await assertRejected({ ...house(15, 20), type: 'castle' }, 'cannotBuildType');
  await assertRejected(house(15, 20), 'noCity', await addPlayer('Ben'));
});

test('the buildings of others are in the way, but do not extend the city', async () => {
  const ben = await addPlayer('Ben');
  await game.cities.settle(database, ben);
  await assertRejected(house(38, 20), 'tooClose');
  await assertRejected(house(31, 20), 'tooFar');
  await game.buildings.build(database, ben, house(31, 20));
});

test('two requests at once cannot take the same place', async () => {
  const results = await Promise.allSettled([1, 2, 3].map(() => game.buildings.build(database, ana, house(15, 20))));
  assert.equal(results.filter(({ status }) => status === 'fulfilled').length, 1);
  assert.equal(await database.building.count(), 2);
});

test('demolishing frees the place, also during the construction', async () => {
  const built = await game.buildings.build(database, ana, house(15, 20));
  await game.buildings.demolish(database, ana, built.id);
  assert.equal(await database.building.count(), 1);
  await game.buildings.build(database, ana, house(15, 20));
});

test('the rest of the city stays when a building in the middle is demolished', async () => {
  const middle = await game.buildings.build(database, ana, house(13, 20));
  const far = await game.buildings.build(database, ana, house(8, 20));
  await game.buildings.demolish(database, ana, middle.id);
  const { buildings } = (await game.cities.getSummary(database)).cities[0]!;
  assert.deepEqual(buildings.map(({ id }) => id).slice(1), [far.id]);
});

test('nobody demolishes the center of a city, or what belongs to others', async () => {
  const [center] = (await game.cities.getSummary(database)).cities[0]!.buildings;
  await assert.rejects(game.buildings.demolish(database, ana, center!.id), { problem: 'cannotDemolish' });

  const built = await game.buildings.build(database, ana, house(15, 20));
  const ben = await addPlayer('Ben');
  await game.cities.settle(database, ben);
  await assert.rejects(game.buildings.demolish(database, ben, built.id), { problem: 'buildingNotFound' });
  assert.equal(await database.building.count({ where: { id: built.id } }), 1);
});

test('a quarter of a turn swaps the sides of a building', async () => {
  const [type] = (await game.cities.getSummary(database)).buildingTypes;
  const long = { ...type!, size: { x: 5, y: 2 } };
  assert.deepEqual(getFootprint(long, { x: 1, y: 1, turn: 2 }), { x: 1, y: 1, width: 5, height: 2 });
  assert.deepEqual(getFootprint(long, { x: 1, y: 1, turn: 1 }), { x: 1, y: 1, width: 2, height: 5 });
});

test('measures the gap between edges', () => {
  const tile = { x: 0, y: 0, width: 2, height: 2 };
  assert.equal(measureGap(tile, { ...tile, x: 2 }), 0);
  assert.equal(measureGap(tile, { ...tile, x: -5, y: 1 }), 3);
  assert.equal(measureGap(tile, { ...tile, x: 1, y: 1 }), -1);
});

test('answers with the new building, or with the problem', async () => {
  const map = createMap();
  const server = createHttpServer({ game, database, secureCookies: false });
  const signUp = await server.inject({
    method: 'POST',
    url: '/api/accounts',
    payload: { email: 'cleo@example.com', password: 'a long password', playerName: 'Cleo' },
  });
  const cookies = { session: signUp.cookies[0]!.value };
  await server.inject({ method: 'PUT', url: '/api/cities/mine', cookies });
  const build = (payload: object) =>
    server.inject({ method: 'POST', url: '/api/cities/mine/buildings', cookies, payload });

  const created = await build(house(31, 20));
  assert.equal(created.statusCode, 201);
  assert.equal(created.json<Building>().type, 'house');

  const rejected = await build(house(31, 20));
  assert.equal(rejected.statusCode, 409);
  assert.deepEqual(rejected.json(), { problem: 'tooClose' });

  assert.equal((await build({ ...house(31, 26), turn: 4 })).statusCode, 400);
  assert.equal((await build({ type: 'house' })).statusCode, 400);

  const demolish = (id: string) => server.inject({ method: 'DELETE', url: `/api/cities/mine/buildings/${id}`, cookies });
  const { id } = created.json<Building>();
  assert.equal((await demolish(id)).statusCode, 204);
  const missing = await demolish(id);
  assert.equal(missing.statusCode, 404);
  assert.deepEqual(missing.json(), { problem: 'buildingNotFound' });
  assert.equal((await demolish('1')).statusCode, 400);
  await server.close();
});
