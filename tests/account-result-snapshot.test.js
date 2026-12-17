import test from 'node:test';import assert from 'node:assert/strict';import http from 'node:http';import{mkdtemp,rm}from'node:fs/promises';import{tmpdir}from'node:os';import{join,resolve,sep,basename}from'node:path';
import{encodeAccountResult,decodeAccountResult,validateAccountResult,fitAccountResults}from'../account-result-snapshot.js';
import{createAccountHandler}from'../account-server.js';
const payload=()=>({schema:1,type:'backtest',cacheStamp:'case-123',createdAt:'2026-10-28T00:00:00Z',reference:{stock:{symbol:'005930',name:'테스트용 종목',market:'KOSPI'}},result:{cases:[{r20:12.34,net20:11.84}],cost:.5}});
test('compressed account snapshot round trip preserves exact results and validates symbol/type',async()=>{const p=payload(),e=await encodeAccountResult(p);assert.deepEqual(await decodeAccountResult(e,{type:'backtest',stockSymbol:'005930'}),p);assert.throws(()=>validateAccountResult(e,{type:'pattern'}));assert.throws(()=>validateAccountResult(e,{stockSymbol:'AAPL'}));});
test('corruption and decompression size mismatches cannot become displayed account results',async()=>{const e=await encodeAccountResult(payload());await assert.rejects(()=>decodeAccountResult({...e,sha256:'0'.repeat(64)}));await assert.rejects(()=>decodeAccountResult({...e,rawBytes:1}));assert.throws(()=>validateAccountResult({...e,data:'not base64!'}));});
test('quota trimming only drops automatic result attachments, preserving history and source objects',async()=>{const e=await encodeAccountResult(payload()),rows=[{id:'new',accountResult:e},{id:'old',name:'keep this',accountResult:e}];const fitted=fitAccountResults(rows,{maxItems:1});assert.equal(fitted.items[1].name,'keep this');assert.equal(fitted.items[1].accountResult,undefined);assert.ok(rows[1].accountResult);assert.deepEqual(fitted.removed,['old']);});
test('actual account handler saves results across new sessions, isolates owners, rejects CSRF/conflict and deletes records',async()=>{
 const root=await mkdtemp(join(tmpdir(),'mpl-account-results-'));assert.ok(resolve(root).startsWith(resolve(tmpdir())+sep)&&basename(root).startsWith('mpl-account-results-'));
 const sessionFor=req=>['alice','bob'].includes(req.headers.cookie)?{user:{id:req.headers.cookie,name:'검증 계정'},csrf:'test-csrf'}:null;
 let stored=null;
 const reorder=value=>Array.isArray(value)?value.map(reorder):value&&typeof value==='object'?Object.fromEntries(Object.keys(value).sort().map(k=>[k,reorder(value[k])])):value;
 const store={load:async(user,initial)=>structuredClone(stored||initial),save:async(id,revision,data)=>{stored={revision:revision+1,data:reorder(data)};return structuredClone(stored);}};
 let handler=createAccountHandler({root,sessionFor,storeFor:()=>null});
 const server=http.createServer((req,res)=>handler(req,res,new URL(req.url,`http://${req.headers.host}`),(res,status,data)=>{res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify(data));}));await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin=`http://127.0.0.1:${server.address().port}`;
 const get=user=>fetch(origin+'/api/account',{headers:{Cookie:user}}),put=(user,body,csrf='test-csrf')=>fetch(origin+'/api/account',{method:'PUT',headers:{Cookie:user,Origin:origin,'Content-Type':'application/json','X-CSRF-Token':csrf},body:JSON.stringify(body)});
 try{
  const first=await(await get('alice')).json(),data=first.data;data.watchlist=[{id:'stock-one',symbol:'005930',name:'검증 종목',market:'KOSPI'}];data.recent=[{id:'result-one',type:'backtest',stock:data.watchlist[0],accountResult:await encodeAccountResult(payload())}];
  assert.equal((await put('alice',{revision:0,data},'wrong')).status,403);assert.equal((await put('alice',{revision:0,data})).status,200);
  handler=createAccountHandler({root,sessionFor,storeFor:()=>null});const fresh=await(await get('alice')).json();assert.deepEqual((await decodeAccountResult(fresh.data.recent[0].accountResult)).result,payload().result);
  assert.equal((await(await get('bob')).json()).data.recent.length,0);assert.equal((await get('anonymous')).status,401);assert.equal((await put('alice',{revision:0,data})).status,409);
  const corrupt=structuredClone(fresh.data);corrupt.recent[0].accountResult.stockSymbol='MSFT';assert.equal((await put('alice',{revision:fresh.revision,data:corrupt})).status,400);
  fresh.data.recent=[];assert.equal((await put('alice',{revision:fresh.revision,data:fresh.data})).status,200);const cleared=await(await get('alice')).json();assert.equal(cleared.data.recent.length,0);assert.equal(cleared.data.watchlist[0].symbol,'005930');
  handler=createAccountHandler({root,sessionFor,storeFor:()=>store});
  const cloud=await(await get('alice')).json();const snapshot={type:'backtest',timeframe:'1d',selectionCount:20,rangeDates:['2026-01-01','2026-02-01'],settings:{fee:.15,slippage:.1,price:5,volume:2},result:{cases:[],curve:[]},colors:{}};
  cloud.data.journals=[{id:'journal',type:'backtest',name:'Immutable result',memo:'',stock:{symbol:'005930',name:'검증',market:'KOSPI'},createdAt:'2026-10-28T00:00:00Z',snapshot}];
  assert.equal((await put('alice',{revision:cloud.revision,data:cloud.data})).status,200);
  cloud.data.watchlist.push({id:'second',symbol:'AAPL',name:'Apple',market:'NASDAQ'});
  assert.equal((await put('alice',{revision:cloud.revision+1,data:cloud.data})).status,200,'JSONB key order must not block a later save');
  cloud.data.journals[0].snapshot.result.curve=[10];
  assert.equal((await put('alice',{revision:cloud.revision+2,data:cloud.data})).status,400,'actual changes to immutable results still fail');

 }finally{await new Promise(r=>server.close(r));await rm(root,{recursive:true,force:true});}
});

test('realistic larger account results exceed the old prototype cap without losing numerical data',async()=>{
 const {randomBytes}=await import('node:crypto');const p=payload();p.result.extra=randomBytes(300000).toString('base64');const e=await encodeAccountResult(p);assert.ok(e.compressedBytes>192*1024);assert.deepEqual(await decodeAccountResult(e),p);
});
