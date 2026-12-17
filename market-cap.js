// Capitalization only limits the research universe; it does not rank pattern similarity.
export function rankMarketCap(universe, rows, limit) {
  if(!Number.isInteger(limit)||limit<1||limit>5000)throw Object.assign(new Error('시가총액 상위 종목 수는 1~5000 사이의 정수여야 합니다.'),{status:400,code:'invalid_cap_limit'});
  const values=new Map();
  for(const row of rows){const symbol=String(row.symbol||row.itemcode||'').trim().toUpperCase(),raw=String(row.marketCap??row.marketSum??'').replace(/[$,\s]/g,'');
    if(!symbol||!/^\d+(\.\d+)?$/.test(raw))continue;
    const cap=Number(raw);if(!Number.isFinite(cap)||cap<=0)continue;
    if(values.has(symbol)&&values.get(symbol)!==cap)throw Object.assign(new Error('시가총액 자료에 서로 다른 중복 값이 있습니다.'),{status:502,code:'invalid_cap_data'});
    values.set(symbol,cap);
  }
  const matched=universe.filter(stock=>values.has(stock.symbol)).map(stock=>({...stock,marketCap:values.get(stock.symbol)})).sort((a,b)=>b.marketCap-a.marketCap||a.symbol.localeCompare(b.symbol));
  if(!matched.length)throw Object.assign(new Error('이 시장에서 시가총액을 확인할 수 있는 검색 대상이 없습니다.'),{status:502,code:'cap_data_unavailable'});
  // A partial capitalization feed cannot establish the top N of the supported universe.
  const missing=universe.length-matched.length;
  if(matched.length<Math.min(limit,universe.length))throw Object.assign(new Error(`시가총액 자료가 부족합니다. 요청 ${limit}개, 확인 가능한 종목 ${matched.length}개.`),{status:502,code:'cap_data_incomplete'});
  return {stocks:matched.slice(0,limit),eligible:universe.length,rankedCount:matched.length,missingCount:missing,requestedCount:limit};
}

export function createMarketCapService({request=fetch,now=Date.now}={}) {
  const cache=new Map(),pending=new Map();
  async function getJson(url){const response=await request(url,{headers:{'User-Agent':'Mozilla/5.0','Accept':'application/json','Referer':url.includes('naver')?'https://stock.naver.com/':'https://www.nasdaq.com/'},signal:AbortSignal.timeout(30000)});
    if(!response.ok)throw Object.assign(new Error(`시가총액 공급자가 HTTP ${response.status}로 응답했습니다.`),{status:502,code:'cap_provider_error'});
    return response.json();
  }
  async function data(scope){
    const saved=cache.get(scope);if(saved&&now()-saved.savedAt<60*60*1000)return saved;
    if(!pending.has(scope))pending.set(scope,(async()=>{
      let rows=[],source;
      if(scope==='domestic'){
        source='네이버 증권 · KRX 시가총액';
        for(let start=0;start<10000;start+=1000){const page=await getJson(`https://stock.naver.com/api/domestic/market/stock/default?tradeType=KRX&marketType=ALL&orderType=marketSum&startIdx=${start}&pageSize=1000`);
          if(!Array.isArray(page))throw Object.assign(new Error('시가총액 목록 응답 형식이 올바르지 않습니다.'),{status:502,code:'invalid_cap_data'});
          rows.push(...page);if(page.length<1000)break;if(start===9000)throw Object.assign(new Error('시가총액 목록을 끝까지 확인하지 못했습니다.'),{status:502,code:'cap_data_incomplete'});
        }
      }else{
        source='Nasdaq Stock Screener · USD 시가총액';
        const payload=await getJson('https://api.nasdaq.com/api/screener/stocks?tableonly=true&limit=10000&download=true');
        rows=payload?.data?.rows;if(!Array.isArray(rows)||rows.length>=10000)throw Object.assign(new Error('미국 시가총액 목록을 끝까지 확인하지 못했습니다.'),{status:502,code:'cap_data_incomplete'});
      }
      const result={rows,source,sourceUrl:scope==='domestic'?'https://stock.naver.com/market/stock/kr/stocklist/capitalization':'https://www.nasdaq.com/market-activity/stocks/screener',savedAt:now(),fetchedAt:new Date(now()).toISOString(),dataAsOf:null};cache.set(scope,result);return result;
    })().finally(()=>pending.delete(scope)));
    return pending.get(scope);
  }
  return {async select(universe,scope,limit){const feed=await data(scope);return {...rankMarketCap(universe,feed.rows,limit),source:feed.source,sourceUrl:feed.sourceUrl,fetchedAt:feed.fetchedAt,dataAsOf:feed.dataAsOf};}};
}
