import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createAccountHandler } from '../account-server.js';

test('계정별 저장·복원, 원본 보존, CSRF, 버전 충돌 및 잘못된 요청을 검증한다', async () => {
  const root = await mkdtemp(join(tmpdir(), 'mpl-account-'));
  const sessionFor = req => ['a','b'].includes(req.headers.cookie) ? { user: { id: req.headers.cookie, name: '테스트', email: 'test@example.com' }, csrf: 'test-csrf' } : null;
  let handler = createAccountHandler({ root, sessionFor });
  const server = http.createServer((req, res) => handler(req, res, new URL(req.url, `http://${req.headers.host}`), (res, status, data) => { res.writeHead(status, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(data)); }));
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const origin = `http://127.0.0.1:${server.address().port}`;
  const get = cookie => fetch(origin + '/api/account', { headers: { Cookie: cookie } });
  const put = (cookie, payload, overrides = {}) => fetch(origin + '/api/account', { method: 'PUT', headers: { Cookie: cookie, Origin: origin, 'Content-Type': 'application/json', 'X-CSRF-Token': 'test-csrf', ...overrides }, body: JSON.stringify(payload) });
  try {
    assert.equal((await get('invalid')).status, 401);
    const initial = await (await get('a')).json();
    const data = initial.data;
    data.watchlist.push({ id: 'stock-a', symbol: 'AAPL', name: 'Apple', market: 'S&P 500' });
    assert.equal((await put('a', { revision: 0, data }, { Origin: 'https://other.example' })).status, 403);
    assert.equal((await put('a', { revision: 0, data }, { 'X-CSRF-Token': 'wrong' })).status, 403);
    assert.equal((await put('a', { revision: 0, data })).status, 200);
    assert.equal((await (await get('b')).json()).data.watchlist.length, 0);
    handler = createAccountHandler({ root, sessionFor });
    assert.equal((await (await get('a')).json()).data.watchlist[0].symbol, 'AAPL');
    assert.equal((await put('a', { revision: 0, data })).status, 409);
    const record = { id: 'record-a', stock: { symbol: 'AAPL', name: 'Apple', market: 'S&P 500' }, type: 'pattern', name: '분석', memo: '메모', createdAt: new Date().toISOString(), snapshot: { type:'pattern', timeframe:'1d', selectionCount:40, rangeDates:[], settings:{}, result: { results: [] } } };
    data.journals.push(record);
    assert.equal((await put('a', { revision: 1, data })).status, 200);
    record.memo = '수정 메모';
    assert.equal((await put('a', { revision: 2, data })).status, 200);
    record.snapshot.result.results.push({ symbol: 'MSFT' });
    assert.equal((await put('a', { revision: 3, data })).status, 400);
    assert.equal((await (await get('a')).json()).data.journals[0].snapshot.result.results.length, 0);
    const valid = (await (await get('a')).json()).data;
    const concurrent = await Promise.all([put('a', { revision: 3, data: valid }), put('a', { revision: 3, data: valid })]);
    assert.deepEqual(concurrent.map(res => res.status).sort(), [200,409]);
    valid.watchlist.push({ ...valid.watchlist[0] });
    assert.equal((await put('a', { revision: 4, data: valid })).status, 400);
    assert.equal((await put('a', { revision: 4, data: {} })).status, 400);
    assert.equal((await put('invalid', { revision: 4, data })).status, 401);
  } finally { await new Promise(resolve => server.close(resolve)); await rm(root, { recursive: true, force: true }); }
});
