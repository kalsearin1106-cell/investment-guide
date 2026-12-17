import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import {createResourcePolicy} from './global-request-policy.js';

const runFile = promisify(execFile);
const worker = fileURLToPath(new URL('./global-market-worker.py', import.meta.url));
const reuseYahoo=createResourcePolicy();
const reuseIndices=createResourcePolicy({ttl:15*60*1000,maxPerMinute:6,maxPerDay:200});
let activeWorkers=0;
const workerQueue=[];
function runPython(args, timeout=35000) {
  return new Promise((resolve,reject)=>{
    if(workerQueue.length>=6){reject(new Error('조회 요청이 많습니다. 잠시 후 다시 조회해 주세요.'));return;}
    workerQueue.push({args,timeout,resolve,reject});
    drainWorkers();
  });
}
function drainWorkers(){
  while(activeWorkers<2&&workerQueue.length){
    const job=workerQueue.shift();activeWorkers++;
    runFile(process.env.PYTHON_BINARY||'python',[worker,...job.args],{
      timeout:job.timeout,maxBuffer:2*1024*1024,windowsHide:true,env:{...process.env,PYTHONIOENCODING:'utf-8'},
    }).then(job.resolve,job.reject).finally(()=>{activeWorkers--;drainWorkers();});
  }
}

export function liveYahooChart(rawSymbol) {
  const symbol = String(rawSymbol || '').trim().toUpperCase();
  if (!/^[A-Z0-9][A-Z0-9.\-]{0,20}\.(T|DE)$/.test(symbol)) {
    throw new Error('일본 .T 또는 독일 .DE 형식의 티커를 입력하세요. 예: 7203.T, SAP.DE');
  }
  return reuseYahoo(symbol, async () => {
    let stdout;
    try {
      ({ stdout } = await runPython([symbol]));
    } catch (error) {
      let message = 'Yahoo Finance 시세 조회에 실패했습니다.';
      let status=502;
      try { const detail=JSON.parse(error.stdout);message=detail.error||message;status=detail.status||502; } catch {}
      throw Object.assign(new Error(message),{status,retryAfter:status===429?60:undefined});
    }
    const result = JSON.parse(stdout);
    if (result.error || !result.candles?.length) throw new Error(result.error || '시세 응답이 비어 있습니다.');
    return result;
  });
}

export function liveTigzigIndices() {
  return reuseIndices('tigzig-indices', async () => {
    const url = new URL('https://api.tigzig.com/tremor/v1/market_series');
    url.searchParams.set('symbols', '^N225,^GDAXI');
    url.searchParams.set('from', new Date(Date.now() - 120 * 86400000).toISOString().slice(0, 10));
    url.searchParams.set('field', 'close');
    url.searchParams.set('format', 'json');
    const response = await fetch(url, { signal: AbortSignal.timeout(20000) });
    if (!response.ok) {
      const raw=response.headers.get('retry-after');
      const seconds=raw ? (Number.isFinite(Number(raw))?Number(raw):Math.ceil((Date.parse(raw)-Date.now())/1000)) : 60;
      throw Object.assign(new Error('시세 조회를 잠시 후 다시 시도해 주세요.'),{status:response.status,retryAfter:Number.isFinite(seconds)?seconds:60});
    }
    const payload = await response.json();
    if (payload.truncated || !Array.isArray(payload.data)) throw new Error('Tigzig 응답의 날짜 범위와 데이터 형식을 확인해야 합니다.');
    const indices = [['^N225', 'Nikkei 225'], ['^GDAXI', 'DAX']].map(([symbol, name]) => {
      const candles = payload.data.filter(row => typeof row[symbol] === 'number' && Number.isFinite(row[symbol]))
        .map(row => ({ date: row.date, close: row[symbol] })).sort((a, b) => a.date.localeCompare(b.date));
      if (!candles.length) throw new Error(`${symbol} 지수 데이터가 없습니다.`);
      return { symbol, name, instrumentType: 'INDEX', provider: 'Tigzig Tremor / Yahoo Finance', sourceUrl: url.href, candles };
    });
    return { preview: false, frequency: 'daily', fetchedAt: new Date().toISOString(), indices };
  });
}

export const globalScope = value => ['NIKKEI', 'TOPIX', 'DAX'].includes(value);
export const globalSymbol = value => /^[A-Z0-9][A-Z0-9.\-]{0,20}\.(T|DE)$/.test(String(value || '').toUpperCase());

export async function liveStockSearch(market, rawQuery) {
  const query = String(rawQuery || '').trim().slice(0, 100);
  if (!globalScope(market)) throw new Error('검색할 시장을 선택해 주세요.');
  if (!query) return { stocks: [], complete: false, scope: 'exchange', preview: false };
  const japan = market !== 'DAX';
  const aliases = { '도요타':'7203.T', '토요타':'7203.T', '소니':'6758.T', '지멘스':'SIE.DE' };
  let symbol = aliases[query] || query.toUpperCase();
  if(japan&&['TOPIX','토픽스'].includes(symbol))symbol='1306.T';
  if (japan && /^[0-9][A-Z0-9]{3}$/.test(symbol)) symbol += '.T';
  if (!japan && query===query.toUpperCase() && /^[A-Z][A-Z0-9-]{0,5}$/.test(symbol)) symbol += '.DE';
  if (globalSymbol(symbol)) {
    if (japan !== symbol.endsWith('.T')) return { stocks: [], complete: true, scope: 'exchange', preview: false };
    try {
      const data = await liveYahooChart(symbol);
      return { stocks: [{ symbol, name:data.name, market:japan?'TSE':'XETRA', country:japan?'일본':'독일',
      currency:data.currency, region:'overseas', securityType:data.instrumentType, indexMembershipVerified:false }],
      complete:true, scope:'exchange', preview:false };
    } catch(error) {
      if(globalSymbol(query)||aliases[query]||(japan&&/^[0-9][A-Z0-9]{3}$/.test(query.toUpperCase())))throw error;
    }
  }
  return reuseYahoo(`search:${japan?"JP":"DE"}:${query.toLocaleLowerCase()}`, async () => {
    let stdout;
    try { ({stdout}=await runPython(['--search',japan?'JP':'DE',query])); }
    catch(error) { let status=502;try{status=JSON.parse(error.stdout).status||502;}catch{};throw Object.assign(new Error('종목을 조회하지 못했습니다.'),{status}); }
    return { ...JSON.parse(stdout), complete:false, scope:'exchange', preview:false };
  },15*60*1000);
}

export async function integratedGlobalSummary() {
  const values = await Promise.allSettled([liveTigzigIndices(), liveYahooChart('1306.T')]);
  const instruments = [];
  const unavailable = [];
  if(values[0].status==='fulfilled') instruments.push(...values[0].value.indices.map(item=>({
    ...item, key:item.symbol==='^N225'?'nikkei':'dax', displayName:item.symbol==='^N225'?'닛케이 225':'DAX', unit:'포인트',
  })));
  else unavailable.push('nikkei','dax');
  if(values[1].status==='fulfilled') instruments.push({ ...values[1].value,key:'topix',displayName:'TOPIX',unit:'JPY', proxy:true });
  else unavailable.push('topix');
  return {
    fetchedAt:new Date().toISOString(), unavailable,
    markets:instruments.map(({key,displayName,symbol,unit,proxy,candles})=>{
      const last=candles.at(-1),previous=candles.at(-2),change=previous?last.close-previous.close:null;
      return {key,name:displayName,symbol,unit,proxy:!!proxy,preview:false,price:last.close,change,
        changeRate:previous&&previous.close>0?change/previous.close*100:null,
        basisDate:last.date,candles:candles.slice(-45).map(row=>({timestamp:row.timestamp||row.date,close:row.close}))};
    }),
  };
}

export async function integratedGlobalChart(symbol, rawCount) {
  const data = await liveYahooChart(symbol);
  const count = Math.min(1000, Math.max(20, Number(rawCount) || 1000));
  return {symbol:data.symbol,name:data.name,currency:data.currency,instrumentType:data.instrumentType,
    preview:false,adjusted:data.adjusted,current:data.current,fetchedAt:data.fetchedAt,candles:data.candles.slice(-count)};
}
