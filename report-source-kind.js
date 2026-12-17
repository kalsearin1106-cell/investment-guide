// Korea Exchange (KIND) listed-company list: industry, main products and listing date for every listed company.
// A public file, no key. It fills the basics of "사업 구조" for companies whose annual report body cannot be read.
// The file is a HTML table in EUC-KR; it is kept for a day. A failure is never fatal: the report is made without it.
// The exchange refuses requests from the production server's address (HTTP 403), so the server uses a snapshot of the
// list that ships with the code (kind-listed-data.js, made by tools/refresh-kind.mjs on a computer that can reach the exchange).
// Industry, products and listing date change rarely; the snapshot date is written into the report's source.
const URL_LIST = 'https://kind.krx.co.kr/corpgeneral/corpList.do?method=download&searchType=13';
const MAX = 12 * 1024 * 1024;
const TTL = 24 * 3600 * 1000;
const cell = html => html.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ').trim();

// → Map(종목코드 → { name, market, sector, products, listedAt, fiscalMonth, homepage })
export function parseKindList(bytes) {
  const html = new TextDecoder('euc-kr').decode(bytes);
  const rows = [...html.matchAll(/<tr[\s\S]*?<\/tr>/gi)].map(m => [...m[0].matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/gi)].map(c => cell(c[1])));
  const head = rows.find(r => r.includes('종목코드') && r.includes('업종'));
  if (!head) throw new Error('거래소 상장법인 목록 형식을 확인할 수 없습니다.');
  const at = name => head.indexOf(name), out = new Map();
  for (const r of rows.slice(rows.indexOf(head) + 1)) {
    const symbol = r[at('종목코드')];
    if (!/^\d{6}$/.test(symbol || '')) continue;
    const clean = v => (v && v !== '-' ? v : '');
    out.set(symbol, { name: clean(r[at('회사명')]), market: { '유가': 'KOSPI', '코스닥': 'KOSDAQ' }[r[at('시장구분')]] || '', sector: clean(r[at('업종')]), products: clean(r[at('주요제품')]), listedAt: clean(r[at('상장일')]), fiscalMonth: clean(r[at('결산월')]), homepage: clean(r[at('홈페이지')]) });
  }
  if (!out.size) throw new Error('거래소 상장법인 목록이 비어 있습니다.');
  return out;
}

// → Map(종목코드 → listing) from the shipped snapshot: { asOf, rows: { '005930': [name, market, sector, products, listedAt, fiscalMonth, homepage] } }
export function snapshotMap(snapshot) {
  const out = new Map();
  for (const [symbol, r] of Object.entries(snapshot?.rows || {})) out.set(symbol, { name: r[0], market: r[1], sector: r[2], products: r[3], listedAt: r[4], fiscalMonth: r[5], homepage: r[6], asOf: snapshot.asOf });
  return out;
}

export function createKindDirectory({ request = (...a) => fetch(...a), now = () => Date.now(), snapshot } = {}) {
  let cached = null, pending = null, shipped;
  // `snapshot: null` turns the shipped file off (tests); by default it is loaded once if it exists.
  const shippedMap = async () => shipped ??= snapshot !== undefined ? (snapshot ? snapshotMap(snapshot) : new Map()) : await import('./kind-listed-data.js').then(m => snapshotMap(m.KIND_LISTED), () => new Map());
  async function load() {
    const response = await request(URL_LIST, { headers: { accept: 'text/html,*/*', 'user-agent': 'Mozilla/5.0 (compatible; FinanceSupporter)' }, redirect: 'error', signal: AbortSignal.timeout(30000) });
    if (!response.ok) throw new Error('거래소 상장법인 목록을 받지 못했습니다.');
    if (Number(response.headers.get('content-length')) > MAX) throw new Error('거래소 상장법인 목록이 너무 큽니다.');
    const chunks = []; let size = 0;
    for await (const chunk of response.body) { size += chunk.length; if (size > MAX) throw new Error('거래소 상장법인 목록이 너무 큽니다.'); chunks.push(chunk); }
    return parseKindList(Buffer.concat(chunks));
  }
  return {
    // The listing of one company, or null (not listed there, or the exchange could not be reached).
    async find(symbol) {
      const fromSnapshot = (await shippedMap()).get(String(symbol));
      if (fromSnapshot) return fromSnapshot;
      try {
        if (!cached || now() - cached.time > TTL) { pending ||= load().finally(() => { pending = null; }); cached = { time: now(), data: await pending }; }
        return cached.data.get(String(symbol)) || null;
      } catch { return null; }
    },
  };
}
