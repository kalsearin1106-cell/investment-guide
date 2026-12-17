import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { emptyPortfolio } from '../portfolio-model.js';
import { createHistoryRecord, validateHistory, compareHistory, evaluateHistory } from '../portfolio-history-model.js';
import { createAccountHandler } from '../account-server.js';

const t='2026-09-23T07:00:00.000Z';
export const fixture = () => ({...emptyPortfolio(), holdings:[
  {id:'kr',name:'삼성전자',symbol:'005930',market:'KOSPI',country:'대한민국',region:'domestic',currency:'KRW',quantity:100,averageCost:60000,price:{value:70000,source:'manual',asOf:t,updatedAt:t,failed:false},theme:'반도체',tags:[],memo:'',updatedAt:t},
  {id:'us',name:'엔비디아',symbol:'NVDA',market:'NASDAQ',country:'미국',region:'overseas',currency:'USD',quantity:20,averageCost:100,price:{value:170,source:'manual',asOf:t,updatedAt:t,failed:false},theme:'AI',tags:[],memo:'',updatedAt:t}
],cash:{KRW:{amount:5160000,updatedAt:t},USD:{amount:100,updatedAt:t}},fx:{rate:1400,date:'2026-09-23',updatedAt:t}});
const record=(p,id='r1',createdAt=t)=>createHistoryRecord(p,{id,createdAt,name:'기록',memo:'',cashFlow:{KRW:0,USD:0}});

test('변화 기록은 당시 가격·환율·수량을 복제하며 가격 누락을 매수가로 대체하지 않는다',()=>{
  const p=fixture(),a=record(p);p.holdings[0].quantity=110;p.fx.rate=1410;
  assert.equal(a.portfolio.holdings[0].quantity,100);assert.equal(a.portfolio.fx.rate,1400);
  assert.equal(a.valuation.total,17060000);assert.equal(a.valuation.complete,true);
  p.holdings[0].price=null;const b=record(p,'r2');
  assert.equal(b.valuation.holdings[0].value,null);assert.equal(b.valuation.complete,false);
  assert.ok(b.valuation.holdings.every(h=>h.share===null));assert.equal(compareHistory(a,b).delta,null);
  p.fx=null;const v=evaluateHistory(p);assert.equal(v.holdings[1].value,null);assert.equal(v.cash[1].value,null);
});
test('입출금·수량·환율·신규 및 제거 종목과 0원 분모를 구분한다',()=>{
  const p=fixture(),a=record(p);p.cash.KRW.amount+=2000000;p.holdings[0].quantity=110;p.holdings[0].price.value=72000;p.fx.rate=1410;
  const b=record(p,'r2');b.cashFlow.KRW=2000000;
  const c=compareHistory(a,b);assert.equal(c.delta,2955000);assert.equal(c.holdings[0].quantityDelta,10);assert.equal(c.cashDelta,2001000);
  p.holdings.splice(0,1);assert.equal(compareHistory(a,record(p,'r3')).holdings[0].quantityDelta,-100);
  assert.equal(compareHistory(record(p,'r4'),a).holdings.find(h=>h.current.name==='삼성전자').quantityDelta,100);
  const empty=record(emptyPortfolio(),'zero');assert.equal(compareHistory(empty,a).changeRate,null);assert.equal(compareHistory(empty,a).holdings[0].shareDelta,null);
  p.holdings[0].price.value=0;p.fx=null;p.cash.USD.amount=0;assert.equal(evaluateHistory(p).complete,true);
});
test('기록 자료 검증은 변조·중복·보관 한도와 잘못된 입출금을 거부한다',()=>{
  const a=record(fixture());assert.deepEqual(validateHistory([a]),[a]);
  const modified=structuredClone(a);modified.valuation.total+=1;assert.throws(()=>validateHistory([modified]));
  assert.throws(()=>validateHistory([a,a]));assert.throws(()=>validateHistory(Array(101).fill(a)));
  assert.throws(()=>validateHistory([{...a,cashFlow:{KRW:Infinity,USD:0}}]));
});
test('계정별 재접속 복원, 과거 기록 불변, 기존 자료 보존, 삭제 및 충돌을 검증한다',async()=>{
  const root=await mkdtemp(join(tmpdir(),'mpl-history-'));
  let handler=createAccountHandler({root,sessionFor:req=>({user:{id:req.headers.cookie||'a'},csrf:'test'})});
  const server=http.createServer((req,res)=>handler(req,res,new URL(req.url,`http://${req.headers.host}`),(res,status,data)=>{res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify(data))}));
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const origin=`http://127.0.0.1:${server.address().port}`;
  const get=async(id='a')=>(await fetch(origin+'/api/account',{headers:{Cookie:id}})).json();
  const put=(payload)=>fetch(origin+'/api/account',{method:'PUT',headers:{Cookie:'a',Origin:origin,'Content-Type':'application/json','X-CSRF-Token':'test'},body:JSON.stringify(payload)});
  try{
    const initial=await get();initial.data.portfolio=fixture();initial.data.portfolioHistory=[record(initial.data.portfolio)];
    assert.equal((await put(initial)).status,200);
    handler=createAccountHandler({root,sessionFor:req=>({user:{id:req.headers.cookie||'a'},csrf:'test'})});
    const saved=await get();assert.equal(saved.data.portfolioHistory[0].valuation.total,17060000);assert.equal((await get('b')).data.portfolioHistory.length,0);
    saved.data.portfolio.holdings[0].price.value=75000;assert.equal((await put(saved)).status,200);
    const restored=await get();assert.equal(restored.data.portfolioHistory[0].portfolio.holdings[0].price.value,70000);
    const altered=structuredClone(restored);altered.data.portfolioHistory[0]=record({...fixture(),fx:{rate:1450,date:'2026-09-23',updatedAt:t}});
    assert.equal((await put(altered)).status,400);assert.equal((await put(initial)).status,409);
    restored.data.portfolioHistory=[];assert.equal((await put(restored)).status,200);assert.equal((await get()).data.portfolio.holdings[0].price.value,75000);
  }finally{await new Promise(resolve=>server.close(resolve));await rm(root,{recursive:true,force:true})}
});
