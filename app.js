import { initSearchMarketControls, getSearchMarket, stockMatchesMarket, marketOptionsHtml, isGlobalSearchMarket } from './market-search.js';
import { marketTime, shortDate } from './market-time.js';



let selectedStock = null;
const modal = document.querySelector('#modal');
const stockOptions = document.querySelector('#stockOptions');
const stockSelect = document.querySelector('#stockSelect');
const startBtn = document.querySelector('#startBtn');
const toast = document.querySelector('#toast');
let liveRefreshTimer;
document.querySelectorAll('#globalSearchMarket,#stockSearchMarket').forEach(select=>{select.innerHTML=marketOptionsHtml();});
initSearchMarketControls();

function showToast(message) {
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => toast.classList.remove('show'), 2500);
}

function number(value, decimals = 2) {
  if (!Number.isFinite(value)) return '—';
  return new Intl.NumberFormat('ko-KR', { minimumFractionDigits: decimals, maximumFractionDigits: decimals }).format(value);
}

function compactNumber(value) {
  if (!Number.isFinite(value)) return '—';
  return new Intl.NumberFormat('ko-KR', { notation: 'compact', maximumFractionDigits: 1 }).format(value);
}

function sparkPath(candles) {
  const prices = candles.map(item => item.close).filter(Number.isFinite);
  if (prices.length < 2) return null;
  const min = Math.min(...prices);
  const max = Math.max(...prices);
  const spread = max - min || 1;
  const points = prices.map((price, index) => {
    const x = 2 + index * (416 / (prices.length - 1));
    const y = 58 - ((price - min) / spread) * 48;
    return `${x.toFixed(1)} ${y.toFixed(1)}`;
  });
  return { line: `M${points.join(' L')}`, area: `M${points.join(' L')} V72 H2 Z` };
}

let lastFetchedAt = null;
function renderMarket(market) {
  const card = document.querySelector(`[data-market-card="${market.key}"]`);
  if (!card) return;
  card.classList.remove('ws-no-data');
  const positive = market.change >= 0;
  const sign = positive ? '+' : '';
  const price = card.querySelector('[data-field="price"]');
  const change = card.querySelector('[data-field="change"]');
  price.textContent = number(market.price);
  change.innerHTML = `${sign}${number(market.change)} <small>(${sign}${number(market.changeRate)}%)</small>`;
  price.classList.toggle('negative-value', !positive);
  change.classList.toggle('negative-value', !positive);
  card.querySelector('[data-field="high"]').textContent = number(market.high);
  card.querySelector('[data-field="low"]').textContent = number(market.low);
  card.querySelector('[data-field="volume"]').textContent = compactNumber(market.volume);
  card.querySelector('.data-badge').textContent = marketTime(market.timestamp, lastFetchedAt);
  const paths = sparkPath(market.candles||[]);
  if (paths) {
    card.querySelector('.sparkline .line').setAttribute('d', paths.line);
    card.querySelector('.sparkline .area').setAttribute('d', paths.area);
  }
  card.classList.toggle('market-negative', !positive);
  const trendTag = card.querySelector('.tags .positive');
  trendTag.innerHTML = `<span class="material-symbols-rounded" aria-hidden="true">${positive ? 'trending_up' : 'trending_down'}</span> 전일 대비 ${positive ? '상승' : '하락'}`;
  trendTag.classList.toggle('negative', !positive);
}

function renderQualityConnection(state, message) {
  const connected = state === 'connected', failed = state === 'failed';
  document.querySelector('#qualityConnectionTitle').textContent = `시장 데이터 ${connected ? '연결됨' : failed ? '연결 실패' : '조회 중'}`;
  const icon = document.querySelector('#qualityConnectionIcon');
  icon.textContent = connected ? 'check_circle' : failed ? 'error_outline' : 'sync';
  icon.className = `material-symbols-rounded ${connected ? 'ok' : failed ? 'warn' : ''}`;
  document.querySelector('#qualityConnectionDescription').textContent = message || 'KOSPI 지수와 SPY 시세를 직접 조회합니다.';
}

async function loadLiveMarkets({ notify = false } = {}) {
  const refreshBtn = document.querySelector('#refreshBtn');
  const status = document.querySelector('#liveStatus');
  refreshBtn.classList.add('spinning');
  refreshBtn.disabled = true;
  status.querySelector('strong').textContent = '시장 데이터 갱신 중';
  status.querySelector('.status-dot').className = 'status-dot loading';
  renderQualityConnection('loading');
  try {
    const response = await fetch('/api/market-summary', { cache: 'no-store' });
    const payload = await response.json();
    if (!response.ok) throw new Error(payload?.error?.message || '시장 데이터를 불러오지 못했습니다.');
    const valid=Array.isArray(payload.markets)&&['kospi','spy'].every(key=>payload.markets.some(item=>item.key===key&&Number.isFinite(item.price)));
    const noMarkets=payload.preview||!valid||!payload.fetchedAt||!Number.isFinite(Date.parse(payload.fetchedAt));
    status.closest('.status-strip').classList.toggle('ws-no-data',!!noMarkets);
    if(noMarkets){
      lastFetchedAt=null;
      const message='확인할 수 있는 시세나 갱신 시각이 없습니다.';
      status.querySelector('strong').textContent='실시간 시세 미연결';
      status.querySelector('.status-dot').className='status-dot unavailable';
      document.querySelector('#fetchedAt').textContent='시세 미제공';
      for(const id of ['krUpdatedAt','usUpdatedAt','qualityUpdatedAt']){const el=document.getElementById(id);el.textContent='—';el.removeAttribute('datetime');}
      document.querySelectorAll('.market-card:not(.global-market-card)').forEach(showUnavailable);
      renderQualityConnection('failed',message);
      document.querySelector('#qualityConnectionTitle').textContent='실시간 시세 미연결';
      clearTimeout(liveRefreshTimer);liveRefreshTimer=setTimeout(loadLiveMarkets,payload.pollIntervalMs||30000);
      if(notify)showToast(message);
      return;
    }
    lastFetchedAt = payload.fetchedAt || null;
    payload.markets.forEach(renderMarket);
    const kospi = payload.markets.find(item => item.key === 'kospi');
    const spy = payload.markets.find(item => item.key === 'spy');
    status.querySelector('strong').textContent = '시장 데이터 연결됨';
    status.querySelector('.status-dot').className = 'status-dot';
    document.querySelector('#fetchedAt').textContent = `${shortDate(payload.fetchedAt)} 갱신`;
    document.querySelector('#qualityUpdatedAt').textContent = shortDate(payload.fetchedAt).split(' ').at(-1);
    document.querySelector('#qualityUpdatedAt').dateTime = payload.fetchedAt || '';
    renderQualityConnection('connected');
    document.querySelector('#krUpdatedAt').textContent = marketTime(kospi?.timestamp, payload.fetchedAt);
    document.querySelector('#usUpdatedAt').textContent = marketTime(spy?.timestamp, payload.fetchedAt);
    if (notify) showToast('시장 데이터를 갱신했습니다.');
    clearTimeout(liveRefreshTimer);
    liveRefreshTimer = setTimeout(loadLiveMarkets, payload.pollIntervalMs || 15000);
  } catch (error) {
    lastFetchedAt=null;
    status.closest('.status-strip').classList.remove('ws-no-data');
    document.querySelectorAll('.market-card:not(.global-market-card)').forEach(showUnavailable);
    for(const id of ['krUpdatedAt','usUpdatedAt','qualityUpdatedAt']){const el=document.getElementById(id);el.textContent='—';el.removeAttribute('datetime');}
    status.querySelector('strong').textContent = '시장 데이터 연결 실패';
    status.querySelector('.status-dot').className = 'status-dot error';
    document.querySelector('#fetchedAt').textContent = error.message;
    renderQualityConnection('failed', error.message);
    showToast(error.message);
    clearTimeout(liveRefreshTimer);
    liveRefreshTimer = setTimeout(loadLiveMarkets, 30000);
  } finally {
    refreshBtn.classList.remove('spinning');
    refreshBtn.disabled = false;
  }
}

const safeText = value => String(value).replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);

async function fetchStocks(query = '', market = 'UNIFIED', limit = 30, signal) {
  const response = await fetch(`/api/stocks?q=${encodeURIComponent(query)}&market=${encodeURIComponent(market)}&limit=${limit}`, { cache: 'no-store', signal:signal?AbortSignal.any([signal,AbortSignal.timeout(40000)]):AbortSignal.timeout(40000) });
  const payload = await response.json();
  if (!response.ok) throw new Error(payload?.error?.message || '종목 목록을 불러오지 못했습니다.');
  const stocks=payload.stocks||[]; stocks.unavailable=payload.unavailable||[]; return stocks;
}

const stockSearchInput = document.querySelector('#stockSearchInput');
const stockSearchForm = document.querySelector('#stockSearchForm');
let stockSearchRequest = 0;
let stockSearchTimer;
let modalSearchController;

async function renderStockOptions() {
  clearTimeout(stockSearchTimer);
  modalSearchController?.abort(); modalSearchController=new AbortController();
  const requestId = ++stockSearchRequest;
  const query = stockSearchInput.value.trim();
  const market = getSearchMarket();
  if (!market) {
    stockOptions.innerHTML = '<div class="search-result"><span>먼저 시장을 선택해 주세요.</span></div>';
    return;
  }
  if (!query) {
    stockOptions.innerHTML = '<div class="search-result"><span>선택한 시장의 종목명, 코드 또는 티커를 입력해 주세요.</span></div>';
    return;
  }
  stockOptions.innerHTML = '<div class="search-result"><span>종목을 찾고 있습니다.</span></div>';
  let items;
  try {
    items = await fetchStocks(query, market, 40, modalSearchController.signal);
  } catch {
    if(requestId===stockSearchRequest&&!modal.hidden)stockOptions.innerHTML='<div class="search-result"><span>종목을 조회하지 못했습니다. 잠시 후 다시 조회해 주세요.</span></div>';
    return;
  }
  if (requestId !== stockSearchRequest || modal.hidden || query !== stockSearchInput.value.trim()) return;
  stockOptions.innerHTML = items.length ? items.map(stock => `
    <button class="stock-option" type="button" data-symbol="${safeText(stock.symbol)}">
      <strong>${safeText(stock.name)} · ${safeText(stock.symbol)}</strong><span>${safeText(stock.market)}</span>
    </button>`).join('') : '<div class="search-result"><span>일치하는 종목이 없습니다.</span></div>';
  if(items.unavailable?.length)stockOptions.insertAdjacentHTML('afterbegin','<div class="search-result"><span>일부 시장을 조회하지 못했습니다. 시장별 검색으로 다시 확인해 주세요.</span></div>');
  stockOptions.querySelectorAll('button').forEach(button => button.addEventListener('click', () => {
    selectedStock = items.find(stock => stock.symbol === button.dataset.symbol);
    stockSelect.dataset.symbol = selectedStock.symbol;
    stockSelect.dataset.name = selectedStock.name;
    stockSelect.querySelector('b').textContent = `${selectedStock.name} · ${selectedStock.symbol}`;
    stockSelect.style.color = 'var(--text)';
    startBtn.disabled = false;
    startBtn.innerHTML = '이 종목으로 패턴 분석 <span class="material-symbols-rounded" aria-hidden="true">arrow_forward</span>';
    closeModal();
    showToast(`${selectedStock.name}이(가) 선택되었습니다.`);
  }));
}

stockSearchInput.addEventListener('input', () => {
  clearTimeout(stockSearchTimer);
  ++stockSearchRequest;
  if (!stockSearchInput.value.trim()) {
    renderStockOptions();
    return;
  }
  stockOptions.innerHTML = '<div class="search-result"><span>종목을 찾고 있습니다.</span></div>';
  stockSearchTimer = setTimeout(renderStockOptions, isGlobalSearchMarket(getSearchMarket())?450:220);
});
stockSearchForm.addEventListener('submit', event => {
  event.preventDefault();
  renderStockOptions();
});

function openModal() {
  stockSearchInput.value = '';
  modal.hidden = false;
  document.body.style.overflow = 'hidden';
  renderStockOptions();
  stockSearchInput.focus();
}

function closeModal() {
  clearTimeout(stockSearchTimer);
  ++stockSearchRequest;
  modal.hidden = true;
  document.body.style.overflow = '';
  stockSelect.focus();
}

document.querySelectorAll('.time-options button').forEach(button => button.addEventListener('click', () => {
  document.querySelectorAll('.time-options button').forEach(item => item.classList.remove('selected'));
  button.classList.add('selected');
}));

stockSelect.addEventListener('click', openModal);
document.querySelectorAll('[data-close-modal]').forEach(el => el.addEventListener('click', closeModal));
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !modal.hidden) closeModal();
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault();
    document.querySelector('#globalSearch').focus();
  }
});

document.querySelector('#analysisForm').addEventListener('submit', event => {
  event.preventDefault();
  if (selectedStock) window.dispatchEvent(new CustomEvent('open-stock-analysis', { detail: { ...selectedStock } }));
});
document.querySelector('#rangeBtn').addEventListener('click', () => showToast('종목을 선택하면 차트 구간을 지정할 수 있습니다.'));

document.querySelectorAll('.star-button').forEach(button => button.addEventListener('click', () => {
  button.classList.toggle('active');
  showToast(button.classList.contains('active') ? '즐겨찾기에 추가했습니다.' : '즐겨찾기에서 제거했습니다.');
}));

const refreshBtn = document.querySelector('#refreshBtn');
refreshBtn.addEventListener('click', () => {loadLiveMarkets({ notify: true });loadGlobalMarkets();});

const search = document.querySelector('#globalSearch');
const searchPanel = document.querySelector('#searchPanel');
let searchRequest = 0;
let globalSearchController;
async function updateSearch() {
  globalSearchController?.abort(); globalSearchController=new AbortController();
  const requestId = ++searchRequest;
  const query = search.value.trim();
  const market = getSearchMarket();
  searchPanel.classList.add('open');
  let matches;
  if (!market) {
    searchPanel.innerHTML = '<div class="search-result"><span>먼저 검색할 시장을 선택해 주세요.</span></div>';
    return;
  }
  if (!query) {
    if(isGlobalSearchMarket(market)){searchPanel.innerHTML='<div class="search-result"><span>일본은 7203.T, 독일은 SAP.DE처럼 입력하세요.</span></div>';return;}
    searchPanel.innerHTML='<div class="search-result"><span>종목명, 코드 또는 티커를 입력해 주세요.</span></div>';return;
  } else {
    searchPanel.innerHTML = '<div class="search-result"><span>종목을 찾고 있습니다.</span></div>';
    try {
      matches = await fetchStocks(query, market, 8, globalSearchController.signal);
    } catch {
      if(requestId===searchRequest)searchPanel.innerHTML='<div class="search-result"><span>종목을 조회하지 못했습니다. 잠시 후 다시 조회해 주세요.</span></div>';
      return;
    }
  }
  if (requestId !== searchRequest) return;
  searchPanel.innerHTML = matches.length ? matches.map(item => `<button class="search-result" role="option" type="button" data-symbol="${safeText(item.symbol)}"><strong>${safeText(item.name)} <small>${safeText(item.symbol)}</small></strong><span>${safeText(item.market)}</span></button>`).join('') : '<div class="search-result"><span>일치하는 종목이 없습니다.</span></div>';
  if(matches.unavailable?.length)searchPanel.insertAdjacentHTML('afterbegin','<div class="search-result"><span>일부 시장을 조회하지 못했습니다. 시장별 검색으로 다시 확인해 주세요.</span></div>');
  searchPanel.querySelectorAll('button').forEach(button => button.addEventListener('click', () => {
    search.value = `${button.querySelector('strong').textContent.trim()}`;
    searchPanel.classList.remove('open');
    const item = matches.find(stock => stock.symbol === button.dataset.symbol);
    window.dispatchEvent(new CustomEvent('open-stock-analysis', { detail: item }));
  }));
}
search.addEventListener('focus', updateSearch);
search.addEventListener('input', () => { ++searchRequest; globalSearchController?.abort(); clearTimeout(updateSearch.timer); updateSearch.timer = setTimeout(updateSearch, isGlobalSearchMarket(getSearchMarket())?450:220); });
window.addEventListener('stock-search-market-change', () => {
  if (!modal.hidden) renderStockOptions();
  if (searchPanel.classList.contains('open') || document.activeElement === search) updateSearch();
});
document.addEventListener('click', event => {
  if (!event.target.closest('.global-search')) searchPanel.classList.remove('open');
});

document.querySelector('.collapse-button').addEventListener('click', () => document.body.classList.toggle('sidebar-collapsed'));
const mobileMenu = document.querySelector('.mobile-menu');
const navigation = document.querySelector('.sidebar');
const navigationBackdrop = document.querySelector('.mobile-nav-backdrop');
const mobileViewport = {get matches(){return document.documentElement.dataset.appLayout ? document.documentElement.dataset.appLayout==='mobile' : matchMedia('(max-width:767px)').matches;},addEventListener(_type,handler){window.addEventListener('resize',handler);}};
let navigationReturnFocus = null;
function setMobileNavigation(open, restoreFocus = true) {
  open = open && mobileViewport.matches;
  if (open) navigationReturnFocus = document.activeElement;
  document.body.classList.toggle('mobile-nav-open', open);
  navigationBackdrop.hidden = !open;
  mobileMenu.setAttribute('aria-expanded', String(open));
  document.querySelector('.page-shell').inert = open;
  document.querySelector('.bottom-nav').inert = open;
  if (open) {
    navigation.setAttribute('role', 'dialog');
    navigation.setAttribute('aria-modal', 'true');
    document.querySelector('.global-search').classList.remove('mobile-open');
    navigation.querySelector('.mobile-nav-close').focus();
  } else {
    navigation.removeAttribute('role');
    navigation.removeAttribute('aria-modal');
    if (restoreFocus && navigationReturnFocus?.isConnected) navigationReturnFocus.focus();
    navigationReturnFocus = null;
  }
}
mobileMenu.addEventListener('click', () => setMobileNavigation(!document.body.classList.contains('mobile-nav-open')));
navigationBackdrop.addEventListener('click', () => setMobileNavigation(false));
navigation.querySelector('.mobile-nav-close').addEventListener('click', () => setMobileNavigation(false));
navigation.querySelector('.mobile-nav-search').addEventListener('click', () => {
  setMobileNavigation(false, false);
  document.querySelector('.global-search').classList.add('mobile-open');
  search.focus();
});
navigation.addEventListener('click', event => {
  if (event.target.closest('a') && document.body.classList.contains('mobile-nav-open')) setMobileNavigation(false);
});
document.addEventListener('keydown', event => {
  if (!document.body.classList.contains('mobile-nav-open')) return;
  if (event.key === 'Escape') { event.preventDefault(); setMobileNavigation(false); }
  if (event.key === 'Tab') {
    const controls = [...navigation.querySelectorAll('a[href],button:not(:disabled)')].filter(element => element.getClientRects().length);
    const first = controls[0], last = controls.at(-1);
    if (event.shiftKey && (document.activeElement === first || document.activeElement === navigation)) { event.preventDefault(); last?.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
  }
});
mobileViewport.addEventListener('change', () => {
  if (!mobileViewport.matches && document.body.classList.contains('mobile-nav-open')) setMobileNavigation(false, false);
});

document.querySelectorAll('.nav-item').forEach(item => item.addEventListener('click', () => {
  document.querySelectorAll('.nav-item').forEach(nav => nav.classList.remove('active'));
  item.classList.add('active');
}));



const foreignMarketCards=[
  {key:'nikkei',name:'닛케이 225',region:'일본 시장',kind:'지수',unit:'포인트'},
  {key:'topix',name:'TOPIX',region:'일본 시장',kind:'ETF 대체 · 1306.T',unit:'JPY'},
  {key:'dax',name:'DAX',region:'독일 시장',kind:'지수',unit:'포인트'},
];
const globalGrid=document.querySelector('#globalMarketGrid');
if(globalGrid)globalGrid.innerHTML=foreignMarketCards.map(item=>`<article class="market-card global-market-card" data-market-card="${item.key}">
  <div class="market-card-top"><div><span class="eyebrow">${item.region}</span><h2>${item.name}</h2></div><span class="data-badge">조회 중</span></div>
  <div class="market-main"><strong data-global-price>—</strong><span data-global-change>—</span></div>
  <svg class="sparkline" viewBox="0 0 420 72" role="img" aria-label="${item.name} 최근 종가 추이"><path class="area" d=""/><path class="line" d=""/></svg>
  <div class="global-market-meta"><span>${item.kind}</span><span>${item.unit}</span></div><p class="global-market-basis" role="status">가격을 불러오고 있습니다.</p>${item.key==='topix'?'<button class="text-button" type="button" data-open-topix><span class="material-symbols-rounded" aria-hidden="true">show_chart</span>차트 보기</button>':''}
  </article>`).join('');
globalGrid?.querySelector('[data-open-topix]')?.addEventListener('click',()=>window.dispatchEvent(new CustomEvent('open-stock-analysis',{
  detail:{symbol:'1306.T',name:'TOPIX 추종 ETF',market:'TSE',currency:'JPY',country:'일본',region:'overseas'},
})));

let globalMarketRequest=0;
function showUnavailable(card){
  card.classList.add('ws-no-data');
  card.querySelector('.data-badge').textContent='미제공';
  const note=card.querySelector('.global-market-basis');
  if(note)note.textContent='현재 이 지수의 자료를 확인할 수 없습니다.';
}
async function loadGlobalMarkets(){
  if(!globalGrid)return;
  const request=++globalMarketRequest;
  try{
    const response=await fetch('/api/global-markets',{cache:'no-store',signal:AbortSignal.timeout(55000)});
    if(!response.ok)throw new Error('조회 실패');
    const payload=await response.json();if(request!==globalMarketRequest)return;
    if(!payload.markets?.length){
      globalGrid.querySelectorAll('.global-market-card').forEach(showUnavailable);
      return;
    }
    for(const item of payload.markets){
      const card=globalGrid.querySelector(`[data-market-card="${item.key}"]`);if(!card)continue;
      if(!Number.isFinite(item.price)||!item.basisDate){showUnavailable(card);continue;}
      card.classList.remove('ws-no-data');card.querySelector('[data-global-price]').textContent=number(item.price);
      const change=card.querySelector('[data-global-change]');
      change.textContent=Number.isFinite(item.change)?`${item.change>=0?'+':''}${number(item.change)} (${item.changeRate>=0?'+':''}${number(item.changeRate)}%)`:'—';
      card.classList.toggle('market-negative',item.change<0);
      card.querySelector('[data-global-price]').classList.toggle('negative-value',item.change<0);
      change.classList.toggle('negative-value',item.change<0);
      card.querySelector('.data-badge').textContent='종가';
      card.querySelector('.global-market-basis').textContent=`기준일 ${item.basisDate.replaceAll('-','.')} · ${item.proxy?'ETF 가격':'지수 종가'}`;
      const paths=sparkPath(item.candles);
      if(paths){card.querySelector('.line').setAttribute('d',paths.line);card.querySelector('.area').setAttribute('d',paths.area);}
    }
    for(const key of payload.unavailable||[]){
      const card=globalGrid.querySelector(`[data-market-card="${key}"]`);if(!card)continue;
      card.querySelector('.data-badge').textContent='조회 지연';
      card.querySelector('.global-market-basis').textContent='잠시 후 새로고침해 주세요.';
    }
  }catch{
    if(request!==globalMarketRequest)return;
    globalGrid.querySelectorAll('.global-market-basis').forEach(el=>{el.textContent='가격을 불러오지 못했습니다. 새로고침해 주세요.';});
    globalGrid.querySelectorAll('.data-badge').forEach(el=>{el.textContent='조회 지연';});
  }
}
let homeMarketsStarted=false;function startHomeMarkets(){if(homeMarketsStarted)return;homeMarketsStarted=true;loadLiveMarkets();loadGlobalMarkets();}
window.addEventListener('app-home-view',startHomeMarkets);if(!location.hash||location.hash==='#home')startHomeMarkets();

const marketExpand=document.querySelector('#expandMarketCards');marketExpand?.addEventListener('click',()=>{const parent=marketExpand.closest('.home-markets'),expanded=parent.dataset.expanded!=='true';parent.dataset.expanded=String(expanded);marketExpand.setAttribute('aria-expanded',String(expanded));marketExpand.innerHTML=expanded?'<span data-locale="ko">시장 상세 접기</span><span data-locale="en">Collapse market details</span>':'<span data-locale="ko">시장 상세 펼치기</span><span data-locale="en">Expand market details</span>';});

// The compact menu contains the original controls, with their existing handlers.
const headerMore=document.querySelector('.header-more'),headerMoreToggle=headerMore?.querySelector('.header-more-toggle');
function closeHeaderMore(){if(!headerMore)return;headerMore.classList.remove('is-open');headerMoreToggle.setAttribute('aria-expanded','false');}
headerMoreToggle?.addEventListener('click',()=>{const open=headerMore.classList.toggle('is-open');headerMoreToggle.setAttribute('aria-expanded',String(open));});
document.addEventListener('click',event=>{if(!event.target.closest('.header-more'))closeHeaderMore();else if(event.target.closest('.topbar-identity a'))closeHeaderMore();});
document.addEventListener('keydown',event=>{if(event.key==='Escape'&&headerMore?.classList.contains('is-open')){closeHeaderMore();headerMoreToggle.focus();}});
window.addEventListener('resize',closeHeaderMore);
