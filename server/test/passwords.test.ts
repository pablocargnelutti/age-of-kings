import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hashPassword, isValidPassword, matchesPassword } from '../src/users/passwords.ts';

test('only the right password matches the hash', async () => {
  const hash = await hashPassword('correct horse');
  assert.equal(await matchesPassword('correct horse', hash), true);
  assert.equal(await matchesPassword('Correct horse', hash), false);
  assert.ok(!hash.includes('correct'));
});

test('the same password never gives the same hash', async () => {
  assert.notEqual(await hashPassword('correct horse'), await hashPassword('correct horse'));
});

test('a letter matches however the device types it', async () => {
  const hash = await hashPassword('contrase\u00f1a');
  assert.equal(await matchesPassword('contrasen\u0303a', hash), true);
});

test('rejects passwords that are too short or too long', () => {
  assert.equal(isValidPassword('1234567'), false);
  assert.equal(isValidPassword('12345678'), true);
  assert.equal(isValidPassword('a'.repeat(201)), false);
});
