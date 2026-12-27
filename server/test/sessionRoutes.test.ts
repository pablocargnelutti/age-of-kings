import assert from 'node:assert/strict';
import path from 'node:path';
import { after, afterEach, before, beforeEach, test } from 'node:test';
import { createHttpServer } from '../src/connections/http/httpServer.ts';
import { MAX_ATTEMPTS_PER_MINUTE } from '../src/connections/http/sessionRoutes.ts';
import type { PrismaClient } from '../src/database/database.ts';
import type { Cities } from '../src/game/cities/Cities.ts';
import type { GameMap } from '../src/game/map/GameMap.ts';
import { loadMap } from '../src/game/map/mapLoader.ts';
import { changePassword } from '../src/users/accounts.ts';
import { resumeSession, SESSION_LENGTH, startSession } from '../src/users/sessions.ts';
import { loadCities } from './loadCities.ts';
import { clearDatabase, openTestDatabase } from './testDatabase.ts';

const DAY = 24 * 60 * 60 * 1000;
const ana = { email: 'ana@example.com', password: 'a long password', playerName: 'Ana' };

let map: GameMap;
let cities: Cities;
let database: PrismaClient;
let server: ReturnType<typeof createHttpServer>;

before(async () => {
  map = await loadMap(path.join(import.meta.dirname, '../maps'), 'map1');
  cities = await loadCities(map);
  database = await openTestDatabase('sessions');
});

beforeEach(async () => {
  await clearDatabase(database);
  // A new server also forgets the attempts of the previous test.
  server = createHttpServer({ map, cities, database, secureCookies: false });
});

afterEach(() => server.close());
after(() => database?.$disconnect());

function signUp(changes: Partial<typeof ana> = {}) {
  return server.inject({ method: 'POST', url: '/api/accounts', payload: { ...ana, ...changes } });
}

function signIn(email: string, password: string) {
  return server.inject({ method: 'POST', url: '/api/session', payload: { email, password } });
}

function get(url: string, session?: string) {
  return server.inject({ url, cookies: session ? { session } : {} });
}

function sessionOf(response: Awaited<ReturnType<typeof signUp>>): string {
  const cookie = response.cookies.find(({ name }) => name === 'session');
  assert.ok(cookie, 'the answer has no session cookie');
  return cookie.value;
}

test('whoever signs up is signed in and can see the map', async () => {
  const response = await signUp();
  assert.equal(response.statusCode, 201);
  assert.equal(response.json().player.name, 'Ana');

  const session = sessionOf(response);
  assert.equal((await get('/api/session', session)).json().player.name, 'Ana');
  assert.equal((await get('/api/map', session)).statusCode, 200);
});

test('nobody sees the map without a session', async () => {
  for (const url of ['/api/map', '/api/map/overview', '/api/map/chunks/0/0', '/api/cities']) {
    assert.equal((await get(url)).statusCode, 401);
    assert.equal((await get(url, 'made-up')).statusCode, 401);
  }
  assert.deepEqual((await get('/api/session')).json(), { player: null });
});

test('the page cannot read the session cookie', async () => {
  const cookie = (await signUp()).cookies[0]!;
  assert.equal(cookie.httpOnly, true);
  assert.equal(cookie.sameSite, 'Lax');
});

test('signs in with the right password only', async () => {
  await signUp();
  const right = await signIn(' ANA@example.com', ana.password);
  assert.equal(right.statusCode, 200);
  assert.equal(right.json().player.name, 'Ana');

  const wrongPassword = await signIn(ana.email, 'another password');
  const unknownEmail = await signIn('nobody@example.com', ana.password);
  assert.equal(wrongPassword.statusCode, 401);
  assert.deepEqual(wrongPassword.json(), { problem: 'wrongCredentials' });
  assert.deepEqual(unknownEmail.json(), wrongPassword.json());
});

test('the session ends when signing out', async () => {
  const session = sessionOf(await signUp());
  await server.inject({ method: 'DELETE', url: '/api/session', cookies: { session } });
  assert.equal((await get('/api/map', session)).statusCode, 401);
});

test('emails and names cannot be repeated, whatever their capital letters', async () => {
  await signUp();
  const sameEmail = await signUp({ email: 'Ana@Example.com', playerName: 'Other' });
  assert.equal(sameEmail.statusCode, 409);
  assert.deepEqual(sameEmail.json(), { problem: 'emailTaken' });

  const sameName = await signUp({ email: 'other@example.com', playerName: 'ANA' });
  assert.equal(sameName.statusCode, 409);
  assert.deepEqual(sameName.json(), { problem: 'nameTaken' });

  // The failed attempt did not use up the email.
  assert.equal((await signUp({ email: 'other@example.com', playerName: 'Other' })).statusCode, 201);
});

test('says what is wrong with the data of a new account', async () => {
  assert.deepEqual((await signUp({ email: 'ana' })).json(), { problem: 'invalidEmail' });
  assert.deepEqual((await signUp({ password: 'short' })).json(), { problem: 'invalidPassword' });
  for (const playerName of ['An', 'a'.repeat(21), 'Ana  Two', '<b>Ana</b>', '   ']) {
    assert.deepEqual((await signUp({ playerName })).json(), { problem: 'invalidName' });
  }
  assert.equal((await server.inject({ method: 'POST', url: '/api/accounts', payload: {} })).statusCode, 400);
});

test('stops whoever tries too many passwords', async () => {
  for (let attempt = 0; attempt < MAX_ATTEMPTS_PER_MINUTE; attempt++) {
    assert.equal((await signIn(ana.email, 'short')).statusCode, 401);
  }
  const response = await signIn(ana.email, 'short');
  assert.equal(response.statusCode, 429);
  assert.deepEqual(response.json(), { problem: 'tooManyAttempts' });
});

test('a session lasts while it is used', async () => {
  await signUp();
  const { id } = await database.account.findUniqueOrThrow({ where: { email: ana.email } });
  const start = Date.now();
  const token = await startSession(database, id, start);

  assert.equal((await resumeSession(database, token, start + DAY / 2))?.renewed, false);
  assert.equal((await resumeSession(database, token, start + 20 * DAY))?.renewed, true);
  assert.ok(await resumeSession(database, token, start + 40 * DAY));
  assert.equal(await resumeSession(database, token, start + 40 * DAY + SESSION_LENGTH), undefined);
});

test('changing the password signs the account out everywhere', async () => {
  const session = sessionOf(await signUp());
  assert.equal(await changePassword(database, { email: ana.email, password: 'a new password' }), true);
  assert.equal((await get('/api/map', session)).statusCode, 401);
  assert.equal((await signIn(ana.email, ana.password)).statusCode, 401);
  assert.equal((await signIn(ana.email, 'a new password')).statusCode, 200);
  assert.equal(await changePassword(database, { email: 'nobody@example.com', password: 'a new password' }), false);
});
