import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { computeScore, percentile, inputs, computeAbsoluteScore, fixedRuleScore, absoluteRules } from '../financial-model.js';
import { parseAmount, selectDartAccount, annualFact, annualDisclosure, deriveTotalLiabilities, createFinancialProvider } from '../financial-provider.js';
import { definitions } from '../financial-definitions.js';
const seed=JSON.parse(await readFile(new URL('../financial-seed.json',import.meta.url),'utf8'));
for(const [market,snapshot] of Object.entries(seed)){
  test(`${market}: independent Python snapshot agrees with Node calculation`,()=>{
    const result=computeScore(snapshot.target,snapshot.eligibleFinancials,snapshot.result.group);
    assert.equal(result.score,snapshot.result.score);
    assert.equal(result.companyCount,snapshot.result.companyCount);
    for(const row of result.indicators){const original=snapshot.result.indicators.find(x=>x.key===row.key);assert.ok(Math.abs(row.score-original.score)<1e-8);}
    assert.ok(Math.abs(result.areas.reduce((sum,r)=>sum+r.contribution,0)-result.unroundedScore)<1e-8);
  });
}
test('ties, direction and minimum cohort are explicit',()=>{
  assert.equal(percentile(10,[10,10]),50);assert.equal(percentile(10,[5,10,15]),50);
  assert.equal(percentile(10,[20,30],false),100);assert.equal(percentile(10,[]),null);
  assert.equal(computeScore(seed.kr.target,seed.kr.eligibleFinancials.slice(0,3),{}).score,null);
});
test('missing and negative equity never produce a misleading total',()=>{
  const data=structuredClone(seed.kr.target);data.metrics.find(x=>x.key==='operatingCashFlow').current=null;
  assert.equal(inputs(data).cashAssets,null);assert.match(computeScore(data,seed.kr.eligibleFinancials,{}).reason,/필수 지표/);
  data.metrics.find(x=>x.key==='operatingCashFlow').current=-1;data.metrics.find(x=>x.key==='equity').current=0;
  const result=computeScore(data,seed.kr.eligibleFinancials,{});assert.equal(result.score,null);assert.equal(result.areas.length,4);assert.equal(result.risks.length,2);
});
test('currency scale does not change ratios and ranks',()=>{
  const scale=row=>{const copy=structuredClone(row);for(const m of copy.metrics)if(m.unit!=='%'){if(m.current!==null)m.current*=.001;if(m.previous!==null)m.previous*=.001;}return copy;};
  assert.equal(computeScore(scale(seed.us.target),seed.us.eligibleFinancials.map(scale),{}).score,seed.us.result.score);
});
test('amount parsing distinguishes zero, missing and unsafe precision',()=>{
  assert.equal(parseAmount('0'),0);assert.equal(parseAmount('1,234'),1234);assert.equal(parseAmount('(200)'),-200);
  for(const value of ['-',null,'9007199254740993','1.5'])assert.equal(parseAmount(value),null);
});
test('DART duplicated income statements require agreement',()=>{
  const metric=definitions.metrics.find(x=>x[0]==='revenue'),base={sj_div:'IS',account_id:metric[3][0],thstrm_amount:'10',frmtrm_amount:'8',currency:'KRW'};
  assert.equal(selectDartAccount([base,{...base,sj_div:'CIS'}],metric),base);
  assert.equal(selectDartAccount([base,{...base,sj_div:'CIS',thstrm_amount:'11'}],metric),null);
  assert.equal(selectDartAccount([base,{...base}],metric),null);
});
test('SEC annual facts reject quarter and conflicting annual facts',()=>{
  const annual={end:'2025-12-31',start:'2025-01-01',accn:'x',val:123};
  const facts=rows=>({Revenue:{units:{USD:rows}}});
  assert.equal(annualFact(facts([annual]),['Revenue'],annual.end,'x',true).row.val,123);
  assert.equal(annualFact(facts([{...annual,start:'2025-10-01'}]),['Revenue'],annual.end,'x',true),null);
  assert.equal(annualFact(facts([annual,{...annual,val:124}]),['Revenue'],annual.end,'x',true),null);
});
test('invalid symbols are rejected before accessing any provider',async()=>{
  const p=createFinancialProvider({request:()=>{throw Error('must not connect');}});
  for(const s of ['', '../secret','<script>', '005930&crtfc_key=x'])await assert.rejects(p.get(s),e=>e.status===400);
});
test('absolute evaluation works without peers and discloses bounded fixed rules',()=>{
  const result=computeAbsoluteScore(seed.kr.target);
  assert.ok(Number.isFinite(result.score));assert.equal(result.indicators.length,6);
  assert.equal(result.indicators.reduce((sum,r)=>sum+r.weight,0),100);
  assert.equal(fixedRuleScore(125,absoluteRules.liquidity),65);
  assert.equal(fixedRuleScore(-100,absoluteRules.growth),0);
  assert.equal(fixedRuleScore(10000,absoluteRules.growth),100);
  const doubled=structuredClone(seed.kr.target);for(const row of doubled.metrics)if(row.unit!=='%'){if(Number.isFinite(row.current))row.current*=2;if(Number.isFinite(row.previous))row.previous*=2;}
  assert.equal(computeAbsoluteScore(doubled).score,result.score);
});
test('absolute missing data, capital impairment and sector restrictions withhold score',()=>{
  const d=structuredClone(seed.us.target);d.metrics.find(r=>r.key==='revenue').current=null;
  assert.equal(computeAbsoluteScore(d).score,null);
  const financial={...seed.us.target,industryCode:'6021'};
  assert.match(computeAbsoluteScore(financial).reason,/별도 평가/);
  const capital=structuredClone(seed.kr.target);capital.metrics.find(r=>r.key==='equity').current=0;
  assert.equal(computeAbsoluteScore(capital).score,null);assert.equal(computeAbsoluteScore(capital).areas.length,4);
});
test('cover-only annual amendment cannot erase Tesla-style financial data or select an older year',()=>{
  const filings=[{form:'10-K/A',id:'amend',end:'2025-12-31'},{form:'10-K',id:'original',end:'2025-12-31'},{form:'10-K',id:'old',end:'2024-12-31'}];
  const facts={Assets:{units:{USD:[{accn:'original',end:'2025-12-31',val:100}]}}};
  assert.equal(annualDisclosure(filings,facts).id,'original');
  assert.equal(annualDisclosure(filings,{Assets:{units:{USD:[{accn:'old',end:'2024-12-31',val:100}]}}}).id,'original');
});
test('derived liabilities require total equity with matching period and accession',()=>{
  const rows=[{key:'assets',current:100,previous:80,currentAccession:'x',previousAccession:'x',currentEnd:'2025',previousEnd:'2024'},{key:'equity',account:'StockholdersEquityIncludingPortionAttributableToNoncontrollingInterest',current:30,previous:20,currentAccession:'x',previousAccession:'y',currentEnd:'2025',previousEnd:'2024'},{key:'liabilities',current:null,previous:null}];
  deriveTotalLiabilities(rows);assert.equal(rows[2].current,70);assert.equal(rows[2].previous,null);assert.equal(rows[2].derived,true);
  rows[1].account='StockholdersEquity';rows[2].current=null;deriveTotalLiabilities(rows);assert.equal(rows[2].current,null);
});
