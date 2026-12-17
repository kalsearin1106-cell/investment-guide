import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { credentials } from '../toss-credentials.js';
import { createAccountHandler } from '../account-server.js';

test('환경변수 자격 증명을 우선하고 부분 설정을 거부한다', async () => {
  const doNotRead = () => { throw new Error('A secret file must not be read'); };
  assert.deepEqual(await credentials({ TOSS_CLIENT_ID: ' id ', TOSS_CLIENT_SECRET: ' secret ' }, doNotRead), { clientId: 'id', clientSecret: 'secret' });
  await assert.rejects(credentials({ TOSS_CLIENT_ID: 'id' }, doNotRead), /함께/);
  await assert.rejects(credentials({}, async () => { throw Object.assign(new Error(), { code: 'ENOENT' }); }), /설정/);
});

test('HTTPS 공개 주소를 사용하는 서버의 인증·비밀파일 차단', { timeout: 15000 }, async () => {
  const child = spawn(process.execPath, ['server.js'], {
    cwd: new URL('../', import.meta.url),
    env: { ...process.env, PORT: '0', PUBLIC_ORIGIN: 'https://finance.example', GOOGLE_CLIENT_ID: 'test-client' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const exited = once(child, 'exit');
  try {
    const local = await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('Server startup timed out')), 5000);
      child.stdout.on('data', chunk => {
        const match = String(chunk).match(/http:\/\/127\.0\.0\.1:\d+/);
        if (match) { clearTimeout(timer); resolve(match[0]); }
      });
      child.once('error', error => { clearTimeout(timer); reject(error); });
      child.once('exit', code => { clearTimeout(timer); reject(new Error(`Server exited: ${code}`)); });
    });
    assert.equal((await fetch(local + '/api/status')).status, 200);
    const asset = await fetch(local + '/app.js');
    const source = await asset.text();
    assert.equal(asset.status, 200);
    assert.ok(source.length > 0);
    const unchanged = await fetch(local + '/app.js', { headers: { 'If-None-Match': asset.headers.get('etag') } });
    assert.equal(unchanged.status, 304);
    assert.equal(await unchanged.text(), '');
    for (const path of ['/admin', '/admin.html']) {
      const admin = await fetch(local + path, { redirect: 'manual' });
      assert.equal(admin.status, 302);
      assert.equal(admin.headers.get('location'), '/login.html?next=%2Fadmin.html');
      assert.equal(admin.headers.get('cache-control'), 'no-store');
    }
    assert.equal((await fetch(local + '/api/admin/summary')).status, 401);
    for (const path of ['/.env', '/toss_api.txt', '/data/accounts/user.json', '/server.js', '/financial-seed.json', '/financial-provider.js', '/financial-model.js', '/financial-definitions.js']) {
      assert.equal((await fetch(local + path)).status, 404);
    }
    assert.equal((await fetch(local + '/api/financials?symbol=invalid/symbol')).status,400);
    assert.equal((await fetch(local + '/api/financials',{method:'POST'})).status,405);
    const response = await fetch(local + '/api/auth/config');
    assert.match(response.headers.get('set-cookie'), /; Secure/);
    const config = await response.json();
    const headers = { Cookie: response.headers.get('set-cookie').split(';')[0], 'Content-Type': 'application/json' };
    assert.equal((await fetch(local + '/api/auth/logout', { method: 'POST', headers: { ...headers, Origin: 'https://attacker.example' }, body: JSON.stringify({ csrf: config.csrf }) })).status, 403);
    assert.equal((await fetch(local + '/api/auth/logout', { method: 'POST', headers: { ...headers, Origin: 'https://finance.example' }, body: JSON.stringify({ csrf: config.csrf }) })).status, 200);
  } finally { child.kill(); await exited; }
});

test('프록시 뒤 계정 저장은 공개 HTTPS Origin만 허용한다', async () => {
  const previous = process.env.PUBLIC_ORIGIN;
  process.env.PUBLIC_ORIGIN = 'https://finance.example';
  const root = await mkdtemp(join(tmpdir(), 'online-account-'));
  const handler = createAccountHandler({ root, sessionFor: () => ({ user: { id: 'test' }, csrf: 'test-csrf' }) });
  const server = http.createServer((req, res) => handler(req, res, new URL(req.url, `http://${req.headers.host}`), (r, status, data) => { r.writeHead(status, { 'Content-Type': 'application/json' }); r.end(JSON.stringify(data)); }));
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const local = `http://127.0.0.1:${server.address().port}`;
  try {
    const initial = await (await fetch(local + '/api/account')).json();
    const put = origin => fetch(local + '/api/account', { method: 'PUT', headers: { Origin: origin, 'Content-Type': 'application/json', 'X-CSRF-Token': 'test-csrf' }, body: JSON.stringify({ data: initial.data, revision: 0 }) });
    assert.equal((await put(local)).status, 403);
    assert.equal((await put('https://finance.example')).status, 200);
  } finally {
    await new Promise(resolve => server.close(resolve));
    await rm(root, { recursive: true, force: true });
    if (previous === undefined) delete process.env.PUBLIC_ORIGIN; else process.env.PUBLIC_ORIGIN = previous;
  }
});
