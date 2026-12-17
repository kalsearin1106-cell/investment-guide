import { koreaDate } from './trading-halts.js';
export const KIND_HALTS_URL = 'https://kind.krx.co.kr/investwarn/tradinghaltissue.do?method=searchTradingHaltIssueMain';
const endpoint = 'https://kind.krx.co.kr/investwarn/tradinghaltissue.do';
const text = value => value.replace(/<[^>]*>/g, ' ').replace(/&nbsp;|&#160;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, ' ').trim();
export const reasonCategory = reason => {
  if (/감사의견|감사보고서/.test(reason)) return '감사·회계';
  if (/상장폐지|상장적격성|실질심사/.test(reason)) return '상장심사·폐지';
  if (/시가총액|자본잠식|매출액|부도|회생|파산/.test(reason)) return '재무·회생';
  if (/병합|분할|전자등록|감자|증자|합병|SPAC/.test(reason)) return '주식변경·합병';
  if (/풍문|보도|조회공시|불성실|공시/.test(reason)) return '공시·정보확인';
  if (/투자경고|투자위험|투자유의|과열/.test(reason)) return '시장경보';
  if (/투자자\s*보호|공익|시장관리/.test(reason)) return '투자자보호';
  return '기타 공식 사유';
};

export function parseKindHalts(html) {
  const dateMatch = text(html).match(/(\d{4})년\s*(\d{1,2})월\s*(\d{1,2})일\s*현재/);
  if (!dateMatch || !/종목명/.test(html) || !/사유/.test(html)) throw new Error('KIND 거래정지 목록 형식을 확인하지 못했습니다.');
  const date = `${dateMatch[1]}-${dateMatch[2].padStart(2,'0')}-${dateMatch[3].padStart(2,'0')}`;
  const rows = [];
  for (const match of html.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)) {
    const cells = [...match[1].matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/gi)].map(m => m[1]);
    if (cells.length !== 3 || !/^\d+$/.test(text(cells[0]))) continue;
    const market = /alt=["']유가증권["']/.test(cells[1]) ? 'KOSPI' : /alt=["']코스닥["']/.test(cells[1]) ? 'KOSDAQ' : null;
    const name = text(cells[1]), reason = text(cells[2]);
    if (market && name && reason) rows.push({ name, market, reason, category: reasonCategory(reason), exchange: 'KRX' });
  }
  if (!rows.length && !/조회된.*없|해당.*없|자료가.*없/.test(text(html))) throw new Error('KIND 거래정지 사유 목록이 비어 있거나 형식이 변경되었습니다.');
  return { date, rows };
}

export function createHaltReasonsProvider({ request = fetch, now = Date.now } = {}) {
  let cache, pending;
  return async () => {
    const date = koreaDate(now());
    if (cache?.date === date && now()-Date.parse(cache.fetchedAt)<600000) return cache;
    if (pending) return pending;
    pending = (async () => {
      const response = await request(endpoint, { method:'POST', headers:{'content-type':'application/x-www-form-urlencoded',referer:KIND_HALTS_URL,
        'user-agent':'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36'},
        body:new URLSearchParams({method:'searchTradingHaltIssueSub',forward:'tradinghaltissue_sub',currentPageSize:'3000',pageIndex:'1',marketType:'0',repIsuSrtCd:'',searchCorpName:''}),signal:AbortSignal.timeout(20000) });
      if (!response.ok) throw new Error(`KIND 거래정지 사유 조회 실패 (HTTP ${response.status})`);
      const result = parseKindHalts(await response.text());
      if (result.date !== date) throw new Error('KIND 목록의 기준일이 오늘과 다릅니다.');
      cache = {...result, fetchedAt:new Date(now()).toISOString(), source:'한국거래소 KIND', sourceUrl:KIND_HALTS_URL};
      return cache;
    })();
    try { return await pending; } finally { pending = null; }
  };
}
