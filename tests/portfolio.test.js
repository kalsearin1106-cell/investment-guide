import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { emptyPortfolio, evaluatePortfolio, validatePortfolio, addHoldingPurchase } from '../portfolio-model.js';
import { createAccountHandler } from '../account-server.js';
const now = '2026-09-30T00:00:00.000Z';
const holding = (overrides = {}) => ({ id:'domestic', name:'국내 테스트', symbol:'005930', market:'KOSPI', country:'대한민국', region:'domestic', currency:'KRW', quantity:10, averageCost:80000, price:{ value:100000, source:'manual', asOf:now, updatedAt:now, failed:false }, theme:'AI', tags:['AI','기술'], memo:'', updatedAt:now, ...overrides });
const fixture = () => ({ ...emptyPortfolio(), holdings:[holding(), holding({ id:'overseas', name:'해외 테스트', symbol:'AAPL', market:'NASDAQ', country:'미국', region:'overseas', currency:'USD', quantity:5, averageCost:80, price:{ value:100, source:'manual', asOf:now, updatedAt:now, failed:false } })], cash:{ KRW:{ amount:300000, updatedAt:now }, USD:{ amount:100, updatedAt:now } }, fx:{ rate:1400, date:'2026-09-30', updatedAt:now } });
test('추가 매수는 가중평균·기존 가격 보존·소수점 수량·재시도 중복 방지를 지원한다', () => {
  const original = holding();
  const purchase = { id:'buy-1', date:'2026-09-29', quantity:5, price:110000, createdAt:now };
  const result = addHoldingPurchase(original, purchase);
  assert.equal(result.quantity,15); assert.equal(result.averageCost,90000);
  assert.deepEqual(result.price,original.price); assert.equal(original.quantity,10);
  assert.deepEqual(addHoldingPurchase(result,purchase),result);
  const fractional = addHoldingPurchase(result,{...purchase,id:'buy-2',quantity:0.5,price:0});
  assert.equal(fractional.quantity,15.5); assert.equal(fractional.averageCost,1350000/15.5);
  assert.equal(validatePortfolio({...emptyPortfolio(),holdings:[fractional]}).holdings[0].purchases.length,2);
  assert.equal(evaluatePortfolio({...emptyPortfolio(),holdings:[result]}).gain,150000);
});
test('추가 매수의 비정상 수량·단가·날짜와 중복 내역을 서버에서 거부한다', () => {
  const purchase = { id:'buy-1', date:'2026-09-29', quantity:1, price:100, createdAt:now };
  for (const overrides of [{quantity:0},{quantity:-1},{quantity:Infinity},{price:-1},{price:NaN},{date:'2026-02-30'},{createdAt:'invalid'}]) {
    assert.throws(() => addHoldingPurchase(holding(),{...purchase,...overrides}),error => error.status === 400);
    assert.throws(() => validatePortfolio({...emptyPortfolio(),holdings:[holding({purchases:[{...purchase,...overrides}]})]}));
  }
  assert.throws(() => validatePortfolio({...emptyPortfolio(),holdings:[holding({purchases:[purchase,purchase]})]}));
});
test('PRD 고정 예시: 현금 포함 총자산·분모·테마 중복 방지·집중도·손익', () => {
  const v = evaluatePortfolio(validatePortfolio(fixture()));
  assert.equal(v.total,2140000); assert.equal(v.stockTotal,1700000); assert.equal(v.cashTotal,440000);
  assert.ok(Math.abs(v.cashShare - 20.56074766) < 1e-6);
  assert.ok(Math.abs(v.regions.domestic/v.stockTotal*100 - 58.82352941) < 1e-6);
  assert.equal(v.themes.AI.value,1700000); assert.equal(v.tags.AI,1700000); assert.equal(v.tags['기술'],1700000);
  assert.equal(v.gain,340000); assert.equal(v.holdings[1].returnRate,25); assert.equal(v.topCount,2);
  assert.equal(Object.values(v.currencies).reduce((a,b) => a+b), v.total);
});
test('현재가 없으면 매수가 기준으로 계산하고 미등록 현금은 제외한다', () => {
  const p = fixture(); p.holdings[0].price = null;
  let v = evaluatePortfolio(p); assert.equal(v.complete,true); assert.equal(v.holdings[0].basis,'cost'); assert.equal(v.holdings[0].localGain,null); assert.equal(v.holdings[0].value,800000); assert.equal(v.total,1940000); assert.equal(v.costBased,true); assert.equal(v.gainComplete,false);
  p.holdings[0] = holding(); p.fx = null; v = evaluatePortfolio(p);
  assert.equal(v.total,1300000); assert.equal(v.holdings[1].value,null); assert.equal(v.cash[1].value,null);
  p.fx = fixture().fx; p.cash.KRW = null; v = evaluatePortfolio(p);
  assert.equal(v.complete,true); assert.equal(v.stocksComplete,true); assert.equal(v.cashTotal,140000);
});
test('주식 하나만 수량·매수가로 등록해도 구성 100%를 즉시 표시한다', () => {
  const p = emptyPortfolio(); p.holdings = [holding({price:null})];
  const v = evaluatePortfolio(p);assert.equal(v.complete,true);assert.equal(v.total,800000);assert.equal(v.share(v.holdings[0].value,v.total),100);assert.equal(v.cashShare,0);assert.equal(v.gainComplete,false);
});
test('소수점 수량·0원 취득·0원 가격·0원 현금과 빈 포트폴리오', () => {
  const p = fixture(); p.holdings = [holding({ quantity:0.5, averageCost:0 })];
  let v = evaluatePortfolio(validatePortfolio(p)); assert.equal(v.holdings[0].value,50000); assert.equal(v.holdings[0].returnRate,null);
  p.holdings = []; p.cash = { KRW:{amount:0,updatedAt:now}, USD:{amount:0,updatedAt:now} }; p.fx = null;
  v = evaluatePortfolio(validatePortfolio(p)); assert.equal(v.complete,true); assert.equal(v.total,0); assert.equal(v.cashShare,null);
  p.holdings = [holding({ price:{ value:0, source:'manual', asOf:now, updatedAt:now, failed:false } })];
  assert.equal(evaluatePortfolio(p).holdings[0].returnRate,-100);
});
test('중복·음수·비정상 숫자·잘못된 날짜를 거부한다', () => {
  for (const mutate of [p => p.holdings.push(holding({id:'duplicate'})), p => p.holdings[0].quantity=0, p => p.holdings[0].quantity=-1, p => p.holdings[0].averageCost=Infinity, p => p.holdings[0].price.value=NaN, p => p.cash.USD.amount=-1, p => p.fx.rate=0, p => p.fx.date='2026-99-99', p => p.fx.date='2026-02-30', p => p.themes.push('AI')]) {
    const p = fixture(); mutate(p); assert.throws(() => validatePortfolio(p), error => error.status === 400);
  }
});
test('기존 계정 마이그레이션·보존·재시작 복원·계정 분리·서버 입력 검증', async () => {
  const root = await mkdtemp(join(tmpdir(),'mpl-portfolio-'));
  const old = { watchlist:[{id:'watch',name:'Apple',symbol:'AAPL',market:'NASDAQ'}], presets:[], journals:[], analyses:[], recent:[], settings:{}, colors:{}, preferences:{}, imported:true };
  await writeFile(join(root,createHash('sha256').update('a').digest('hex')+'.json'),JSON.stringify({ revision:7,data:old }));
  const sessionFor = req => ['a','b'].includes(req.headers.cookie) ? {user:{id:req.headers.cookie},csrf:'test'} : null;
  let handler = createAccountHandler({ root,sessionFor });
  const server = http.createServer((req,res) => handler(req,res,new URL(req.url,`http://${req.headers.host}`),(res,status,value) => {res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify(value));}));
  await new Promise(resolve => server.listen(0,'127.0.0.1',resolve)); const origin = `http://127.0.0.1:${server.address().port}`;
  const get = id => fetch(origin+'/api/account',{headers:{Cookie:id}});
  const put = payload => fetch(origin+'/api/account',{method:'PUT',headers:{Cookie:'a',Origin:origin,'Content-Type':'application/json','X-CSRF-Token':'test'},body:JSON.stringify(payload)});
  try {
    const saved = await (await get('a')).json(); assert.deepEqual(saved.data.portfolio,emptyPortfolio()); assert.equal(saved.revision,7);
    saved.data.portfolio = fixture(); assert.equal((await put({revision:7,data:saved.data})).status,200);
    handler = createAccountHandler({root,sessionFor}); const restored = await (await get('a')).json();
    assert.deepEqual(restored.data.portfolio,fixture()); assert.deepEqual(restored.data.watchlist,old.watchlist); assert.equal(restored.data.imported,true);
    assert.equal((await (await get('b')).json()).data.portfolio.holdings.length,0);
    restored.data.portfolio.holdings[0].quantity=-1; assert.equal((await put({revision:8,data:restored.data})).status,400);
    assert.equal((await get('invalid')).status,401);
  } finally { await new Promise(resolve => server.close(resolve)); await rm(root,{recursive:true,force:true}); }
});
