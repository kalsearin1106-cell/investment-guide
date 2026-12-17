import test from 'node:test';
import assert from 'node:assert/strict';
import {importance,ratios,patternScore,shapeScore} from '../pattern-model.js';
const candles=Array.from({length:150},(_,i)=>{const close=100+i*.2+Math.sin(i/4)*3;return {open:close*.99,high:close*1.02,low:close*.98,close,volume:1000+Math.sin(i/3)*400};});
test('legacy importance preserves ratios; scaling votes preserves scores',()=>{
  assert.deepEqual(ratios(importance({price:50,volume:20,volatility:15,indicator:15})),{price:.5,volume:.2,volatility:.15,indicator:.15});
  const w={price:5,volume:2,volatility:1.5,indicator:1.5};
  const a=patternScore(candles,candles,50,w);
  assert.ok(Math.abs(a.total-100)<1e-8);
  assert.equal(a.total,patternScore(candles,candles,50,{price:10,volume:4,volatility:3,indicator:3}).total);
});
test('same shape across prices; inactive channels need no data',()=>{
  const scaled=candles.map(c=>({...c,open:c.open*3,high:c.high*3,low:c.low*3,close:c.close*3,volume:undefined}));
  const r=patternScore(candles,scaled,50,{price:10,volume:0,volatility:0,indicator:0});
  assert.ok(Math.abs(r.total-100)<1e-8);assert.equal(r.volume,null);
  assert.throws(()=>patternScore(candles,scaled,50,{price:1,volume:1,volatility:0,indicator:0}),/거래량/);
});
test('equal periods and warmup required; flat values stay finite',()=>{
  assert.throws(()=>patternScore(candles,candles.slice(-30),50,{price:1,volume:0,volatility:0,indicator:0}),/봉 수/);
  assert.throws(()=>patternScore(candles.slice(-60),candles,50,{price:1,volume:0,volatility:0,indicator:1}),/MA60/);
  assert.equal(shapeScore([1,1,1],[4,4,4]),100);assert.equal(shapeScore([1,1,1],[1,2,3]),0);
});
