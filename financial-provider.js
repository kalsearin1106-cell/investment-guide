import { readFile, mkdir, writeFile, rename } from 'node:fs/promises';
import { inflateRawSync, crc32 } from 'node:zlib';
import { createApiRequestQueue } from './api-request-queue.js';
import {configuredRequestBudget} from './request-budget.js';
import { definitions } from './financial-definitions.js';
import { computeScore, inputs, computeAbsoluteScore } from './financial-model.js';
const TTL=21600000, MAX=32*1024*1024;
const fail=(message,status=502,code='financial_error')=>Object.assign(new Error(message),{status,code});
const age=data=>Date.now()-Date.parse(data.fetchedAt||data.result?.generatedAt||'');
const keyOf=symbol=>/^\d{6}$/.test(symbol)?'kr':'us';
export function parseAmount(value) {
  let text=String(value??'').trim().replaceAll(',','');
  if(/^\(\d+\)$/.test(text))text='-'+text.slice(1,-1);
  const number=/^-?\d+$/.test(text)?Number(text):NaN;
  return Number.isSafeInteger(number)?number:null;
}
export function selectDartAccount(rows, metric) {
  const [, , section, ids, names]=metric;
  rows=rows.filter(row=>(section==='IS'?['IS','CIS']:[section]).includes(row.sj_div));
  const resolve=matches=>matches.length===1?matches[0]:matches.length===2&&new Set(matches.map(row=>row.sj_div)).size===2&&['thstrm_amount','frmtrm_amount','currency'].every(key=>matches[0][key]===matches[1][key])?matches.find(row=>row.sj_div==='IS'):null;
  for(const id of ids){const matches=rows.filter(row=>row.account_id===id);if(matches.length)return resolve(matches);}
  for(const name of names){const matches=rows.filter(row=>String(row.account_nm).replace(/\s/g,'')===name.replace(/\s/g,''));if(matches.length)return resolve(matches);}
  return null;
}
export function annualFact(facts,tags,end,accession,duration) {
  for(const tag of tags){const matches=(facts[tag]?.units?.USD||[]).filter(row=>{
    if(row.end!==end||row.accn!==accession||!Number.isSafeInteger(row.val))return false;
    const days=(Date.parse(row.end)-Date.parse(row.start))/86400000;
    return duration?days>=330&&days<=400:!row.start;
  });if(matches.length&&new Set(matches.map(row=>JSON.stringify([row.val,row.start,row.end]))).size===1)return {tag,row:matches[0]};}
  return null;
}
export function annualDisclosure(candidates,facts) {
  if(!candidates.length)return null;
  const samePeriod=candidates.filter(r=>r.end===candidates[0].end);
  // A cover/governance-only amendment has no financial facts. Do not switch to an older year.
  return samePeriod.find(r=>definitions.metrics.some(m=>annualFact(facts,m[5],r.end,r.id,m[2]!=='BS')))
    ||samePeriod.find(r=>r.form==='10-K')||samePeriod[0];
}
export function deriveTotalLiabilities(metrics) {
  const rows=Object.fromEntries(metrics.map(r=>[r.key,r])),liabilities=rows.liabilities,assets=rows.assets,equity=rows.equity;
  // Parent-only equity cannot substitute for consolidated total equity.
  if(!liabilities||!assets||equity?.account!=='StockholdersEquityIncludingPortionAttributableToNoncontrollingInterest')return;
  for(const when of ['current','previous'])if(liabilities[when]===null&&Number.isSafeInteger(assets[when])&&Number.isSafeInteger(equity[when])&&assets[when+'Accession']===equity[when+'Accession']&&assets[when+'End']===equity[when+'End']){
    const value=assets[when]-equity[when];if(value<0||!Number.isSafeInteger(value))continue;
    liabilities[when]=value;liabilities.derived=true;liabilities.formula='동일 공시의 자산총계 − 비지배지분 포함 자본총계';liabilities[when+'Accession']=assets[when+'Accession'];liabilities[when+'End']=assets[when+'End'];
  }
}
export function unzipCorp(buffer) {
  let end=-1;
  for(let i=buffer.length-22;i>=Math.max(0,buffer.length-65557);i--)if(buffer.readUInt32LE(i)===0x06054b50&&i+22+buffer.readUInt16LE(i+20)===buffer.length){end=i;break;}
  if(end<0)throw fail('기업 목록 ZIP 형식을 확인할 수 없습니다.');
  let offset=buffer.readUInt32LE(end+16);
  for(let i=0;i<buffer.readUInt16LE(end+10);i++){
    if(offset+46>buffer.length||buffer.readUInt32LE(offset)!==0x02014b50)throw fail('기업 목록 ZIP 형식이 올바르지 않습니다.');
    const size=buffer.readUInt32LE(offset+24),compressed=buffer.readUInt32LE(offset+20),method=buffer.readUInt16LE(offset+10),local=buffer.readUInt32LE(offset+42),expected=buffer.readUInt32LE(offset+16),n=buffer.readUInt16LE(offset+28);
    const name=buffer.subarray(offset+46,offset+46+n).toString('utf8');
    offset+=46+n+buffer.readUInt16LE(offset+30)+buffer.readUInt16LE(offset+32);
    if(name.toUpperCase()!=='CORPCODE.XML')continue;
    if(size>MAX||local+30>buffer.length||buffer.readUInt32LE(local)!==0x04034b50)throw fail('기업 목록 크기 또는 구조가 올바르지 않습니다.');
    const start=local+30+buffer.readUInt16LE(local+26)+buffer.readUInt16LE(local+28);
    if(start+compressed>buffer.length)throw fail('기업 목록 파일이 잘렸습니다.');
    const raw=buffer.subarray(start,start+compressed),xml=method===0?raw:method===8?inflateRawSync(raw,{maxOutputLength:MAX}):null;
    if(!xml||xml.length!==size||crc32(xml)!==expected)throw fail('기업 목록 파일 검증에 실패했습니다.');
    return xml.toString('utf8');
  }
  throw fail('기업 목록 XML 파일이 없습니다.');
}
export function createFinancialProvider({env=process.env,request=(...args)=>fetch(...args),seedPath=new URL('./financial-seed.json',import.meta.url),cacheRoot=new URL('./data/financials/',import.meta.url),budgets={dart:configuredRequestBudget('DART',env),sec:configuredRequestBudget('SEC',env)}}={}) {
  const cache=new Map(),pending=new Map(),states=new Map(),benchmarks=new Map();
  const queues=Object.fromEntries(['dart','sec'].map(provider=>[provider,createApiRequestQueue({gap:400,maxConcurrent:1,request:async(url,options)=>{
    budgets[provider].reserve();
    let response,bytes;
    try{
      const providerTimeout=AbortSignal.timeout(25000);
      const signal=options.signal?AbortSignal.any([options.signal,providerTimeout]):providerTimeout;
      response=await request(url,{...options,redirect:'error',signal});
      if(Number(response.headers.get('content-length'))>MAX)throw fail('응답 크기가 너무 큽니다.');
      let size=0;const chunks=[];for await(const chunk of response.body){size+=chunk.length;if(size>MAX)throw fail('응답 크기가 너무 큽니다.');chunks.push(chunk);}bytes=Buffer.concat(chunks);
    }catch{throw fail('재무자료 제공 서버에 연결하지 못했습니다.',503);}
    let data;try{data=JSON.parse(bytes.toString('utf8'));}catch{}
    return {ok:response.ok,status:response.status,headers:response.headers,json:async()=>({data,bytes})};
  }})]));
  async function memo(key,load,ttl=TTL){const hit=cache.get(key);if(hit&&Date.now()-hit.time<ttl)return hit.data;if(pending.has(key))return pending.get(key);if(pending.size>=48)throw fail('재무 조회가 많습니다. 잠시 후 다시 시도해 주세요.',429);const work=(async()=>{const data=await load();if(cache.size>=128)cache.delete(cache.keys().next().value);cache.set(key,{time:Date.now(),data});return data;})();pending.set(key,work);try{return await work;}finally{pending.delete(key);}}
  async function upstream(provider,path,params={},binary=false){const url=new URL(path,provider==='dart'?'https://opendart.fss.or.kr/api/':'https://data.sec.gov/');let headers={accept:'application/json'};
    if(provider==='dart'){
      let key=String(env.OPENDART_API_KEY||'').trim();
      if(!key&&env.NODE_ENV!=='production'&&env.OPENDART_API_KEY_FILE)try{key=(await readFile(env.OPENDART_API_KEY_FILE,'utf8')).trim();}catch{}
      if(!/^[a-f\d]{40}$/i.test(key))throw fail('OpenDART 인증키를 서버에 설정해 주세요.',503,'missing_opendart_key');
      url.search=new URLSearchParams({...params,crtfc_key:key}).toString();
    }else {
      const agent=String(env.SEC_USER_AGENT||'').trim();
      if(!agent)throw fail('SEC 요청을 위한 SEC_USER_AGENT를 서버에 설정해 주세요.',503,'missing_sec_user_agent');
      headers['User-Agent']=agent;
    }
    const {response,payload}=await queues[provider](url.href,{headers});
    if(!response.ok)throw fail(response.status===429?'재무자료 호출 한도를 초과했습니다.':response.status===403?'재무자료 제공 서버가 접근을 거부했습니다.':'재무자료 조회에 실패했습니다.',response.status===429?429:response.status===404?404:503);
    if(provider==='dart'){
      const status=payload.data?.status||payload.bytes.subarray(0,1024).toString('utf8').match(/<status>(\d+)<\/status>/)?.[1];
      if(status==='020')budgets.dart.cooldown(60);
      if(status&&status!=='000'){const messages={'010':'OpenDART 인증키가 등록되지 않았습니다.','011':'OpenDART 인증키를 사용할 수 없습니다.','012':'OpenDART 인증키의 허용 IP를 확인해 주세요.','013':'연간 연결재무제표 자료가 없습니다.','020':'OpenDART 호출 한도를 초과했습니다.','800':'OpenDART가 점검 중입니다.'};throw fail(messages[status]||'OpenDART 자료 조회에 실패했습니다.',status==='013'?404:status==='020'?429:503);}
      if(binary)return unzipCorp(payload.bytes);
      if(status!=='000')throw fail('OpenDART 응답 형식을 확인할 수 없습니다.');
    }
    if(!payload.data||typeof payload.data!=='object')throw fail('재무자료 응답 형식을 확인할 수 없습니다.');
    return payload.data;
  }
  async function profile(symbol){return memo('profile:'+symbol,async()=>{
    if(keyOf(symbol)==='kr'){
      const companies=await memo('dart:companies',async()=>{const xml=await upstream('dart','corpCode.xml',{},true),result=new Map();for(const match of xml.matchAll(/<list>([\s\S]*?)<\/list>/g)){const code=match[1].match(/<corp_code>(\d{8})<\/corp_code>/)?.[1],symbol=match[1].match(/<stock_code>(\d{6})<\/stock_code>/)?.[1];if(code&&symbol)result.set(symbol,code);}return result;},86400000);
      const corp=companies.get(symbol);if(!corp)throw fail('OpenDART 기업 목록에서 해당 종목을 찾을 수 없습니다.',404);const data=await upstream('dart','company.json',{corp_code:corp});if(data.stock_code!==symbol)throw fail('기업 식별자가 종목과 일치하지 않습니다.');return data;
    }
    const companies=await memo('sec:companies',()=>upstream('sec','https://www.sec.gov/files/company_tickers_exchange.json'),86400000);
    const matches=companies.data.filter(row=>String(row[companies.fields.indexOf('ticker')]).toUpperCase().replaceAll('.','-')===symbol.replaceAll('.','-'));
    const ids=[...new Set(matches.map(row=>String(row[companies.fields.indexOf('cik')]).padStart(10,'0')))];if(ids.length!==1)throw fail('SEC 기업 목록에서 티커를 확정할 수 없습니다.',404);return upstream('sec',`submissions/CIK${ids[0]}.json`);
  },86400000);}
  const ratio=(n,d)=>Number.isFinite(n)&&Number.isFinite(d)&&d>0?n/d*100:null;
  async function load(symbol,{year,anchor,publication=true}={}){const company=await profile(symbol),domestic=keyOf(symbol)==='kr';let result;
    if(domestic){year=year||Number(new Intl.DateTimeFormat('en',{timeZone:'Asia/Seoul',year:'numeric'}).format(new Date()))-1;const payload=await upstream('dart','fnlttSinglAcntAll.json',{corp_code:company.corp_code,bsns_year:String(year),reprt_code:'11011',fs_div:'CFS'}),rows=payload.list;
      if(!Array.isArray(rows)||!rows.length||rows.some(row=>row.corp_code!==company.corp_code||String(row.bsns_year)!==String(year)||row.reprt_code!=='11011'))throw fail('기업 또는 회계기간이 일치하지 않습니다.');
      const ids=[...new Set(rows.map(row=>row.rcept_no))];if(ids.length!==1||!/^\d{14}$/.test(ids[0]))throw fail('공시 기준을 하나로 확정할 수 없습니다.');
      let publishedAt=null;if(publication)try{const listing=await upstream('dart','list.json',{corp_code:company.corp_code,bgn_de:ids[0].slice(0,8),end_de:ids[0].slice(0,8),page_count:'100'});publishedAt=listing.list?.find(row=>row.rcept_no===ids[0])?.rcept_dt||null;}catch{}
      const metrics=definitions.metrics.map(metric=>{const row=selectDartAccount(rows,metric),valid=row&&['KRW','원'].includes(row.currency);return {key:metric[0],label:metric[1],current:valid?parseAmount(row.thstrm_amount):null,previous:valid?parseAmount(row.frmtrm_amount):null,unit:row?.currency||null,account:row?.account_id||null,accountName:row?.account_nm||null,currentPeriodLabel:row?.thstrm_nm||null,previousPeriodLabel:row?.frmtrm_nm||null};});
      result={provider:'OpenDART',name:company.corp_name,symbol,market:company.corp_cls==='Y'?'KOSPI':'KOSDAQ',marketGroup:'KR',industryCode:company.induty_code,fiscalMonth:company.acc_mt,periodYear:year,period:`${year} 사업연도 · 연간`,previousPeriod:`${year-1} 사업연도 · 연간`,basis:'연결 · K-IFRS',currency:'KRW',metrics,disclosure:{id:ids[0],publishedAt,url:`https://dart.fss.or.kr/dsaf001/main.do?rcpNo=${ids[0]}`},warnings:['연간 사업보고서 기준이며 최근 분기 자료와 구분됩니다.','정정 공시에 따라 수치가 바뀔 수 있습니다.']};
    }else{const cik=String(company.cik).padStart(10,'0'),payload=await upstream('sec',`api/xbrl/companyfacts/CIK${cik}.json`);if(Number(payload.cik)!==Number(cik))throw fail('SEC 기업 식별자가 일치하지 않습니다.');const recent=company.filings?.recent||{},all=(recent.form||[]).map((form,i)=>({form,id:recent.accessionNumber[i],end:recent.reportDate[i],filed:recent.filingDate[i]})).filter(row=>['10-K','10-K/A'].includes(row.form)).sort((a,b)=>b.end.localeCompare(a.end)||b.filed.localeCompare(a.filed));
      let candidates=all;if(anchor)candidates=all.filter(row=>Math.abs(Date.parse(row.end)-Date.parse(anchor))<=183*86400000).sort((a,b)=>Math.abs(Date.parse(a.end)-Date.parse(anchor))-Math.abs(Date.parse(b.end)-Date.parse(anchor))||b.filed.localeCompare(a.filed));const facts=payload.facts?.['us-gaap']||{},current=annualDisclosure(candidates,facts);if(!current){const foreign=(recent.form||[]).some(form=>/^20-F/.test(form));throw fail(foreign?'이 종목은 외국기업 연간 공시(20-F)를 사용합니다. 현재는 10-K 재무제표만 지원하여 조회할 수 없습니다.':'지원하는 연간 10-K 재무자료를 찾지 못했습니다.',foreign?422:404,foreign?'unsupported_annual_form':'annual_report_unavailable');}const previous=annualDisclosure(all.filter(row=>{const days=(Date.parse(current.end)-Date.parse(row.end))/86400000;return days>=330&&days<=400;}),facts);
      const metrics=definitions.metrics.map(metric=>{const duration=metric[2]!=='BS',value=annualFact(facts,metric[5],current.end,current.id,duration),tags=value?[value.tag]:metric[5],prior=previous&&(annualFact(facts,tags,previous.end,current.id,duration)||value&&annualFact(facts,tags,previous.end,previous.id,duration));return {key:metric[0],label:metric[1],current:value?.row.val??null,previous:prior?.row.val??null,unit:'USD',account:value?.tag||null,accountName:value?facts[value.tag]?.label:null,currentStart:value?.row.start||null,currentEnd:value?.row.end||null,previousStart:prior?.row.start||null,previousEnd:prior?.row.end||null,currentAccession:value?.row.accn||null,previousAccession:prior?.row.accn||null};});
      deriveTotalLiabilities(metrics);
      result={provider:'SEC EDGAR',name:company.name,symbol,market:company.exchanges?.[0]?.toUpperCase()||'US',marketGroup:'US',industryCode:company.sic,industryName:company.sicDescription,periodEnd:current.end,period:`${current.end} 기말 · 연간`,previousPeriod:previous?`${previous.end} 기말 · 연간`:'비교 자료 없음',basis:'연결 · US GAAP',currency:'USD',metrics,disclosure:{id:current.id,publishedAt:current.filed,url:`https://www.sec.gov/Archives/edgar/data/${Number(cik)}/${current.id.replaceAll('-','')}/${current.id}-index.html`},warnings:['연간 10-K 기준이며 최근 분기 실적과 구분됩니다.','SEC 표준 계정만 포함하며 기업 자체 계정은 누락될 수 있습니다.',...(candidates[0].id!==current.id?['최신 정정 보고서에는 재무 수치가 없어 같은 회계기간의 재무 수치가 포함된 보고서를 사용했습니다.']:[]),...(metrics.some(r=>r.derived)?['총부채는 동일 공시의 총자산에서 비지배지분 포함 자본을 차감해 계산했습니다.']:[])]};
    }
    const rows=Object.fromEntries(result.metrics.map(row=>[row.key,row]));for(const [key,label,n,d] of [['operatingMargin','영업이익률','operatingIncome','revenue'],['debtRatio','부채비율','liabilities','equity']])result.metrics.push({key,label,current:ratio(rows[n].current,rows[d].current),previous:ratio(rows[n].previous,rows[d].previous),unit:'%',formula:`${rows[n].label} ÷ ${rows[d].label} × 100`});return {...result,fetchedAt:new Date().toISOString(),score:null};
  }
  let initialized;
  function init(){return initialized??=(async()=>{let seeds;try{seeds=JSON.parse(await readFile(seedPath,'utf8'));}catch{seeds={};}for(const market of ['kr','us']){let saved;try{saved=JSON.parse(await readFile(new URL(`${market}.json`,cacheRoot),'utf8'));}catch{}const snapshot=saved||seeds[market];if(!snapshot)continue;benchmarks.set(market,snapshot);if(age(snapshot)>=0&&age(snapshot)<TTL){for(const row of snapshot.eligibleFinancials||[])cache.set('data:'+row.symbol,{time:Date.parse(snapshot.result.generatedAt),data:row});cache.set('data:'+snapshot.target.symbol,{time:Date.parse(snapshot.result.generatedAt),data:snapshot.target});}}})();}
  async function get(symbol){symbol=String(symbol||'').trim().toUpperCase();if(!/^(\d{6}|[A-Z][A-Z0-9.\-]{0,11})$/.test(symbol))throw fail('종목코드 또는 티커를 확인해 주세요.',400,'invalid_symbol');await init();const data=await memo('data:'+symbol,()=>load(symbol));return {...data,absoluteScore:computeAbsoluteScore(data)};}
  async function build(target){const market=keyOf(target.symbol),all=[],excluded=[],code=String(target.industryCode),broad=market==='kr'?code.slice(0,2):code.slice(0,3);const list=definitions.candidates[market];states.set(market,{status:'loading',completed:0,total:list.length,message:'비교 기업의 실제 재무자료를 확인합니다.'});
    try{for(const symbol of list){try{const p=await profile(symbol),industry=String(market==='kr'?p.induty_code:p.sic);if(!industry.startsWith(broad))throw fail('공식 업종 코드가 비교 범위 밖입니다.');if(market==='kr'&&p.acc_mt!==target.fiscalMonth)throw fail('결산월이 다릅니다.');const row=symbol===target.symbol?target:await load(symbol,market==='kr'?{year:target.periodYear,publication:false}:{anchor:target.periodEnd});if(Object.values(inputs(row)).some(v=>!Number.isFinite(v)))throw fail('필수 평가 지표가 부족합니다.');all.push(row);}catch(error){excluded.push({symbol,reason:error.code?error.message:'자료를 확인하지 못했습니다.'});}states.get(market).completed++;}
      const snapshot={target,eligibleFinancials:all,candidateSymbols:list,result:{generatedAt:new Date().toISOString(),excluded}};benchmarks.set(market,snapshot);await mkdir(cacheRoot,{recursive:true});const destination=new URL(`${market}.json`,cacheRoot),temporary=new URL(`${market}.tmp`,cacheRoot);await writeFile(temporary,JSON.stringify(snapshot));await rename(temporary,destination);states.delete(market);
    }catch{states.set(market,{status:'error',message:'비교 자료를 준비하지 못했습니다. 재무 수치는 계속 확인할 수 있습니다.'});}}
  async function scoring(symbol){const target=await get(symbol),market=keyOf(symbol),broad=market==='kr'?String(target.industryCode).slice(0,2):String(target.industryCode).slice(0,3);if(broad!==(market==='kr'?'26':'357'))return {status:'ready',score:null,sourceDisclosureId:target.disclosure.id,sampleStatus:'insufficient',companyCount:Object.values(inputs(target)).every(Number.isFinite)?1:0,minimumCompanies:definitions.minimumCompanies,reason:'표본 부족: 이 업종의 비교 자료를 아직 확보하지 못해 상대평가를 표시하지 않습니다. 대상 포함 최소 10개의 적격 기업이 필요합니다.',indicators:[],areas:[],risks:[]};
    const snapshot=benchmarks.get(market),live=states.get(market);if(live)return {...live};if(!snapshot||age(snapshot)<0||age(snapshot)>=TTL||market==='kr'&&snapshot.target.periodYear!==target.periodYear||market==='us'&&Math.abs(Date.parse(snapshot.target.periodEnd)-Date.parse(target.periodEnd))>183*86400000){void build(target);return {...states.get(market)};}
    const eligible=snapshot.eligibleFinancials.filter(row=>row.symbol!==target.symbol&&(market==='kr'?row.periodYear===target.periodYear&&row.fiscalMonth===target.fiscalMonth:Math.abs(Date.parse(row.periodEnd)-Date.parse(target.periodEnd))<=183*86400000));const narrow=eligible.filter(row=>String(row.industryCode)===String(target.industryCode));const expanded=narrow.length+1<definitions.minimumCompanies;const group={industryCode:expanded?broad:String(target.industryCode),targetIndustryCode:String(target.industryCode),expanded,narrowEligibleCount:narrow.length+1,label:expanded?(market==='kr'?'국내 전자·통신 관련 제조업':'미국 컴퓨터·주변기기 관련 업종'):`동일 세부 업종 ${target.industryCode}`,classification:market==='kr'?'OpenDART 업종코드':'SEC SIC',periodRule:market==='kr'?'동일 사업연도·결산월':'연간 기말일 ±183일'};return computeScore(target,expanded?eligible:narrow,group,snapshot.result.excluded||[],definitions.candidates[market].length);
  }
  return {get,scoring};
}
