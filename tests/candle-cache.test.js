import test from 'node:test';
import assert from 'node:assert/strict';
import {createCandleLoader} from '../candle-cache.js';
test('warm history requests only the newest page; price adjustment forces full reload',async()=>{
  let time=0,calls=0,factor=1;
  const rows=Array.from({length:240},(_,i)=>({timestamp:new Date(Date.UTC(2025,0,i+1)).toISOString(),closePrice:(100+i)*factor}));
  const loader=createCandleLoader({now:()=>time,fetchPage:async({count,before})=>{
    calls++;const end=before?Number(before):rows.length,start=Math.max(0,end-count);
    return {candles:rows.slice(start,end).map(c=>({...c,closePrice:c.closePrice*factor})),nextBefore:start?String(start):null};
  }});
  const [a,b]=await Promise.all([loader('A',240),loader('A',240)]);assert.deepEqual(a,b);assert.equal(calls,2);
  await loader('A',240);assert.equal(calls,2);
  time=61000;await loader('A',240);assert.equal(calls,3);
  time+=61000;factor=.5;const adjusted=await loader('A',240);assert.equal(calls,5);assert.equal(adjusted[0].closePrice,50);
  time+=7*3600000;await loader('A',240);assert.equal(calls,7);
});
test('failed refresh does not mark cached history as fresh',async()=>{
  let time=0,fail=false,calls=0;
  const loader=createCandleLoader({now:()=>time,fetchPage:async()=>{calls++;if(fail)throw new Error('offline');return {candles:[{timestamp:'2026-10-26',closePrice:100}]};}});
  await loader('A',1);time=61000;fail=true;await assert.rejects(loader('A',1),/offline/);
  fail=false;await loader('A',1);assert.equal(calls,3);
});
