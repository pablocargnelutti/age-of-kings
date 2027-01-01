import assert from 'node:assert/strict';
import { test } from 'node:test';
import { type CityEconomy, requestEconomy, stockAt } from '../src/api/economyApi.ts';

const economy: CityEconomy = {
  people: [],
  buildings: [],
  freePeople: 4,
  stock: [
    { resource: 'food', amount: 10, capacity: 100, perMinute: 6 },
    { resource: 'wood', amount: 250, capacity: 200, perMinute: 6 },
  ],
  workplaces: [],
  studyPlaces: [],
  craftPlaces: [],
  items: [],
  researched: [],
  buildingTypes: [],
  researchTypes: [],
  countedAt: 0,
  changesAt: undefined,
};

test('the stock grows with time until it is full', () => {
  assert.equal(stockAt(economy, 'food', 0), 10);
  assert.equal(stockAt(economy, 'food', 30_000), 13);
  assert.equal(stockAt(economy, 'food', 3_600_000), 100);
  // What does not fit stays, but it does not grow.
  assert.equal(stockAt(economy, 'wood', 60_000), 250);
  assert.equal(stockAt(economy, 'stone', 60_000), 0);
});

test('the requests go one by one, so that an old answer never arrives last', async (context) => {
  const log: string[] = [];
  context.mock.method(globalThis, 'fetch', async (url: string) => {
    log.push(`asked ${url}`);
    // The first one is the slowest.
    await new Promise((resolve) => setTimeout(resolve, url === 'farm' ? 20 : 0));
    log.push(`answered ${url}`);
    if (url === 'camp') return Response.json({ problem: 'notEnoughPeople' }, { status: 409 });
    return Response.json({ ...economy, secondsToNextChange: null });
  });

  const farm = requestEconomy('farm');
  const camp = requestEconomy('camp');
  const school = requestEconomy('school');
  await farm;
  await assert.rejects(camp);
  assert.equal((await school).freePeople, 4);
  assert.deepEqual(log, ['asked farm', 'answered farm', 'asked camp', 'answered camp', 'asked school', 'answered school']);
});
