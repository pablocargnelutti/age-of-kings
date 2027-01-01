import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { ResearchType } from '../src/api/researchApi.ts';
import { arrangeTree } from '../src/ui/research/researchTree.ts';

const research = (id: string, requires: string[] = []): ResearchType => ({
  id,
  name: id,
  studiedAt: 'workshop',
  requires,
  cost: {},
  researchSeconds: 60,
  researchers: 2,
  modifiers: [],
  buildingLevel: 1,
});

const placesOf = (types: ResearchType[]) =>
  Object.fromEntries(arrangeTree(types).nodes.map(({ type, column, row }) => [type.id, [column, row]]));

test('puts each research after what it needs, and in the middle of what it opens', () => {
  const types = [research('tools'), research('farms', ['tools']), research('saws', ['tools']), research('chests', ['saws']), research('towers', ['saws'])];
  assert.deepEqual(placesOf(types), { tools: [0, 0.75], farms: [1, 0], saws: [1, 1.5], chests: [2, 1], towers: [2, 2] });
  const { columns, rows, links } = arrangeTree(types);
  assert.deepEqual([columns, rows, links.length], [3, 3, 4]);
});

test('puts one that needs several after the last of them, with a line from each', () => {
  const types = [research('tools'), research('saws', ['tools']), research('ships', ['tools', 'saws'])];
  assert.deepEqual(placesOf(types), { tools: [0, 0], saws: [1, 0], ships: [2, 0] });
  const lines = arrangeTree(types).links.map(({ from, to }) => `${from.type.id} ${to.type.id}`);
  assert.deepEqual(lines, ['tools saws', 'tools ships', 'saws ships']);
});

test('leaves out what is needed but is not shown', () => {
  const { nodes, links } = arrangeTree([research('saws', ['tools'])]);
  assert.deepEqual([nodes[0]!.column, nodes[0]!.row, links.length], [0, 0, 0]);
});

test('never puts two in the same place', () => {
  const types = [research('a'), research('b'), research('c', ['a', 'b']), research('d', ['b']), research('e', ['c', 'd']), research('f', ['a'])];
  const places = Object.values(placesOf(types)).map(String);
  assert.equal(new Set(places).size, types.length);
});
