// Company report data source: builds the evidence ledger (facts F001…, sources S01…) of a listed
// Korean company from OpenDART. Only values the filings give are written; anything OpenDART does not
// provide as structured data is written as "자료 없음" with status "확인 필요", never guessed.
// The key comes from OPENDART_API_KEY (server) or, outside production, OPENDART_API_KEY_FILE.
import { readFile } from 'node:fs/promises';
import { createApiRequestQueue } from './api-request-queue.js';
import { configuredRequestBudget } from './request-budget.js';
import { selectDartAccount, parseAmount, unzipCorp } from './financial-provider.js';
import { toCsv, validateLedger } from './report-ledger.js';
import { unzipLargest, readBusiness } from './report-dart-document.js';
import { createKindDirectory } from './report-source-kind.js';

export const FACT_COLUMNS = ['fact_id', 'claim', 'value', 'unit', 'evidence_type', 'source_id', 'location', 'period', 'basis', 'limits', 'status', 'chapter'];
export const SOURCE_COLUMNS = ['source_id', 'title', 'publisher', 'kind', 'receipt', 'url', 'period', 'checked_at', 'covers'];

const BASE = 'https://opendart.fss.or.kr/api/';
const MAX = 32 * 1024 * 1024;
const TTL = 6 * 3600 * 1000;
const fail = (message, status = 502, code = 'report_source_error') => Object.assign(new Error(message), { status, code });
const NA = '자료 없음';
const FAILED = '조회 실패';
const INVESTING = ['investingCashFlow', '투자활동 현금흐름', 'CF', ['ifrs-full_CashFlowsFromUsedInInvestingActivities'], ['투자활동현금흐름', '투자활동으로 인한 현금흐름', '투자활동으로부터의 현금흐름']];
const METRICS = [
  ['revenue', '매출', 'IS', ['ifrs-full_Revenue'], ['매출액', '수익(매출액)', '매출']],
  ['operatingIncome', '영업이익', 'IS', ['dart_OperatingIncomeLoss'], ['영업이익', '영업이익(손실)']],
  ['netIncome', '순이익', 'IS', ['ifrs-full_ProfitLoss'], ['당기순이익', '당기순이익(손실)', '연결당기순이익']],
  ['operatingCashFlow', '영업활동 현금흐름', 'CF', ['ifrs-full_CashFlowsFromUsedInOperatingActivities'], ['영업활동현금흐름', '영업활동으로 인한 현금흐름', '영업활동으로부터의 현금흐름']],
  INVESTING,
  ['liabilities', '총부채', 'BS', ['ifrs-full_Liabilities'], ['부채총계']],
  ['equity', '자본총계', 'BS', ['ifrs-full_Equity'], ['자본총계']],
];
const MESSAGES = { '010': 'OpenDART 인증키가 등록되지 않았습니다.', '011': 'OpenDART 인증키를 사용할 수 없습니다.', '012': 'OpenDART 인증키의 허용 IP를 확인해 주세요.', '020': 'OpenDART 호출 한도를 초과했습니다.', '800': 'OpenDART가 점검 중입니다.' };
const round2 = n => (Math.round(n * 100) / 100).toFixed(2);
const kstYear = (now = new Date()) => Number(new Intl.DateTimeFormat('en', { timeZone: 'Asia/Seoul', year: 'numeric' }).format(now));
const ymd = date => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul' }).format(date).replaceAll('-', '');

export function createDartReportSource({ env = process.env, request = (...a) => fetch(...a), now = () => new Date(), budget = configuredRequestBudget('DART', env), kind = createKindDirectory({ request }) } = {}) {
  const cache = new Map(), pending = new Map();
  const queue = createApiRequestQueue({ gap: 400, maxConcurrent: 1, request: async (url, options) => {
    budget.reserve();
    let response, bytes;
    try {
      const signal = options.signal ? AbortSignal.any([options.signal, AbortSignal.timeout(25000)]) : AbortSignal.timeout(25000);
      response = await request(url, { ...options, redirect: 'error', signal });
      if (Number(response.headers.get('content-length')) > MAX) throw fail('응답 크기가 너무 큽니다.');
      let size = 0; const chunks = [];
      for await (const chunk of response.body) { size += chunk.length; if (size > MAX) throw fail('응답 크기가 너무 큽니다.'); chunks.push(chunk); }
      bytes = Buffer.concat(chunks);
    } catch { throw fail('공시 자료 서버에 연결하지 못했습니다.', 503); }
    let data; try { data = JSON.parse(bytes.toString('utf8')); } catch { /* binary corp list */ }
    return { ok: response.ok, status: response.status, headers: response.headers, json: async () => ({ data, bytes }) };
  } });

  async function memo(key, load, ttl = TTL) {
    const hit = cache.get(key); if (hit && now() - hit.time < ttl) return hit.data;
    if (pending.has(key)) return pending.get(key);
    if (pending.size >= 24) throw fail('리포트 자료 조회가 많습니다. 잠시 후 다시 시도해 주세요.', 429);
    const work = (async () => { const data = await load(); if (cache.size >= 64) cache.delete(cache.keys().next().value); cache.set(key, { time: now(), data }); return data; })();
    pending.set(key, work);
    try { return await work; } finally { pending.delete(key); }
  }

  async function apiKey() {
    let key = String(env.OPENDART_API_KEY || '').trim();
    if (!key && env.NODE_ENV !== 'production') { try { key = (await readFile(env.OPENDART_API_KEY_FILE, 'utf8')).trim(); } catch { /* not configured */ } }
    if (!/^[a-f\d]{40}$/i.test(key)) throw fail('OpenDART 인증키를 서버에 설정해 주세요.', 503, 'missing_opendart_key');
    return key;
  }
  // Returns the parsed JSON, the corp list XML text (binary = true) or the report body XML (binary = 'document').
  // Status 013 (no data) is returned as { none: true }.
  async function dart(path, params = {}, binary = false) {
    const url = new URL(path, BASE);
    url.search = new URLSearchParams({ ...params, crtfc_key: await apiKey() }).toString();
    const { response, payload } = await queue(url.href, { headers: { accept: 'application/json' } });
    if (!response.ok) throw fail(response.status === 429 ? '공시 자료 호출 한도를 초과했습니다.' : '공시 자료 조회에 실패했습니다.', response.status === 429 ? 429 : 503);
    const status = payload.data?.status || payload.bytes.subarray(0, 1024).toString('utf8').match(/<status>(\d+)<\/status>/)?.[1];
    if (status === '013') return { none: true };
    if (status && status !== '000') { if (status === '020') budget.cooldown(60); throw fail(MESSAGES[status] || 'OpenDART 자료 조회에 실패했습니다.', status === '020' ? 429 : 503); }
    if (binary === 'document') { try { return unzipLargest(payload.bytes); } catch (error) { throw fail(error.message, 502, 'document_unreadable'); } }
    if (binary) return unzipCorp(payload.bytes);
    if (!payload.data || typeof payload.data !== 'object') throw fail('공시 자료 응답 형식을 확인할 수 없습니다.');
    return payload.data;
  }
  // A secondary endpoint failing must not hide the rest of the report: the fact becomes "조회 실패".
  const attempt = async (path, params, binary = false) => { try { return { data: await dart(path, params, binary) }; } catch (error) { return { error: error.code || 'error' }; } };

  const corpCodes = () => memo('corp-codes', async () => {
    const xml = await dart('corpCode.xml', {}, true), map = new Map(), names = new Map();
    for (const match of xml.matchAll(/<list>([\s\S]*?)<\/list>/g)) {
      const code = match[1].match(/<corp_code>(\d{8})<\/corp_code>/)?.[1], symbol = match[1].match(/<stock_code>(\d{6})<\/stock_code>/)?.[1];
      if (code && symbol) { map.set(symbol, code); names.set(symbol, match[1].match(/<corp_name>([^<]*)<\/corp_name>/)?.[1] || symbol); }
    }
    return { map, names };
  }, 86400000);

  async function annual(corp, year) {
    for (const fs_div of ['CFS', 'OFS']) {
      const result = await dart('fnlttSinglAcntAll.json', { corp_code: corp, bsns_year: String(year), reprt_code: '11011', fs_div });
      if (result.none) continue;
      const rows = result.list;
      if (!Array.isArray(rows) || !rows.length || rows.some(r => r.corp_code !== corp || String(r.bsns_year) !== String(year) || r.reprt_code !== '11011')) throw fail('기업 또는 회계기간이 일치하지 않습니다.');
      const ids = [...new Set(rows.map(r => r.rcept_no))];
      if (ids.length !== 1 || !/^\d{14}$/.test(ids[0])) throw fail('공시 기준을 하나로 확정할 수 없습니다.');
      return { rows, year, receipt: ids[0], consolidated: fs_div === 'CFS' };
    }
    return null;
  }

  async function build(symbol) {
    const { map } = await corpCodes();
    const corp = map.get(symbol);
    if (!corp) return null;
    const profile = await dart('company.json', { corp_code: corp });
    if (profile.none || profile.stock_code !== symbol) throw fail('기업 식별자가 종목과 일치하지 않습니다.');
    const thisYear = kstYear(now());
    let report = null;
    for (const year of [thisYear - 1, thisYear - 2]) { report = await annual(corp, year); if (report) break; }
    if (!report) throw fail('이 기업의 사업보고서(연간 재무) 자료를 찾지 못했습니다.', 404, 'no_periodic_report');
    const { rows, year, receipt, consolidated } = report;
    const basis = consolidated ? '연결 · K-IFRS' : '별도 · K-IFRS';
    const period = `${year} 사업연도`;
    const today = ymd(now());
    const since = ymd(new Date(now().getTime() - 365 * 86400000));
    const [holders, dividends, audit, major, body, listing] = await Promise.all([
      attempt('hyslrSttus.json', { corp_code: corp, bsns_year: String(year), reprt_code: '11011' }),
      attempt('alotMatter.json', { corp_code: corp, bsns_year: String(year), reprt_code: '11011' }),
      attempt('accnutAdtorNmNdAdtOpinion.json', { corp_code: corp, bsns_year: String(year), reprt_code: '11011' }),
      attempt('list.json', { corp_code: corp, bgn_de: since, end_de: today, pblntf_ty: 'B', page_count: '100' }),
      // The report body, for chapter 2 (business structure): overview, products and the sales-by-segment table.
      attempt('document.xml', { rcept_no: receipt }, 'document'),
      // The exchange's listed-company list: industry, main products, listing date (public, no key).
      kind.find(symbol),
    ]);
    const business = body.data && typeof body.data === 'string' ? readBusiness(body.data) : null;

    const metric = Object.fromEntries(METRICS.map(m => { const row = selectDartAccount(rows, m); const valid = row && ['KRW', '원'].includes(row.currency); return [m[0], valid ? row : null]; }));
    const amount = (key, field = 'thstrm_amount') => (metric[key] ? parseAmount(metric[key][field]) : null);
    const facts = [];
    const add = (id, claim, value, unit, type, source, location, per, basisText, limits, status, chapter) => facts.push({ fact_id: id, claim, value: String(value), unit, evidence_type: type, source_id: source, location, period: per, basis: basisText, limits, status, chapter: String(chapter) });
    const money = (id, claim, key, location, chapter) => { const v = amount(key); if (v === null) missing.push({ id, claim, failed: false }); else add(id, claim, v, '원', '문서 기재', 'S02', location, period, basis, '', '검증', chapter); };
    // What the filings do not give is left out of the ledger (no placeholder fact, no "자료 없음"): the report is made from what exists.
    // `missing` only records it for the log; a failed lookup (not an empty answer) makes the result partial, so it is not cached.
    const missing = [];
    const unavailable = (id, claim, unit, source, location, limits, chapter, text = NA) => { missing.push({ id, claim, failed: text === FAILED }); };

    money('F001', '사업연도 매출', 'revenue', '손익계산서', 1);
    money('F002', '사업연도 영업이익', 'operatingIncome', '손익계산서', 1);
    money('F003', '사업연도 순이익', 'netIncome', '손익계산서', 1);

    // Chapter 2 comes from the report body. Shares are only written when the report's sales table gives (or fully allows) them.
    const segments = (business?.segments || []).filter(s => s.share !== null).slice(0, 5);
    const segmentIds = ['F004', 'F006', 'F007', 'F008', 'F009'];
    if (segments.length) segments.forEach((s, i) => add(segmentIds[i], `부문별 매출 비중 · ${s.name}`, s.share, '%', s.computed ? '해석' : '문서 기재', 'S01', 'II. 사업의 내용 · 매출 현황 (부문별)', period, basis,
      `${s.name} 매출 ${s.amount.toLocaleString('en-US')} ${s.unit}${s.products ? ' · 주요 제품: ' + s.products : ''}${s.computed ? ' · 표에 비중이 없어 계산: 부문 매출 ÷ 합계 × 100' : ''}`, '검증', 2));
    else unavailable('F004', '주요 부문 매출 비중', '%', 'S01', 'II. 사업의 내용 · 부문별 매출', body.error ? '사업보고서 원문을 불러오지 못했습니다. 다시 조회해 주세요.' : '이 보고서의 매출 표에서 부문별 비중을 읽지 못했습니다. 아래 사업 설명 발췌와 공시 원문에서 확인하세요.', 2, body.error ? FAILED : NA);
    if (business?.products) add('F005', '주요 제품·서비스 (사업보고서 발췌)', business.products, '', '문서 기재', 'S01', 'II. 사업의 내용 · 2. 주요 제품 및 서비스', period, basis, '원문 앞부분을 그대로 발췌했습니다. 전체는 공시 원문을 확인하세요.', '검증', 2);
    else unavailable('F005', '주요 제품·서비스', '', 'S01', 'II. 사업의 내용 · 2. 주요 제품 및 서비스', body.error ? '사업보고서 원문을 불러오지 못했습니다. 다시 조회해 주세요.' : '이 보고서에서 제품 설명 부분을 찾지 못했습니다. 공시 원문에서 확인하세요.', 2, body.error ? FAILED : NA);
    if (business?.overview) add('F032', '사업의 개요 (사업보고서 발췌)', business.overview, '', '문서 기재', 'S01', 'II. 사업의 내용 · 1. 사업의 개요', period, basis, '원문 앞부분을 그대로 발췌했습니다. 전체는 공시 원문을 확인하세요.', '검증', 2);

    const revenue = amount('revenue'), revenuePrev = amount('revenue', 'frmtrm_amount'), income = amount('operatingIncome');
    if (revenue !== null && revenuePrev !== null && revenuePrev > 0) add('F010', '전년 대비 매출 변화율', round2((revenue / revenuePrev - 1) * 100), '%', '해석', 'S02', '손익계산서 (당기·전기 비교 계산)', period, basis, '계산: (당기 매출 ÷ 전기 매출 − 1) × 100', '검증', 3);
    else unavailable('F010', '전년 대비 매출 변화율', '%', 'S02', '손익계산서 (당기·전기 비교 계산)', '당기 또는 전기 매출을 확정하지 못해 계산하지 않았습니다.', 3);
    const series = metric.operatingIncome ? ['bfefrmtrm_amount', 'frmtrm_amount', 'thstrm_amount'].map(f => parseAmount(metric.operatingIncome[f])) : [];
    const known = series.filter(v => v !== null);
    if (series.length === 3 && known.length >= 2 && series.every((v, i) => v !== null || i === 0)) add('F011', '최근 3개년 영업이익 추이', series.filter(v => v !== null).join(', '), '원', '문서 기재', 'S02', '손익계산서 (당기·전기·전전기)', period, basis, '왼쪽이 오래된 해입니다. OpenDART 연간 재무제표가 주는 3개 사업연도입니다.', '검증', 3);
    else unavailable('F011', '최근 3개년 영업이익 추이', '원', 'S02', '손익계산서 (당기·전기·전전기)', '3개 사업연도의 영업이익을 확정하지 못했습니다.', 3);
    if (revenue !== null && revenue > 0 && income !== null) add('F015', '영업이익률', round2(income / revenue * 100), '%', '해석', 'S02', '손익계산서 (영업이익 ÷ 매출)', period, basis, '계산: 영업이익 ÷ 매출 × 100', '검증', 3);
    else unavailable('F015', '영업이익률', '%', 'S02', '손익계산서 (영업이익 ÷ 매출)', '매출 또는 영업이익을 확정하지 못해 계산하지 않았습니다.', 3);

    const liabilities = amount('liabilities'), equity = amount('equity');
    if (liabilities !== null && equity !== null && equity > 0) add('F016', '부채비율', round2(liabilities / equity * 100), '%', '해석', 'S02', '재무상태표 (총부채 ÷ 자본총계)', period, basis, '계산: 총부채 ÷ 자본총계 × 100', '검증', 4);
    else unavailable('F016', '부채비율', '%', 'S02', '재무상태표 (총부채 ÷ 자본총계)', '총부채 또는 자본총계를 확정하지 못했거나 자본이 0 이하여서 계산하지 않았습니다.', 4);
    money('F017', '영업활동 현금흐름', 'operatingCashFlow', '현금흐름표', 4);
    money('F018', '투자활동 현금흐름', 'investingCashFlow', '현금흐름표', 4);

    // Dividends: total cash dividend (백만원) from the annual report's dividend table.
    const divRow = dividends.data?.list?.find(r => /현금배당금총액/.test(String(r.se || '').replace(/\s/g, '')) && r.thstrm !== undefined);
    if (dividends.error) unavailable('F020', '현금배당금 총액', '백만원', 'S01', '배당에 관한 사항', '배당 자료 조회에 실패했습니다. 다시 조회해 주세요.', 5, FAILED);
    else if (!divRow) unavailable('F020', '현금배당금 총액', '백만원', 'S01', '배당에 관한 사항', '배당 표를 찾지 못했습니다. 공시 원문에서 확인하세요.', 5);
    else { const v = parseAmount(divRow.thstrm); add('F020', '현금배당금 총액', v === null ? (String(divRow.thstrm).trim() === '-' ? '0' : NA) : v, '백만원', '문서 기재', 'S01', '배당에 관한 사항', period, basis, v === null && String(divRow.thstrm).trim() !== '-' ? '배당 표의 값을 숫자로 읽지 못했습니다.' : '배당이 없으면 0으로 표시합니다.', v === null && String(divRow.thstrm).trim() !== '-' ? '확인 필요' : '검증', 5); }
    // The filing lists the largest shareholder as "최대주주 본인", "본인" or "본인 및 특별관계자", and a "계" row for the
    // largest shareholder plus related parties. Both are written so a 0% "본인" row is never shown alone.
    const rowsH = (holders.data?.list || []).filter(r => /보통/.test(r.stock_knd || ''));
    const holder = rowsH.find(r => /본인/.test(r.relate || '') && !/특수/.test(r.relate || ''));
    const holderRate = holder ? Number(String(holder.trmend_posesn_stock_qota_rt).replaceAll(',', '')) : NaN;
    const sumRow = rowsH.find(r => String(r.nm || '').trim() === '계');
    const sumRate = sumRow ? Number(String(sumRow.trmend_posesn_stock_qota_rt).replaceAll(',', '')) : NaN;
    const holderLoc = '최대주주 및 특수관계인의 주식소유 현황 (기말 보통주)';
    if (holders.error) unavailable('F022', '최대주주 본인 지분율', '%', 'S03', holderLoc, '지분 자료 조회에 실패했습니다. 다시 조회해 주세요.', 5, FAILED);
    else if (!Number.isFinite(holderRate)) unavailable('F022', '최대주주 본인 지분율', '%', 'S03', holderLoc, '최대주주 본인의 지분율을 찾지 못했습니다. 공시 원문에서 확인하세요.', 5);
    else add('F022', '최대주주 본인 지분율', round2(holderRate), '%', '문서 기재', 'S03', holderLoc, period, '기말 기준', '공시상 관계: ' + holder.relate + '. 특수관계인은 포함하지 않습니다.', '검증', 5);
    if (!holders.error && Number.isFinite(sumRate)) add('F023', '최대주주 및 특수관계인 합계 지분율', round2(sumRate), '%', '문서 기재', 'S03', holderLoc, period, '기말 기준', '공시의 "계" 줄(보통주)입니다.', '검증', 5);

    const total = Number(major.data?.total_count ?? major.data?.list?.length ?? 0);
    if (major.error) unavailable('F025', '최근 12개월 주요사항보고서 건수', '건', 'S04', '공시 목록 (주요사항보고)', '공시 목록 조회에 실패했습니다. 다시 조회해 주세요.', 6, FAILED);
    else add('F025', '최근 12개월 주요사항보고서 건수', major.data?.none ? 0 : total, '건', '문서 기재', 'S04', '공시 목록 (주요사항보고)', `${since.slice(0, 4)}.${since.slice(4, 6)}.${since.slice(6)} ~ ${today.slice(0, 4)}.${today.slice(4, 6)}.${today.slice(6)}`, '조회일 기준', '정정·첨부 공시가 별도 건수로 들어 있을 수 있습니다.', '검증', 6);

    const opinion = audit.data?.list?.map(r => String(r.adt_opinion || '').trim()).find(v => v && v !== '-');
    if (audit.error) unavailable('F030', '감사의견', '', 'S01', '감사인의 감사의견', '감사의견 조회에 실패했습니다. 다시 조회해 주세요.', 7, FAILED);
    else if (!opinion) unavailable('F030', '감사의견', '', 'S01', '감사인의 감사의견', '감사의견을 찾지 못했습니다. 공시 원문에서 확인하세요.', 7);
    else add('F030', '감사의견', opinion, '', '문서 기재', 'S01', '감사인의 감사의견', period, basis, '', '검증', 7);
    const facility = major.error ? null : (major.data?.list || []).filter(r => /신규시설투자/.test(r.report_nm || '')).length;
    if (facility === null) unavailable('F031', '최근 12개월 신규시설투자 공시 건수', '건', 'S04', '공시 목록 (주요사항보고)', '공시 목록 조회에 실패했습니다. 다시 조회해 주세요.', 7, FAILED);
    else add('F031', '최근 12개월 신규시설투자 공시 건수', facility, '건', '문서 기재', 'S04', '공시 목록 (주요사항보고)', since + '~' + today, '조회일 기준', Number(major.data?.total_count) > 100 ? '공시가 100건을 넘어 처음 100건만 세었습니다.' : '투자 금액이 아니라 공시 제목에 신규시설투자가 들어간 건수입니다.', '검증', 7);

    const financial = /^(64|65|66)/.test(String(profile.induty_code || ''));
    const checkedAt = `${today.slice(0, 4)}-${today.slice(4, 6)}-${today.slice(6)}`;
    const dartUrl = `https://dart.fss.or.kr/dsaf001/main.do?rcpNo=${receipt}`;
    const sources = [
      { source_id: 'S01', title: `사업보고서 (${year} 사업연도)`, publisher: '금융감독원 전자공시', kind: '정기보고서', receipt, url: dartUrl, period, checked_at: checkedAt, covers: '사업의 내용(개요·제품·부문별 매출), 배당, 감사의견' },
      { source_id: 'S02', title: `${consolidated ? '연결' : '별도'}재무제표 (사업보고서 첨부)`, publisher: '금융감독원 전자공시', kind: '재무제표', receipt, url: dartUrl, period, checked_at: checkedAt, covers: '재무상태표, 손익계산서, 현금흐름표' },
      { source_id: 'S03', title: '최대주주 및 특수관계인의 주식소유 현황 (사업보고서)', publisher: '금융감독원 전자공시', kind: '지분 공시', receipt, url: dartUrl, period, checked_at: checkedAt, covers: '최대주주 지분율' },
      { source_id: 'S04', title: '주요사항보고서 목록', publisher: '금융감독원 전자공시', kind: '주요사항', receipt: '(목록 조회)', url: 'https://dart.fss.or.kr/', period: `${since} ~ ${today}`, checked_at: checkedAt, covers: '최근 12개월 주요사항보고 건수' },
    ];
    // Exchange listing facts (basic business information for every listed company, even when the report body cannot be read).
    if (listing?.sector) add('F033', '업종 (한국거래소 분류)', listing.sector, '', '제3자', 'S05', 'KIND 상장법인 목록 · 업종', listing.asOf ? `${listing.asOf} 기준` : '조회일 기준', '', '거래소가 분류한 업종입니다.', '검증', 2);
    if (listing?.products) add('F034', '주요 제품 (한국거래소 상장법인 정보)', listing.products, '', '제3자', 'S05', 'KIND 상장법인 목록 · 주요제품', listing.asOf ? `${listing.asOf} 기준` : '조회일 기준', '', '거래소에 등록된 주요 제품입니다. 사업보고서의 설명과 다를 수 있습니다.', '검증', 2);
    if (listing?.listedAt) add('F035', '상장일', listing.listedAt, '', '제3자', 'S05', 'KIND 상장법인 목록 · 상장일', listing.asOf ? `${listing.asOf} 기준` : '조회일 기준', '', '', '검증', 1);
    facts.sort((a, b) => a.fact_id.localeCompare(b.fact_id));
    if (facts.some(f => f.source_id === 'S05')) sources.push({ source_id: 'S05', title: '한국거래소 상장법인 목록 (KIND)', publisher: '한국거래소', kind: '거래소 공시', receipt: '(목록 조회)', url: 'https://kind.krx.co.kr/corpgeneral/corpList.do?method=loadInitPage', period: listing?.asOf ? `${listing.asOf} 기준` : '조회일 기준', checked_at: listing?.asOf || checkedAt, covers: '업종, 주요 제품, 상장일' });
    const problems = validateLedger(facts, sources);
    if (problems.length) throw fail('근거 장부 형식 검사에 실패했습니다: ' + problems[0], 500, 'ledger_invalid');
    const company = { id: symbol, name: profile.corp_name, symbol, market: profile.corp_cls === 'Y' ? 'KOSPI' : profile.corp_cls === 'K' ? 'KOSDAQ' : String(profile.corp_cls || ''), sector: listing?.sector || `업종코드 ${profile.induty_code || '—'}`, kind: 'normal',
      flags: { financial, listedUnderOneYear: false, noPeriodicReport: false }, receipt, basisReport: `${year} 사업보고서` };
    return { company, sources, facts, sourcesCsv: toCsv(sources, SOURCE_COLUMNS), factsCsv: toCsv(facts, FACT_COLUMNS), drafts: {}, missing, partial: missing.some(m => m.failed) };
  }

  return {
    // Ledger of one listed company (null when the symbol is not a listed company in OpenDART's corp list).
    company: async symbol => {
      if (!/^\d{6}$/.test(String(symbol))) return null;
      const key = 'ledger:' + symbol, result = await memo(key, () => build(String(symbol)));
      if (result?.partial) cache.delete(key);   // a lookup failed: try again next time instead of keeping the gap for hours
      return result;
    },
    // Name for a symbol from the corp list (used to show the company before the ledger is built).
    name: async symbol => (await corpCodes()).names.get(symbol) || null,
    // Search by name or code in OpenDART's listed-company list. The production server replaces this with its market search (KOSPI/KOSDAQ).
    search: async (query = '') => {
      const needle = String(query).trim().toLowerCase(), out = [];
      for (const [symbol, name] of (await corpCodes()).names) {
        if (needle && !symbol.includes(needle) && !name.toLowerCase().includes(needle)) continue;
        out.push({ symbol, name, market: '', sector: '', flags: { financial: false, listedUnderOneYear: false, noPeriodicReport: false }, available: true });
        if (out.length >= 20) break;
      }
      return out;
    },
  };
}
