import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import Fastify from 'fastify';
import { mapRoutes } from '../src/connections/http/mapRoutes.ts';
import type { GameMap } from '../src/game/map/GameMap.ts';
import { loadMap } from '../src/game/map/GameMap.ts';
import type { MapChunk, MapOverview, MapSummary } from '../src/game/map/types/mapTypes.ts';

const mapsDirectory = path.join(import.meta.dirname, '../maps');

/** Only the routes of the map, without the sign-in that protects them. */
function createMapServer(map: GameMap) {
  const server = Fastify();
  server.register(mapRoutes, { prefix: '/api/map', map });
  return server;
}

for (const mapId of ['map1', 'map2']) {
  test(`the chunks of ${mapId} cover the whole map`, async () => {
    const server = createMapServer(await loadMap(mapsDirectory, mapId));
    const summary = (await server.inject('/api/map')).json<MapSummary>();
    let tiles = 0;

    for (let chunkY = 0; chunkY * summary.chunkSize < summary.height; chunkY++) {
      for (let chunkX = 0; chunkX * summary.chunkSize < summary.width; chunkX++) {
        const response = await server.inject(`/api/map/chunks/${chunkX}/${chunkY}`);
        const chunk = response.json<MapChunk>();
        const size = chunk.width * chunk.height;
        assert.equal(chunk.terrain.length, size);
        assert.equal(chunk.passability.length, size);
        assert.equal(chunk.resources.length, size);
        assert.equal(chunk.elevation.length, size);
        tiles += size;
      }
    }

    assert.equal(tiles, summary.width * summary.height);
    await server.close();
  });
}

test('the overview is a small copy of the map', async () => {
  const map = await loadMap(mapsDirectory, 'map1');
  const server = createMapServer(map);
  const overview = (await server.inject('/api/map/overview')).json<MapOverview>();
  // One of every two tiles of a map of 500 x 500.
  assert.deepEqual([overview.width, overview.height], [250, 250]);
  assert.equal(overview.terrain.length, 250 * 250);
  assert.equal(overview.passability.length, 250 * 250);

  // The tile (121, 63) of the map is the tile (21, 13) of the chunk (2, 1).
  const chunk = map.getChunk(2, 1)!;
  assert.equal(overview.terrain[31 * 250 + 60], chunk.terrain[13 * 50 + 21]);
  assert.equal(overview.passability[31 * 250 + 60], chunk.passability[13 * 50 + 21]);
  await server.close();
});

test('rejects chunks that do not exist', async () => {
  const server = createMapServer(await loadMap(mapsDirectory, 'map1'));
  assert.equal((await server.inject('/api/map/chunks/10/0')).statusCode, 404);
  assert.equal((await server.inject('/api/map/chunks/-1/0')).statusCode, 404);
  assert.equal((await server.inject('/api/map/chunks/a/0')).statusCode, 400);
  await server.close();
});
