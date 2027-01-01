import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { MountainRelief } from '../src/map/ground/MountainRelief.ts';

const reliefFile = await readFile(new URL('../src/assets/mountain-relief.bin', import.meta.url));
const relief = new MountainRelief(new Uint16Array(new Uint8Array(reliefFile).buffer));

test('the carved mountains have no steps and stay between valley floor and summit', () => {
  const step = 0.01;
  for (let x = -20; x < 60; x += 0.37) {
    for (let y = -20; y < 60; y += 0.41) {
      const height = relief.carvedAt(x, y);
      assert.ok(height >= 0 && height <= 1);
      assert.ok(Math.abs(relief.carvedAt(x + step, y) - height) < 0.02, `step at (${x}, ${y})`);
    }
  }
});
