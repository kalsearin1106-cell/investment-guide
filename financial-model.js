import { definitions } from './financial-definitions.js';
export const MODEL = definitions.model;
export const indicators = definitions.indicators;
export const ABSOLUTE_MODEL = 'financial-fixed-rules-v1';
// Product scoring rules, disclosed in the UI; these are not validated credit thresholds.
export const absoluteRules = {
  debtAssets:[[0,100],[30,90],[50,70],[70,40],[100,0]],
  liquidity:[[0,0],[50,20],[100,50],[150,80],[200,100]],
  cashAssets:[[-5,0],[0,30],[5,60],[10,85],[15,100]],
  margin:[[-10,0],[0,30],[5,50],[10,70],[20,90],[30,100]],
  roa:[[-5,0],[0,30],[2,50],[5,75],[10,100]],
  growth:[[-20,0],[-10,20],[0,50],[10,75],[20,100]],
};
export function fixedRuleScore(value,points) {
  if(!Number.isFinite(value))return null;
  if(value<=points[0][0])return points[0][1];
  for(let i=1;i<points.length;i++)if(value<=points[i][0]){
    const [a,x]=points[i-1],[b,y]=points[i];return x+(value-a)/(b-a)*(y-x);
  }
  return points.at(-1)[1];
}
export function computeAbsoluteScore(target) {
  const values=inputs(target),raw=Object.fromEntries(target.metrics.map(r=>[r.key,r.current]));
  const result={status:'ready',modelVersion:ABSOLUTE_MODEL,score:null,sourceDisclosureId:target.disclosure.id,indicators:[],areas:[],risks:[],
    interpretation:'서비스가 정한 고정 기준을 적용한 시안 점수입니다. 공인 신용등급이나 부도확률이 아니며 업종별 검증을 완료한 모델이 아닙니다.',
    formula:'지표별 고정 기준점 사이를 선형 보간하고 0~100점으로 제한합니다. 종합 = Σ(지표 점수 × 비중) ÷ 100. 상대평가 표본은 사용하지 않습니다.'};
  if(raw.equity<=0&&Number.isFinite(raw.equity))result.risks.push('자본이 0 이하입니다.');
  if(raw.operatingCashFlow<0)result.risks.push('영업현금흐름이 음수입니다.');
  if(raw.operatingIncome<0)result.risks.push('영업손실을 기록했습니다.');
  const code=String(target.industryCode||''),financial=target.marketGroup==='KR'?/^(64|65|66)/.test(code):/^6\d{3}$/.test(code);
  if(financial)return {...result,reason:'금융·부동산 업종은 별도 평가 기준이 필요하여 이 고정 기준 모델의 점수를 보류합니다.'};
  const missing=indicators.filter(r=>!Number.isFinite(values[r.key])).map(r=>r.label);
  if(missing.length)return {...result,reason:'필수 지표 부족: '+missing.join(', ')};
  if(!Number.isFinite(raw.equity))return {...result,reason:'자본 자료가 없어 위험을 확인할 수 없습니다.'};
  result.indicators=indicators.map(r=>{const score=fixedRuleScore(values[r.key],absoluteRules[r.key]);return {...r,value:values[r.key],score,contribution:score*r.weight/100,points:absoluteRules[r.key]};});
  const weights={'안정성':35,'현금흐름':30,'수익성':25,'성장성':10};
  result.areas=Object.entries(weights).map(([name,weight])=>{const contribution=result.indicators.filter(r=>r.area===name).reduce((sum,r)=>sum+r.contribution,0);return {name,weight,score:contribution/weight*100,contribution};});
  result.unroundedScore=result.indicators.reduce((sum,r)=>sum+r.contribution,0);
  if(raw.equity<=0)result.reason='자본이 0 이하이므로 종합점수를 보류합니다.';
  else result.score=Number(result.unroundedScore.toFixed(1));
  return result;
}
export function inputs(data) {
  const rows = Object.fromEntries(data.metrics.map(row => [row.key, row]));
  const get = (key, when='current') => rows[key]?.[when];
  const avg = get('assets') > 0 && get('assets','previous') > 0 ? (get('assets') + get('assets','previous')) / 2 : null;
  const divide = (n,d) => Number.isFinite(n) && Number.isFinite(d) && d>0 ? n/d*100 : null;
  const growth = divide(get('revenue'), get('revenue','previous'));
  return { debtAssets:divide(get('liabilities'),get('assets')), liquidity:divide(get('currentAssets'),get('currentLiabilities')), cashAssets:divide(get('operatingCashFlow'),avg), margin:divide(get('operatingIncome'),get('revenue')), roa:divide(get('netIncome'),avg), growth:growth===null?null:growth-100 };
}
export function percentile(value, peers, higher=true) {
  if (!peers.length || !Number.isFinite(value)) return null;
  const equal = x => Math.abs(x-value) <= Math.max(1e-9,1e-9*Math.max(Math.abs(x),Math.abs(value)));
  return 100 * peers.reduce((sum,x) => sum + (equal(x) ? .5 : (higher?x<value:x>value)?1:0),0)/peers.length;
}
const median = values => { const a=[...values].sort((x,y)=>x-y), i=Math.floor(a.length/2); return a.length%2?a[i]:(a[i-1]+a[i])/2; };
export function computeScore(target, cohort, group, excluded=[], candidateCount=cohort.length) {
  const subject=inputs(target), peers=[...new Map(cohort.filter(row=>row.symbol!==target.symbol).map(row=>[row.symbol,row])).values()];
  const raw=Object.fromEntries(target.metrics.map(row=>[row.key,row.current]));
  const risks=[];
  if(Number.isFinite(raw.equity)&&raw.equity<=0)risks.push('자본이 0 이하입니다. 상대순위가 높아도 이 위험은 없어지지 않습니다.');
  if(raw.operatingCashFlow<0)risks.push('영업현금흐름이 음수입니다.');
  if(raw.operatingIncome<0)risks.push('영업손실을 기록했습니다.');
  const result={status:'ready',modelVersion:MODEL,score:null,generatedAt:new Date().toISOString(),sourceDisclosureId:target.disclosure.id,targetSymbol:target.symbol,marketGroup:target.marketGroup,group,minimumCompanies:definitions.minimumCompanies,companyCount:peers.length+1,candidateCount,weights:{'안정성':35,'현금흐름':30,'수익성':25,'성장성':10},indicators:[],areas:[],risks,excluded,
    peers:[target,...peers].map(row=>({symbol:row.symbol,name:row.name,market:row.market,industryCode:row.industryCode,period:row.period,disclosure:row.disclosure,inputs:inputs(row)})),
    interpretation:'지표별 상대순위의 가중평균입니다. 종합점수 자체가 업종 내 백분위, 부도확률 또는 공식 신용등급을 뜻하지 않습니다.',
    samplePolicy:'공개된 후보 목록에서 같은 주식시장(국내/미국)·공식 업종·연간 회계기간·필수 6개 지표를 확인한 기업만 비교합니다. 업계 전체를 대표하는 표본으로 검증되지 않았습니다.',
    formula:'각 지표 = 100 × (나보다 불리한 기업 수 + 동점 기업 수 × 0.5) ÷ 다른 비교 기업 수; 종합 = Σ(지표 점수 × 비중) ÷ 100'};
  const missing=indicators.filter(row=>subject[row.key]===null).map(row=>row.label);
  if(missing.length)return {...result,reason:'필수 지표 부족: '+missing.join(', ')};
  if(result.companyCount<definitions.minimumCompanies)return {...result,reason:`적격 기업 ${result.companyCount}개로 최소 ${definitions.minimumCompanies}개에 미달합니다.`};
  if(peers.some(peer=>Object.values(inputs(peer)).some(value=>!Number.isFinite(value))))return {...result,reason:'비교 기업의 필수 자료가 부족합니다.'};
  result.indicators=indicators.map(row=>{const values=peers.map(peer=>inputs(peer)[row.key]),score=percentile(subject[row.key],values,row.higher);return {...row,value:subject[row.key],peerMedian:median(values),score,contribution:score*row.weight/100,otherCompanies:peers.length};});
  result.areas=Object.entries(result.weights).map(([name,weight])=>{const contribution=result.indicators.filter(row=>row.area===name).reduce((sum,row)=>sum+row.contribution,0);return {name,weight,score:contribution/weight*100,contribution};});
  result.unroundedScore=result.indicators.reduce((sum,row)=>sum+row.contribution,0);
  if(Number.isFinite(raw.equity)&&raw.equity<=0)result.reason='자본이 0 이하이므로 종합점수를 보류합니다. 영역별 상대점수와 위험을 확인하세요.';
  else result.score=Number(result.unroundedScore.toFixed(1));
  return result;
}
