import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { mkdtemp, writeFile, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createAccountHandler } from '../account-server.js';
import { createCustomerStore } from '../customer-store.js';
import { accountFilename, withdrawalPending, withUserLock, lifecycleSequence, assertNoWithdrawalSince } from '../account-lifecycle.js';

async function fixture(t, store = null) {
  const root = await mkdtemp(join(tmpdir(), 'finance-withdrawal-'));
  const sessions = new Map(['a', 'a-tab', 'b'].map(id => [id, { user: { id: id.startsWith('a') ? 'a' : 'b', email: id + '@example.com' }, csrf: 'csrf' }]));
  let handler;
  const server = http.createServer((req, res) => handler(req, res, new URL(req.url, `http://${req.headers.host}`), (r, status, payload) => { r.writeHead(status, { 'Content-Type': 'application/json' }); r.end(JSON.stringify(payload)); }));
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const origin = `http://127.0.0.1:${server.address().port}`;
  const makeHandler = () => createAccountHandler({ root, sessionFor: req => sessions.get(req.headers.cookie), storeFor: () => store, revokeFor: (userId, res) => {
    for (const [id, session] of sessions) if (session.user.id === userId) { session.revoked = true; sessions.delete(id); }
    res.setHeader('Set-Cookie', 'mpl_session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0');
  } });
  handler = makeHandler();
  const get = (id = 'a') => fetch(origin + '/api/account', { headers: { Cookie: id } });
  const send = (method = 'DELETE', id = 'a', data = { confirmation: '탈퇴', userId: 'b' }, headers = {}) => fetch(origin + '/api/account', { method, headers: { Cookie: id, Origin: origin, 'X-CSRF-Token': 'csrf', 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(data) });
  t.after(async () => { await new Promise(resolve => server.close(resolve)); await rm(root, { recursive: true, force: true }); });
  return { root, sessions, get, send, restart: () => { handler = makeHandler(); } };
}

test('탈퇴는 인증·Origin·CSRF·확인 문구를 검사하며 요청의 타인 ID를 무시한다', async t => {
  const f = await fixture(t);
  const data = (await (await f.get()).json()).data;
  await f.send('PUT', 'a', { revision: 0, data });
  await f.send('PUT', 'b', { revision: 0, data });
  assert.equal((await f.send('DELETE', 'missing')).status, 401);
  assert.equal((await f.send('DELETE', 'a', {}, { Origin: 'https://attacker.example' })).status, 403);
  assert.equal((await f.send('DELETE', 'a', {}, { 'X-CSRF-Token': 'wrong' })).status, 403);
  assert.equal((await f.send('DELETE', 'a', { confirmation: '삭제' })).status, 400);
  assert.equal((await f.send('DELETE', 'a', null)).status, 400);
  assert.equal((await f.send('DELETE', 'a', [])).status, 400);
  const response = await f.send();
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { deleted: true });
  assert.match(response.headers.get('set-cookie'), /Max-Age=0/);
  assert.equal((await f.get()).status, 401);
  assert.equal((await f.get('a-tab')).status, 401);
  assert.equal((await f.get('b')).status, 200);
  await assert.rejects(readFile(accountFilename('a', f.root)), { code: 'ENOENT' });
  assert.ok(await readFile(accountFilename('b', f.root)));
});

test('클라우드 삭제 실패는 완료로 응답하지 않고 재시도까지 저장·자료 재생성을 막는다', async t => {
  let fail = true, loads = 0, saves = 0;
  const identities = [];
  const store = { withdraw: async id => { identities.push(id); if (fail) throw new Error('offline'); }, load: async () => { loads++; throw new Error('must not import'); }, save: async () => { saves++; } };
  const f = await fixture(t, store);
  await writeFile(accountFilename('a', f.root), JSON.stringify({ revision: 2, data: {} }));
  assert.equal((await f.send()).status, 503);
  assert.ok(await readFile(accountFilename('a', f.root)));
  assert.equal(await withdrawalPending('a', f.root), true);
  f.restart();
  assert.equal((await (await f.get()).json()).withdrawalPending, true);
  assert.equal(loads, 0);
  assert.equal((await f.send('PUT', 'a', {})).status, 409);
  assert.equal(saves, 0);
  fail = false;
  assert.equal((await f.send()).status, 200);
  assert.deepEqual(identities, ['a', 'a']);
  assert.equal(await withdrawalPending('a', f.root), false);
  await assert.rejects(readFile(accountFilename('a', f.root)), { code: 'ENOENT' });
});

test('삭제 중 대기한 다른 탭의 GET·PUT은 계정 자료를 다시 만들 수 없다', async t => {
  let release, entered;
  const ready = new Promise(resolve => { entered = resolve; });
  const wait = new Promise(resolve => { release = resolve; });
  let loads = 0;
  const f = await fixture(t, { withdraw: async () => { entered(); await wait; }, load: async () => { loads++; throw new Error('must not load'); } });
  const deletion = f.send(); await ready;
  const queuedGet = f.get('a-tab'), queuedPut = f.send('PUT', 'a-tab', {});
  release();
  assert.equal((await deletion).status, 200);
  assert.equal((await queuedGet).status, 401);
  assert.equal((await queuedPut).status, 401);
  assert.equal(loads, 0);
});

test('탈퇴 전 시작한 로그인은 삭제 후 계정을 자동 재생성할 수 없다', async t => {
  const f = await fixture(t), startedAt = lifecycleSequence();
  assert.equal((await f.send()).status, 200);
  assert.throws(() => assertNoWithdrawalSince('a', startedAt), { status: 409 });
  assert.doesNotThrow(() => assertNoWithdrawalSince('b', startedAt));
  assert.doesNotThrow(() => assertNoWithdrawalSince('a', lifecycleSequence()));
});

test('서로 다른 회원 작업은 독립적이고 같은 회원 작업은 실패 후에도 순서대로 실행된다', async () => {
  const calls = [];
  const first = withUserLock('lock-a', async () => { calls.push(1); throw new Error('first failed'); });
  const second = withUserLock('lock-a', async () => { calls.push(2); });
  await assert.rejects(first); await second;
  assert.deepEqual(calls, [1, 2]);
});

test('클라우드 탈퇴는 검증된 ID 하나만 원자적 RPC로 전달한다', async () => {
  const calls = [];
  const store = createCustomerStore({ origin: 'https://example.supabase.co', key: 'sb_secret_test', fetcher: async (url, options) => { calls.push({ url: String(url), ...options }); return new Response(null, { status: 204 }); } });
  await store.withdraw('google/user&other');
  assert.equal(new URL(calls[0].url).pathname, '/rest/v1/rpc/finance_withdraw_account');
  assert.equal(calls[0].method, 'POST');
  assert.deepEqual(JSON.parse(calls[0].body), { p_user_id: 'google/user&other' });
});
