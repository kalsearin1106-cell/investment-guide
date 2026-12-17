import { createUnifiedStockSearch } from './unified-stock-search.js';
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { handleAuth, authenticatedSession } from './auth-server.js';
import { isAdminUser } from './customer-store.js';
import { handleAccount } from './account-server.js';
import { createExchangeRateProvider } from './exchange-rate.js';
import { createTossRequestQueues } from './toss-request-queues.js';
import { requestJson } from './fetch-json.js';
import { createMarketSummaryCache } from './market-summary-cache.js';
import { createResponseCache } from './response-cache.js';
import {createCandleLoader} from './candle-cache.js';
import {integratedGlobalSummary,integratedGlobalChart,liveStockSearch,globalScope,globalSymbol} from './global-markets.js';
import { createStaticAssetHandler } from './static-assets.js';
import { createStockSearchIndex } from './stock-search-index.js';
import { createMarketCapService } from './market-cap.js';
const marketCapService=createMarketCapService();
import { createTradingHaltsProvider } from './trading-halts.js';
import { createHaltReasonsProvider } from './halt-reasons.js';
import { credentials } from './toss-credentials.js';
import { publicOrigin } from './deployment-config.js';
import { handleUsage } from './usage-server.js';
import { createFinancialProvider } from './financial-provider.js';
import { createTradeProvider } from './trade-provider.js';
import { handleMaintenance } from './maintenance-service.js';
import { createCompanyReportHandler } from './report-server.js';
import { createDartReportSource } from './report-source-dart.js';
import { reportModeWarning } from './report-mode.js';

const ROOT = fileURLToPath(new URL('.', import.meta.url));
try { process.loadEnvFile(join(ROOT, '.env')); } catch (error) { if (error.code !== 'ENOENT') throw error; }
const PORT = Number(process.env.PORT || 4173);
publicOrigin();
const TOSS_ORIGIN = 'https://openapi.tossinvest.com';
const PUBLIC_FILES = new Set(['/index.html', '/styles.css','/pattern.css', '/app.js', '/features.js','/focus-pages.js','/focus-layout.css','/ui-balance.css','/readable-typography.css','/account-result-snapshot.js','/recent-result-cache.js','/backtest.js','/backtest-model.js','/backtest.css','/pattern-model.js','/pattern-charts.js', '/login.html', '/login.js', '/account.js', '/portfolio.js', '/portfolio-model.js']);
for (const path of ['/portfolio-history.js', '/portfolio-history-model.js', '/portfolio-history.css']) PUBLIC_FILES.add(path);
PUBLIC_FILES.add('/browser-id.js');
for(const file of ["compact.css", "insight.css", "report-check.js", "short.css", "signal-model.js", "signal-panel.js", "task-panes.css", "task-panes.js", "visibility.css", "workspace-actions.js", "workspace-en.js", "workspace.css", "workspace.js"])PUBLIC_FILES.add('/'+file);
for(const path of ['/pattern-workbench.js','/pattern-workbench.css'])PUBLIC_FILES.add(path);
PUBLIC_FILES.add('/email-login.css');
for(const path of ['/reading-proposals.js','/ichimoku.js','/technical-explanations.js','/analysis-briefing.css'])PUBLIC_FILES.add(path);
for (const path of ['/legal-documents.js', '/policies.html', '/policies.js', '/signup.css']) PUBLIC_FILES.add(path);
for (const path of ['/usage.js', '/admin.html', '/admin.js', '/admin.css', '/maintenance.js', '/maintenance.css']) PUBLIC_FILES.add(path);
for (const path of ['/feature-catalog.js', '/feature-data.js', '/admin-model.js']) PUBLIC_FILES.add(path);
for (const path of ['/theme.js','/theme.css','/theme-toggle.css','/feature-catalog.js']) PUBLIC_FILES.add(path);
for(const path of ['/financial.js','/financial.css','/feature-catalog.js','/admin-model.js'])PUBLIC_FILES.add(path);
for (const path of ['/anonymous-usage-policy.js', '/usage-consent.css']) PUBLIC_FILES.add(path);
for(const path of ['/trade.js','/trade.css','/trade-catalog.js'])PUBLIC_FILES.add(path);
for(const path of ['/mobile-layout.js','/mobile-layout.css'])PUBLIC_FILES.add(path);
for(const path of ['/topbar.js','/topbar.css','/home-start.js','/home-start.css','/easy-explain.js','/i18n.js','/market-search.js','/market-time.js','/analysis-prices.js'])PUBLIC_FILES.add(path);
for(const path of ['/display-preferences.js','/readability.css','/locale-extra.js','/chart-export.js','/candle-periods.js'])PUBLIC_FILES.add(path);
PUBLIC_FILES.add('/assets/fonts/pretendard-variable.woff2');
for (const path of ['/company-report.js', '/company-report-doc.js', '/company-report.css', '/report-figures.js', '/report-figures.css', '/report-format.js', '/report-ledger.js', '/admin-company-report.js',
  '/report-adapters.js', '/report-key-store.js', '/report-prompt.js', '/report-own-generator.js', '/report-number-check.js']) PUBLIC_FILES.add(path);
for (const path of ['/welcome.html','/guide.html','/service-pages.css','/service-locale.js','/service-pages.js','/assets/brand/wordmark.svg','/assets/brand/analysis-live.png','/assets/documents/service-introduction.pdf']) PUBLIC_FILES.add(path);
if(process.env.LOCAL_SAMPLE_DATA==='1')throw new Error('운영 환경에서는 예시 데이터를 사용할 수 없습니다.');
const trade=createTradeProvider();
// The production server never loads example data; it answers "준비 중" until real providers exist.
// Real filings (OpenDART). Only the operator account reaches this until COMPANY_REPORT_MEMBER_ACCESS=1.
const reportSource = createDartReportSource();
const reportFlags = { financial: false, listedUnderOneYear: false, noPeriodicReport: false };
reportSource.search = async (query, market) => {
  const result = await searchStocks(query, market === 'ALL' ? 'KOSPI,KOSDAQ' : market, 20);
  return result.stocks.filter(s => /^\d{6}$/.test(s.symbol) && ['KOSPI', 'KOSDAQ'].includes(s.market)).map(s => ({ symbol: s.symbol, name: s.name, market: s.market, sector: '', flags: reportFlags, available: true }));
};
const handleCompanyReport = createCompanyReportHandler({ sessionFor: authenticatedSession, adminFor: isAdminUser, source: reportSource });
{ const warning = reportModeWarning(); if (warning) console.warn('[company-report]', warning); }
const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.woff2':'font/woff2', '.svg':'image/svg+xml', '.png':'image/png', '.pdf':'application/pdf' };

let tokenCache = { token: '', expiresAt: 0 };
let tokenRequest = null;
const chartCache = createResponseCache();
const chartRequests = new Map();
const queuedTossRequest = createTossRequestQueues({ request: (...args) => fetch(...args) });
const universeCache = new Map();
const universeRequests = new Map();
const universeCombinations = createResponseCache({ maxEntries: 32, maxBytes: 32 * 1024 * 1024 });
const findStocks = createStockSearchIndex();
const MARKET_NAMES = { KOSPI: 'KOSPI', KOSDAQ: 'KOSDAQ', NYSE: 'NYSE', NASDAQ: 'NASDAQ', AMEX: 'AMEX' };

async function accessToken() {
  if (tokenCache.token && Date.now() < tokenCache.expiresAt) return tokenCache.token;
  if (tokenRequest) return tokenRequest;
  tokenRequest = (async () => {
    const { clientId, clientSecret } = await credentials();
    const { response, payload } = await requestJson(fetch, [`${TOSS_ORIGIN}/oauth2/token`, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ grant_type: 'client_credentials', client_id: clientId, client_secret: clientSecret }),
    }]);
    if (!response.ok || !payload.access_token) throw tossError(response.status, payload);
    tokenCache = { token: payload.access_token, expiresAt: Date.now() + Math.max(60, Number(payload.expires_in || 3600) - 60) * 1000 };
    return tokenCache.token;
  })();
  try {
    return await tokenRequest;
  } finally {
    tokenRequest = null;
  }
}

function tossError(status, payload) {
  const code = payload?.error?.code || payload?.error || `HTTP_${status}`;
  const description = payload?.error?.message || payload?.error_description || '토스증권 API 요청에 실패했습니다.';
  const error = new Error(description);
  error.status = status;
  error.code = code;
  return error;
}

async function toss(path, retry = true) {
  const token = await accessToken();
  const { response, payload } = await queuedTossRequest(path, `${TOSS_ORIGIN}${path}`, { headers: { authorization: `Bearer ${token}` } });
  if (!response.ok) {
    if (response.status === 401 && retry) {
      // A late 401 for an older token must not discard a token already renewed.
      if (tokenCache.token === token) tokenCache = { token: '', expiresAt: 0 };
      return toss(path, false);
    }
    const error=tossError(response.status,payload);
    if(response.status===429){const raw=response.headers.get('retry-after');const seconds=raw?(Number.isFinite(Number(raw))?Number(raw):Math.ceil((Date.parse(raw)-Date.now())/1000)):60;error.retryAfter=Math.max(1,Number.isFinite(seconds)?seconds:60);}
    throw error;
  }
  return payload.result;
}

function normalizeMarket({ key, name, source, current, candles }) {
  const ordered = [...candles].sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
  const latest = ordered[0];
  const previous = ordered[1];
  const price = Number(current?.lastPrice ?? latest?.closePrice);
  const previousClose = Number(previous?.closePrice);
  const change = price - previousClose;
  const changeRate = previousClose ? change / previousClose * 100 : 0;
  return {
    key, name, source, price, change, changeRate,
    high: Number(latest?.highPrice), low: Number(latest?.lowPrice), volume: Number(latest?.volume),
    currency: current?.currency || latest?.currency || (key === 'kospi' ? 'POINT' : 'USD'),
    timestamp: current?.timestamp || latest?.timestamp,
    candles: ordered.slice(0, 32).reverse().map(candle => ({ timestamp: candle.timestamp, close: Number(candle.closePrice) })),
  };
}

const exchangeRate = createExchangeRateProvider(toss);
const tradingHalts = createTradingHaltsProvider(toss);
const haltReasons = createHaltReasonsProvider();
const financials=createFinancialProvider();

const marketSummary = createMarketSummaryCache({ load: loadMarketSummary });

async function loadMarketSummary() {
  const [kospiPrices, kospiPage, spyPrices, spyPage] = await Promise.all([
    toss('/api/v1/market-indicators/prices?symbols=KOSPI'),
    toss('/api/v1/market-indicators/KOSPI/candles?interval=1d&count=32'),
    toss('/api/v1/prices?symbols=SPY'),
    toss('/api/v1/candles?symbol=SPY&interval=1d&count=32&adjusted=true'),
  ]);
  return {
    provider: 'Toss Securities Open API',
    fetchedAt: new Date().toISOString(),
    pollIntervalMs: 15000,
    markets: [
      normalizeMarket({ key: 'kospi', name: 'KOSPI', source: 'KOSPI 지수', current: kospiPrices[0], candles: kospiPage.candles }),
      normalizeMarket({ key: 'spy', name: 'S&P 500', source: 'SPY ETF 프록시', current: spyPrices[0], candles: spyPage.candles }),
    ],
  };
}

const loadCandles=createCandleLoader({fetchPage:async({symbol,count,before})=>{
  const indicator=['KOSPI','KOSDAQ'].includes(symbol);
  const suffix=`interval=1d&count=${count}${before?`&before=${encodeURIComponent(before)}`:''}`;
  return toss(indicator?`/api/v1/market-indicators/${symbol}/candles?${suffix}`:`/api/v1/candles?symbol=${symbol}&${suffix}&adjusted=true`);
}});

async function chartData(symbol, count = 1000, searchOnly = false) {
  const key = `${searchOnly?'search':'full'}:${String(symbol).toUpperCase()}:${Math.min(1000,Math.max(20,Number(count)||1000))}`;
  if (!chartRequests.has(key)) chartRequests.set(key, loadChartData(symbol,count,searchOnly).finally(()=>chartRequests.delete(key)));
  return chartRequests.get(key);
}

async function loadChartData(symbol, count = 1000, searchOnly = false) {
  const safeSymbol = String(symbol || '').toUpperCase();
  if (!/^[A-Z0-9.\-]{1,12}$/.test(safeSymbol)) {
    const error = new Error('유효한 종목 심볼을 입력해 주세요.');
    error.status = 400;
    error.code = 'invalid_symbol';
    throw error;
  }
  const safeCount = Math.min(1000, Math.max(20, Number(count) || 1000));
  const indicator = safeSymbol === 'KOSPI' || safeSymbol === 'KOSDAQ';
  const cacheKey = `${searchOnly?'search':'full'}:${safeSymbol}:${safeCount}`;
  const ttl=searchOnly?300000:60000;
  const cached = chartCache.get(cacheKey);
  if (cached && Date.now() - cached.savedAt < ttl) return cached.payload;
  const larger = [...chartCache.values()].find(item => (searchOnly||!item.searchOnly)&&item.payload.symbol===safeSymbol && item.payload.candles.length>=safeCount && Date.now()-item.savedAt<ttl);
  if (larger) return { ...larger.payload, candles: larger.payload.candles.slice(-safeCount) };
  const [prices, rawCandles] = await Promise.all([
    searchOnly ? null : toss(indicator ? `/api/v1/market-indicators/prices?symbols=${safeSymbol}` : `/api/v1/prices?symbols=${safeSymbol}`),
    loadCandles(safeSymbol,safeCount,ttl),
  ]);
  const uniqueCandles = [...new Map(rawCandles.map(candle => [candle.timestamp, candle])).values()];
  const candles = uniqueCandles.sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp)).slice(-safeCount).map(candle => ({
    timestamp: candle.timestamp,
    open: Number(candle.openPrice),
    high: Number(candle.highPrice),
    low: Number(candle.lowPrice),
    close: Number(candle.closePrice),
    volume: Number(candle.volume),
  }));
  const payload = {
    symbol: safeSymbol,
    current: prices?.[0] || null,
    adjusted: !indicator,
    fetchedAt: new Date().toISOString(),
    candles,
  };
  chartCache.set(cacheKey, { savedAt: Date.now(), payload, searchOnly }, ttl);
  return payload;
}

async function stockUniverse(markets) {
  const pages = [];
  for (const market of markets) {
    const cached = universeCache.get(market);
    if (cached && Date.now() - cached.savedAt < 24 * 60 * 60 * 1000) {
      pages.push(cached.stocks);
      continue;
    }
    if (!universeRequests.has(market)) universeRequests.set(market, (async () => {
      const result = await toss(`/api/v1/stocks/all?market=${market}&status=ACTIVE&securityType=STOCK&commonShare=true`);
      const stocks = (Array.isArray(result) ? result : []).map(stock => {
        const listingMarket = MARKET_NAMES[stock.market] || MARKET_NAMES[market];
        const domestic = ['KOSPI', 'KOSDAQ'].includes(listingMarket);
        return {
          symbol: String(stock.symbol || '').toUpperCase(), name: stock.name || stock.symbol,
          englishName: stock.englishName || '', market: listingMarket, securityType: stock.securityType || 'STOCK',
          country: domestic ? '대한민국' : '미국', region: domestic ? 'domestic' : 'overseas',
          currency: stock.currency || (domestic ? 'KRW' : 'USD'),
        };
      }).filter(stock => stock.symbol && stock.name);
      universeCache.set(market, { savedAt: Date.now(), stocks });
      return stocks;
    })().finally(() => universeRequests.delete(market)));
    const stocks = await universeRequests.get(market);
    pages.push(stocks);
  }
  const combinationKey = markets.join(',');
  const combined = universeCombinations.get(combinationKey);
  if (combined && combined.pages.every((page, i) => page === pages[i])) return combined.stocks;
  const stocks = [...new Map(pages.flat().map(stock => [stock.symbol, stock])).values()];
  universeCombinations.set(combinationKey, { pages, stocks }, 24 * 60 * 60 * 1000);
  return stocks;
}

async function searchStocks(query = '', market = 'ALL', limit = 30, includeUniverse = false, capCount = null) {
  const needle = String(query || '').trim().toLocaleLowerCase('ko-KR');
  const requested = String(market || 'ALL').toUpperCase().split(',').filter(Boolean);
  const markets = requested.includes('ALL') ? Object.keys(MARKET_NAMES) : requested.filter(value => MARKET_NAMES[value]);
  const universe = await stockUniverse(markets.length ? markets : Object.keys(MARKET_NAMES));
  if(capCount!==null) {
    const count=Number(capCount),domestic=markets.length>0&&markets.every(m=>['KOSPI','KOSDAQ'].includes(m)),overseas=markets.length>0&&markets.every(m=>['NYSE','NASDAQ','AMEX'].includes(m));
    if(!includeUniverse||needle||(!domestic&&!overseas))throw Object.assign(new Error('시가총액 검색은 국내 또는 미국 시장의 전체 목록 요청에서만 지원합니다.'),{status:400,code:'invalid_cap_scope'});
    const {stocks,...selection}=await marketCapService.select(universe,domestic?'domestic':'overseas',count);
    return {query:'',market,total:stocks.length,complete:true,stocks,fetchedAt:selection.fetchedAt,capSelection:selection};
  }
  const safeLimit = Math.min(100, Math.max(1, Number(limit) || 30));
  const filtered = findStocks(universe, needle);
  const stocks = includeUniverse ? filtered : filtered.slice(0, safeLimit);
  return { query: String(query || ''), market: String(market || 'ALL'), total: filtered.length, complete: stocks.length === filtered.length, stocks, fetchedAt: new Date().toISOString() };
}

const unifiedStockSearch = createUnifiedStockSearch({localSearch:searchStocks,foreignSearch:liveStockSearch});

function json(response, status, payload) {
  response.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' });
  response.end(JSON.stringify(payload));
}

const serveStatic = createStaticAssetHandler({ root: ROOT, files: PUBLIC_FILES, mime: MIME });

const server = http.createServer(async (request, response) => {
  const started = performance.now();
  const writeHead = response.writeHead;
  response.writeHead = function (...args) {
    this.setHeader('Server-Timing', `app;dur=${(performance.now() - started).toFixed(1)}`);
    return writeHead.apply(this, args);
  };
  try {
    const url = new URL(request.url, publicOrigin() || `http://${request.headers.host || 'localhost'}`);
    const pagePath = ({'/welcome':'/welcome.html','/welcome/':'/welcome.html','/guide':'/guide.html','/guide/':'/guide.html'})[url.pathname] || url.pathname;
    if (request.method === 'GET' && await serveStatic(pagePath, request, response)) return;
    if (await handleAuth(request, response, url, json)) return;
    if (await handleAccount(request, response, url, json)) return;
    if (await handleMaintenance(request, response, url, json)) return;
    if (await handleUsage(request, response, url, json)) return;
    if (await handleCompanyReport(request, response, url, json)) return;
    if(url.pathname==='/api/global-markets'||(url.pathname==='/api/stocks'&&globalScope(url.searchParams.get('market')))||(url.pathname==='/api/chart'&&globalSymbol(url.searchParams.get('symbol')))){
      if(request.method!=='GET'){response.setHeader('Allow','GET');return json(response,405,{error:{message:'조회만 가능합니다.'}});}
      try{
        const data=url.pathname==='/api/global-markets'?await integratedGlobalSummary():url.pathname==='/api/stocks'?await liveStockSearch(url.searchParams.get('market'),url.searchParams.get('q')):await integratedGlobalChart(url.searchParams.get('symbol'),url.searchParams.get('count'));
        return json(response,200,data);
      }catch(error){
        const status=error.status===429?429:502;
        if(status===429)response.setHeader('Retry-After',String(error.retryAfter||60));
        console.error('[global-market]',error.status||502);
        return json(response,status,{error:{code:status===429?'rate-limit-exceeded':'market_unavailable',message:status===429?'조회가 많아 잠시 쉬고 있습니다. 잠시 후 다시 조회해 주세요.':'시세를 조회하지 못했습니다. 종목 코드를 확인하거나 잠시 후 다시 조회해 주세요.'}});
      }
    }
    if (['/api/trade/overview','/api/trade/themes','/api/trade/countries'].includes(url.pathname)) {
      if(request.method!=='GET'){response.setHeader('Allow','GET');return json(response,405,{error:{code:'method_not_allowed',message:'GET 요청만 지원합니다.'}});}
      try{const month=url.searchParams.get('month');const data=url.pathname.endsWith('/overview')?await trade.overview(month):url.pathname.endsWith('/themes')?await trade.themes(month):await trade.countries(month,url.searchParams.get('theme'));return json(response,200,data);}
      catch(error){if(error.retryAfter)response.setHeader('Retry-After',String(Math.ceil(error.retryAfter)));return json(response,error.status||502,{error:{code:error.status?error.code:'trade_error',message:error.status?error.message:'수출입 통계를 조회하지 못했습니다.'}});}
    }
    if (['/api/financials', '/api/financials/scoring'].includes(url.pathname)) {
      if (request.method !== 'GET') { response.setHeader('Allow', 'GET'); return json(response,405,{error:{code:'method_not_allowed',message:'GET 요청만 지원합니다.'}}); }
      try { return json(response,200,await (url.pathname.endsWith('/scoring')?financials.scoring:financials.get)(url.searchParams.get('symbol'))); }
      catch (error) { if(error.retryAfter)response.setHeader('Retry-After',String(Math.ceil(error.retryAfter)));return json(response,error.status||502,{error:{code:error.status?error.code:'financial_error',message:error.status===429?'조회가 많습니다. 잠시 후 다시 조회해 주세요.':'재무자료를 조회하지 못했습니다. 잠시 후 다시 조회해 주세요.'}}); }
    }

    if (request.method === 'GET' && ['/admin', '/admin.html'].includes(url.pathname)) {
      const session = authenticatedSession(request);
      if (!session) {
        response.writeHead(302, { Location: '/login.html?next=%2Fadmin.html', 'Cache-Control': 'no-store' });
        response.end(); return;
      }
      if (!await isAdminUser(session.user)) return json(response, 403, { error: { message: '운영자만 접근할 수 있습니다.' } });
      response.setHeader('Cache-Control', 'no-store');
      // Serve protected HTML separately so shared caches never retain an authorized page.
      const body = await readFile(join(ROOT, 'admin.html'));
      response.writeHead(200, { 'content-type': MIME['.html'], 'x-content-type-options': 'nosniff' });
      response.end(body); return;
    }
    if (request.method === 'GET' && url.pathname === '/api/status') return json(response, 200, { app: 'market-pattern-lab', version: 'cache-ui-global-v1' });
    if (request.method === 'GET' && url.pathname === '/api/exchange-rate') return json(response, 200, await exchangeRate());
    if (request.method === 'GET' && url.pathname === '/api/trading-halts') return json(response, 200, await tradingHalts());
    if (request.method === 'GET' && url.pathname === '/api/trading-halt-reasons') return json(response, 200, await haltReasons());
    if (request.method === 'GET' && url.pathname === '/api/market-summary') return json(response, 200, await marketSummary());
    if (request.method === 'GET' && url.pathname === '/api/chart') return json(response, 200, await chartData(url.searchParams.get('symbol'), url.searchParams.get('count'), url.searchParams.get('purpose')==='pattern'));
    if (request.method === 'GET' && url.pathname === '/api/stocks') return json(response, 200, url.searchParams.get('market')==='UNIFIED' && url.searchParams.get('universe')!=='1' && !url.searchParams.has('capCount') ? await unifiedStockSearch(url.searchParams.get('q'),url.searchParams.get('limit')) : await searchStocks(url.searchParams.get('q'), url.searchParams.get('market'), url.searchParams.get('limit'), url.searchParams.get('universe') === '1',url.searchParams.get('capCount')));
    json(response, 404, { error: { code: 'not_found', message: '요청한 리소스를 찾을 수 없습니다.' } });
  } catch (error) {
    const status = Number(error.status) || 502;
    if (Number.isFinite(error.retryAfter) && error.retryAfter > 0) response.setHeader('Retry-After', String(Math.ceil(error.retryAfter)));
    console.error(`[market-api] ${error.code || 'upstream_error'}: ${error.message}`);
    json(response, status >= 400 && status < 600 ? status : 502, {
      error: { code: error.code || 'upstream_error', message:status===429?'조회가 많습니다. 잠시 후 다시 조회해 주세요.':status>=500?'데이터를 불러오지 못했습니다. 잠시 후 다시 조회해 주세요.':error.message },
    });
  }
});

server.on('error', error => {
  if (error.code === 'EADDRINUSE') console.error(`이미 ${PORT} 포트에서 서버가 실행 중입니다. http://127.0.0.1:${PORT}/ 를 브라우저에서 열거나 01_앱_실행.cmd를 사용하세요.`);
  else console.error(`서버를 시작하지 못했습니다: ${error.message}`);
  process.exitCode = 1;
});

server.listen(PORT, process.env.BIND_HOST || '127.0.0.1', () => {
  console.log(`투자 길잡이: http://127.0.0.1:${server.address().port}`);
});
