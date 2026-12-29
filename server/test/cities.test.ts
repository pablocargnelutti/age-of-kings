import assert from 'node:assert/strict';
import path from 'node:path';
import { after, before, beforeEach, test } from 'node:test';
import { createHttpServer } from '../src/connections/http/httpServer.ts';
import type { PrismaClient } from '../src/database/database.ts';
import type { BuildingType } from '../src/game/buildings/types/buildingTypes.ts';
import type { CitiesSummary, CityRules } from '../src/game/cities/types/cityTypes.ts';
import { Game } from '../src/game/Game.ts';
import type { GameMap } from '../src/game/map/GameMap.ts';
import { loadMap } from '../src/game/map/GameMap.ts';
import { createPlayer } from '../src/game/players/players.ts';
import type { Player } from '../src/game/players/types/playerTypes.ts';
import { readGameRules } from '../src/game/rules/gameRules.ts';
import { loadGame, testRules } from './loadGame.ts';
import { clearDatabase, openTestDatabase } from './testDatabase.ts';

const mapsDirectory = path.join(import.meta.dirname, '../maps');
const isFull = { name: 'GameError', problem: 'worldFull' };

let database: PrismaClient;
/** The small one, with fewer places to start. */
let map: GameMap;
let game: Game;

before(async () => {
  database = await openTestDatabase('cities');
  map = await loadMap(mapsDirectory, 'map2');
  game = await loadGame(map);
});

beforeEach(() => clearDatabase(database));
after(() => database?.$disconnect());

async function createPlayers(count: number): Promise<Player[]> {
  const players: Player[] = [];
  for (let i = 0; i < count; i++) {
    const account = await database.account.create({ data: { email: `${i}@example.com`, passwordHash: '' } });
    players.push(await createPlayer(database, account.id, `Player ${i}`));
  }
  return players;
}

test('a new player gets a city with its center on a start of the map', async () => {
  const [ana] = await createPlayers(1);
  await game.cities.settle(database, ana!, () => 0);

  const [city, ...others] = (await game.cities.getSummary(database)).cities;
  assert.deepEqual(others, []);
  assert.equal(city!.playerId, ana!.id);
  assert.equal(city!.playerName, 'Player 0');
  const { x, y } = map.starts[0]!;
  assert.deepEqual([city!.x, city!.y], [x, y]);
  // It takes up 4 x 4 tiles around the center.
  assert.deepEqual(city!.buildings.map(({ type, x, y }) => ({ type, x, y })), [
    { type: 'townCenter', x: x - 2, y: y - 2 },
  ]);
});

test('chance chooses among the free starts', async () => {
  const [ana] = await createPlayers(1);
  await game.cities.settle(database, ana!, () => 0.999);
  const [city] = (await game.cities.getSummary(database)).cities;
  assert.deepEqual([city!.x, city!.y], [map.starts.at(-1)!.x, map.starts.at(-1)!.y]);
});

test('entering again does not create another city, not even twice at once', async () => {
  const [ana] = await createPlayers(1);
  await Promise.all([1, 2, 3].map(() => game.cities.settle(database, ana!)));
  await game.cities.settle(database, ana!);
  assert.equal((await game.cities.getSummary(database)).cities.length, 1);
});

test('players who arrive at once get different places, until the world is full', async () => {
  const players = await createPlayers(map.starts.length + 1);
  const results = await Promise.allSettled(players.map((player) => game.cities.settle(database, player)));
  const failed = results.filter((result) => result.status === 'rejected');
  assert.equal(failed.length, 1);
  assert.equal(failed[0]!.reason.problem, isFull.problem);

  const places = (await game.cities.getSummary(database)).cities.map(({ x, y }) => `${x},${y}`);
  assert.equal(new Set(places).size, map.starts.length);
});

test('a start too close to a city is not used', async () => {
  const [ana, ben] = await createPlayers(2);
  const farApart = await loadGame(map, { minDistanceBetweenCities: 1000 });
  await farApart.cities.settle(database, ana!);
  await assert.rejects(farApart.cities.settle(database, ben!), isFull);
  await game.cities.settle(database, ben!);
});

test('each map has its own cities', async () => {
  const [ana] = await createPlayers(1);
  await game.cities.settle(database, ana!);
  const otherGame = await loadGame(await loadMap(mapsDirectory, 'map1'));
  assert.deepEqual((await otherGame.cities.getSummary(database)).cities, []);
  await otherGame.cities.settle(database, ana!);
  assert.equal((await otherGame.cities.getSummary(database)).cities.length, 1);
});

for (const mapId of ['map1', 'map2']) {
  test(`every start of ${mapId} can be used at the same time`, async () => {
    const { starts } = await loadMap(mapsDirectory, mapId);
    for (const start of starts) {
      for (const other of starts) {
        if (other === start) continue;
        assert.ok(Math.hypot(start.x - other.x, start.y - other.y) >= 60);
      }
    }
  });
}

test('the rules of the game are valid', async () => {
  new Game(map, await readGameRules(path.join(import.meta.dirname, '../rules')));
});

test('rejects starts where the first building does not fit', async () => {
  const rules = await readGameRules(testRules);
  const [type] = rules.buildingTypes;
  const check = (changes: Partial<BuildingType>, cities: Partial<CityRules> = {}) => () =>
    new Game(map, {
      ...rules,
      buildingTypes: [{ ...type!, ...changes }, ...rules.buildingTypes.slice(1)],
      cities: { ...rules.cities, ...cities },
    });
  const onSnow = { firstBuilding: { ...type!, terrains: ['snow'] } };
  assert.throws(check({}, onSnow), /map2\/starts\.json: "townCenter" does not fit at .* wrongTerrain/);
  assert.throws(check({ terrains: ['valey'] }), /unknown terrain "valey"/);
  assert.throws(check({ levels: [{ ...type!.levels[0]!, cost: { gold: 1 } }] }), /"townCenter" has the resource "gold"/);
});

test('a start where somebody has built is not used', async () => {
  const [ana, ben] = await createPlayers(2);
  const crowded = await loadGame(map, { minDistanceBetweenCities: 1 });
  await crowded.cities.settle(database, ana!, () => 0);
  const { id: cityId } = await database.city.findFirstOrThrow();
  const next = map.starts[1]!;
  await database.building.create({ data: { cityId, type: 'house', x: next.x + 2, y: next.y } });

  await crowded.cities.settle(database, ben!, () => 0);
  const [, city] = (await crowded.cities.getSummary(database)).cities;
  assert.deepEqual([city!.x, city!.y], [map.starts[2]!.x, map.starts[2]!.y]);
});

test('the first visit of a player creates their city', async () => {
  const server = createHttpServer({ game, database, secureCookies: false });
  const signUp = await server.inject({
    method: 'POST',
    url: '/api/accounts',
    payload: { email: 'ana@example.com', password: 'a long password', playerName: 'Ana' },
  });
  const cookies = { session: signUp.cookies[0]!.value };

  assert.equal((await server.inject({ method: 'PUT', url: '/api/cities/mine' })).statusCode, 401);
  assert.equal((await server.inject({ method: 'PUT', url: '/api/cities/mine', cookies })).statusCode, 204);
  const summary = (await server.inject({ url: '/api/cities', cookies })).json<CitiesSummary>();
  assert.equal(summary.cities[0]!.playerName, 'Ana');
  assert.equal(summary.buildingTypes[0]!.id, 'townCenter');
  await server.close();
});

test('says when there is no room left', async () => {
  const full = await loadGame(map, { minDistanceBetweenCities: 1000 });
  const [ben] = await createPlayers(1);
  await full.cities.settle(database, ben!);
  const server = createHttpServer({ game: full, database, secureCookies: false });
  const signUp = await server.inject({
    method: 'POST',
    url: '/api/accounts',
    payload: { email: 'ana@example.com', password: 'a long password', playerName: 'Ana' },
  });
  const cookies = { session: signUp.cookies[0]!.value };
  const response = await server.inject({ method: 'PUT', url: '/api/cities/mine', cookies });
  assert.equal(response.statusCode, 409);
  assert.deepEqual(response.json(), { problem: 'worldFull' });
  await server.close();
});
