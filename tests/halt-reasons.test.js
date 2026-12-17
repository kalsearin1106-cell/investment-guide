import test from 'node:test';
import assert from 'node:assert/strict';
import { parseKindHalts, reasonCategory, createHaltReasonsProvider } from '../halt-reasons.js';
const fixture = '<p>2026년 9월 30일 현재</p><table><thead><th>종목명</th><th>사유</th></thead><tbody><tr><td>1</td><td><img alt="유가증권">금양<img alt="관리종목"></td><td>감사의견거절(발행ELW, 발행ETN 포함)</td></tr><tr><td>2</td><td><img alt="코스닥">새 회사</td><td>주식의 병합, 분할 등 전자등록 변경, 말소</td></tr><tr><td>3</td><td><img alt="코넥스">범위 밖</td><td>상장폐지 사유발생</td></tr></tbody></table>';
test('parse official date, market and reason without image labels or excluded markets',()=>{
  const report=parseKindHalts(fixture);
  assert.equal(report.date,'2026-09-30'); assert.equal(report.rows.length,2);
  assert.equal(report.rows[0].name,'금양'); assert.equal(report.rows[0].category,'감사·회계');
  assert.equal(report.rows[1].category,'주식변경·합병');
  assert.throws(()=>parseKindHalts('<html>temporary error</html>'));
});
test('categories follow stated reasons, general investor protection does not infer wrongdoing',()=>{
  for (const [reason,category] of [['상장적격성 실질심사 대상(사유발생)','상장심사·폐지'],['회생절차개시신청','재무·회생'],['풍문 또는 보도 관련','공시·정보확인'],['투자경고 및 위험','시장경보'],['기타공익과투자자보호및시장관리상','투자자보호'],['새로운 공식 사유','기타 공식 사유']]) assert.equal(reasonCategory(reason),category);
});
test('cache concurrent official lookups and refuse stale dated reason lists',async()=>{
  let calls=0,clock=Date.parse('2026-09-30T05:00:00Z');
  const provider=createHaltReasonsProvider({now:()=>clock,request:async(url,options)=>{
    calls++;assert.equal(options.method,'POST');assert.equal(options.body.get('currentPageSize'),'3000');
    return {ok:true,text:async()=>fixture};
  }});
  const [a,b]=await Promise.all([provider(),provider()]);assert.equal(a,b);assert.equal(calls,1);
  await provider();assert.equal(calls,1);
  clock=Date.parse('2026-10-01T05:00:00Z');await assert.rejects(provider(),/기준일/);
});
