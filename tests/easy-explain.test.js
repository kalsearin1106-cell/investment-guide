import test from 'node:test';
import assert from 'node:assert/strict';
import { easyCard, easyTrade, easyFinancial, easyAnalysis, easyBacktest, easyPatternSearch } from '../easy-explain.js';

test('trade explanation names the main contributor and warns about concentration', () => {
  const lines = easyTrade({
    monthNumber: 9,
    overview: { status: 'ready', totals: { export: 1210.5e8 }, exportYoY: 83.7 },
    themes: { themes: [{ id: 'semi', status: 'ready', export: 431.2e8, exportYoY: 216.5 }, { id: 'auto', status: 'ready', export: 57.1e8, exportYoY: -5.6 }] },
  });
  assert.match(lines[0], /9월 수출은 작년 같은 달보다 \*\*83\.7% 늘었어요/);
  assert.ok(lines.some(l => l.includes('반도체(431.2억$, +216.5%)')));
  assert.ok(lines.some(l => l.includes('약 36%')));
  assert.equal(easyTrade({ monthNumber: 9, overview: { status: 'error' } }), null);
});

test('financial explanation uses scores and never invents missing numbers', () => {
  const areas = [{ name: '안정성', score: 95.6 }, { name: '현금흐름', score: 100 }, { name: '수익성', score: 82.4 }, { name: '성장성', score: 77.2 }];
  const lines = easyFinancial({ areas, revenueChange: 10.88, margin: 13.1 });
  assert.match(lines[0], /빚에 비해 가진 것이 많아요/);
  assert.match(lines[1], /매출은 \*\*10\.9% 늘었습니다/);
  assert.match(lines.at(-1), /성장성 점수가 네 영역 중 가장 낮지만, 그래도 77점/);
  assert.equal(easyFinancial({ areas: [{ name: '안정성', score: NaN }] }), null);
  assert.match(easyFinancial({ areas: [{ name: '안정성', score: 30 }, { name: '수익성', score: 60 }] })[0], /뚜렷하게 강한 영역은 아직 없어요/);
});

test('analysis explanation describes the selected range without predicting', () => {
  const lines = easyAnalysis({ count: 50, rangeReturn: -7.78, averageGap: -13.9, gap: -2, priorGap: -3, bandChange: 20 });
  assert.match(lines[0], /고른 50봉 동안 \*\*7\.8% 내렸고\*\*, 지금 가격은 최근 20일 평균보다 13\.9% 낮습니다/);
  assert.ok(lines.some(l => l.includes('내려가는 힘은 며칠 전보다 조금 약해졌어요')));
  assert.match(lines.at(-1), /예측하지 않습니다/);
  assert.equal(easyAnalysis({ count: 50, rangeReturn: null }), null);
});

test('backtest explanation compares with the market and flags small samples', () => {
  const lines = easyBacktest({ summary: { count: 48, mean: 0.9, lossRate: 46 }, market: { count: 48, difference: -0.3 }, net: true, scope: '반도체 21종목' });
  assert.match(lines[0], /닮은 구간 \*\*48건\*\*/);
  assert.match(lines[0], /같은 기간 시장과 큰 차이가 없었습니다/);
  assert.ok(lines.some(l => l.includes('절반 가까이(46%)')));
  assert.ok(easyBacktest({ summary: { count: 5, mean: 1, lossRate: 20 }, market: null, net: false }).some(l => l.includes('20건 미만')));
  assert.equal(easyBacktest({ summary: { count: 0 } }), null);
});

test('pattern search explanation separates similarity from returns', () => {
  assert.match(easyPatternSearch({ scored: 30, passed: 4, minimum: 70 })[1], /수익을 뜻하지 않아요/);
  assert.match(easyPatternSearch({ scored: 30, passed: 0, minimum: 70 })[0], /넘는 종목이 없었어요/);
  assert.equal(easyPatternSearch({ scored: 0, passed: 0, minimum: 70 }), null);
});

test('card escapes markup and renders only bold markers', () => {
  const html = easyCard(['<img src=x onerror=1> **굵게**']);
  assert.ok(!html.includes('<img'));
  assert.ok(html.includes('<strong>굵게</strong>'));
  assert.ok(html.includes('In plain English'));
  assert.ok(html.includes('lang="en" class="easy-card-en"'));
  assert.equal(easyCard(null), '');
});

test('all easy explanations include a matching English line for each Korean line', () => {
  const cases = [
    easyTrade({ monthNumber: 9, overview: { status: 'ready', totals: { export: 100e8 }, exportYoY: 5 }, themes: { themes: [] } }),
    easyFinancial({ areas: [{ name: '안정성', score: 90 }, { name: '현금흐름', score: 60 }], revenueChange: 5, margin: 8 }),
    easyAnalysis({ count: 30, rangeReturn: 4, averageGap: 2, gap: 1, priorGap: .5, bandChange: -1 }),
    easyBacktest({ summary: { count: 30, mean: 2, lossRate: 35 }, market: { count: 30, difference: 1 }, net: true, scope: '반도체 10종목' }),
    easyPatternSearch({ scored: 50, passed: 3, minimum: 70 })
  ];
  for (const lines of cases) {
    assert.equal(lines.english.length, lines.length);
    assert.ok(lines.english.every(line => /[A-Za-z]/.test(line)));
  }
});
