// Loaded only by the isolated verification runner, never by the production server.
import { setTimeout as sleep } from 'node:timers/promises';
const realNow = Date.now;
let clockOffset = 0;
Date.now = () => realNow() + clockOffset;
const calls = [];
const attempts = new Map();
const stalled = new Set();
let active = 0, peak = 0;
const markets = ['KOSPI', 'KOSDAQ', 'NYSE', 'NASDAQ', 'AMEX'];
const stocks = markets.map((market, m) => Array.from({ length: 2000 }, (_, i) => ({
  symbol: m === 0 && i === 0 ? '005930' : m === 3 && i === 0 ? 'AAPL' : `S${m}${i}`,
  name: m === 0 && i === 0 ? '삼성전자' : m === 3 && i === 0 ? 'Apple' : `기업 ${m} ${i}`,
  englishName: `Stock ${m} ${i}`, market, currency: m < 2 ? 'KRW' : 'USD',
})));
const json = (result, status = 200, headers = {}) => new Response(JSON.stringify(status === 200 ? { result } : { error: { code: 'fixture_failure', message: '격리된 공급자 오류' } }), { status, headers });
globalThis.fetch = async (input, options = {}) => {
  const url = new URL(String(input));
  if (url.origin !== 'https://openapi.tossinvest.com') throw new Error('External network is disabled in isolated verification');
  const symbol = url.searchParams.get('symbol') || url.searchParams.get('symbols') || '';
  const key = `${url.pathname}:${symbol}`;
  const attempt = (attempts.get(key) || 0) + 1;
  attempts.set(key, attempt);
  calls.push({ path: url.pathname, symbol, market: url.searchParams.get('market'), before: url.searchParams.get('before'), attempt });
  active++; peak = Math.max(peak, active);
  try {
    await sleep(15);
    if (url.pathname === '/oauth2/token') return new Response(JSON.stringify({ access_token: `isolated-fixture-token-${attempt}`, expires_in: 3600 }));
    if (symbol === 'AUTHRACE' && attempt === 1) {
      if (url.pathname.endsWith('/candles')) await sleep(100);
      return json(null, 401);
    }
    if (symbol === 'FAIL' && attempt === 1) return json(null, 503);
    if (symbol === 'AUTH' && attempt === 1) return json(null, 401);
    if (symbol === 'LIMIT' && attempt === 1) return json(null, 429, { 'Retry-After': '1' });
    if (symbol === 'STALL' && attempt === 1) {
      await new Promise((resolve, reject) => {
        const release = () => { stalled.delete(release); options.signal?.removeEventListener('abort', abort); resolve(); };
        const abort = () => { stalled.delete(release); reject(options.signal.reason); };
        stalled.add(release);
        if (options.signal?.aborted) abort(); else options.signal?.addEventListener('abort', abort, { once: true });
      });
    }
    if (url.pathname === '/api/v1/stocks/all') return json(stocks[markets.indexOf(url.searchParams.get('market'))] || []);
    if (url.pathname.endsWith('/prices')) return json([{ symbol, lastPrice: 1100, currency: symbol === 'KOSPI' ? 'POINT' : 'USD', timestamp: '2026-10-02T07:00:00Z' }]);
    if (url.pathname.endsWith('/candles')) {
      const offset = Number(url.searchParams.get('before') || 0);
      const count = Number(url.searchParams.get('count'));
      const candles = Array.from({ length: count }, (_, i) => {
        const bar = 999 - offset - i;
        return { timestamp: new Date(Date.UTC(2022, 0, 1 + bar)).toISOString(), openPrice: 100 + bar,
          highPrice: 102 + bar, lowPrice: 98 + bar, closePrice: 101 + bar, volume: 10000 + bar, currency: 'USD' };
      });
      return json({ candles, nextBefore: offset + count < 1000 ? String(offset + count) : null });
    }
    throw new Error(`Unhandled fixture request: ${url.pathname}`);
  } finally { active--; }
};
process.on('message', message => {
  if (message.type === 'advance') clockOffset += message.ms;
  if (message.type === 'release') for (const resolve of [...stalled]) resolve();
  if (message.type === 'metrics') {
    globalThis.gc?.();
    process.send({ id: message.id, calls: [...calls], active, peak, stalled: stalled.size, memory: process.memoryUsage() });
  } else process.send({ id: message.id, ok: true });
});
