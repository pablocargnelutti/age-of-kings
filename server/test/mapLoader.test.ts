import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, test } from 'node:test';
import { PNG } from 'pngjs';
import { loadMap } from '../src/game/map/mapLoader.ts';

const GREEN = [0x60, 0xb0, 0x40];
const BLUE = [0x20, 0x60, 0xc0];
const LAND = [0, 0xc0, 0];
const SHIP = [0, 0, 255];
const BLACK = [0, 0, 0];
const WHITE = [255, 255, 255];

let mapsDirectory: string;

beforeEach(async () => {
  mapsDirectory = await mkdtemp(path.join(os.tmpdir(), 'maps-'));
  await mkdir(path.join(mapsDirectory, 'tiny'));
  await writeJson('terrains.json', [
    { id: 'valley', color: '#60B040', elevation: 0.5, passability: ['land'] },
    { id: 'water', color: '#2060C0', elevation: -1, passability: ['ship'] },
  ]);
  await writeJson('passability.json', [
    { id: 'land', color: '#00C000', land: true, ship: false },
    { id: 'ship', color: '#0000FF', land: false, ship: true },
  ]);
  await writeJson('resources.json', [{ id: 'none', color: '#000000' }]);
  await writeJson('tiny/map.json', {
    name: 'Tiny',
    layers: { terrain: 'terrain.png', passability: 'passability.png', resources: 'resources.png' },
  });
  await writeJson('tiny/starts.json', [{ x: 0, y: 0 }]);
  await writeImage('tiny/terrain.png', 2, [GREEN, BLUE]);
  await writeImage('tiny/passability.png', 2, [LAND, SHIP]);
  await writeImage('tiny/resources.png', 2, [BLACK, BLACK]);
});

afterEach(() => rm(mapsDirectory, { recursive: true }));

test('uses the elevation of each terrain when there is no elevation layer', async () => {
  const chunk = (await loadMap(mapsDirectory, 'tiny')).getChunk(0, 0);
  assert.deepEqual(chunk?.terrain, [0, 1]);
  assert.deepEqual(chunk?.elevation, [0.5, -1]);
});

test('scales the elevation layer to the range of the map', async () => {
  await writeJson('tiny/map.json', {
    name: 'Tiny',
    layers: {
      terrain: 'terrain.png',
      passability: 'passability.png',
      resources: 'resources.png',
      elevation: 'elevation.png',
    },
    elevationRange: { min: -3, max: 25 },
  });
  await writeImage('tiny/elevation.png', 2, [BLACK, WHITE]);
  const chunk = (await loadMap(mapsDirectory, 'tiny')).getChunk(0, 0);
  assert.deepEqual(chunk?.elevation, [-3, 25]);
});

test('reports the file, color and position of an unknown color', async () => {
  await writeImage('tiny/terrain.png', 2, [GREEN, [1, 2, 3]]);
  await assert.rejects(loadMap(mapsDirectory, 'tiny'), /terrain\.png: 1 pixel.*#010203 at pixel \(1, 0\)/);
});

test('reads who can cross each tile', async () => {
  const chunk = (await loadMap(mapsDirectory, 'tiny')).getChunk(0, 0);
  assert.deepEqual(chunk?.passability, [0, 1]);
});

test('rejects a passability that does not match the terrain', async () => {
  await writeImage('tiny/passability.png', 2, [LAND, LAND]);
  await assert.rejects(
    loadMap(mapsDirectory, 'tiny'),
    /passability\.png: 1 pixel.*"land" on "water" at pixel \(1, 0\)/,
  );
});

test('rejects layers of different sizes', async () => {
  await writeImage('tiny/resources.png', 1, [BLACK]);
  await assert.rejects(loadMap(mapsDirectory, 'tiny'), /resources\.png: is 1 x 1 pixels/);
});

test('rejects a start outside the map', async () => {
  await writeJson('tiny/starts.json', [{ x: 2, y: 0 }]);
  await assert.rejects(loadMap(mapsDirectory, 'tiny'), /starts\.json: \(2, 0\) is outside the map/);
});

test('rejects a map that does not exist', async () => {
  await assert.rejects(loadMap(mapsDirectory, 'missing'), /missing.map\.json: cannot read the file/);
});

function writeJson(file: string, content: unknown) {
  return writeFile(path.join(mapsDirectory, file), JSON.stringify(content));
}

function writeImage(file: string, width: number, colors: number[][]) {
  const image = new PNG({ width, height: colors.length / width });
  image.data = Buffer.from(colors.flatMap((color) => [...color, 255]));
  return writeFile(path.join(mapsDirectory, file), PNG.sync.write(image));
}
