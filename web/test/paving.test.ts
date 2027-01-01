import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createPavingTexels, findPavedTiles, PAVING_MARGIN, PAVING_TEXELS_PER_TILE } from '../src/map/buildings/paving.ts';

/** Two houses with 3 free tiles between them, from x = 12 to 14. */
const left = { x: 10, y: 10, width: 2, height: 2 };
const right = { x: 15, y: 10, width: 2, height: 2 };

test('paves the way between two close buildings, and under them', () => {
  const paved = findPavedTiles([left, right], 3);
  for (const x of [10, 11, 12, 13, 14, 15, 16]) assert.ok(paved.has(x, 10), `x = ${x}`);
  // Not the outer sides.
  assert.ok(!paved.has(9, 10));
  assert.ok(!paved.has(17, 10));
  assert.ok(!paved.has(13, 14));
});

test('does not pave between buildings that are too far, or around a lonely one', () => {
  const paved = findPavedTiles([left, { ...right, x: 16 }], 3);
  for (const x of [10, 12, 13, 14, 15, 16]) assert.ok(!paved.has(x, 10), `x = ${x}`);
});

test('neighboring chunks get the same values on their shared border', () => {
  const paved = findPavedTiles([left, right], 3);
  const isPaved = (x: number, y: number) => paved.has(x, y);
  const first = createPavingTexels({ left: 0, top: 0, width: 13, height: 20 }, isPaved)!;
  const second = createPavingTexels({ left: 13, top: 0, width: 13, height: 20 }, isPaved)!;
  const margin = PAVING_MARGIN * PAVING_TEXELS_PER_TILE;
  const row = margin + 10.5 * PAVING_TEXELS_PER_TILE;
  const end = first.values[row * first.width + margin + 13 * PAVING_TEXELS_PER_TILE];
  assert.equal(end, second.values[row * second.width + margin]);
  assert.ok(end! > 200);
});

test('a chunk without paths needs no texture', () => {
  assert.equal(createPavingTexels({ left: 0, top: 0, width: 5, height: 5 }, () => false), undefined);
});
