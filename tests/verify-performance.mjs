import assert from 'node:assert/strict';
import { fork } from 'node:child_process';
import { once } from 'node:events';
import { performance } from 'node:perf_hooks';
import { writeFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
const project = new URL('../', import.meta.url);
const reportFile = new URL('../../../work/performance-verification.json', import.meta.url);
const child = fork(fileURLToPath(new URL('../server.js', import.meta.url)), [], {
  cwd: project, execArgv: ['--expose-gc', '--import', new URL('./performance-fixture.mjs', import.meta.url).href],
  env: { ...process.env, PORT: '0', PUBLIC_ORIGIN: '', TOSS_CLIENT_ID: 'fixture', TOSS_CLIENT_SECRET: 'fixture', GOOGLE_CLIENT_ID: '', SUPABASE_URL: '', SUPABASE_SECRET_KEY: '' },
  stdio: ['ignore', 'pipe', 'pipe', 'ipc'],
});
const exited = once(child, 'exit');
let stderr = '', sequence = 0, origin;
child.stderr.on('data', chunk => { stderr += chunk; });
const callbacks = new Map();
child.on('message', message => { callbacks.get(message.id)?.(message); callbacks.delete(message.id); });
function command(type, extra = {}) {
  return new Promise(resolve => { const id = ++sequence; callbacks.set(id, resolve); child.send({ id, type, ...extra }); });
}
const report = { scope: 'actual local HTTP server, synthetic upstream only; no production mutations', batches: [], checks: [], memory: [] };
function check(name) { report.checks.push(name); console.log(`PASS ${name}`); }
async function get(path, options = {}) {
  const start = performance.now();
  const response = await fetch(origin + path, { signal: AbortSignal.timeout(40000), ...options });
  const text = await response.text();
  return { response, text, ms: performance.now() - start };
}
async function batch(name, count, path, validate, options = {}) {
  const before = await command('metrics');
  const started = performance.now();
  const results = await Promise.all(Array.from({ length: count }, (_, i) => get(typeof path === 'function' ? path(i) : path, options)));
  for (const result of results) validate(result);
  const timings = results.map(x => x.ms).sort((a, b) => a - b);
  const after = await command('metrics');
  const summary = { name, requests: count, errors: 0, durationMs: +(performance.now() - started).toFixed(1),
    p50Ms: +timings[Math.floor(count * .5)].toFixed(1), p95Ms: +timings[Math.min(count - 1, Math.floor(count * .95))].toFixed(1),
    maxMs: +timings.at(-1).toFixed(1), upstreamRequests: after.calls.length - before.calls.length };
  report.batches.push(summary); console.log(JSON.stringify(summary));
  return results;
}
const ok = result => assert.equal(result.response.status, 200);
try {
  origin = await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Startup timed out')), 10000);
    child.stdout.on('data', chunk => { const match = String(chunk).match(/http:\/\/127\.0\.0\.1:\d+/); if (match) { clearTimeout(timer); resolve(match[0]); } });
    child.once('error', reject); child.once('exit', code => reject(new Error(`Server exited ${code}`)));
  });
  console.log(`ISOLATED_SERVER ${origin}`);
  await batch('static-cold-100', 100, '/app.js', result => { ok(result); assert.ok(result.text.includes('loadLiveMarkets')); });
  const initial = await get('/app.js');
  await batch('static-etag-300', 300, '/app.js', result => { assert.equal(result.response.status, 304); assert.equal(result.text, ''); }, { headers: { 'If-None-Match': initial.response.headers.get('etag') } });
  for (const path of ['/admin', '/admin.html']) {
    const result = await get(path, { redirect: 'manual', headers: { 'If-None-Match': '*' } });
    assert.equal(result.response.status, 302); assert.equal(result.response.headers.get('cache-control'), 'no-store');
  }
  for (const path of ['/.env', '/server.js', '/toss_api.txt', '/data/accounts/test.json', '/financial-seed.json']) assert.equal((await get(path)).response.status, 404);
  for (const path of ['/api/account', '/api/admin/summary']) assert.equal((await get(path)).response.status, 401);
  check('admin, private API and secret files remain protected under conditional requests');
  const verifyMarket = result => { ok(result); const data = JSON.parse(result.text); assert.equal(data.markets.length, 2); assert.equal(data.pollIntervalMs, 15000); };
  const markets = await batch('market-cold-100', 100, '/api/market-summary', verifyMarket);
  assert.equal(new Set(markets.map(x => JSON.parse(x.text).fetchedAt)).size, 1);
  assert.equal(report.batches.at(-1).upstreamRequests, 5); // Token plus four shared requests.
  await batch('market-cached-300', 300, '/api/market-summary', verifyMarket);
  assert.equal(report.batches.at(-1).upstreamRequests, 0);
  await command('advance', { ms: 15001 });
  await batch('market-expired-100', 100, '/api/market-summary', verifyMarket);
  assert.equal(report.batches.at(-1).upstreamRequests, 4);
  check('market expiration shares one refresh and preserves the actual retrieval timestamp');
  const verifyChart = result => { ok(result); const data = JSON.parse(result.text); assert.equal(data.candles.length, 1000); assert.equal(new Set(data.candles.map(x => x.timestamp)).size, 1000); assert.equal(data.candles[0].close, 101); assert.equal(data.candles.at(-1).close, 1100); };
  await batch('chart-1000-bars-cold-100', 100, '/api/chart?symbol=AAPL&count=1000', verifyChart);
  assert.equal(report.batches.at(-1).upstreamRequests, 6);
  await batch('chart-1000-bars-cached-100', 100, '/api/chart?symbol=AAPL&count=1000', verifyChart);
  assert.equal(report.batches.at(-1).upstreamRequests, 0);
  await batch('chart-reuse-100', 100, '/api/chart?symbol=AAPL&count=200', result => { ok(result); assert.equal(JSON.parse(result.text).candles.length, 200); });
  assert.equal(report.batches.at(-1).upstreamRequests, 0);
  await command('advance', { ms: 60001 });
  await batch('chart-expired-100', 100, '/api/chart?symbol=AAPL&count=1000', verifyChart);
  assert.equal(report.batches.at(-1).upstreamRequests, 6);
  check('chart cache preserves all 1000 bars, slice reuse, pagination and refresh behavior');
  const search = '/api/stocks?q=S&market=ALL&limit=100';
  await batch('search-cold-10000-stocks-100', 100, search, result => { ok(result); const data = JSON.parse(result.text); assert.equal(data.stocks.length, 100); assert.ok(data.total >= 9998); });
  assert.equal(report.batches.at(-1).upstreamRequests, 5);
  await batch('search-warm-300', 300, i => `/api/stocks?q=${['삼성전자', '005930', 'AAPL'][i % 3]}&market=ALL&limit=30`, result => {
    ok(result); const data = JSON.parse(result.text); assert.equal(data.stocks[0].symbol, data.query === 'AAPL' ? 'AAPL' : '005930');
  });
  assert.equal(report.batches.at(-1).upstreamRequests, 0);
  const complete = JSON.parse((await get('/api/stocks?market=ALL&universe=1')).text);
  assert.equal(complete.total, 10000); assert.equal(complete.stocks.length, 10000); assert.equal(complete.complete, true);
  await command('advance', { ms: 24 * 60 * 60 * 1000 + 1 });
  await batch('search-list-expired-100', 100, search, ok);
  assert.equal(report.batches.at(-1).upstreamRequests, 6); // token also expired
  check('full stock universe, exact match ranking and refreshed indexes remain correct');
  const failures = await batch('upstream-503-shared-100', 100, '/api/chart?symbol=FAIL&count=20&purpose=pattern', result => { assert.equal(result.response.status, 503); assert.equal(JSON.parse(result.text).error.code, 'fixture_failure'); });
  assert.equal(failures.length, 100); assert.equal(report.batches.at(-1).upstreamRequests, 1);
  ok(await get('/api/chart?symbol=FAIL&count=20&purpose=pattern'));
  for (const symbol of ['AUTH', 'LIMIT']) {
    const result = await get(`/api/chart?symbol=${symbol}&count=20&purpose=pattern`); ok(result); assert.equal(JSON.parse(result.text).candles.length, 20);
  }
  check('503 propagation/recovery, 401 token renewal and 429 retry preserve valid results');
  // A bounded probe reveals whether a stalled provider is left pending after a client leaves.
  await assert.rejects(get('/api/chart?symbol=STALL&count=20&purpose=pattern', { signal: AbortSignal.timeout(1500) }), error => error.name === 'TimeoutError');
  const stalled = await command('metrics');
  report.stalledProviderProbe = { stillPendingAfterClientTimeout: stalled.stalled > 0, pendingProviderRequests: stalled.stalled };
  const timeoutResponse = await get('/api/chart?symbol=STALL&count=20&purpose=pattern');
  assert.equal(timeoutResponse.response.status, 504);
  assert.equal(JSON.parse(timeoutResponse.text).error.code, 'upstream_timeout');
  const afterTimeout = await command('metrics');
  assert.equal(afterTimeout.stalled, 0);
  report.stalledProviderProbe.serverTimeoutMsAfterSecondRequest = +timeoutResponse.ms.toFixed(1);
  report.stalledProviderProbe.pendingAfterServerTimeout = afterTimeout.stalled;
  ok(await get('/api/chart?symbol=STALL&count=20&purpose=pattern'));
  check('stalled upstream is aborted with 504, releases its worker, and a new request recovers');
  const anchor = '/api/chart?symbol=EVICT&count=1000&purpose=pattern';
  verifyChart(await get(anchor));
  report.memoryBeforeChurn = (await command('metrics')).memory;
  for (let round = 0; round < 9; round++) {
    await batch(`chart-cache-churn-${round + 1}`, 30, i => `/api/chart?symbol=C${round * 30 + i}&count=200&purpose=pattern`, result => { ok(result); assert.equal(JSON.parse(result.text).candles.length, 200); });
    report.memory.push({ phase: 'churn', round: round + 1, ...(await command('metrics')).memory });
  }
  const beforeReload = await command('metrics');
  verifyChart(await get(anchor));
  assert.equal((await command('metrics')).calls.length - beforeReload.calls.length, 5);
  check('270 distinct charts trigger eviction and reload the complete 1000-bar chart');
  for (let round = 0; round < 8; round++) {
    await batch(`mixed-warm-soak-${round + 1}`, 200, i => ['/app.js', '/styles.css', '/api/status', '/api/stocks?q=AAPL&market=ALL', '/api/chart?symbol=FAIL&count=20&purpose=pattern'][i % 5], ok);
    const metrics = await command('metrics'); report.memory.push({ phase: 'warm-soak', round: round + 1, ...metrics.memory });
  }
  const metrics = await command('metrics');
  report.upstreamPeakConcurrency = metrics.peak;
  report.expectedServerErrors = stderr.trim().split('\n').filter(Boolean);
  report.result = 'PASS';
} catch (error) {
  report.result = 'FAIL'; report.failure = { message: error.message, stack: error.stack, serverErrors: stderr }; process.exitCode = 1;
  console.error(error);
} finally {
  report.totalRequests = report.batches.reduce((sum, x) => sum + x.requests, 0);
  await mkdir(new URL('../../../work/', import.meta.url), { recursive: true });
  await writeFile(reportFile, JSON.stringify(report, null, 2));
  child.kill(); await exited;
  console.log(`REPORT ${fileURLToPath(reportFile)}`);
}
