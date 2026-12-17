export const SEARCH_MARKET_KEY = 'mpl-stock-search-market';

export const SEARCH_MARKETS = [
  { value: 'KOSPI', label: 'KOSPI', group: '대한민국' },
  { value: 'KOSDAQ', label: 'KOSDAQ', group: '대한민국' },
  { value: 'NASDAQ', label: 'NASDAQ', group: '미국 거래소' },
  { value: 'NYSE', label: 'NYSE', group: '미국 거래소' },
  { value: 'AMEX', label: 'NYSE American', group: '미국 거래소' },
  { value: 'NASDAQ,NYSE,AMEX', label: '미국 전체 (3개 거래소)', group: '미국 거래소' },
  { value: 'SP500', label: 'S&P 500 구성 종목', group: '지수 구성 종목', available: false },
  { value: 'NIKKEI', label: '닛케이 · 일본 주식', group: '해외 시장' },
  { value: 'TOPIX', label: 'TOPIX · 일본 주식', group: '해외 시장' },
  { value: 'DAX', label: 'DAX · 독일 주식', group: '해외 시장' },
];

const supported = new Set(['UNIFIED', 'ALL', ...SEARCH_MARKETS.filter(item => item.available !== false).map(item => item.value)]);
let initialized = false;

export function getSearchMarket() {
  try {
    const value = localStorage.getItem(SEARCH_MARKET_KEY) || '';
    return supported.has(value) ? (value === 'ALL' ? 'UNIFIED' : value) : 'UNIFIED';
  } catch { return 'UNIFIED'; }
}

export const isGlobalSearchMarket = market => ['NIKKEI','TOPIX','DAX'].includes(market);

export function marketOptionsHtml({includeGlobal=true}={}) {
  const en = document.documentElement.lang === 'en';
  return `<option value="${includeGlobal?'UNIFIED':'ALL'}">${en?'Unified search':'통합검색'}${includeGlobal?'':en?' · Korea / US':' · 한국 / 미국'}</option>${['대한민국','미국 거래소',...(includeGlobal?['해외 시장']:[]),'지수 구성 종목'].map(group => {
    const options = SEARCH_MARKETS.filter(item => item.group === group && !item.value.includes(',')).map(item => `<option value="${item.value}"${item.available === false ? ' disabled' : ''}>${en?({'닛케이 · 일본 주식':'Nikkei · Japan stocks','TOPIX · 일본 주식':'TOPIX · Japan stocks','DAX · 독일 주식':'DAX · Germany stocks','S&P 500 구성 종목':'S&P 500 constituents'}[item.label]||item.label):item.label}${item.available === false ? (en?' (unavailable)':' (연결 안 됨)') : ''}</option>`).join('');
    const allUs = group === '미국 거래소' ? `<option value="NASDAQ,NYSE,AMEX">${en?'All US':'미국 전체'} (NASDAQ · NYSE · NYSE American)</option>` : '';
    return `<optgroup label="${en?'By market':'시장별 검색'} · ${en?({'대한민국':'Korea','미국 거래소':'US','해외 시장':'Japan / Germany','지수 구성 종목':'Index constituents'}[group]):group}">${options}${allUs}</optgroup>`;
  }).join('')}`;
}

export function stockMatchesMarket(stock, market = getSearchMarket()) {
  if (!market || market === 'UNIFIED' || market === 'ALL') return true;
  if(market==='NIKKEI'||market==='TOPIX')return String(stock.symbol).endsWith('.T');
  if(market==='DAX')return String(stock.symbol).endsWith('.DE');
  return market.split(',').includes(String(stock.market || '').toUpperCase());
}

export function syncSearchMarketControls(root = document) {
  const selected = getSearchMarket();
  root.querySelectorAll('[data-stock-market]').forEach(select => { select.value = [...select.options].some(o=>o.value===selected) ? selected : [...select.options].some(o=>o.value==='UNIFIED') ? 'UNIFIED' : 'ALL'; });
}

export function initSearchMarketControls() {
  if (!initialized) {
    document.addEventListener('change', event => {
      const select = event.target.closest?.('[data-stock-market]');
      if (!select) return;
      if (supported.has(select.value)) {
        try { localStorage.setItem(SEARCH_MARKET_KEY, select.value); } catch { /* Keep this tab's choice. */ }
      } else {
        try { localStorage.removeItem(SEARCH_MARKET_KEY); } catch { /* Keep this tab's choice. */ }
      }
      syncSearchMarketControls();
      window.dispatchEvent(new CustomEvent('stock-search-market-change', { detail: { market: getSearchMarket() } }));
    });
    window.addEventListener('storage', event => {
      if (event.key === SEARCH_MARKET_KEY) {
        syncSearchMarketControls();
        window.dispatchEvent(new CustomEvent('stock-search-market-change', { detail: { market: getSearchMarket() } }));
      }
    });
    window.addEventListener('language-rendered', () => { document.querySelectorAll('[data-stock-market]').forEach(select=>{ const value=select.value; select.innerHTML=marketOptionsHtml({includeGlobal:[...select.options].some(o=>o.value==='UNIFIED')}); select.value=value; }); });
    initialized = true;
  }
  syncSearchMarketControls();
}
