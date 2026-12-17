import test from 'node:test';import assert from 'node:assert/strict';
import {explainTechnicalTools} from '../technical-explanations.js';import{interpretIchimoku}from'../ichimoku.js';
const context=Array.from({length:130},(_,i)=>({close:100,high:102,low:98,volume:100}));
function input(){const arr=v=>Array(130).fill(v);return{context:structuredClone(context),data:{ma5:arr(90),ma20:arr(90),ma60:arr(90),ma120:arr(90),bollinger:arr({lower:80,upper:120}),macd:arr(2),signal:arr(1),rsi:arr(50)},enabled:{ma5:true,ma20:true,ma60:true,ma120:true,bollinger:true,ichimoku:true,volume:true,macd:true,rsi:true},ichimoku:interpretIchimoku(context),bandwidth:{current:40,change:-5,rank:10}};}
test('every enabled tool provides purpose, current interpretation, check, limitation and localized summary',()=>{
 const rows=explainTechnicalTools(input());assert.equal(rows.length,10);for(const r of rows){for(const key of ['label','value','purpose','reading','limit','formula','summary']){assert.ok(r[key].ko,key+':'+r.key);assert.ok(r[key].en,key+':'+r.key);}if(r.key!=='ichimoku')assert.ok(r.check.ko);}
 const disabled=input();disabled.enabled={};assert.deepEqual(explainTechnicalTools(disabled),[]);
});
test('moving averages distinguish trend agreement from recovery above a falling line and correction below a rising line',()=>{
 for(const [price,avg,old,pattern]of [[100,90,80,/상승 흐름/],[80,90,100,/하락 흐름/],[100,90,110,/아직 확인되지/],[80,90,70,/조정과 추세 약화/]]){const x=input();x.context.at(-1).close=price;x.data.ma20[129]=avg;x.data.ma20[125]=old;assert.match(explainTechnicalTools(x).find(r=>r.key==='ma20').reading.ko,pattern);}
});
test('Bollinger touches and compression never become automatic reversal or direction predictions; zero width is unavailable',()=>{
 const x=input();x.context.at(-1).close=130;let r=explainTechnicalTools(x).filter(r=>r.key==='bollinger');assert.match(r[0].reading.ko,/상단 밖/);assert.match(r[0].limit.ko,/뜻은 아닙니다/);assert.match(r[1].limit.ko,/상승 예고가 아니고/);
 x.data.bollinger[129]={lower:100,upper:100};r=explainTechnicalTools(x).filter(r=>r.key==='bollinger');assert.match(r[0].value.ko,/판단 불가/);assert.doesNotMatch(r[0].value.ko,/NaN|Infinity/);
 x.bandwidth={};assert.match(explainTechnicalTools(x).filter(r=>r.key==='bollinger')[1].reading.ko,/자료가 부족/);
});
test('MACD explains contraction of a negative gap correctly and separates zero-line trend from signal-line momentum',()=>{
 const x=input();x.data.macd[129]=-3;x.data.signal[129]=-2;x.data.macd[128]=-5;x.data.signal[128]=-2;let r=explainTechnicalTools(x).find(r=>r.key==='macd');assert.match(r.reading.ko,/단기 하락 쪽 힘이 둔화/);
 x.data.macd[129]=-1;x.data.signal[129]=-2;r=explainTechnicalTools(x).find(r=>r.key==='macd');assert.match(r.reading.ko,/혼재 상태/);assert.doesNotMatch(r.reading.ko,/교차했습니다/);
});
test('volume cannot identify buyers, and missing or invalid observations do not become a zero-volume signal',()=>{
 const x=input();x.context.slice(-5).forEach(c=>c.volume=200);x.context.at(-1).close=80;let r=explainTechnicalTools(x).find(r=>r.key==='volumeRise');assert.match(r.reading.ko,/가격 하락에 거래 증가/);assert.match(r.limit.ko,/기관 매집/);
 x.context[129].volume=null;r=explainTechnicalTools(x).find(r=>r.key==='volumeRise');assert.match(r.value.ko,/자료 부족/);
});
test('RSI midrange still distinguishes 50-line bias and extremes are not reversal timing',()=>{
 for(const [v,expected]of [[70,/과열권/],[30,/침체권/],[65,/상승 쪽/],[35,/하락 쪽/],[50,/균형/]]){const x=input();x.data.rsi[129]=v;const r=explainTechnicalTools(x).find(r=>r.key==='rsi');assert.match(r.reading.ko,expected);assert.match(r.limit.ko,/반전 시점/);}
 const x=input();x.data.ma120[129]=null;x.data.rsi[129]=NaN;const rows=explainTechnicalTools(x);for(const k of ['ma120','rsi'])assert.match(rows.find(r=>r.key===k).reading.ko,/보류/);
});
