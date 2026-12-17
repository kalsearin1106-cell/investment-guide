import test from 'node:test';
import assert from 'node:assert/strict';
import { createTradingHaltsProvider } from '../trading-halts.js';

test('exchange flags, batching, deduplication and same-day cache', async () => {
  let clock = Date.parse('2026-09-30T14:59:00Z');
  const calls = [];
  const toss = async path => {
    calls.push(path);
    if (path.includes('/stocks/all')) return path.includes('market=KOSPI')
      ? Array.from({length:201}, (_,i) => ({symbol:String(i),name:'주식 '+i})) : [{symbol:'0',name:'주식 0'}];
    const symbols = new URL(path,'https://example.test').searchParams.get('symbols').split(',');
    assert.ok(symbols.length <= 200);
    return symbols.map(symbol => ({symbol,name:'주식 '+symbol,koreanMarketDetail:{krxTradingSuspended:symbol==='0',nxtSupported:symbol==='1',nxtTradingSuspended:symbol==='1'?true:null}}));
  };
  const provider = createTradingHaltsProvider(toss,{now:()=>clock});
  const report = await provider();
  assert.equal(report.count,2); assert.equal(report.scannedCount,201); assert.equal(report.complete,true);
  assert.deepEqual(report.stocks.map(s=>s.exchanges),[['KRX'],['NXT']]);
  assert.equal((await provider()).fetchedAt,report.fetchedAt); assert.equal(calls.length,4);
  clock += 120000; // Korean midnight, even though the ten minute TTL has not elapsed.
  assert.equal((await provider()).date,'2026-10-01'); assert.equal(calls.length,8);
});

test('missing states and failed markets do not claim a complete zero', async () => {
  const provider = createTradingHaltsProvider(async path => {
    if(path.includes('market=KOSDAQ')) throw new Error('market unavailable');
    if(path.includes('/stocks/all')) return [{symbol:'A',name:'A'},{symbol:'B',name:'B'}];
    return [{symbol:'A',koreanMarketDetail:null}];
  });
  const report=await provider();
  assert.equal(report.complete,false); assert.equal(report.count,0);
  assert.equal(report.unknown.length,2); assert.equal(report.issues.length,1); assert.equal(report.knownCount,0);
});

test('failed detail batches remain unknown and concurrent scans share requests', async () => {
  let calls=0;
  const provider=createTradingHaltsProvider(async path=>{
    calls++;
    if(path.includes('/stocks/all'))return [{symbol:'A',name:'A'}];
    throw new Error('API limit');
  });
  const [a,b]=await Promise.all([provider(),provider()]);
  assert.equal(a,b); assert.equal(calls,3); assert.equal(a.complete,false);
  assert.equal(a.unknown[0].reason,'API limit');
});
