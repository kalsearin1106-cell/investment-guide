import test from 'node:test';
import assert from 'node:assert/strict';
import { createTossRequestQueues, tossRequestGroup } from '../toss-request-queues.js';
import { createApiRequestQueue } from '../api-request-queue.js';
import {createRequestBudget} from '../request-budget.js';

test('different API groups share the provider total budget',async()=>{
  let calls=0;const queue=createTossRequestQueues({gap:0,budget:createRequestBudget({maxPerMinute:1}),request:async()=>{calls++;return new Response(JSON.stringify({result:[]}));}});
  await queue('/api/v1/prices','https://example.test/prices');
  await assert.rejects(queue('/api/v1/candles','https://example.test/candles'),{status:429});
  assert.equal(calls,1);
});

test('Toss routes respect the provider quota groups', () => {
  for (const [path, group] of [
    ['/api/v1/stocks/all?market=NASDAQ', 'stockAll'],
    ['/api/v1/stocks?symbols=AAPL', 'stock'],
    ['/api/v1/prices?symbols=AAPL', 'price'],
    ['/api/v1/candles?symbol=AAPL', 'chart'],
    ['/api/v1/market-indicators/prices?symbols=KOSPI', 'indicatorPrice'],
    ['/api/v1/market-indicators/KOSPI/candles?count=32', 'indicatorChart'],
    ['/api/v1/exchange-rate?baseCurrency=USD', 'marketInfo'],
    ['/unrecognized', 'other'],
  ]) assert.equal(tossRequestGroup(path), group);
});

test('a stalled listing does not stall a quote, and listing requests remain serialized', async () => {
  let time = 0, release, notify;
  const started = new Promise(resolve => { notify = resolve; });
  const paths = [];
  const queue = createTossRequestQueues({ now: () => time, delay: async ms => { time += ms; }, request: async path => {
    paths.push(path);
    if (path === 'listing-1') { notify(); await new Promise(resolve => { release = resolve; }); }
    return new Response('{}');
  } });
  const listing = '/api/v1/stocks/all?market=KOSPI';
  const first = queue(listing, 'listing-1');
  await started;
  const second = queue(listing, 'listing-2');
  await queue('/api/v1/prices?symbols=AAPL', 'quote');
  assert.deepEqual(paths, ['listing-1', 'quote']);
  release();
  await Promise.all([first, second]);
  assert.deepEqual(paths, ['listing-1', 'quote', 'listing-2']);
  assert.ok(time >= 1100);
});

test('the final 429 still establishes the provider cooldown for later requests', async () => {
  let time = 0, calls = 0;
  const queue = createApiRequestQueue({ gap: 0, now: () => time, delay: async ms => { time += ms; }, request: async () => {
    calls++;
    return new Response('{}', { status: calls <= 4 ? 429 : 200, headers: calls === 4 ? { 'Retry-After': '60' } : {} });
  } });
  assert.equal((await queue('a')).response.status, 429);
  await assert.rejects(queue('b'), error => error.status === 429 && error.retryAfter === 60);
  assert.equal(calls, 4);
  time += 60000;
  assert.equal((await queue('c')).response.status, 200);
});

test('the waiting queue rejects overflow and remains usable after the active job finishes', async () => {
  let release, notify, calls = 0;
  const started = new Promise(resolve => { notify = resolve; });
  const queue = createApiRequestQueue({ gap: 0, maxPending: 1, request: async () => {
    calls++;
    if (calls === 1) { notify(); await new Promise(resolve => { release = resolve; }); }
    return new Response('{}');
  } });
  const first = queue('a');
  await started;
  const second = queue('b');
  await assert.rejects(queue('c'), error => error.status === 503 && error.code === 'upstream_queue_full');
  release();
  await Promise.all([first, second]);
  assert.equal((await queue('d')).response.status, 200);
  assert.equal(calls, 3);
});
