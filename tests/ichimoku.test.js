import test from 'node:test';import assert from 'node:assert/strict';
import {calculateIchimoku,interpretIchimoku} from '../ichimoku.js';
const bars=Array.from({length:130},(_,i)=>({open:i+99,close:i+100,high:i+102,low:i+98}));
test('9/26/52 midpoints and 26-bar displacement match hand-calculated values',()=>{
 const v=calculateIchimoku(bars);assert.equal(v.conversion[8],104);assert.equal(v.base[25],112.5);
 assert.equal(v.spanA[51],(121+112.5)/2);assert.equal(v.spanB[77],125.5);assert.equal(v.spanB[76],null);
 assert.equal(v.lagging[0],126);assert.equal(v.lagging.at(-1),null);
});
test('cloud calculations at a past endpoint cannot use future highs or lows',()=>{
 const past=calculateIchimoku(bars.slice(0,90)),full=calculateIchimoku([...bars.slice(0,90),...bars.slice(90).map(c=>({...c,high:c.high*100,low:0}))]);
 for(const k of ['conversion','base','spanA','spanB'])assert.deepEqual(past[k],full[k].slice(0,90));
 assert.deepEqual(interpretIchimoku(bars.slice(0,90)),interpretIchimoku([...bars.slice(0,90)]));
});
test('summary has explicit insufficient-data handling and preserves neutrality at cloud boundaries',()=>{
 assert.equal(interpretIchimoku(bars.slice(0,77)).ready,false);assert.equal(interpretIchimoku(bars.slice(0,78)).ready,true);
 const flat=bars.map(()=>({close:100,high:100,low:100}));const s=interpretIchimoku(flat);assert.equal(s.position,'inside');assert.equal(s.conversionRelation,'equal');assert.equal(s.tone,'neutral');
});
test('above and below use the selected ending close without inventing a probability',()=>{
 assert.equal(interpretIchimoku(bars).position,'above');const falling=[...bars].reverse();assert.equal(interpretIchimoku(falling).position,'below');
 assert.ok(interpretIchimoku(bars).ko.includes('일목균형표'));assert.ok(!interpretIchimoku(bars).ko.includes('%'));
});
test('invalid high/low observations never fabricate a ready cloud',()=>{
 const invalid=bars.map(c=>({...c,high:null}));assert.equal(interpretIchimoku(invalid).ready,false);
});

test('explanations connect the indicator purpose, trend and potential support/resistance to the observed position',()=>{
 const up=interpretIchimoku(bars),down=interpretIchimoku([...bars].reverse()),flat=interpretIchimoku(bars.map(()=>({close:100,high:100,low:100})));
 assert.match(up.ko,/지지 후보/);assert.match(down.ko,/저항 후보/);assert.match(flat.ko,/불명확/);
 for(const s of [up,down,flat]){assert.match(s.ko,/일목균형표는/);assert.match(s.ko,/횡보장/);assert.equal(s.paragraphs.ko.length,s.paragraphs.en.length);assert.ok(s.headline.ko);assert.doesNotMatch(s.ko,/매수하세요|매도하세요|확률/);}
});
test('mixed short and broad signals explain the conflict instead of declaring a reversal or a crossover',()=>{
 const series=(a,b)=>[...Array.from({length:100},()=>({close:100,high:102,low:98})),...Array.from({length:17},()=>({close:a,high:a+2,low:a-2})),...Array.from({length:9},()=>({close:b,high:b+2,low:b-2}))];
 const recovery=interpretIchimoku(series(50,70));assert.equal(recovery.position,'below');assert.equal(recovery.conversionRelation,'above');assert.match(recovery.ko,/엇갈립니다/);assert.match(recovery.en,/conflicts/);assert.doesNotMatch(recovery.ko,/돌파했습니다|교차했습니다/);
 const correction=interpretIchimoku(series(150,130));assert.equal(correction.position,'above');assert.equal(correction.conversionRelation,'below');assert.match(correction.ko,/단기 약화/);assert.match(correction.en,/conflicts/);
 const insufficient=interpretIchimoku(bars.slice(0,20));assert.match(insufficient.ko,/아직 판단하지 않습니다/);assert.equal(insufficient.headline,undefined);
});
