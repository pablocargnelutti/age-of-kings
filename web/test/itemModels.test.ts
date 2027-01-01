import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { createItemModel } from '../src/map/items/itemModels.ts';

const rules = new URL('../../server/rules/items.json', import.meta.url);
const types: { id: string; model?: string }[] = JSON.parse(readFileSync(rules, 'utf8'));

for (const { id, model } of types) {
  if (model === undefined) continue;
  test(`the model of "${id}" exists`, () => {
    assert.ok(createItemModel(model), `there is no model "${model}" in itemModels.ts`);
  });
}
