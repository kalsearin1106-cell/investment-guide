import test from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync, sign } from 'node:crypto';
import { verifyGoogleToken, createAuthHandler, authenticatedSession } from '../auth-server.js';
import { policyConfig } from '../consent-server.js';
import http from 'node:http';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createAccountHandler } from '../account-server.js';

const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const keys = [{ ...publicKey.export({ format: 'jwk' }), kid: 'test-key' }];
const base = { iss: 'https://accounts.google.com', aud: 'test-client', sub: 'google-user', email: 'user@example.com', email_verified: true, name: '테스트', nonce: 'test-nonce', iat: Math.floor(Date.now() / 1000), exp: Math.floor(Date.now() / 1000) + 600 };
const acceptedConsent = () => ({ version: policyConfig().version, hash: policyConfig().hash, terms: true, privacy: true, transfer: true, adult: true, usage: false });
function token(payload = base, header = { alg: 'RS256', kid: 'test-key' }) {
  const data = [header, payload].map(item => Buffer.from(JSON.stringify(item)).toString('base64url')).join('.');
  return `${data}.${sign('RSA-SHA256', Buffer.from(data), privateKey).toString('base64url')}`;
}
test('유효한 서명은 Google sub로 사용자를 식별한다', async () => {
  assert.deepEqual(await verifyGoogleToken(token(), 'test-client', 'test-nonce', keys), { id: 'google-user', name: '테스트', email: 'user@example.com' });
});
test('대상 앱, 발급자, 만료, nonce, 이메일 확인 및 알고리즘 불일치를 거부한다', async () => {
  for (const change of [{ aud: 'other-client' }, { iss: 'attacker' }, { exp: 0 }, { exp: '9999999999' }, { nonce: 'other-nonce' }, { iat: base.iat + 3600 }, { sub: '' }, { email_verified: false }, { email: undefined }, { email: 123 }]) {
    await assert.rejects(verifyGoogleToken(token({ ...base, ...change }), 'test-client', 'test-nonce', keys));
  }
  await assert.rejects(verifyGoogleToken(token(base, { alg: 'none', kid: 'test-key' }), 'test-client', 'test-nonce', keys));
  const parts = token().split('.');
  parts[1] = Buffer.from(JSON.stringify({ ...base, sub: 'attacker' })).toString('base64url');
  await assert.rejects(verifyGoogleToken(parts.join('.'), 'test-client', 'test-nonce', keys));
  await assert.rejects(verifyGoogleToken('invalid', 'test-client', 'test-nonce', keys));
});
test('인증 API는 CSRF 및 외부 Origin을 거부하고 만료된 임의 세션을 인정하지 않는다', async () => {
  process.env.GOOGLE_CLIENT_ID = 'test-client';
  const root = await mkdtemp(join(tmpdir(), 'finance-auth-consent-'));
  const handleAuth = createAuthHandler({ root, storeFor: () => null, adminFor: async () => false });
  const server = http.createServer((req, res) => handleAuth(req, res, new URL(req.url, `http://${req.headers.host}`), (r, status, data) => { r.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); r.end(JSON.stringify(data)); }));
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const origin = `http://127.0.0.1:${server.address().port}`;
  try {
    const cfg = await fetch(`${origin}/api/auth/config`);
    const cookie = cfg.headers.get('set-cookie').split(';')[0];
    const config = await cfg.json();
    assert.ok(cfg.headers.get('set-cookie').includes('HttpOnly'));
    assert.ok(cfg.headers.get('set-cookie').includes('SameSite=Strict'));
    for (const [source, csrf] of [['https://attacker.example', config.csrf], [origin, 'wrong']]) {
      const res = await fetch(`${origin}/api/auth/google`, { method: 'POST', headers: { Origin: source, Cookie: cookie, 'Content-Type': 'application/json' }, body: JSON.stringify({ csrf, credential: token() }) });
      assert.equal(res.status, 403);
    }
    const invalid = await fetch(`${origin}/api/auth/google`, { method: 'POST', headers: { Origin: origin, Cookie: cookie, 'Content-Type': 'application/json' }, body: JSON.stringify({ csrf: config.csrf, credential: 'invalid' }) });
    assert.equal(invalid.status, 401);
    const session = await fetch(`${origin}/api/auth/session`, { headers: { Cookie: 'mpl_session=fake' } });
    assert.deepEqual(await session.json(), { user: null });
    const logout = await fetch(`${origin}/api/auth/logout`, { method: 'POST', headers: { Origin: origin, Cookie: cookie, 'Content-Type': 'application/json' }, body: JSON.stringify({ csrf: config.csrf }) });
    assert.equal(logout.status, 403);
    const fresh = await fetch(`${origin}/api/auth/config`);
    const freshCookie = fresh.headers.get('set-cookie').split(';')[0];
    const freshConfig = await fresh.json();
    const realFetch = globalThis.fetch;
    globalThis.fetch = (input, options) => input === 'https://www.googleapis.com/oauth2/v3/certs'
      ? Promise.resolve(new Response(JSON.stringify({ keys }), { headers: { 'Cache-Control': 'max-age=300' } }))
      : realFetch(input, options);
    try {
      const login = await fetch(`${origin}/api/auth/google`, { method: 'POST', headers: { Origin: origin, Cookie: freshCookie, 'Content-Type': 'application/json' }, body: JSON.stringify({ csrf: freshConfig.csrf, credential: token({ ...base, nonce: freshConfig.nonce }), consent: acceptedConsent() }) });
      assert.equal(login.status, 200);
      const sessionCookie = login.headers.get('set-cookie').split(';')[0];
      const restored = await fetch(`${origin}/api/auth/session`, { headers: { Cookie: sessionCookie } });
      assert.equal((await restored.json()).user.id, base.sub);
      assert.equal(authenticatedSession({ headers: { cookie: sessionCookie } }).user.id, base.sub);
      assert.ok(authenticatedSession({ headers: { cookie: sessionCookie } }).csrf);
      const logoutConfig = await fetch(`${origin}/api/auth/config`);
      const logoutCookie = logoutConfig.headers.get('set-cookie').split(';')[0];
      const logoutCsrf = (await logoutConfig.json()).csrf;
      const signedOut = await fetch(`${origin}/api/auth/logout`, { method: 'POST', headers: { Origin: origin, Cookie: `${sessionCookie}; ${logoutCookie}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ csrf: logoutCsrf }) });
      assert.equal(signedOut.status, 200);
      assert.ok(signedOut.headers.get('set-cookie').includes('Max-Age=0'));
      const removed = await fetch(`${origin}/api/auth/session`, { headers: { Cookie: sessionCookie } });
      assert.deepEqual(await removed.json(), { user: null });
      assert.equal(authenticatedSession({ headers: { cookie: sessionCookie } }), null);
    } finally { globalThis.fetch = realFetch; }
  } finally { await new Promise(resolve => server.close(resolve)); await rm(root, { recursive: true, force: true }); }
});

test('실제 탈퇴 API는 같은 계정의 모든 Google 세션을 취소하고 쿠키를 만료한다', async () => {
  const root = await mkdtemp(join(tmpdir(), 'finance-auth-withdrawal-'));
  const handleAuth = createAuthHandler({ root, storeFor: () => null, adminFor: async () => false });
  const accountHandler = createAccountHandler({ root, storeFor: () => null });
  const json = (res, status, data) => { res.writeHead(status, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(data)); };
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, `http://${req.headers.host}`);
    if (await handleAuth(req, res, url, json)) return;
    await accountHandler(req, res, url, json);
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const origin = `http://127.0.0.1:${server.address().port}`;
  const realFetch = globalThis.fetch;
  globalThis.fetch = (input, options) => input === 'https://www.googleapis.com/oauth2/v3/certs'
    ? Promise.resolve(new Response(JSON.stringify({ keys }), { headers: { 'Cache-Control': 'max-age=300' } })) : realFetch(input, options);
  const login = async sub => {
    const cfg = await fetch(origin + '/api/auth/config');
    const cookie = cfg.headers.get('set-cookie').split(';')[0], config = await cfg.json();
    const response = await fetch(origin + '/api/auth/google', { method: 'POST', headers: { Origin: origin, Cookie: cookie, 'Content-Type': 'application/json' }, body: JSON.stringify({ csrf: config.csrf, credential: token({ ...base, sub, nonce: config.nonce }), consent: acceptedConsent() }) });
    assert.equal(response.status, 200);
    return response.headers.get('set-cookie').split(';')[0];
  };
  try {
    const first = await login('withdrawal-auth-user'), second = await login('withdrawal-auth-user'), other = await login('withdrawal-other-user');
    const captured = authenticatedSession({ headers: { cookie: second } });
    const account = await (await fetch(origin + '/api/account', { headers: { Cookie: first } })).json();
    const deleted = await fetch(origin + '/api/account', { method: 'DELETE', headers: { Origin: origin, Cookie: first, 'Content-Type': 'application/json', 'X-CSRF-Token': account.csrf }, body: JSON.stringify({ confirmation: '탈퇴' }) });
    assert.equal(deleted.status, 200);
    const cookies = deleted.headers.getSetCookie();
    for (const name of ['mpl_session', 'mpl_login', 'mpl_visit']) assert.ok(cookies.some(value => value.startsWith(name + '=') && value.includes('Max-Age=0')));
    for (const cookie of [first, second]) {
      assert.equal(authenticatedSession({ headers: { cookie } }), null);
      assert.deepEqual(await (await fetch(origin + '/api/auth/session', { headers: { Cookie: cookie } })).json(), { user: null });
      assert.equal((await fetch(origin + '/api/account', { headers: { Cookie: cookie } })).status, 401);
    }
    assert.equal(captured.revoked, true);
    assert.equal(authenticatedSession({ headers: { cookie: other } }).user.id, 'withdrawal-other-user');
    const fresh = await login('withdrawal-auth-user');
    const recreated = await (await fetch(origin + '/api/account', { headers: { Cookie: fresh } })).json();
    assert.equal(recreated.revision, 0);
    assert.deepEqual(recreated.data.watchlist, []);
  } finally {
    globalThis.fetch = realFetch;
    await new Promise(resolve => server.close(resolve));
    await rm(root, { recursive: true, force: true });
  }
});
