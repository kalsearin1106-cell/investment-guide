import test from 'node:test';
import assert from 'node:assert/strict';
import {createUnifiedStockSearch} from '../unified-stock-search.js';
const stock=symbol=>({symbol,name:symbol});
test('unified lookup deduplicates Japanese scope, shares inflight requests and reuses bounded cache',async()=>{
 let calls=[];let now=0;
 const search=createUnifiedStockSearch({now:()=>now,localSearch:async(q,m,l)=>{calls.push(m);return{stocks:[stock('SAP'),stock('005930')]};},foreignSearch:async(m,q)=>{calls.push(m);return{stocks:[stock(m==='DAX'?'SAP.DE':'7203.T')]};}});
 const [a,b]=await Promise.all([search('SAP',3),search('sap',4)]);
 assert.equal(calls.length,3);assert.equal(a.stocks[0].symbol,'SAP');assert.equal(b.stocks.length,4);assert.ok(a.stocks.some(s=>s.symbol.endsWith('.DE')));
 await search('SAP');assert.equal(calls.length,3);now=300001;await search('SAP');assert.equal(calls.length,6);
});
test('qualified tickers and Korean codes avoid irrelevant upstream calls, blank query makes none',async()=>{
 const calls=[];const search=createUnifiedStockSearch({localSearch:async()=>{calls.push('local');return{stocks:[]};},foreignSearch:async(m)=>{calls.push(m);return{stocks:[]};}});
 await search('');assert.deepEqual(calls,[]);await search('005930');await search('7203');await search('SAP.DE');assert.deepEqual(calls,['local','NIKKEI','DAX']);
});
test('partial failure is explicit and retryable; total failure rejects',async()=>{
 let n=0;const search=createUnifiedStockSearch({localSearch:async()=>({stocks:[stock('AAPL')]}),foreignSearch:async()=>{n++;throw new Error('unavailable');}});
 const r=await search('apple');assert.deepEqual(r.unavailable,['JP','DE']);assert.equal(r.stocks.length,1);await search('apple');assert.equal(n,4);
 await assert.rejects(search('SAP.DE'),/unavailable/);
});

test('slow foreign markets do not block available domestic and US results indefinitely',async()=>{
 const search=createUnifiedStockSearch({deadlineMs:15,localSearch:async()=>({stocks:[stock('AAPL')]}),foreignSearch:()=>new Promise(()=>{})});
 const r=await search('apple');assert.equal(r.stocks[0].symbol,'AAPL');assert.deepEqual(r.unavailable,['JP','DE']);
});
