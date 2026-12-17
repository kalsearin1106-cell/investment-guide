import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveAnalysisPrices } from '../analysis-prices.js';

const candles = [
  { timestamp: '2026-10-01T06:30:00Z', close: 100 },
  { timestamp: '2026-10-02T06:30:00Z', close: 110 },
  { timestamp: '2026-10-05T06:30:00Z', close: 120 },
];

test('moving a historical selection changes its prices while retaining the latest quote', () => {
  const quote = { lastPrice: 125, timestamp: '2026-10-05T07:00:00Z', currency: 'JPY' };
  const first = resolveAnalysisPrices({ selectedBars: candles.slice(0, 2), dailyCandles: candles, quote });
  const second = resolveAnalysisPrices({ selectedBars: candles.slice(1), dailyCandles: candles, quote });
  assert.equal(first.start.price, 100);
  assert.equal(first.end.price, 110);
  assert.equal(second.end.price, 120);
  assert.deepEqual(first.latest, second.latest);
  assert.equal(first.latest.kind, 'quote');
  assert.equal(first.latest.price, 125);
});

test('a missing, malformed or older quote is explicitly the latest close rather than a current quote', () => {
  for (const quote of [null, { lastPrice: 'bad', timestamp: 'bad' }, { lastPrice: 125, timestamp: null }, { lastPrice: 99, timestamp: candles[0].timestamp }]) {
    const result = resolveAnalysisPrices({ selectedBars: candles.slice(0, 2), dailyCandles: [...candles].reverse(), quote });
    assert.equal(result.latest.kind, 'close');
    assert.equal(result.latest.price, 120);
    assert.equal(result.end.price, 110);
  }
});

test('missing prices remain unavailable instead of generating a fallback price', () => {
  const result = resolveAnalysisPrices({ selectedBars: [], dailyCandles: [], quote: { lastPrice: null, timestamp: null } });
  assert.equal(result.start, null);
  assert.equal(result.latest.kind, 'unavailable');
  assert.equal(result.latest.price, null);
});
