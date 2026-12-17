import test from 'node:test';
import assert from 'node:assert/strict';
import {localizedValue} from '../i18n.js';
import {easyTrade,easyCard} from '../easy-explain.js';

test('each language uses its own headings and English units preserve monetary scale',()=>{
  assert.equal(localizedValue('FINANCIAL HEALTH','ko'),'재무 상태');
  assert.equal(localizedValue('FINANCIAL HEALTH','en'),'FINANCIAL HEALTH');
  assert.equal(localizedValue('이 구간으로 패턴 검색','en'),'Find patterns for this period');
  assert.equal(localizedValue('431.2억 달러','en'),'USD 43.12B');
  assert.equal(localizedValue('32만','en'),'320K');
  assert.equal(localizedValue('241,000 원','en'),'241,000 KRW');
});
test('parallel summaries have explicit language regions and no bilingual heading separator',()=>{
  const lines=Object.assign(['설명'],{english:['Explanation']});
  const html=easyCard(lines);
  assert.match(html,/data-locale="ko"/);assert.match(html,/data-locale="en"/);
  assert.doesNotMatch(html,/쉽게 말하면 · In plain English/);
});
test('English export contribution converts dollars to billions independently of the Korean hundred-million unit',()=>{
  const lines=easyTrade({monthNumber:9,overview:{status:'ready',totals:{export:100e9},exportYoY:100},themes:{themes:[{id:'semi',status:'ready',export:80e9,exportYoY:100}]}});
  assert.ok(lines.some(s=>s.includes('800.0억$')));
  assert.ok(lines.english.some(s=>s.includes('$80.0B')));
  assert.ok(!lines.english.some(s=>s.includes('$800.0B')));
});
