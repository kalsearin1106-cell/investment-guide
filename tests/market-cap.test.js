import test from 'node:test';
import assert from 'node:assert/strict';
import {rankMarketCap,createMarketCapService} from '../market-cap.js';
test('cap universe sorts numeric values, restricts active common shares, handles ties and discloses missing values',()=>{
  const universe=['AAA','BBB','CCC','DDD'].map(symbol=>({symbol}));
  const rows=[{symbol:'AAA',marketCap:'$9,000'},{symbol:'BBB',marketCap:'100,000'},{symbol:'CCC',marketCap:'100,000'},{symbol:'PREFERRED',marketCap:'9000000'}];
  assert.deepEqual(rankMarketCap(universe,rows,2).stocks.map(s=>s.symbol),['BBB','CCC']);
  assert.equal(rankMarketCap(universe,rows,2).missingCount,1);
  assert.throws(()=>rankMarketCap(universe,rows,4),/자료가 부족/);
  assert.throws(()=>rankMarketCap(universe,rows,1.5),/정수/);
  assert.throws(()=>rankMarketCap(universe,[...rows,{symbol:'AAA',marketCap:'8000'}],1),/중복/);
});
test('cap feed shares concurrent requests and cache, preserves query time and retries failures',async()=>{
  let calls=0,time=0,fail=false;
  const service=createMarketCapService({now:()=>time,request:async()=>{calls++;if(fail)return {ok:false,status:503};return {ok:true,json:async()=>({data:{rows:[{symbol:'AAA',marketCap:'200'},{symbol:'BBB',marketCap:'100'}]}})};}});
  const universe=[{symbol:'AAA'},{symbol:'BBB'}];
  const [a,b]=await Promise.all([service.select(universe,'overseas',1),service.select(universe,'overseas',2)]);
  assert.equal(calls,1);assert.equal(a.stocks.length,1);assert.equal(b.stocks.length,2);assert.equal(a.dataAsOf,null);
  time=100;assert.equal((await service.select(universe,'overseas',1)).fetchedAt,a.fetchedAt);
  time=3600001;fail=true;await assert.rejects(service.select(universe,'overseas',1),/HTTP 503/);
  fail=false;await service.select(universe,'overseas',1);assert.equal(calls,3);
});
