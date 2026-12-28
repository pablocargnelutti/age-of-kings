import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { findGround } from '../src/map/ground/groundPicker.ts';
import { SEA_LEVEL } from '../src/map/ground/GroundShape.ts';

/** A line of sight with the tilt of the camera, towards smaller x, that passes over `x` at height 0. */
function sightTo(x: number): THREE.Ray {
  const direction = new THREE.Vector3(-Math.SQRT2, -1, 0).normalize();
  return new THREE.Ray(new THREE.Vector3(x, 0, 5.5).addScaledVector(direction, -100), direction);
}

test('finds the point of flat ground under the finger', () => {
  const point = findGround(sightTo(8.5), 20, () => 0);
  assert.ok(point && Math.abs(point.x - 8.5) < 0.1);
  assert.equal(point.z, 5.5);
});

test('a mountain in front hides the ground behind it', () => {
  const point = findGround(sightTo(8.5), 20, (x) => (x > 10 && x < 14 ? 6 : 0));
  assert.ok(point && point.x > 13.8 && point.x < 14);
});

test('stops at the surface of the water, not at the bottom', () => {
  const point = findGround(sightTo(8.5), 20, () => -3);
  assert.ok(point && Math.abs(point.y - SEA_LEVEL) < 0.06);
});

test('finds nothing outside the map', () => {
  assert.equal(findGround(sightTo(8.5), 20, () => undefined), undefined);
});
