import { TRADE_THEMES, TRADE_COUNTRIES, TRADE_SOURCES } from './trade-catalog.js';
import {configuredRequestBudget} from './request-budget.js';
const SERVICES={total:['TRADE_TOTAL_API_KEY','Newtrade/getNewtradeList'],item:['TRADE_ITEM_API_KEY','Itemtrade/getItemtradeList'],country:['TRADE_COUNTRY_API_KEY','nitemtrade/getNitemtradeList']};
const error=(message,status=502,code='trade_error')=>Object.assign(new Error(message),{status,code});
export function offsetMonth(month,offset){const n=Number(month.slice(0,4))*12+Number(month.slice(4))-1+offset;return `${Math.floor(n/12)}`+String((n%12)+1).padStart(2,'0');}
export function latestTradeMonth(now=new Date()){const date=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit'}).formatToParts(now);return offsetMonth(date.find(p=>p.type==='year').value+date.find(p=>p.type==='month').value,-1);}
const tag=(xml,name)=>{const match=xml.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`));return match?match[1].trim().replace(/^<!\[CDATA\[([\s\S]*)\]\]>$/,'$1').replace(/&(?:amp|lt|gt|quot|apos);/g,s=>({'&amp;':'&','&lt;':'<','&gt;':'>','&quot;':'"','&apos;':"'"}[s])):null;};
export function parseTradeXml(xml){
 if(typeof xml!=='string'||/<!DOCTYPE|<!ENTITY/i.test(xml)||!/^\s*(?:<\?xml[^>]*>\s*)?<\w/.test(xml))throw error('통계 응답 형식을 확인하지 못했습니다.');
 const code=tag(xml,'resultCode')||tag(xml,'returnReasonCode');
 if(code==='22')throw error('오늘의 조회 한도에 도달했습니다. 다음 날 다시 조회해 주세요.',429,'trade_daily_limit');
 if(!['00','0','000'].includes(code)){const label={'20':'해당 API의 활용신청·인증키 권한','30':'인증키 등록 상태','31':'인증키 사용 기간'}[code]||'API 응답 상태';throw error(`${label}를 확인해 주세요.`,502,'trade_provider_error');}
 const rows=[...xml.matchAll(/<item(?:\s[^>]*)?>([\s\S]*?)<\/item>/g)].map(m=>Object.fromEntries(['year','hsCode','hsCd','statCd','statKor','expDlr','impDlr','balPayments'].map(name=>[name,tag(m[1],name)])));
 const count=tag(xml,'totalCount');if(count&&Number(count)>rows.length)throw error('전체 통계 행을 받지 못해 집계를 보류했습니다.');
 return rows;
}
const integer=value=>{if(typeof value!=='string'||!/^[-]?\d+$/.test(value.replaceAll(',','')))throw error('금액 형식을 확인하지 못해 집계를 보류했습니다.');const n=Number(value.replaceAll(',',''));if(!Number.isSafeInteger(n))throw error('금액 정밀도를 확인하지 못해 집계를 보류했습니다.');return n;};
export function aggregateTrade(rows,start,end,code=null){
 const months=new Map(),seen=new Set();
 for(const row of rows){if(['총계','합계','Total'].includes(row.year))continue;
  if(!/^\d{4}[.\-/]?\d{2}$/.test(row.year||''))throw error('통계 월 형식을 확인하지 못했습니다.');
  const month=row.year.replace(/\D/g,'');if(month<start||month>end)throw error('조회 범위 밖의 통계가 반환되어 집계를 보류했습니다.');
  const hs=row.hsCode||row.hsCd||'';if(code&&(!/^\d+$/.test(hs)||!hs.startsWith(code)))throw error('품목 코드가 조회 범위와 일치하지 않습니다.');
  const identity=`${month}:${hs}:${row.statCd||''}`;if(seen.has(identity))throw error('중복 통계 행이 있어 집계를 보류했습니다.');seen.add(identity);
  const exports=integer(row.expDlr),imports=integer(row.impDlr),balance=integer(row.balPayments);if(exports<0||imports<0||exports-imports!==balance)throw error('수출·수입·무역수지가 일치하지 않습니다.');
  const item=months.get(month)||{month,export:0,import:0,balance:0};item.export+=exports;item.import+=imports;item.balance+=balance;months.set(month,item);
 }
 return months;
}
export const tradeYoY=(current,previous)=>Number.isFinite(current)&&Number.isFinite(previous)&&previous>0?(current/previous-1)*100:null;
export function createTradeProvider({fetchImpl=fetch,env=process.env,now=()=>new Date(),ttl=21600000,gap=150,maxWaitMs=30000,timeoutMs=20000,maxPending=96,budget=configuredRequestBudget('TRADE',env)}={}){
 const cache=new Map(),requests=new Map(),waiting=[];let active=0,lastStart=0,startChain=Promise.resolve();
 const timedOut=()=>error('수출입 통계 요청 대기 시간이 초과되었습니다. 잠시 후 다시 조회해 주세요.',504,'trade_queue_timeout');
 async function pooled(load){
  const deadline=Date.now()+maxWaitMs;
  if(active>=2){
   if(waiting.length>=maxPending)throw error('수출입 통계 조회가 많습니다. 잠시 후 다시 조회해 주세요.',429,'trade_busy');
   await new Promise((resolve,reject)=>{
    const entry={resolve:()=>{clearTimeout(entry.timer);resolve();}};
    entry.timer=setTimeout(()=>{const index=waiting.indexOf(entry);if(index>=0)waiting.splice(index,1);reject(timedOut());},Math.max(1,deadline-Date.now()));
    waiting.push(entry);
   });
  }else active++;
  try{
   const turn=startChain.then(async()=>{
    const delay=Math.max(0,gap-(Date.now()-lastStart));
    if(delay>=deadline-Date.now())throw timedOut();
    if(delay>0)await new Promise(r=>setTimeout(r,delay));
    if(Date.now()>=deadline)throw timedOut();
    lastStart=Date.now();
   });
   startChain=turn.catch(()=>{});await turn;
   return await load(Math.max(1,Math.min(timeoutMs,deadline-Date.now())));
  }finally{const next=waiting.shift();if(next)next.resolve();else active--;}
 }
 function validateMonth(input){const month=input||latestTradeMonth(now());if(!/^20\d{2}(0[1-9]|1[0-2])$/.test(month)||month<'202401'||month>latestTradeMonth(now()))throw error('2024년 1월부터 지난달까지 조회할 수 있습니다.',400,'invalid_month');return month;}
 function theme(id){const found=TRADE_THEMES.find(t=>t.id===id);if(!found)throw error('조회할 테마를 확인해 주세요.',400,'invalid_theme');return found;}
 async function upstream(service,params){
  const identity=service+JSON.stringify(params),saved=cache.get(identity);if(saved&&Date.now()-saved.at<ttl)return saved.value;if(requests.has(identity))return requests.get(identity);
  const promise=pooled(async remainingMs=>{
   const raw=env[SERVICES[service][0]]?.trim();if(!raw)throw error('수출입 API 인증 설정을 확인해 주세요.',503,'trade_not_configured');let key;try{key=decodeURIComponent(raw);}catch{throw error('수출입 API 인증 설정을 확인해 주세요.',503,'trade_not_configured');}
   if(!/^[A-Za-z0-9+/=_-]{40,}$/.test(key))throw error('수출입 API 인증 설정을 확인해 주세요.',503,'trade_not_configured');
   const url='https://apis.data.go.kr/1220000/'+SERVICES[service][1]+'?'+new URLSearchParams({serviceKey:key,...params});
   const signal=AbortSignal.timeout(remainingMs);
   budget.reserve();
   let response,xml;try{response=await fetchImpl(url,{signal,headers:{Accept:'application/xml'}});signal.throwIfAborted();if(response.status===429){const raw=response.headers.get('retry-after');const seconds=raw?(Number.isFinite(Number(raw))?Number(raw):Math.ceil((Date.parse(raw)-Date.now())/1000)):60;const wait=Math.max(60,Number.isFinite(seconds)?seconds:60);budget.cooldown(wait);throw Object.assign(error('조회가 많아 잠시 쉬고 있습니다.',429,'trade_rate_limit'),{retryAfter:wait});}if(!response.ok)throw error('관세청 API에 연결하지 못했습니다.');xml=await response.text();signal.throwIfAborted();}catch(e){if(e.status===429)throw e;if(signal.aborted)throw error('관세청 API의 응답 시간이 초과되었습니다. 잠시 후 다시 조회해 주세요.',504,'trade_upstream_timeout');throw error('관세청 API에 연결하지 못했습니다. 잠시 후 다시 조회해 주세요.');}
   if(xml.length>8*1024*1024)throw error('통계 응답이 너무 큽니다.');
   let rows;try{rows=parseTradeXml(xml);}catch(e){if(e.code==='trade_daily_limit'){const time=Date.now(),date=new Date(time+9*3600000).toISOString().slice(0,10);e.retryAfter=Math.max(1,Math.ceil((Date.parse(date+'T00:00:00+09:00')+86400000-time)/1000));budget.cooldown(e.retryAfter);}throw e;}
   const value={rows,fetchedAt:now().toISOString()};
   if(cache.size>=512)cache.delete(cache.keys().next().value);cache.set(identity,{at:Date.now(),value});return value;
  });requests.set(identity,promise);try{return await promise;}finally{requests.delete(identity);}
 }
 async function overview(input){
  const month=validateMonth(input),start=offsetMonth(month,-17),middle=offsetMonth(start,11),data=new Map(),times=[];
  const ranges=[[start,middle],[offsetMonth(middle,1),month]];
  const results=await Promise.all(ranges.map(([first,last])=>upstream('total',{strtYymm:first,endYymm:last})));
  for(let index=0;index<ranges.length;index++){const [first,last]=ranges[index],result=results[index];for(const [m,row] of aggregateTrade(result.rows,first,last))data.set(m,row);times.push(result.fetchedAt);}
  const totals=data.get(month)||null,previous=data.get(offsetMonth(month,-12));return {status:totals?'ready':'missing',month,totals,exportYoY:tradeYoY(totals?.export,previous?.export),importYoY:tradeYoY(totals?.import,previous?.import),history:Array.from({length:6},(_,i)=>{const m=offsetMonth(month,i-5);return data.get(m)||{month:m,export:null,import:null};}),fetchedAt:times.sort().at(-1),unit:'USD',source:'관세청 수출입총괄(GW)',sourceUrl:TRADE_SOURCES.total};
 }
 async function scoped(service,month,codes,country){const parts=[],times=[];const results=await Promise.all(codes.map(code=>upstream(service,{strtYymm:month,endYymm:month,hsSgn:code,...(country?{cntyCd:country}:{})})));for(let index=0;index<codes.length;index++){const result=results[index];parts.push(aggregateTrade(result.rows,month,month,codes[index]).get(month)||null);times.push(result.fetchedAt);}return {current:parts.some(p=>p===null)?null:{month,...Object.fromEntries(['export','import','balance'].map(field=>[field,parts.reduce((sum,p)=>sum+p[field],0)]))},fetchedAt:times.sort().at(-1)};}
 async function item(t,month){const {current,fetchedAt}=await scoped('item',month,t.codes);if(!current)return {id:t.id,status:'missing',scope:t.scope,codes:t.codes,fetchedAt,message:'이 월의 해당 품목 통계 응답이 비어 있습니다.'};let previous=null,comparisonMessage;try{previous=(await scoped('item',offsetMonth(month,-12),t.codes)).current;}catch{comparisonMessage='전년 자료 조회에 실패해 증감률을 보류했습니다.';}return {id:t.id,status:'ready',scope:t.scope,codes:t.codes,...current,exportYoY:tradeYoY(current.export,previous?.export),importYoY:tradeYoY(current.import,previous?.import),fetchedAt,...(comparisonMessage?{comparisonMessage}:{})};}
 async function themes(input){const month=validateMonth(input),rows=await Promise.all(TRADE_THEMES.map(async t=>{try{return await item(t,month);}catch(e){return {id:t.id,status:'error',scope:t.scope,codes:t.codes,message:e.status?e.message:'품목 통계를 조회하지 못했습니다.'};}}));return {month,themes:rows,unit:'USD',source:'관세청 품목별 수출입실적(GW)',sourceUrl:TRADE_SOURCES.item};}
 async function countries(input,id){const month=validateMonth(input),t=theme(id),rows=await Promise.all(TRADE_COUNTRIES.map(async([code,name])=>{try{const {current,fetchedAt}=await scoped('country',month,t.codes,code);return {code,name,status:current?'ready':'missing',export:current?.export??null,import:current?.import??null,fetchedAt};}catch(e){return {code,name,status:'error',message:e.status?e.message:'국가별 통계를 조회하지 못했습니다.'};}}));return {month,id,countries:rows,scope:t.scope,note:'선택한 4개국 비교입니다. 전체 국가 순위가 아니며, 자료가 없는 경우 0으로 처리하지 않습니다.',sourceUrl:TRADE_SOURCES.country};}
 return {overview,themes,countries,latestMonth:()=>latestTradeMonth(now())};
}
