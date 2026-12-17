import test from 'node:test';
import assert from 'node:assert/strict';
import { createResponseCache } from '../response-cache.js';
import { createStaticAssetHandler } from '../static-assets.js';
import { createStockSearchIndex } from '../stock-search-index.js';

test('LRU eviction bounds entries and bytes, and TTL never serves expired data', () => {
  let time = 0;
  const cache = createResponseCache({ maxEntries: 2, maxBytes: 50, now: () => time });
  cache.set('a', { generation: 1 }, 100);
  cache.set('b', { generation: 2 }, 100);
  assert.deepEqual(cache.get('a'), { generation: 1 });
  cache.set('c', { generation: 3 }, 100);
  assert.equal(cache.get('b'), undefined);
  assert.equal(cache.size, 2);
  assert.ok(cache.bytes <= 50);
  cache.set('oversized', 'x'.repeat(100), 100);
  assert.equal(cache.get('oversized'), undefined);
  assert.deepEqual(cache.get('a'), { generation: 1 });
  time = 100;
  assert.equal(cache.get('a'), undefined);
  assert.deepEqual(cache.values(), []);
  assert.equal(cache.bytes, 0);
});

test('replacing an entry and the byte limit account for payload size', () => {
  const cache = createResponseCache({ maxBytes: 10 });
  cache.set('a', '1234', 10000);
  cache.set('b', '1234', 10000);
  assert.equal(cache.get('a'), undefined);
  assert.equal(cache.bytes, 6);
  cache.set('b', '12', 10000);
  assert.equal(cache.bytes, 4);
});

const response = () => ({ writeHead(status, headers) { this.status = status; this.headers = headers; }, end(body) { this.body = body; } });
test('100 concurrent public asset requests share one read and revalidate with ETag', async () => {
  let reads = 0;
  const body = Buffer.from('original source');
  const handler = createStaticAssetHandler({ root: '.', files: new Set(['/app.js', '/admin.html']), mime: { '.js': 'text/javascript' }, read: async () => { reads++; return body; } });
  const responses = await Promise.all(Array.from({ length: 100 }, async () => {
    const res = response();
    assert.equal(await handler('/app.js', { headers: {} }, res), true);
    return res;
  }));
  assert.equal(reads, 1);
  assert.ok(responses.every(res => res.status === 200 && res.body === body));
  for (const tag of [responses[0].headers.etag, `W/${responses[0].headers.etag}`, `"other", ${responses[0].headers.etag}`]) {
    const res = response();
    await handler('/app.js', { headers: { 'if-none-match': tag } }, res);
    assert.equal(res.status, 304);
    assert.equal(res.body, undefined);
    assert.equal(res.headers['cache-control'], 'no-cache');
  }
  assert.equal(await handler('/admin.html', { headers: {} }, response()), false);
  assert.equal(await handler('/.env', { headers: {} }, response()), false);
  assert.equal(reads, 1);
});

test('failed static reads can recover and changed releases receive different ETags', async () => {
  let reads = 0;
  const options = { root: '.', files: new Set(['/app.js']), mime: { '.js': 'text/javascript' } };
  const handler = createStaticAssetHandler({ ...options, read: async () => { if (++reads === 1) throw new Error('disk failure'); return Buffer.from('v1'); } });
  await assert.rejects(handler('/app.js', { headers: {} }, response()), /disk failure/);
  const first = response();
  await handler('/app.js', { headers: {} }, first);
  const next = createStaticAssetHandler({ ...options, read: async () => Buffer.from('v2') });
  const second = response();
  await next('/app.js', { headers: { 'if-none-match': first.headers.etag } }, second);
  assert.equal(second.status, 200);
  assert.equal(String(second.body), 'v2');
  assert.notEqual(second.headers.etag, first.headers.etag);
});

function originalSearch(universe, needle) {
  return universe.filter(stock => !needle || `${stock.name} ${stock.englishName || ''} ${stock.symbol}`.toLocaleLowerCase('ko-KR').includes(needle)).sort((a, b) => {
    const exact = stock => stock.symbol.toLowerCase() === needle || stock.name.toLocaleLowerCase('ko-KR') === needle;
    const prefix = stock => stock.symbol.toLowerCase().startsWith(needle) || stock.name.toLocaleLowerCase('ko-KR').startsWith(needle);
    return Number(exact(b)) - Number(exact(a)) || Number(prefix(b)) - Number(prefix(a)) || a.name.localeCompare(b.name, 'ko');
  });
}

test('indexed search preserves all original matches and ranking, including duplicate names', () => {
  const universe = [
    { symbol: '005930', name: '삼성전자', englishName: 'Samsung Electronics' },
    { symbol: '000660', name: 'SK하이닉스', englishName: 'SK Hynix' },
    { symbol: 'AAPL', name: 'Apple', englishName: '' },
    { symbol: 'MSFT', name: 'Microsoft', englishName: '' },
    { symbol: 'ZZ', name: 'Apple', englishName: 'Z' },
    ...Array.from({ length: 2000 }, (_, i) => ({ symbol: `S${i}`, name: `기업 ${i % 100}`, englishName: `Stock ${i}` })),
  ];
  const find = createStockSearchIndex();
  for (const query of ['', '삼성', '005930', 'samsung', 'apple', 'a', 's1', '기업 1', 'stock 25', '없는종목']) {
    assert.deepEqual(find(universe, query), originalSearch(universe, query), query);
  }
  const updated = [...universe, { symbol: 'NEW', name: '새종목' }];
  assert.equal(find(updated, 'new').length, 1);
  assert.equal(find(universe, 'new').length, 0);
});
