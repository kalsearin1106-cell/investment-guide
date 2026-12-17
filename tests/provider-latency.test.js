import test from 'node:test';
import assert from 'node:assert/strict';
import { setImmediate as nextTurn, setTimeout as pause } from 'node:timers/promises';
import { createFinancialProvider } from '../financial-provider.js';
import { createTradeProvider } from '../trade-provider.js';

const tradeEnv=Object.fromEntries(['TOTAL','ITEM','COUNTRY'].map(service=>['TRADE_'+service+'_API_KEY','x'.repeat(64)]));
const now=()=>new Date('2026-10-10T00:00:00Z');
const emptyXml='<response><header><resultCode>00</resultCode></header><body><totalCount>0</totalCount><items></items></body></response>';
const tradeXml=rows=>'<response><header><resultCode>00</resultCode></header><body><totalCount>'+rows.length+'</totalCount><items>'+rows.map(row=>'<item>'+Object.entries(row).map(([key,value])=>`<${key}>${value}</${key}>`).join('')+'</item>').join('')+'</items></body></response>';
const tradeRow=(month,code,exports,imports)=>({year:month,hsCode:code,expDlr:String(exports),impDlr:String(imports),balPayments:String(exports-imports)});

test('financial provider preserves the queue cancellation signal through its fetch wrapper',{timeout:2000},async t=>{
  t.mock.timers.enable({apis:['setTimeout']});
  let signal;
  const provider=createFinancialProvider({
    env:{SEC_USER_AGENT:'FinanceSupporter tests tests@example.invalid'},
    seedPath:new URL('./absent-latency-seed.json',import.meta.url),
    cacheRoot:new URL('./absent-latency-cache/',import.meta.url),
    request:async(_url,options)=>{
      signal=options.signal;
      return new Promise((_,reject)=>signal.addEventListener('abort',()=>reject(signal.reason),{once:true}));
    },
  });
  const failure=assert.rejects(provider.get('AAPL'),error=>error.status===504&&error.code==='upstream_timeout');
  for(let iteration=0;iteration<100&&!signal;iteration++){t.mock.timers.tick(0);await nextTurn();}
  assert.ok(signal,'fixture reached the downstream fetch');
  t.mock.timers.tick(30001);
  assert.equal(signal.aborted,true,'queue deadline also aborts the actual provider request');
  await failure;
});

test('trade queue removes expired waiting callers and admits a later successful request',{timeout:2000},async()=>{
  let calls=0,firstTwoStarted;
  const started=new Promise(resolve=>{firstTwoStarted=resolve;});
  const releases=[];
  const provider=createTradeProvider({env:tradeEnv,now,gap:0,maxWaitMs:40,timeoutMs:1000,fetchImpl:async()=>{
    calls++;
    if(calls<=2){if(calls===2)firstTwoStarted();return new Promise(resolve=>releases.push(()=>resolve(new Response(emptyXml))));}
    return new Response(emptyXml);
  }});
  const waiting=provider.countries('202608','semi');
  await started;
  await pause(70);
  assert.equal(calls,2,'expired queue entries never reached the provider');
  releases.splice(0).forEach(release=>release());
  const expired=await waiting;
  assert.ok(expired.countries.every(row=>row.status==='error'));
  const recovered=await provider.overview('202607');
  assert.equal(recovered.status,'missing');
  assert.equal(calls,4,'two subsequent overview ranges run after stale entries are removed');
});

test('trade queue bounds pending admission without poisoning cached or later calls',{timeout:2000},async()=>{
  let calls=0,firstTwoStarted;
  const started=new Promise(resolve=>{firstTwoStarted=resolve;});
  const releases=[];
  const provider=createTradeProvider({env:tradeEnv,now,gap:0,maxWaitMs:1000,maxPending:1,fetchImpl:async()=>{
    calls++;
    if(calls<=2){if(calls===2)firstTwoStarted();return new Promise(resolve=>releases.push(()=>resolve(new Response(emptyXml))));}
    return new Response(emptyXml);
  }});
  const work=provider.countries('202608','semi');
  await started;
  releases.splice(0).forEach(release=>release());
  const result=await work;
  assert.deepEqual(result.countries.map(row=>row.status),['missing','missing','missing','error']);
  assert.match(result.countries[3].message,/조회가 많습니다/);
  assert.equal(calls,3,'only two active calls and one pending call were admitted');
  const recovered=await provider.countries('202608','semi');
  assert.ok(recovered.countries.every(row=>row.status==='missing'));
  assert.equal(calls,4,'successful cached rows are retained and the rejected row can retry');
});

test('trade body consumption is cancelled within the same provider deadline',{timeout:2000},async t=>{
  const keepAlive=setTimeout(()=>{},1000);t.after(()=>clearTimeout(keepAlive));
  let aborted=false;
  const provider=createTradeProvider({env:tradeEnv,now,gap:0,timeoutMs:25,maxWaitMs:100,fetchImpl:async(_url,{signal})=>new Response(new ReadableStream({
    start(controller){
      controller.enqueue(new TextEncoder().encode('<response>'));
      signal.addEventListener('abort',()=>{aborted=true;controller.error(signal.reason);},{once:true});
    },
  }))});
  await assert.rejects(provider.overview('202608'),error=>error.status===504&&error.code==='trade_upstream_timeout');
  assert.equal(aborted,true);
});

test('trade start spacing fails at the caller deadline before another upstream call',{timeout:2000},async()=>{
  let calls=0;
  const provider=createTradeProvider({env:tradeEnv,now,gap:100,maxWaitMs:20,fetchImpl:async()=>{calls++;return new Response(emptyXml);}});
  await assert.rejects(provider.overview('202608'),error=>error.status===504&&error.code==='trade_queue_timeout');
  assert.equal(calls,1);
});

test('trade overview overlaps its two independent ranges and retains deterministic totals',{timeout:2000},async()=>{
  const requests=[],releases=[];
  let timestamp='2026-10-10T00:00:00Z';
  const provider=createTradeProvider({env:tradeEnv,now:()=>new Date(timestamp),gap:0,fetchImpl:async url=>{
    requests.push(new URL(url));
    return new Promise(resolve=>releases.push(resolve));
  }});
  const work=provider.overview('202608');
  for(let iteration=0;iteration<100&&requests.length<2;iteration++)await nextTurn();
  assert.equal(requests.length,2,'both ranges start before either response is released');
  assert.deepEqual(requests.map(url=>[url.searchParams.get('strtYymm'),url.searchParams.get('endYymm')]),[['202503','202602'],['202603','202608']]);
  releases[1](new Response(tradeXml([tradeRow('202608','',100,30)])));
  await nextTurn();
  timestamp='2026-10-10T00:00:01Z';
  releases[0](new Response(tradeXml([tradeRow('202508','',50,15)])));
  const result=await work;
  assert.deepEqual(result.totals,{month:'202608',export:100,import:30,balance:70});
  assert.equal(result.exportYoY,100);
  assert.equal(result.importYoY,100);
  assert.deepEqual(result.history.map(row=>row.month),['202603','202604','202605','202606','202607','202608']);
  assert.equal(result.fetchedAt,'2026-10-10T00:00:01.000Z');
  await provider.overview('202608');
  assert.equal(requests.length,2,'a warm overview adds no supplier calls');
});

test('multi-code trade scope overlaps HS requests while retaining pool limits and country order',{timeout:2000},async()=>{
  const requests=[],releases=[];
  let active=0,peak=0;
  const provider=createTradeProvider({env:tradeEnv,now,gap:0,fetchImpl:async url=>{
    const parsed=new URL(url),code=parsed.searchParams.get('hsSgn');
    requests.push(parsed);active++;peak=Math.max(peak,active);
    const reply=()=>{active--;return new Response(tradeXml([tradeRow('202608',code.padEnd(10,'0'),code==='3901'?100:200,code==='3901'?30:60)]));};
    if(requests.length<=2)return new Promise(resolve=>releases.push(()=>resolve(reply())));
    return reply();
  }});
  const work=provider.countries('202608','chemical');
  for(let iteration=0;iteration<100&&requests.length<2;iteration++)await nextTurn();
  assert.equal(requests.length,2);
  assert.deepEqual(requests.map(url=>[url.searchParams.get('cntyCd'),url.searchParams.get('hsSgn')]),[['US','3901'],['US','3902']]);
  releases[1]();releases[0]();
  const result=await work;
  assert.deepEqual(result.countries.map(row=>row.code),['US','CN','VN','JP']);
  assert.ok(result.countries.every(row=>row.status==='ready'&&row.export===300&&row.import===90));
  assert.equal(requests.length,8,'two scopes for each of four countries add no duplicate calls');
  assert.equal(peak,2);
  assert.equal(active,0,'all worker calls finish and release their slots');
  await provider.countries('202608','chemical');
  assert.equal(requests.length,8,'warm country scopes reuse the same successful caches');
});

test('SEC requests need an explicit contact and fail before contacting the provider without one',async()=>{
  let requested=false;
  const provider=createFinancialProvider({
    env:{},seedPath:new URL('./absent-latency-seed.json',import.meta.url),
    cacheRoot:new URL('./absent-latency-cache/',import.meta.url),
    request:async()=>{requested=true;throw Error('unexpected request');}
  });
  await assert.rejects(provider.get('AAPL'),error=>error.status===503&&error.code==='missing_sec_user_agent');
  assert.equal(requested,false);
});
