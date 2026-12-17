import test from 'node:test';
import assert from 'node:assert/strict';
import { fork } from 'node:child_process';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';

test('the HTTP server serves a market refresh while another quote and chart are stalled', { timeout: 12000 }, async () => {
  const child = fork(fileURLToPath(new URL('../server.js', import.meta.url)), [], {
    cwd: new URL('../', import.meta.url),
    execArgv: ['--import', new URL('./performance-fixture.mjs', import.meta.url).href],
    env: { ...process.env, PORT: '0', PUBLIC_ORIGIN: '', TOSS_CLIENT_ID: 'fixture', TOSS_CLIENT_SECRET: 'fixture',
      GOOGLE_CLIENT_ID: '', SUPABASE_URL: '', SUPABASE_SECRET_KEY: '' },
    stdio: ['ignore', 'pipe', 'pipe', 'ipc'],
  });
  const exit = once(child, 'exit');
  const callbacks = new Map();
  let sequence = 0;
  child.stderr.resume();
  child.on('message', message => { callbacks.get(message.id)?.(message); callbacks.delete(message.id); });
  const command = type => new Promise(resolve => {
    const id = ++sequence; callbacks.set(id, resolve); child.send({ type, id });
  });
  try {
    const origin = await new Promise((resolve, reject) => {
      child.once('error', reject);
      child.stdout.on('data', chunk => { const match = String(chunk).match(/http:\/\/127\.0\.0\.1:\d+/); if (match) resolve(match[0]); });
    });
    const slow = fetch(origin + '/api/chart?symbol=STALL&count=20', { signal: AbortSignal.timeout(9000) });
    for (let attempt = 0; attempt < 100; attempt++) {
      if ((await command('metrics')).stalled === 2) break;
      await new Promise(resolve => setTimeout(resolve, 10));
    }
    assert.equal((await command('metrics')).stalled, 2, 'independent quote and history must both start');
    const market = await fetch(origin + '/api/market-summary', { signal: AbortSignal.timeout(1500) });
    assert.equal(market.status, 200);
    assert.equal((await market.json()).markets.length, 2);
    assert.match(market.headers.get('server-timing'), /^app;dur=\d+(\.\d+)?$/);
    await command('release');
    const resumed = await slow;
    assert.equal(resumed.status, 200);
    assert.equal((await resumed.json()).candles.length, 20);
    const privateFile = await fetch(origin + '/server.js');
    assert.equal(privateFile.status, 404);
    const account = await fetch(origin + '/api/account');
    assert.equal(account.status, 401);
    const before = (await command('metrics')).calls.filter(row => row.path === '/oauth2/token').length;
    const reauthenticated = await fetch(origin + '/api/chart?symbol=AUTHRACE&count=20');
    assert.equal(reauthenticated.status, 200);
    assert.equal((await reauthenticated.json()).candles.length, 20);
    const after = (await command('metrics')).calls.filter(row => row.path === '/oauth2/token').length;
    assert.equal(after - before, 1, 'late rejection of the old token must reuse the replacement');
  } finally {
    child.kill(); await exit;
  }
});
