import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Modifier } from '../src/api/modifierApi.ts';
import { describeAttributes, describeModifier, describePerformance } from '../src/ui/modifiers/describeModifier.ts';

const world = {
  buildingTypes: [],
  itemTypes: [],
  researchTypes: [],
  trainingTypes: [],
  resources: [{ id: 'food', name: 'Food', startingAmount: 0 }],
  attributeTypes: [{ id: 'defense', name: 'Defense' }],
  skillRules: { skills: [{ id: 'farming', name: 'Farming' }] },
};

test('says what a modifier changes', () => {
  const describe = (modifier: Modifier) => describeModifier(modifier, world);
  assert.equal(describe({ attribute: 'production', resource: 'food', percent: 20 }), '+20 % food made');
  assert.equal(describe({ attribute: 'buildTime', percent: -20, target: { building: 'farm' } }), '−20 % construction time (farm)');
  assert.equal(describe({ attribute: 'maxWorkers', amount: 2, scope: 'city' }), '+2 workers at most (whole city)');
  assert.equal(describe({ attribute: 'performance', skill: 'farming', percent: 25 }), '+25 % Farming');
  assert.equal(describe({ attribute: 'defense', percent: 10, target: { tag: 'shield' } }), '+10 % Defense (shield)');
});

test('says what people and things have', () => {
  assert.equal(describePerformance([{ attribute: 'performance', percent: 10 }]), '+10 %');
  assert.equal(describePerformance([]), undefined);
  assert.deepEqual(describeAttributes({ defense: 55 }, world), ['Defense: 55']);
});
