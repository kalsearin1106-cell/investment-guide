import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createCustomerStore } from '../customer-store.js';
import { createUsageHandler } from '../usage-server.js';

test('Supabase operator registration authorizes one verified identity and fails closed', async () => {
  let rows = [{ email: 'owner@example.com' }];
  const store = createCustomerStore({ origin: 'https://example.supabase.co', key: 'sb_secret_test',
    fetcher: async () => new Response(JSON.stringify(rows)) });
  assert.equal(await store.isAdmin({ id: 'verified', email: 'OWNER@example.com' }), true);
  assert.equal(await store.isAdmin({ id: 'other', email: 'member@example.com', isAdmin: true }), false);
  assert.equal(await store.isAdmin({ email: 'owner@example.com' }), false);
  rows = [];
  assert.equal(await store.isAdmin({ id: 'verified', email: 'owner@example.com' }), false);
  rows = [{ email: 'owner@example.com' }, { email: 'other@example.com' }];
  assert.equal(await store.isAdmin({ id: 'verified', email: 'owner@example.com' }), false);
  const unavailable = createCustomerStore({ origin: 'https://example.supabase.co', key: 'sb_secret_test',
    fetcher: async () => new Response('{}', { status: 503 }) });
  await assert.rejects(unavailable.isAdmin({ id: 'verified', email: 'owner@example.com' }), { status: 503 });
});

test('admin APIs await authorization, reject non-operators before data access, and validate queries', async () => {
  let session = null, allowed = false, reads = 0;
  const summary = { members: 2, daily: [], events: [], popularStocks: [] };
  const handler = createUsageHandler({ sessionFor: () => session, adminFor: async () => allowed,
    storeFor: () => ({ summary: async () => { reads++; return summary; },
      customers: async (offset,query) => query && query !== 'owner' ? [] : [{ user_id: 'verified', email: 'owner@example.com' }],
      customer: async id => id === 'verified' ? { profile: { user_id: id }, account: null } : null }) });
  const server = http.createServer((req, res) => handler(req, res, new URL(req.url, `http://${req.headers.host}`),
    (r, code, data) => { r.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); r.end(JSON.stringify(data)); }));
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const get = path => fetch(`http://127.0.0.1:${server.address().port}/api/admin/${path}`);
  try {
    for (const path of ['summary', 'customers', 'customer?id=verified']) assert.equal((await get(path)).status, 401);
    session = { user: { id: 'member', email: 'member@example.com', isAdmin: true } };
    for (const path of ['summary', 'customers', 'customer?id=verified']) assert.equal((await get(path)).status, 403);
    assert.equal(reads, 0);
    allowed = true;
    assert.deepEqual(await (await get('summary?days=30')).json(), summary);
    assert.equal((await get('customers?offset=0')).status, 200);
    assert.equal((await (await get('customers?q=owner')).json()).customers.length, 1);
    assert.equal((await (await get('customers?q=not-found')).json()).customers.length, 0);
    assert.equal((await get('customers?q=' + encodeURIComponent('a),email.neq.x'))).status, 400);
    assert.equal((await get('customer?id=verified')).status, 200);
    assert.equal((await get('customer?id=unknown')).status, 404);
    for (const path of ['summary?days=91', 'summary?days=abc', 'customers?offset=-1', 'customer']) assert.equal((await get(path)).status, 400);
    allowed = false;
    assert.equal((await get('summary')).status, 403);
    assert.equal(reads, 1);
  } finally { await new Promise(resolve => server.close(resolve)); }
});
