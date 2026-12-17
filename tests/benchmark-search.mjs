// Local synthetic CPU benchmark. This does not measure upstream or production capacity.
import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import { createStockSearchIndex } from '../stock-search-index.js';

const universe = Array.from({ length: 10000 }, (_, i) => ({
  symbol: `S${i}`, name: `기업 ${i % 700}`, englishName: `Stock ${i}`,
}));
const queries = ['', '기업', 's1', 'stock 25', '기업 12', '없는종목'];
function original(needle) {
  return universe.filter(stock => !needle || `${stock.name} ${stock.englishName || ''} ${stock.symbol}`.toLocaleLowerCase('ko-KR').includes(needle)).sort((a, b) => {
    const exact = stock => stock.symbol.toLowerCase() === needle || stock.name.toLocaleLowerCase('ko-KR') === needle;
    const prefix = stock => stock.symbol.toLowerCase().startsWith(needle) || stock.name.toLocaleLowerCase('ko-KR').startsWith(needle);
    return Number(exact(b)) - Number(exact(a)) || Number(prefix(b)) - Number(prefix(a)) || a.name.localeCompare(b.name, 'ko');
  });
}
const find = createStockSearchIndex();
const started = performance.now();
find(universe, '');
const buildMs = performance.now() - started;
for (const query of queries) assert.deepEqual(find(universe, query), original(query));
function measure(search) {
  const samples = [];
  for (let batch = 0; batch < 3; batch++) {
    const start = performance.now();
    for (let i = 0; i < 18; i++) search(queries[i % queries.length]);
    samples.push((performance.now() - start) / 18);
  }
  return samples.sort((a, b) => a - b)[1];
}
const before = measure(original), after = measure(query => find(universe, query));
console.log(JSON.stringify({ type: 'local synthetic CPU benchmark', stocks: universe.length,
  queriesPerBatch: 18, batches: 3, resultsIdentical: true, indexBuildMs: +buildMs.toFixed(3),
  beforeMsPerQuery: +before.toFixed(3), afterMsPerQuery: +after.toFixed(3),
  speedup: +(before / after).toFixed(2), node: process.version,
}, null, 2));
