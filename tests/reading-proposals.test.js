import test from 'node:test';import assert from 'node:assert/strict';import{readingModel,readingProposals}from'../reading-proposals.js';
function input(move=10,volume=50){const context=Array.from({length:30},()=>({close:100,volume:100}));context.slice(-5).forEach(c=>{c.close=100+move;c.volume=volume;});return{count:26,rangeReturn:-4.3,averageGap:1.9,averageChange:-4.2,gap:289,priorGap:300,bandChange:4.5,ichimoku:{ready:true,position:'below'},ready:true,context};}
test('a low-volume rebound in a weak broader trend explains its implication and its invalidation, rather than only positions',()=>{
 const m=readingModel(input());assert.match(m.title.ko,/반등/);assert.match(m.title.ko,/아직 확인되지/);assert.match(m.meaning.ko,/근거는 아직 약/);assert.match(m.facts[0].ko,/5거래일/);assert.match(m.facts[0].ko,/0\.50배/);assert.match(m.check.ko,/다시 밑돌면/);assert.doesNotMatch(m.title.ko,/하락합니다|상승합니다|매수|매도/);
});
test('price/volume combinations lead to different implications without inventing accumulation or a prediction',()=>{
 const rise=readingModel(input(10,200)),fall=readingModel(input(-10,200)),quietFall=readingModel(input(-10,50));assert.match(rise.title.ko,/거래는 실렸지만/);assert.match(fall.title.ko,/약세/);assert.match(quietFall.title.ko,/거래 감소만으로 반등/);
 for(const m of [rise,fall,quietFall]){assert.doesNotMatch(JSON.stringify(m),/기관 매집|급등 확률|매수하세요/);assert.ok(m.title.en&&m.meaning.en&&m.check.en);assert.ok(m.facts.length<=2);}
});
test('missing/invalid volume does not invent weak participation and rendering preserves its input',()=>{
 const x=input();x.context.at(-1).volume=null;let m=readingModel(x);assert.doesNotMatch(m.title.ko,/거래 참여가 뒷받침하지/);assert.match(m.facts[0].ko,/자료가 부족/);
 x.ready=false;m=readingModel(x);assert.match(m.title.ko,/자료가 아직 부족/);
 const before=input();const copy=structuredClone(before);readingModel(before);assert.deepEqual(before,copy);const html=readingProposals(copy);assert.equal((html.match(/data-reading-choice=/g)||[]).length,3);assert.ok(!html.includes('이동평균선은'));
});
