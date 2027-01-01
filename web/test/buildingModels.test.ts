import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { createBuildingModel } from '../src/map/buildings/buildingModels.ts';

const rules = new URL('../../server/rules/buildings.json', import.meta.url);
const types: { id: string; model: string }[] = JSON.parse(readFileSync(rules, 'utf8'));

for (const { id, model } of types) {
  test(`the model of "${id}" exists`, () => {
    assert.ok(createBuildingModel(model), `there is no model "${model}" in buildingModels.ts`);
  });
}
