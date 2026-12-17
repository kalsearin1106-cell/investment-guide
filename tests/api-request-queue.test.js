import test from 'node:test';
import assert from 'node:assert/strict';
import {createApiRequestQueue} from '../api-request-queue.js';
test('rate-limit response retries, spaces calls, honors retry-after and serializes callers',async()=>{
  let time=0;const starts=[];let count=0;
  const queue=createApiRequestQueue({now:()=>time,delay:async ms=>{time+=ms;},request:async()=>{starts.push(time);count++;return new Response(JSON.stringify(count===1?{error:{code:'rate-limit-exceeded'}}:{result:count}),{status:count===1?429:200,headers:count===1?{'Retry-After':'2'}:{}});}});
  const results=await Promise.all([queue('a'),queue('b')]);
  assert.deepEqual(starts,[0,2000,2500]);assert.equal(results[0].payload.result,2);assert.equal(results[1].payload.result,3);
});
test('bounded retries and rejection do not poison later calls',async()=>{
  let count=0,time=0;const queue=createApiRequestQueue({gap:0,now:()=>time,delay:async ms=>{time+=ms;},request:async()=>{count++;if(count===5)throw new Error('offline');return new Response('{}',{status:count<=4?429:200});}});
  assert.equal((await queue()).response.status,429);assert.equal(count,4);
  await assert.rejects(queue(),/offline/);assert.equal((await queue()).response.status,200);
});

test('concurrent mode overlaps requests but never exceeds its worker bound',{timeout:5000},async()=>{
  let active=0,peak=0,started=0;const pending=[];
  let startedTwo,startedThree;
  const two=new Promise(resolve=>{startedTwo=resolve;});
  const three=new Promise(resolve=>{startedThree=resolve;});
  const queue=createApiRequestQueue({gap:0,maxConcurrent:2,delay:async()=>{},request:()=>{active++;started++;peak=Math.max(peak,active);if(started===2)startedTwo();if(started===3)startedThree();return new Promise(resolve=>pending.push(()=>{active--;resolve(new Response('{}'));}));}});
  const jobs=[queue('a'),queue('b'),queue('c')];
  await two;
  assert.equal(pending.length,2);assert.equal(peak,2);
  pending.shift()();
  await three;
  assert.equal(pending.length,2);
  pending.splice(0).forEach(resolve=>resolve());
  await Promise.all(jobs);assert.equal(peak,2);
});

test('a long retry-after fails fast for later callers and still respects the upstream cooldown',async()=>{
  let time=0,calls=0;const starts=[];
  const queue=createApiRequestQueue({gap:150,adaptive:true,now:()=>time,delay:async ms=>{time+=ms;},request:async()=>{
    starts.push(time);calls++;
    return new Response('{}',{status:calls===1?429:200,headers:calls===1?{'Retry-After':'60','X-RateLimit-Limit':'1'}:{}});
  }});
  assert.equal((await queue()).response.status,429);
  await assert.rejects(queue(),error=>error.status===429&&error.retryAfter===60);
  assert.equal(calls,1);assert.equal(time,0);
  time=60000;
  await queue();await queue();
  assert.ok(starts[1]>=60000);assert.ok(starts[2]-starts[1]>=1100);
});

test('adaptive slowdown recovers after a quiet interval while retaining the advertised rate',async()=>{
  let time=0,calls=0;const starts=[];
  const queue=createApiRequestQueue({gap:150,adaptive:true,now:()=>time,delay:async ms=>{time+=ms;},request:async()=>{
    starts.push(time);calls++;
    return new Response('{}',{status:calls===1?429:200,headers:{'X-RateLimit-Limit':'20'}});
  }});
  await queue();await queue();assert.equal(starts[2]-starts[1],500);
  time+=30000;
  await queue();await queue();assert.equal(starts[4]-starts[3],150);
});

test('expired waiting callers are removed and do not occupy worker slots',{timeout:2000},async()=>{
  let releaseFirst,calls=0;
  const queue=createApiRequestQueue({gap:0,maxWaitMs:40,request:async()=>{
    calls++;if(calls===1)await new Promise(resolve=>{releaseFirst=resolve;});
    return new Response('{}');
  }});
  const first=queue();
  while(!releaseFirst)await new Promise(resolve=>setTimeout(resolve,1));
  await assert.rejects(queue(),error=>error.code==='upstream_queue_timeout');
  releaseFirst();await assert.rejects(first,error=>error.code==='upstream_timeout');
  assert.equal((await queue()).response.status,200);assert.equal(calls,2);
});

test('queue start spacing cannot exceed the caller deadline',async()=>{
  let time=0,calls=0;
  const queue=createApiRequestQueue({gap:1000,maxWaitMs:100,now:()=>time,delay:async ms=>{time+=ms;},request:async()=>{calls++;return new Response('{}');}});
  await queue();await assert.rejects(queue(),error=>error.code==='upstream_queue_timeout');
  assert.equal(calls,1);assert.equal(time,0);
  time=1000;await queue();assert.equal(calls,2);
});
