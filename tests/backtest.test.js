import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluatePatterns, completedCandles, orderedCandles, themePresets, summarizeCases, compareMarket, themeStocks } from '../backtest-model.js';
const weights={price:10,volume:0,volatility:0,indicator:0};
const candles=Array.from({length:700},(_,i)=>{const close=100+i*.2+Math.sin(i/9)*3;return {timestamp:new Date(Date.UTC(2022,0,1+i)).toISOString(),open:close*1.01,high:close*1.02,low:close*.98,close,volume:1000};});
const dataset=symbol=>({symbol,name:symbol,market:'KOSPI',candles,preview:false,fetchedAt:'2026-09-30'});
const evaluate=(extra={})=>evaluatePatterns({baseContext:candles.slice(0,450),count:50,weights,datasets:[dataset('A'),dataset('B')],threshold:0,fee:.15,slippage:.1,...extra});

test('summary handles zero/one cases, mean, median, loss vs flat, costs and different horizons',()=>{
  const rows=[-3,.5,2,10].map((v,i)=>({symbol:i%2?'A':'B',r20:v,net20:v-.5,r5:i-1,net5:i-1.5}));
  const empty=summarizeCases([]);assert.equal(empty.count,0);assert.equal(empty.mean,null);assert.equal(empty.lossRate,null);
  const one=summarizeCases(rows.slice(0,1));assert.equal(one.mean,-3.5);assert.equal(one.median,-3.5);assert.equal(one.lossRate,100);
  const net=summarizeCases(rows);assert.equal(net.mean,1.875);assert.equal(net.median,.75);assert.equal(net.losses,1);assert.equal(net.flat,1);assert.equal(net.wins,2);assert.equal(net.lossRate,25);assert.equal(net.stocks,2);
  assert.equal(summarizeCases(rows,20,false).median,1.25);assert.equal(summarizeCases(rows,5).losses,2);
  assert.equal(summarizeCases([...rows,{symbol:'C',net20:NaN}]).excluded,1);
  assert.equal(summarizeCases([{symbol:'A',net20:-1e-14}]).flat,1);
});

test('market comparison matches dates, entry open vs close, costs and paired subset',()=>{
  const result=evaluate({datasets:[dataset('A')]});const row=result.cases[0];
  const stock={...row,market:'KOSPI'},benchmark={symbol:'KOSPI',candles,preview:false};
  const comparison=compareMarket([stock,{...stock,market:'unknown'}],[benchmark],20,true,'explore',.5);
  assert.equal(comparison.count,1);assert.equal(comparison.stockMean,stock.net20);assert.equal(comparison.excluded.length,1);assert.ok(Math.abs(comparison.difference)<1e-10);
  const forward=evaluate({mode:'forward',datasets:[dataset('A')]}).cases[0];
  const f=compareMarket([{...forward,market:'KOSPI'}],[benchmark],5,false,'forward',.5);assert.equal(f.marketMean,forward.r5);
  const noDate={...benchmark,candles:candles.filter(c=>c.timestamp!==stock.futureDates[3])};assert.equal(compareMarket([stock],[noDate]).count,0);
  assert.match(compareMarket([stock],[{...benchmark,preview:true}]).excluded[0].reason,/デモ|데모/);
  assert.match(compareMarket([stock],[{symbol:'KOSPI',reason:'조회 실패'}]).excluded[0].reason,/조회 실패/);
});
test('expanded theme universes contain unique equities with disclosed source dates and markets',()=>{
  assert.equal(themePresets[0].stocks.length,21);assert.equal(themePresets[1].stocks.length,30);
  assert.equal(themePresets.length,38);assert.equal(new Set(themePresets.map(t=>t.id)).size,38);
  assert.equal(themePresets.filter(t=>t.region==='kr').length,20);assert.equal(themePresets.filter(t=>t.region==='us').length,18);
  assert.equal(themePresets.filter(t=>t.category==='sector').length,8);
  for(const t of themePresets){assert.ok(['theme','sector'].includes(t.category));assert.ok(t.stocks.length>0&&t.stocks.length<=100);assert.ok(t.stocks.every(s=>t.region==='kr'?['KOSPI','KOSDAQ'].includes(s.market):['NASDAQ','NYSE','AMEX'].includes(s.market)));}
  for(const theme of themePresets){assert.equal(new Set(theme.stocks.map(s=>s.symbol)).size,theme.stocks.length);assert.match(theme.sourceUrl,/^https:\/\//);assert.match(theme.sourceDate,/^2026-09-\d{2}$/);assert.ok(theme.stocks.every(s=>['KOSPI','KOSDAQ','NASDAQ','NYSE','AMEX'].includes(s.market)));assert.ok(!theme.stocks.some(s=>['USD','XTSLA','IXTZ6','091160','SOXX'].includes(s.symbol)));}
});

test('multiple theme selections deduplicate stocks and do not mutate catalog or share stock objects',()=>{
  const one=themePresets.find(t=>t.id==='ai-kr'),two=themePresets.find(t=>t.id==='power-kr');
  const expected=new Set([...one.stocks,...two.stocks].map(s=>s.symbol));
  const rows=themeStocks(['ai-kr','power-kr','ai-kr']);assert.equal(rows.length,expected.size);assert.deepEqual(new Set(rows.map(s=>s.symbol)),expected);
  assert.ok(rows.length<one.stocks.length+two.stocks.length);
  rows[0].name='changed';assert.notEqual(one.stocks[0].name,'changed');assert.deepEqual(themeStocks([]),[]);
});
test('exploration spans multiple stocks, full reference length, embargo, balanced limits and overlap removal',()=>{
  const result=evaluate({count:120});
  assert.deepEqual(new Set(result.cases.map(c=>c.symbol)),new Set(['A','B']));
  for(const c of result.cases){assert.equal(c.context.slice(-120).length,120);assert.ok(c.index+20<330-60);assert.equal(c.curve.length,21);assert.ok(Math.abs(c.r20-c.curve[20])<1e-10);}
  for(const symbol of ['A','B']){const rows=result.cases.filter(c=>c.symbol===symbol);assert.ok(rows.length<=25);for(let i=0;i<rows.length;i++)for(let j=i+1;j<rows.length;j++)assert.ok(Math.abs(rows[i].index-rows[j].index)>60);}
  assert.equal(result.cost,.5);
});
test('forward signals are chronological, enter next open, exit 20th close and never cross final boundary',()=>{
  const result=evaluate({mode:'forward'});assert.ok(result.cases.length>0);
  assert.ok(result.cases.some(c=>c.stage==='final'));assert.ok(result.cases.some(c=>c.stage==='validation'));
  for(let i=1;i<result.cases.length;i++)assert.ok(Date.parse(result.cases[i].date)>=Date.parse(result.cases[i-1].date));
  for(const c of result.cases){assert.ok(Date.parse(c.date)>Date.parse(candles[449].timestamp));assert.equal(c.entryDate,candles[c.index+1].timestamp);assert.equal(c.exitDate,candles[c.index+20].timestamp);
    assert.equal(c.r20,(candles[c.index+20].close/candles[c.index+1].open-1)*100);assert.equal(c.net20,c.r20-.5);
    assert.equal(c.exitDate.slice(0,10)<result.boundaries.finalStart,c.stage==='validation');}
  for(const symbol of ['A','B']){const rows=result.cases.filter(c=>c.symbol===symbol);for(let i=1;i<rows.length;i++)assert.ok(rows[i].index>rows[i-1].index+20);}
});
test('no invented forward result when reference ends at latest available bar',()=>{
  const result=evaluate({baseContext:candles,mode:'forward'});assert.equal(result.cases.length,0);assert.equal(result.avg,null);assert.equal(result.boundaries.finalStart,null);assert.ok(result.reports.every(r=>r.reason.includes('부족')));
});
test('invalid future prices, preparation failures and insufficient datasets are reported',()=>{
  const invalid=candles.map(c=>({...c,close:NaN}));const result=evaluate({datasets:[{...dataset('BAD'),candles:invalid},{...dataset('SHORT'),candles:candles.slice(0,10)}]});assert.equal(result.cases.length,0);assert.ok(result.reports[0].invalid>0);assert.match(result.reports[1].reason,/자료 부족/);
  assert.throws(()=>evaluate({weights:{price:0,volume:0,volatility:0,indicator:0}}),/항목/);
});
test('scores use only signal-time data; later prices cannot change an earlier score',()=>{
  const a=evaluate({mode:'forward',datasets:[dataset('A')]});const changed=candles.map((c,i)=>i>500?{...c,close:c.close*1.5,open:c.open*1.5,high:c.high*1.5,low:c.low*1.5}:c);
  const b=evaluate({mode:'forward',datasets:[{...dataset('A'),candles:changed}]});
  const first=a.cases.find(c=>c.index<500);const equivalent=b.cases.find(c=>c.index===first.index);assert.ok(equivalent);assert.equal(equivalent.similarity,first.similarity);
});
test('current daily and incomplete weekly/monthly bars are excluded by exchange clock',()=>{
  const ds=[{...candles[0],timestamp:'2026-09-29T00:00:00Z'},{...candles[0],timestamp:'2026-09-30T00:00:00Z'}],stock={symbol:'005930'};
  assert.equal(completedCandles(ds,stock,'1d',new Date('2026-09-30T04:00:00Z')).length,1);
  assert.equal(completedCandles(ds,stock,'1d',new Date('2026-09-30T07:00:00Z')).length,2);
  assert.equal(completedCandles(ds,stock,'1w',new Date('2026-09-30T07:00:00Z')).length,0);
  assert.equal(completedCandles(ds,stock,'1m',new Date('2026-09-30T07:00:00Z')).length,0);
  assert.equal(orderedCandles([ds[1],ds[0],ds[1]]).length,2);
});

test('Japan and Germany exclude unfinished sessions using their own clocks, including DST',()=>{
  const jp=[{timestamp:'2026-10-27T00:00:00Z',date:'2026-10-27'}];
  assert.equal(completedCandles(jp,{symbol:'7203.T'},'1d',new Date('2026-10-27T03:00:00Z')).length,0);
  assert.equal(completedCandles(jp,{symbol:'7203.T'},'1d',new Date('2026-10-27T07:00:00Z')).length,1);
  for(const [date,before,after] of [['2026-07-27','15:00','16:00'],['2026-10-27','16:00','17:00']]){
    const de=[{timestamp:date+'T00:00:00Z',date}];
    assert.equal(completedCandles(de,{symbol:'SAP.DE'},'1d',new Date(date+'T'+before+':00Z')).length,0);
    assert.equal(completedCandles(de,{symbol:'SAP.DE'},'1d',new Date(date+'T'+after+':00Z')).length,1);
  }
});

