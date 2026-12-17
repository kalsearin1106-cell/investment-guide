// Company report routes. Access: operator only until member access is opened
// (report-access.js). Data comes from `source` (real filings: report-source-dart.js) or, only on
// the local example server, from `example`. With neither, every data route answers "준비 중".
import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { reportAccess, memberAccessOpen } from './report-access.js';
import { CHAPTERS, STAGES, ledgerSummary, reviewItems, parseCsv } from './report-ledger.js';
import { DEFAULT_REPORT_ROOT, saveReport, findExisting, listReports, readReportFile } from './report-store.js';
import { requestOrigin } from './deployment-config.js';
import { ADAPTERS, ADAPTER_ORIGINS, looksLikeApiKey } from './report-adapters.js';
import { checkChapter } from './report-number-check.js';
import { createUsageStore, usageSettings, usageView, startCheck, monthOf } from './report-usage.js';

const safeDecode = text => { try { return decodeURIComponent(text); } catch { return text; } };
const KEY_REFUSED ='API 키처럼 보이는 값은 서버로 보내지 않습니다. 키는 이 브라우저에서만 쓰입니다.';

const PAGE = fileURLToPath(new URL('./company-report.html', import.meta.url));
const NOT_READY = '기업 리포트 자료 연결을 준비 중입니다.';
const MARKETS = new Set(['ALL', 'KOSPI', 'KOSDAQ']);
const PURPOSES = { overview: '기업 이해용 개요' };
const LENGTHS = new Set(['8-12', '4-6']);
export const SKILL_LABEL = 'skill v3.0.0 상장사 모드';
const fail = (status, message) => Object.assign(new Error(message), { status });

// Connect-src is limited to this origin plus available AI service origins (added with the adapters).
export function reportCsp(connect = []) {
  return ["default-src 'self'", `connect-src 'self'${connect.length ? ' ' + connect.join(' ') : ''}`, "img-src 'self' data: blob:", "font-src 'self'", "style-src 'self'", "script-src 'self'", "object-src 'none'", "base-uri 'none'", "frame-ancestors 'none'", "form-action 'self'"].join('; ');
}

function companyView(example) {
  const { company, facts } = example;
  return { symbol: company.symbol, name: company.name, market: company.market, sector: company.sector, flags: company.flags,
    receipt: company.receipt, basisReport: company.basisReport, ledger: ledgerSummary(facts), sourceCount: example.sources.length };
}

const pdfName = (company, purpose, now = new Date()) => `${now.toISOString().slice(0, 10)}_${company.name.replace(/[\\/:*?"<>|\s]+/g, '')}_${PURPOSES[purpose].replace(/\s+/g, '')}.pdf`;

async function body(req) {
  let raw = '';
  for await (const chunk of req) { raw += chunk; if (raw.length > 16384) throw fail(413, '요청이 너무 큽니다.'); }
  // The value is refused without being stored, logged or echoed back.
  if (looksLikeApiKey(raw)) throw Object.assign(fail(400, KEY_REFUSED), { code: 'key_refused' });
  try { return JSON.parse(raw || '{}'); } catch { throw fail(400, '요청 형식이 올바르지 않습니다.'); }
}

// connectOrigins: AI service hosts the page may call directly (my own API). The example
// server passes [] so the browser cannot reach a real service even by mistake.
// usage / now: run counting store and clock (tests and the example server pass their own).
export function createCompanyReportHandler({ sessionFor, adminFor, env = process.env, example = null, source = null, root = DEFAULT_REPORT_ROOT, readPage = () => readFile(PAGE), connectOrigins = ADAPTER_ORIGINS,
  usage = createUsageStore(), now = () => new Date() }) {
  const jobs = new Map();
  // Ledger provider: the example server's fixtures, else the real source. Searching is the source's own `search` when it has one.
  const data = example || source;
  async function usageFor(who) {
    const month = monthOf(now());
    return usageView({ runs: (await usage.read(month)).runs, userId: who.user.id, role: who.role, settings: usageSettings(env), month });
  }

  async function access(req) {
    const session = sessionFor(req);
    const user = session?.user ? { ...session.user, isAdmin: (await adminFor(session.user)) === true } : null;
    return { session, user, ...reportAccess(user, env) };
  }
  // Same rules as the account API: same origin, CSRF token from the session, JSON body.
  function checkWrite(req, url, session) {
    if (req.headers.origin !== requestOrigin(url) || !session?.csrf || req.headers['x-csrf-token'] !== session.csrf || !req.headers['content-type']?.startsWith('application/json')) throw fail(403, '허용되지 않은 요청입니다. 화면을 새로고침해 주세요.');
  }
  function jobView(entry) {
    const { job, ex } = entry, status = job.status;
    const view = { id: entry.id, symbol: ex.company.symbol, name: ex.company.name, stage: job.stage, status, progress: job.progress, stages: STAGES,
      review: entry.params.review, chapters: Object.fromEntries(Object.entries(job.chapters).map(([n, c]) => [n, { title: c.title, status: c.status, flags: c.flags.length, issues: c.flags, error: c.error || null }])),
      saved: entry.saved, error: entry.error };
    if (status === 'waiting:confirm1') {
      const titles = Object.fromEntries(ex.sources.map(s => [s.source_id, s.title]));
      view.reviewItems = reviewItems(ex.facts).map(f => ({ ...f, sourceTitle: titles[f.source_id] || f.source_id }));
      view.summary = ledgerSummary(ex.facts);
    }
    if (['waiting:confirm2', 'partial', 'complete'].includes(status)) { view.markdown = job.markdown; view.facts = ex.facts; }
    return view;
  }
  async function save(entry) {
    const { job, ex, params, user } = entry, company = ex.company;
    const pdf = pdfName(company, params.purpose);
    const chapters = Object.fromEntries(Object.entries(job.chapters).map(([n, c]) => [n, { title: c.title, status: c.status, flags: c.flags.length, issues: c.flags }]));
    const saved = await saveReport(root, { symbol: company.symbol, receipt: company.receipt, files: {
      'report.md': job.markdown, 'sources/source-register.csv': ex.sourcesCsv, 'sources/fact-ledger.csv': ex.factsCsv, ['output/pdf/' + pdf]: job.pdf,
    }, meta: { name: company.name, market: company.market, basisReport: company.basisReport, purpose: params.purpose, purposeLabel: PURPOSES[params.purpose], length: params.length,
      review: params.review, include: params.include, skill: SKILL_LABEL, method: 'site', service: job.service, model: job.model, owner: user.id, pdf, chapters, ledger: ledgerSummary(ex.facts),
      flags: company.flags } });
    // Counted only once the report is saved; failed or cancelled runs are free.
    const at = now();
    await usage.add(monthOf(at), { owner: user.id, at: at.toISOString(), cost: usageSettings(env).runCost || 0, symbol: company.symbol, version: saved.version });
    entry.saved = saved;
    return entry.saved;
  }
  const track = entry => promise => promise.then(async j => { if (j.status === 'complete' && !entry.saved && !j.cancelled) await save(entry); }).catch(error => { entry.error = '리포트를 만들지 못했어요. 다시 시도해 주세요.'; console.error('[company-report] job failed', error?.code || ''); });
  const ownJob = (who, id) => { const e = jobs.get(id); if (!e || (e.user.id !== who.user.id && who.role !== 'admin')) throw fail(404, '진행 중인 리포트를 찾을 수 없습니다.'); return e; };
  const readable = (who, meta) => meta && (meta.owner === who.user.id || who.role === 'admin' || meta.method === 'site');

  return async function handleCompanyReport(req, res, url, json) {
    const page = ['/company-report', '/company-report/'].includes(url.pathname);
    if (!page && !url.pathname.startsWith('/api/company-report/')) return false;
    try {
      if (looksLikeApiKey(url.search) || looksLikeApiKey(safeDecode(url.search))) throw Object.assign(fail(400, KEY_REFUSED), { code: 'key_refused' });
      const who = await access(req);
      if (page) {
        if (req.method !== 'GET') throw fail(405, '조회만 가능합니다.');
        if (!who.user) { res.writeHead(302, { Location: '/login.html?next=%2Fcompany-report', 'Cache-Control': 'no-store' }); res.end(); return true; }
        if (!who.allowed) throw fail(403, who.reason);
        res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'content-security-policy': reportCsp(connectOrigins), 'referrer-policy': 'no-referrer' });
        res.end(await readPage()); return true;
      }
      if (!who.user) throw fail(401, '로그인이 필요합니다.');
      if (!who.allowed) throw fail(403, who.reason);
      const path = url.pathname.slice('/api/company-report/'.length), get = req.method === 'GET', post = req.method === 'POST';
      if (!get && !post) throw fail(405, '지원하지 않는 요청입니다.');
      if (post) checkWrite(req, url, who.session);
      if (get && path === 'config') {
        json(res, 200, { role: who.role, ready: !!data, notReady: data ? null : NOT_READY, siteMode: !!example?.createJob, badge: example?.badge || null, csrf: who.session?.csrf || null,
          memberAccessOpen: memberAccessOpen(env), usage: await usageFor(who), chapters: CHAPTERS, stages: STAGES, skill: SKILL_LABEL, languages: ['ko'], purposes: PURPOSES,
          // My own API: services the page may call, limited to the hosts the CSP allows.
          own: { services: Object.values(ADAPTERS).filter(a => connectOrigins.includes(a.origin) || example?.aiTransport).map(a => ({ id: a.id, label: a.label, keyHint: a.keyHint })), exampleTransport: example?.aiTransport || null } });
        return true;
      }
      if (get && path === 'library') {
        const all = url.searchParams.get('all') === '1' && who.role === 'admin';
        json(res, 200, { reports: (await listReports(root)).filter(m => all || m.owner === who.user.id) });
        return true;
      }
      if (get && (path === 'report' || path === 'file')) {
        const symbol = String(url.searchParams.get('symbol') || ''), receipt = String(url.searchParams.get('receipt') || ''), version = Number(url.searchParams.get('version'));
        const meta = JSON.parse(await readReportFile(root, { symbol, receipt, version, path: 'meta.json' }).catch(() => { throw fail(404, '리포트를 찾을 수 없습니다.'); }));
        if (!readable(who, meta)) throw fail(404, '리포트를 찾을 수 없습니다.');
        if (path === 'report') {
          const read = p => readReportFile(root, { symbol, receipt, version, path: p }).then(String);
          json(res, 200, { meta, markdown: await read('report.md'), facts: parseCsv(await read('sources/fact-ledger.csv')), sources: parseCsv(await read('sources/source-register.csv')) });
          return true;
        }
        const kinds = { pdf: ['output/pdf/' + meta.pdf, 'application/pdf', meta.pdf], md: ['report.md', 'text/markdown; charset=utf-8', 'report.md'], facts: ['sources/fact-ledger.csv', 'text/csv; charset=utf-8', 'fact-ledger.csv'], sources: ['sources/source-register.csv', 'text/csv; charset=utf-8', 'source-register.csv'] };
        const kind = kinds[url.searchParams.get('kind')]; if (!kind) throw fail(400, '내려받을 파일 종류를 확인해 주세요.');
        res.writeHead(200, { 'content-type': kind[1], 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'content-disposition': `attachment; filename*=UTF-8''${encodeURIComponent(kind[2])}` });
        res.end(await readReportFile(root, { symbol, receipt, version, path: kind[0] })); return true;
      }
      if (!data) throw Object.assign(fail(503, NOT_READY), { code: 'not_ready' });
      if (get && path === 'search') {
        const q = String(url.searchParams.get('q') || '').trim().toLowerCase().slice(0, 40);
        const market = String(url.searchParams.get('market') || 'ALL').toUpperCase();
        if (!MARKETS.has(market)) throw fail(400, '시장 구분을 확인해 주세요.');
        const stocks = data.search ? await data.search(q, market) : (await data.stocks()).filter(s => (market === 'ALL' || s.market === market) && (!q || s.name.toLowerCase().includes(q) || s.symbol.toLowerCase().includes(q)));
        json(res, 200, { stocks: stocks.slice(0, 20) }); return true;
      }
      if (get && path === 'company') {
        const loaded = await data.company(String(url.searchParams.get('symbol') || ''));
        if (!loaded) throw fail(404, '이 종목은 아직 리포트 자료가 없습니다.');
        const existing = await findExisting(root, loaded.company.symbol, loaded.company.receipt);
        json(res, 200, { ...companyView(loaded), existing: existing ? { version: existing.version, savedAt: existing.meta.savedAt, receipt: loaded.company.receipt } : null }); return true;
      }
      // My own API: the browser writes the report itself from this ledger. Nothing is recorded here.
      if (get && path === 'ledger') {
        const loaded = await data.company(String(url.searchParams.get('symbol') || ''));
        if (!loaded) throw fail(404, '이 종목은 아직 리포트 자료가 없습니다.');
        json(res, 200, { company: companyView(loaded), facts: loaded.facts, sources: loaded.sources, factsCsv: loaded.factsCsv, sourcesCsv: loaded.sourcesCsv }); return true;
      }
      if (post && path === 'jobs') {
        const input = await body(req); // key-shaped values are refused here, before anything else
        if (!example?.createJob) throw Object.assign(fail(501, '사이트 제공 방식은 아직 준비 중이에요. 내 API 연결 방식을 사용해 주세요.'), { code: 'site_mode_unavailable' });
        const ex = await example.company(String(input.symbol || ''));
        if (!ex) throw fail(404, '이 종목은 아직 리포트 자료가 없습니다.');
        const include = [...new Set((input.include || []).map(Number))].filter(n => Number.isInteger(n) && n >= 1 && n <= CHAPTERS.length).sort((a, b) => a - b);
        if (!include.length) throw fail(400, '포함할 장을 하나 이상 골라 주세요.');
        const review = input.review === 'direct' ? 'direct' : 'staged', purpose = PURPOSES[input.purpose] ? input.purpose : 'overview', length = LENGTHS.has(input.length) ? input.length : '8-12';
        // One running job per person; a finished, failed or partial job does not block a new one.
        const active = [...jobs.values()].find(e => e.user.id === who.user.id && /^(running|waiting:)/.test(e.job.status) && !e.error);
        // The page resumes the active job (e.g. after the tab was closed at a confirmation step).
        if (active) throw Object.assign(fail(409, '이미 만들고 있는 리포트가 있어요. 이어서 진행하거나 취소해 주세요.'), { code: 'job_active', jobId: active.id });
        const allowed = startCheck(await usageFor(who), who.role);
        if (!allowed.ok) throw Object.assign(fail(429, allowed.message), { code: allowed.code });
        const entry = { id: randomUUID(), user: who.user, ex, params: { include, review, purpose, length }, saved: null, error: null };
        entry.job = example.createJob({ example: ex, include, review, check: checkChapter, failChapters: (input.failChapters || []).map(Number).filter(n => include.includes(n)) });
        jobs.set(entry.id, entry);
        track(entry)(entry.job.run());
        json(res, 202, jobView(entry)); return true;
      }
      const m = path.match(/^jobs\/([0-9a-f-]{36})(?:\/(approve|regenerate|cancel))?$/);
      if (m) {
        const entry = ownJob(who, m[1]);
        if (get && !m[2]) { json(res, 200, jobView(entry)); return true; }
        if (post && m[2] === 'approve') {
          if (!String(entry.job.status).startsWith('waiting:')) throw fail(409, '지금은 확인할 단계가 아닙니다.');
          entry.job.approve(); json(res, 200, jobView(entry)); return true;
        }
        if (post && m[2] === 'regenerate') {
          const n = Number((await body(req)).chapter);
          if (entry.job.status !== 'partial' || entry.job.chapters[n]?.status !== 'failed') throw fail(409, '다시 만들 장이 없습니다.');
          track(entry)(entry.job.regenerate(n)); json(res, 202, jobView(entry)); return true;
        }
        if (post && m[2] === 'cancel') {
          // Stops tracking the job; nothing was saved unless it had already completed.
          if (entry.job.status === 'complete') throw fail(409, '이미 보관함에 저장된 리포트입니다.');
          entry.job.cancelled = true; jobs.delete(entry.id); json(res, 200, { cancelled: true }); return true;
        }
      }
      throw fail(404, '요청한 경로를 찾을 수 없습니다.');
    } catch (error) {
      if (error.status === 405) res.setHeader('Allow', 'GET, POST');
      json(res, error.status || 500, { error: { code: error.code, jobId: error.jobId, message: error.status ? error.message : '기업 리포트 요청을 처리하지 못했어요.' } });
      if (!error.status) console.error('[company-report]', error?.code || 'error');
      return true;
    }
  };
}
