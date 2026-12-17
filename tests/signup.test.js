import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { generateKeyPairSync, sign, randomUUID } from 'node:crypto';
import { mkdtemp, rm, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createAuthHandler } from '../auth-server.js';
import { createAccountHandler } from '../account-server.js';
import { createCustomerStore } from '../customer-store.js';
import { policyConfig, validateConsent, isCurrentConsent } from '../consent-server.js';
import { accountFilename } from '../account-lifecycle.js';
import { createUsageHandler } from '../usage-server.js';

const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const keys = [{ ...publicKey.export({ format: 'jwk' }), kid: 'signup-test-key' }];
function credential(nonce, sub = 'signup-test-user') {
  const payload = { iss: 'https://accounts.google.com', aud: 'signup-test-client', sub, email: 'member@example.com', email_verified: true, name: 'Not a DB name', nonce, iat: Math.floor(Date.now()/1000), exp: Math.floor(Date.now()/1000)+600 };
  const data = [{ alg: 'RS256', kid: 'signup-test-key' }, payload].map(item => Buffer.from(JSON.stringify(item)).toString('base64url')).join('.');
  return data + '.' + sign('RSA-SHA256', Buffer.from(data), privateKey).toString('base64url');
}
const consent = (changes = {}) => ({ version: policyConfig().version, hash: policyConfig().hash, adult: true, terms: true, privacy: true, transfer: true, usage: false, ...changes });

async function fixture(t, store = null) {
  process.env.GOOGLE_CLIENT_ID = 'signup-test-client';
  const root = await mkdtemp(join(tmpdir(), 'finance-signup-'));
  const auth = createAuthHandler({ root, storeFor: () => store, adminFor: async () => false });
  const account = createAccountHandler({ root, storeFor: () => store });
  const usage = createUsageHandler({ storeFor: () => store });
  const json = (res, status, payload) => { res.writeHead(status, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(payload)); };
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, `http://${req.headers.host}`);
    if (await auth(req, res, url, json)) return;
    if (await account(req, res, url, json)) return;
    await usage(req, res, url, json);
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const origin = `http://127.0.0.1:${server.address().port}`;
  const realFetch = globalThis.fetch;
  globalThis.fetch = (url, options) => url === 'https://www.googleapis.com/oauth2/v3/certs' ? Promise.resolve(new Response(JSON.stringify({ keys }))) : realFetch(url, options);
  t.after(async () => { globalThis.fetch = realFetch; await new Promise(resolve => server.close(resolve)); await rm(root, { recursive: true, force: true }); });
  const challenge = async () => {
    const response = await fetch(origin + '/api/auth/config');
    return { cookie: response.headers.get('set-cookie').split(';')[0], ...await response.json() };
  };
  const post = (path, c, data, headers = {}) => fetch(origin + '/api/auth/' + path, { method: 'POST', headers: { Origin: origin, Cookie: c.cookie, 'Content-Type': 'application/json', ...headers }, body: JSON.stringify({ csrf: c.csrf, ...data }) });
  return { root, origin, challenge, post };
}

test('필수·국외·연령 확인 누락, 잘못된 버전·본문 해시를 서버에서 거부한다', async t => {
  const calls = [];
  const store = { register: async (...args) => calls.push(args) };
  const f = await fixture(t, store), c = await f.challenge();
  for (const change of [{ adult: false }, { terms: false }, { privacy: false }, { transfer: false }, { version: 'old' }, { hash: '0'.repeat(64) }, { usage: undefined }]) {
    const response = await f.post('google', c, { credential: credential(c.nonce), mode: 'signup', consent: consent(change) });
    assert.equal(response.status, 400);
    assert.equal(response.headers.get('set-cookie'), null);
  }
  assert.equal((await f.post('google', c, { credential: credential(c.nonce), mode: 'signup' })).status, 400);
  assert.deepEqual(calls, []);
});

test('동의 없는 Google 인증은 계정·세션을 만들지 않고 완료 동의를 기다린다', async t => {
  let writes = 0;
  const store = { consent: async () => null, register: async () => { writes++; }, profile: async () => { writes++; } };
  const f = await fixture(t, store), c = await f.challenge();
  const response = await f.post('google', c, { credential: credential(c.nonce) });
  assert.deepEqual(await response.json(), { requiresConsent: true });
  assert.equal(response.headers.get('set-cookie'), null); assert.equal(writes, 0);
  assert.equal((await f.post('complete', c, { consent: consent({ terms: false }) })).status, 400);
  assert.equal((await f.post('complete', c, { consent: consent() }, { Origin: 'https://attacker.example' })).status, 403);
  const complete = await f.post('complete', c, { consent: consent() });
  assert.equal(complete.status, 200); assert.equal(writes, 2);
  assert.equal((await f.post('complete', c, { consent: consent() })).status, 403);
});

test('Google 인증 전 완료 요청은 거부하고 가입 기록은 서버 시각·현재 본문으로 저장한다', async t => {
  const f = await fixture(t), c = await f.challenge();
  assert.equal((await f.post('complete', c, { consent: consent() })).status, 401);
  const before = Date.now();
  const response = await f.post('google', c, { credential: credential(c.nonce), mode: 'signup', consent: { ...consent(), accepted_at: '1999-01-01', user_id: 'victim' } });
  assert.equal(response.status, 200);
  const receipt = JSON.parse(await readFile(accountFilename('signup-test-user', f.root) + '.consent.json', 'utf8'));
  assert.ok(isCurrentConsent(receipt)); assert.ok(Date.parse(receipt.accepted_at) >= before);
  assert.equal(receipt.policy_snapshot.contact, 'support@my-finance-supporter.kro.kr');
  assert.equal(receipt.usage_consent, false);
  await assert.rejects(readFile(accountFilename('victim', f.root) + '.consent.json'), { code: 'ENOENT' });
  const current = await f.challenge();
  assert.equal((await f.post('google', current, { credential: credential(current.nonce) })).status, 200);
  const expired = { ...receipt, policy_hash: '0'.repeat(64) };
  await writeFile(accountFilename('signup-test-user', f.root) + '.consent.json', JSON.stringify(expired));
  const changed = await f.challenge();
  assert.deepEqual(await (await f.post('google', changed, { credential: credential(changed.nonce) })).json(), { requiresConsent: true });
});

test('동의 저장 실패 시 로그인 성공이나 세션 쿠키를 반환하지 않고 같은 인증으로 재시도한다', async t => {
  let failed = true;
  const saved = [];
  const f = await fixture(t, { register: async (user, receipt) => { if (failed) throw new Error('database unavailable'); saved.push({user, receipt}); }, profile: async () => {} });
  const c = await f.challenge();
  const response = await f.post('google', c, { credential: credential(c.nonce), consent: consent() });
  assert.equal(response.status, 503); assert.equal(response.headers.get('set-cookie'), null);
  failed = false;
  assert.equal((await f.post('complete', c, { consent: consent() })).status, 200);
  assert.equal(saved[0].user.id, 'signup-test-user'); assert.equal(saved[0].receipt.age_confirmed, true);
});

test('선택 통계 미동의 회원과 비회원은 기록·방문 쿠키를 생성하지 않는다', async t => {
  let events = 0;
  const f = await fixture(t, { register: async () => {}, profile: async () => {}, event: async () => { events++; } });
  const c = await f.challenge(), login = await f.post('google', c, { credential: credential(c.nonce), consent: consent() });
  const cookie = login.headers.get('set-cookie').split(';')[0];
  for (const value of ['', cookie]) {
    const response = await fetch(f.origin + '/api/usage', { method: 'POST', headers: { Origin: f.origin, Cookie: value, 'Content-Type': 'application/json' }, body: '{}' });
    assert.deepEqual(await response.json(), { recorded: false }); assert.equal(response.headers.get('set-cookie'), null);
  }
  assert.equal(events, 0);
});

test('회원 탈퇴 시 로컬 동의 본문과 시각도 삭제한다', async t => {
  const f = await fixture(t), c = await f.challenge();
  const login = await f.post('google', c, { credential: credential(c.nonce), consent: consent() });
  const cookie = login.headers.get('set-cookie').split(';')[0];
  const account = await (await fetch(f.origin + '/api/account', { headers: { Cookie: cookie } })).json();
  const removed = await fetch(f.origin + '/api/account', { method: 'DELETE', headers: { Origin: f.origin, Cookie: cookie, 'X-CSRF-Token': account.csrf, 'Content-Type': 'application/json' }, body: JSON.stringify({ confirmation: '탈퇴' }) });
  assert.equal(removed.status, 200);
  await assert.rejects(readFile(accountFilename('signup-test-user', f.root) + '.consent.json'), { code: 'ENOENT' });
});

test('선택 통계 동의 회원만 로그인·기능 기록과 방문 쿠키를 생성한다', async t => {
  const events = [];
  const f = await fixture(t, { register: async () => {}, profile: async () => {}, event: async value => { events.push(value); return true; } });
  const c = await f.challenge(), login = await f.post('google', c, { credential: credential(c.nonce), consent: consent({usage:true}) });
  assert.equal((await login.json()).user.usageConsent, true);
  const cookie = login.headers.get('set-cookie').split(';')[0];
  const response = await fetch(f.origin + '/api/usage', { method:'POST', headers:{Origin:f.origin,Cookie:cookie,'Content-Type':'application/json'}, body:JSON.stringify({id:randomUUID(),event:'analysis',properties:{symbol:'AAPL'}}) });
  assert.deepEqual(await response.json(), {recorded:true});
  assert.match(response.headers.get('set-cookie'), /mpl_visit=.*Max-Age=1800/);
  assert.deepEqual(events.map(event=>event.event_name), ['login','analysis']);
  assert.ok(events.every(event=>event.user_id==='signup-test-user'));
});

test('클라우드 가입 RPC는 이름과 토큰 없이 검증된 ID·이메일·서버 동의 기록만 보낸다', async () => {
  const calls = [];
  const store = createCustomerStore({ origin: 'https://example.supabase.co', key: 'sb_secret_test', fetcher: async (url, options) => { calls.push({url: String(url), ...options}); return new Response(null, {status: 204}); } });
  await store.register({id:'verified-id',email:'member@example.com',name:'not stored',token:'not stored'}, validateConsent(consent()));
  const body = JSON.parse(calls[0].body);
  assert.deepEqual(Object.keys(body).sort(), ['p_email','p_receipt','p_user_id']);
  assert.equal(body.p_user_id, 'verified-id'); assert.equal(body.p_receipt.usage_consent, false);
  assert.equal(new URL(calls[0].url).pathname, '/rest/v1/rpc/finance_register_customer');
});
