import test from 'node:test';
import assert from 'node:assert/strict';
import { createMarketSummaryCache } from '../market-summary-cache.js';

test('ten visitors share one refresh, and cached snapshots retain their data timestamp', async () => {
  let calls = 0;
  let complete;
  const snapshot = { fetchedAt: '2026-10-04T00:00:00Z', markets: [] };
  const get = createMarketSummaryCache({ load: () => {
    calls++;
    return new Promise(resolve => { complete = resolve; });
  } });
  const visitors = Array.from({ length: 10 }, () => get());
  await Promise.resolve();
  assert.equal(calls, 1);
  complete(snapshot);
  for (const value of await Promise.all(visitors)) assert.equal(value, snapshot);
  assert.equal(await get(), snapshot);
  assert.equal(calls, 1);
});

test('TTL starts after retrieval completes and expiration triggers only one new refresh', async () => {
  let time = 0;
  let calls = 0;
  const get = createMarketSummaryCache({ now: () => time, load: async () => {
    time += 2000;
    return { generation: ++calls };
  } });
  const first = await get();
  time = 16999;
  assert.equal(await get(), first);
  time = 17000;
  const next = await Promise.all(Array.from({ length: 10 }, () => get()));
  assert.equal(calls, 2);
  assert.ok(next.every(value => value.generation === 2));
});

test('failed refreshes reach every caller and are retried without returning expired data', async () => {
  let time = 0;
  let calls = 0;
  const get = createMarketSummaryCache({ now: () => time, load: async () => {
    calls++;
    if (calls === 2) throw new Error('upstream unavailable');
    return { generation: calls };
  } });
  await get();
  time = 15000;
  const results = await Promise.allSettled(Array.from({ length: 10 }, () => get()));
  assert.equal(calls, 2);
  assert.ok(results.every(result => result.status === 'rejected' && result.reason.message === 'upstream unavailable'));
  assert.deepEqual(await get(), { generation: 3 });
});
