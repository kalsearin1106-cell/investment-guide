import test from 'node:test';
import assert from 'node:assert/strict';
import {createResourcePolicy} from '../global-request-policy.js';
test('same-key requests share work; fresh cache and TTL changes do not spend calls',async()=>{
  let time=0,calls=0;const reuse=createResourcePolicy({now:()=>time,delay:async ms=>{time+=ms;},gap:100,ttl:1000});
  const load=async()=>++calls;
  assert.deepEqual(await Promise.all([reuse('x',load),reuse('x',load)]),[1,1]);
  assert.equal(await reuse('x',load),1);time=1001;assert.equal(await reuse('x',load),2);
});
test('a provider 429 stops distinct keys and is not cached as success',async()=>{
  let time=0,calls=0;const reuse=createResourcePolicy({now:()=>time,delay:async ms=>{time+=ms;},gap:0});
  await assert.rejects(reuse('a',async()=>{calls++;throw Object.assign(new Error('limited'),{status:429,retryAfter:120});}),{status:429,retryAfter:120});
  await assert.rejects(reuse('b',async()=>++calls),{status:429});assert.equal(calls,1);
  time=120000;assert.equal(await reuse('a',async()=>++calls),2);
});
test('distinct loads are serialized and overfull queue rejects without upstream work',async()=>{
  let release;const reuse=createResourcePolicy({gap:0,maxPending:1});
  const a=reuse('a',()=>new Promise(r=>{release=r;}));await new Promise(r=>setImmediate(r));
  await assert.rejects(reuse('b',async()=>2),{status:429});release(1);assert.equal(await a,1);
});
