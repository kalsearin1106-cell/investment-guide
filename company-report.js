// Company report — step-by-step start screen (01 company → 02 connection → 03 settings → 04 cost),
// generation progress (checks 1 and 2) and the library/document view.
// Operator only for now; the server decides access. No example values live in this file.
import { applyFigureSizes } from './report-figures.js';
import { renderMarkdown, factPanel, libraryList, tocList, reportSide, ownSide, setDocLanguage, issueList, issuesOf } from './company-report-doc.js';
import { checkKey, listModels, fetchTransport } from './report-adapters.js';
import { createKeyStore } from './report-key-store.js';
import { createOwnJob } from './report-own-generator.js';
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const RECENT_KEY = 'company-report-recent';

const EN = {
  mypage: 'My page', crumbs: 'Analysis › Company report › New', title: 'New company report', titleNote: 'Search for a company, or start from a stock screen',
  lead: 'A report that organises filings and financial statements into an evidence ledger and cites it. It contains no investment opinion or price target.',
  library: 'My library', basis: 'Data basis', basisReport: 'Filing', fetchedAt: 'Fetched',
  s1: 'Choose a company', search: 'Company search', all: 'Unified search · Korea', s2: 'Choose a connection', siteMode: 'Use the site-provided API', ownMode: 'Connect my own API',
  site1: 'Results are saved to my library', site2: 'Opens an existing report on the same filing (no quota used)', site3: 'Generated on the server with the operator key; resumes after restarts',
  ownNote: 'Choose Claude, GPT or Gemini · billed to your own account', own1: 'Your key is not stored or sent to our server', own2: 'Results are not stored · download only', own3: 'Generated in this browser · stops if you close the tab',
  secTitle: 'Your API key is not stored', sec1: 'The key stays only in this tab\'s memory and is erased when you close or reload the tab, or after 30 minutes without use. It is never sent to the Finance Supporter server; it goes directly to the AI service you choose (Anthropic, OpenAI, Google, etc.) and the operator cannot see it.',
  sec2: 'Charges go to the key owner\'s AI service account. On a shared computer, press "Erase now" after use. Decline the browser\'s offer to save the key. If you think the key was exposed, revoke it in the AI service console right away.',
  service: 'AI service', model: 'Model', modelAfter: '[Model list · shown after key check]', ownPending: 'Connecting your own API is being prepared. It opens after each service\'s connection method is confirmed.',
  next: 'Next', s3: 'Report settings', purpose: 'Purpose', purposeOverview: 'Company overview', length: 'Length', review: 'Review', staged: 'Staged review (stops at checks 1 and 2)', direct: 'Draft directly',
  language: 'Language', englishLater: 'English (in preparation)', chapters: 'Chapters to include · order is fixed', s4: 'Check the cost, then start',
  estimate: 'Estimated cost (chapters + full check)', cap: 'Spending cap for this run (stops if exceeded)', left: 'Runs left this month', easy: 'In plain words', cancel: 'Cancel', start: 'Start the report →',
  existing: 'Existing reports', existingNone: 'After you choose a company, we show whether a report on the same filing already exists.', compare: 'Compare the two options',
  siteShort: 'Site-provided', ownShort: 'My API', cmpCost: 'Cost', cmpOwnCost: 'Billed to you', cmpKey: 'Key', cmpSiteKey: 'Operator key', cmpOwnKey: 'Tab memory only',
  cmpResult: 'Result', cmpSiteResult: 'Saved to library', cmpOwnResult: 'Download only', cmpRun: 'Runs on', cmpSiteRun: 'Server', cmpOwnRun: 'This browser',
  crumbsLib: 'Analysis › Company report › My library', newReport: 'New report', toc: 'Contents', evidence: 'Evidence', cancelJob: 'Cancel this run', apiKey: 'API key', checkKey: 'Check key', clearKey: 'Erase now', cmpSiteCost: 'Free · 2 a month',
};
const T = {
  ko: { placeholder: '기업명 또는 종목코드', searching: '찾는 중…', none: '찾은 기업이 없어요.', recent: '최근 본 종목', choose: '선택', ok: '정기보고서 있음', financial: '금융업 · 3·4장 자동 계산 일부 제외', young: '상장 1년 미만 · 5개년 비교 불가', noReport: '정기보고서 없음', unavailable: '리포트 자료 없음',
    ready: '리포트 만들 수 있음', partial: '리포트 만들 수 있음 · 일부 제외', ledger: n => `근거 장부: 검증 ${n['검증']} · 확인 필요 ${n['확인 필요']} · 충돌 ${n['충돌']} · 제외 ${n['제외']}`, adminQuota: '운영자 · 횟수 제한 없음',
    memberQuota: '이번 달 남은 횟수 [N] / 2', roleAdmin: '운영자 · 진행 · 단계형', roleMember: '로그인 회원 · 진행 · 단계형', excluded: '일부 제외', costSite: '사이트 제공 · 운영 비용', costOwn: '내 API · 본인 계정 청구',
    easySite: '사이트 제공 방식은 결과를 내 보관함에 저장해요. 같은 공시로 만든 리포트가 있으면 새로 만들지 않고 바로 열어요.', easyOwn: '이 방식은 결과를 저장하지 않아요. 다 만들어지면 미리보기에서 PDF·Markdown·장부를 내려받아 주세요. 탭을 닫으면 만들던 리포트도 사라집니다.',
    needCompany: '먼저 기업을 골라 주세요.', needChapter: '포함할 장을 하나 이상 골라 주세요.', ownNotYet: '내 API 연결은 준비 중이에요. 사이트 제공 방식을 골라 주세요.', startPending: '생성 연결은 준비 중이에요. 설정은 확인됐어요.',
    login: '로그인이 필요합니다.', financialWarn: '금융업은 3·4장의 매출·이익률·부채비율 계산을 일반 기업과 같은 틀로 하지 않아요. 해당 부분은 제외하고 만듭니다.', youngWarn: '상장 1년 미만이라 5개년 비교와 일부 장은 자료가 부족할 수 있어요.',
    making: n => `${n} 리포트 만드는 중`, st: { running: '진행 중', 'waiting:confirm1': '확인 1 · 검토 필요', 'waiting:confirm2': '확인 2 · 최종 확인', partial: '일부 장 실패', complete: '완료' },
    ch: { pending: '대기', running: '작성 중', drafted: '초안', done: '완료', failed: '실패' },
    c1Title: '확인 1 · 근거 장부 검토', c1Lead: '장별 초안을 쓰기 전에 확인이 필요한 사실과 충돌하는 사실을 먼저 봐 주세요. 승인하면 이 상태 그대로 초안에 반영되고, 본문에는 상태가 함께 표시됩니다.',
    c1Empty: '확인이 필요한 항목이 없어요.', c1Approve: '승인하고 장별 초안 만들기', colFact: '근거', colClaim: '내용', colValue: '값', colSource: '출처 · 위치', colStatus: '상태 · 사유',
    c2Title: '확인 2 · 완성본 미리보기', c2Lead: '숫자 대조까지 끝난 본문입니다. 확인하면 보관함에 새 버전으로 저장돼요.', c2Approve: '확인하고 보관함에 저장',
    failTitle: '일부 장을 만들지 못했어요', failLead: '실패한 장만 다시 만들 수 있어요. 나머지 장은 그대로 둡니다.', regen: n => `${n}장만 다시 만들기`,
    existingAt: (v, at) => `v${v} · ${at} 저장 · 같은 기준 공시`, openExisting: '바로 열람 (횟수 차감 없음)', libEmpty: '보관함에서 리포트를 고르면 여기에 보여 드려요.',
    modelAfterKey: '[모델 목록 · 키 확인 후 표시]', keyChecking: '키를 확인하고 있어요…', keyReady: '키 확인됨 · 이 탭의 메모리에만 있고, 30분 동안 쓰지 않으면 지워져요.', keyExpired: 'API 키가 없어요. 키를 다시 입력해 확인해 주세요.',
    keyCleared: '키를 지웠어요.', ownNotSaved: '내 API 결과는 보관함에 저장되지 않아요. 오른쪽에서 내려받아 주세요.',
    inLibrary: '보관함', numberFlags: n => `숫자 확인 ${n}`, memberLeft: (left, limit) => `이번 달 남은 횟수 ${left} / ${limit}`, noLimit: '제한 없음 (운영자)', ownNoLimit: '횟수 차감 없음', about: '약',
    capWarn: p => `이번 달 사이트 제공 리포트 전체 사용 한도의 ${p}%를 썼어요. 한도에 닿으면 회원은 새로 만들 수 없어요.`, capAdmin: p => `이번 달 전체 사용 한도에 도달했어요 (${p}%). 회원은 막혀 있고, 운영자만 계속 만들 수 있어요.`,
    capStop: '이번 달 사이트 제공 리포트의 전체 사용 한도에 도달했어요. 이미 만들어진 리포트 열람과 내 API는 계속 쓸 수 있어요.', memberStop: n => `이번 달 사이트 제공 리포트 ${n}건을 모두 사용했어요. 이미 만들어진 리포트 열람과 내 API는 계속 쓸 수 있어요.` },
  en: { placeholder: 'Company name or ticker', searching: 'Searching…', none: 'No companies found.', recent: 'Recently viewed', choose: 'Selected', ok: 'Annual report available', financial: 'Financial sector · parts of ch. 3–4 excluded', young: 'Listed < 1 year · no 5-year comparison', noReport: 'No periodic report', unavailable: 'No report data yet',
    ready: 'Report available', partial: 'Report available · some parts excluded', ledger: n => `Evidence ledger: verified ${n['검증']} · to check ${n['확인 필요']} · conflict ${n['충돌']} · excluded ${n['제외']}`, adminQuota: 'Operator · no run limit',
    memberQuota: 'Runs left this month [N] / 2', roleAdmin: 'Operator · in progress · staged', roleMember: 'Signed-in member · in progress · staged', excluded: 'partly excluded', costSite: 'Site-provided · operator cost', costOwn: 'My API · billed to you',
    easySite: 'The site-provided option saves the result to your library. If a report on the same filing exists, it opens it instead of making a new one.', easyOwn: 'This option does not save the result. Download the PDF, Markdown and ledger from the preview. Closing the tab discards the report.',
    needCompany: 'Choose a company first.', needChapter: 'Choose at least one chapter.', ownNotYet: 'Connecting your own API is being prepared. Please choose the site-provided option.', startPending: 'Generation is being connected. Your settings are confirmed.',
    login: 'Please sign in.', financialWarn: 'For financial companies, revenue, margin and debt ratio in chapters 3–4 are not calculated the same way as other companies. Those parts are excluded.', youngWarn: 'Listed for less than a year, so the 5-year comparison and some chapters may lack data.',
    making: n => `Making the ${n} report`, st: { running: 'In progress', 'waiting:confirm1': 'Check 1 · review needed', 'waiting:confirm2': 'Check 2 · final check', partial: 'Some chapters failed', complete: 'Done' },
    ch: { pending: 'Waiting', running: 'Writing', drafted: 'Drafted', done: 'Done', failed: 'Failed' },
    c1Title: 'Check 1 · Evidence ledger review', c1Lead: 'Before chapter drafts are written, review the facts that need checking or conflict. Once approved, they are used as they are and their status is shown in the text.',
    c1Empty: 'Nothing needs checking.', c1Approve: 'Approve and write chapter drafts', colFact: 'Fact', colClaim: 'Claim', colValue: 'Value', colSource: 'Source · location', colStatus: 'Status · reason',
    c2Title: 'Check 2 · Preview', c2Lead: 'The text after the number check. Confirming saves it to your library as a new version.', c2Approve: 'Confirm and save to library',
    failTitle: 'Some chapters could not be made', failLead: 'You can redo only the failed chapters. The others stay as they are.', regen: n => `Redo chapter ${n} only`,
    existingAt: (v, at) => `v${v} · saved ${at} · same filing`, openExisting: 'Open now (no quota used)', libEmpty: 'Choose a report from your library to show it here.',
    modelAfterKey: '[Model list · shown after key check]', keyChecking: 'Checking the key…', keyReady: 'Key checked · kept only in this tab\'s memory and erased after 30 minutes without use.', keyExpired: 'No API key. Enter and check your key again.',
    keyCleared: 'Key erased.', ownNotSaved: 'My API results are not saved to the library. Download them on the right.',
    inLibrary: 'Library', numberFlags: n => `${n} number(s) to check`, memberLeft: (left, limit) => `Runs left this month ${left} / ${limit}`, noLimit: 'No limit (operator)', ownNoLimit: 'Not counted', about: 'About',
    capWarn: p => `${p}% of this month's site-wide limit for site-provided reports is used. Members cannot start new ones once it is reached.`, capAdmin: p => `This month's site-wide limit is reached (${p}%). Members are stopped; only the operator can continue.`,
    capStop: 'This month\'s site-wide limit for site-provided reports is reached. You can still open existing reports and use your own API.', memberStop: n => `You have used all ${n} site-provided reports this month. You can still open existing reports and use your own API.` },
};

const state = { config: null, market: 'ALL', company: null, lang: 'ko' };
const tr = key => T[state.lang][key];
const koText = new Map();

function applyLanguage(lang) {
  state.lang = lang === 'en' ? 'en' : 'ko';
  try { localStorage.setItem('mpl-lang', state.lang); } catch { /* this tab only */ }
  applyLanguageView(state.lang);
}
function applyLanguageView(lang) {
  state.lang = lang === 'en' ? 'en' : 'ko';
  document.documentElement.lang = state.lang;
  $('#reportSearchMarket').setAttribute('aria-label',state.lang==='en'?'Search scope':'검색 범위');
  $('#reportSearchMarket optgroup').label=state.lang==='en'?'By market':'시장별 검색';
  for (const el of $$('[data-i18n]')) {
    if (!koText.has(el)) koText.set(el, el.textContent);
    el.textContent = state.lang === 'en' ? EN[el.dataset.i18n] ?? koText.get(el) : koText.get(el);
  }
  $$('[data-lang]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.lang === state.lang)));
  $('#koreanOnly').hidden = state.lang !== 'en';
  $('#query').placeholder = tr('placeholder');
  setDocLanguage(state.lang);
  if (state.config) refreshLabels();
  if (doc.current) renderDoc();
}

async function api(path) {
  const r = await fetch(path, { cache: 'no-store', credentials: 'same-origin' });
  const body = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(body.error?.message || '요청에 실패했습니다.'), { status: r.status });
  return body;
}
async function post(path, data = {}) {
  const r = await fetch(path, { method: 'POST', cache: 'no-store', credentials: 'same-origin', headers: { 'content-type': 'application/json', 'x-csrf-token': state.config.csrf || '' }, body: JSON.stringify(data) });
  const body = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(body.error?.message || '요청에 실패했습니다.'), { status: r.status, jobId: body.error?.jobId });
  return body;
}
const setView = view => { document.body.dataset.view = view; window.scrollTo(0, 0); };

function flagChips(s) {
  // Warnings are shown before choosing, even when report data is not available yet.
  const f = s.flags || {}, chips = [];
  if (f.financial) chips.push(`<span class="cr-chip warn">${esc(tr('financial'))}</span>`);
  if (f.listedUnderOneYear) chips.push(`<span class="cr-chip warn">${esc(tr('young'))}</span>`);
  if (f.noPeriodicReport && !f.listedUnderOneYear) chips.push(`<span class="cr-chip warn">${esc(tr('noReport'))}</span>`);
  if (!chips.length && s.available !== false) chips.push(`<span class="cr-chip ok">${esc(tr('ok'))}</span>`);
  if (s.available === false) chips.push(`<span class="cr-chip">${esc(tr('unavailable'))}</span>`);
  return chips.join('');
}

let searchTimer, searchSeq = 0;
async function search() {
  const seq = ++searchSeq, q = $('#query').value.trim();
  $('#results').innerHTML = `<p class="cr-hint">${esc(tr('searching'))}</p>`;
  try {
    const { stocks } = await api(`/api/company-report/search?q=${encodeURIComponent(q)}&market=${state.market}`);
    if (seq !== searchSeq) return;
    $('#results').innerHTML = stocks.length ? stocks.map(s => `<button type="button" role="listitem" class="cr-result" data-symbol="${esc(s.symbol)}" ${s.available === false ? 'aria-disabled="true"' : ''}><span><strong>${esc(s.name)}</strong><small>${esc(s.symbol)} · ${esc(s.market)} · ${esc(s.sector)}</small></span><span class="cr-chips-inline">${flagChips(s)}</span></button>`).join('') : `<p class="cr-hint">${esc(tr('none'))}</p>`;
    $$('#results .cr-result').forEach(b => b.onclick = () => { if (b.getAttribute('aria-disabled') !== 'true') choose(b.dataset.symbol); });
  } catch (e) { if (seq === searchSeq) $('#results').innerHTML = `<p class="cr-hint">${esc(e.message)}</p>`; }
}

function recentList() { try { return JSON.parse(localStorage.getItem(RECENT_KEY) || '[]').filter(r => r && /^[A-Za-z0-9-]{1,20}$/.test(r.symbol)).slice(0, 5); } catch { return []; } }
function remember(c) {
  const list = [{ symbol: c.symbol, name: c.name }, ...recentList().filter(r => r.symbol !== c.symbol)].slice(0, 5);
  try { localStorage.setItem(RECENT_KEY, JSON.stringify(list)); } catch { /* ignore */ }
  renderRecent();
}
function renderRecent() {
  const list = recentList();
  $('#recent').innerHTML = list.length ? `${esc(tr('recent'))}: ` + list.map(r => `<button type="button" class="link-button" data-recent="${esc(r.symbol)}">${esc(r.name)}</button>`).join(' · ') : '';
  $$('[data-recent]').forEach(b => b.onclick = () => choose(b.dataset.recent));
}

async function choose(symbol) {
  try {
    const c = await api(`/api/company-report/company?symbol=${encodeURIComponent(symbol)}`);
    state.company = c; remember(c);
    $('#basisReport').textContent = `${c.basisReport} · ${c.receipt}`;
    renderSelected(); renderChapters(); renderExisting(); $('#step2').hidden = false; updateStep2();
  } catch (e) { $('#pageStatus').textContent = e.message; }
}
// Same company + same disclosure already saved → open it instead of making a new one.
function renderExisting() {
  const x = state.company?.existing;
  $('#existingNone').hidden = !!x;
  $('#existing').innerHTML = x ? `<p><strong>${esc(state.company.name)}</strong> <span class="cr-chip ok">${esc(tr('inLibrary'))}</span></p><p class="cr-hint">${esc(tr('existingAt')(x.version, new Date(x.savedAt).toLocaleString(state.lang === 'en' ? 'en-GB' : 'ko-KR', { hour12: false })))} · ${esc(x.receipt)}</p><button id="openExisting" class="primary-button" type="button">${esc(tr('openExisting'))}</button>` : '';
  if (x) $('#openExisting').onclick = () => openReport({ symbol: state.company.symbol, receipt: x.receipt, version: x.version });
}

// ── Generation progress ──────────────────────────────────────────────
const STAGE_EN = { collect: 'Collect', ledger: 'Evidence ledger', confirm1: 'Check 1', draft: 'Chapter drafts', check: 'Number check', pdf: 'PDF', confirm2: 'Check 2' };
let pollTimer = null;
// The progress view drives either a server job (site-provided) or a job in this tab (my own API).
let ctl = null;
const serverControl = id => ({
  approve: () => act(id, 'approve'),
  regenerate: n => act(id, 'regenerate', { chapter: n }),
  cancel: async () => { await post(`/api/company-report/jobs/${id}/cancel`); clearTimeout(pollTimer); },
});
async function startJob() {
  const data = { symbol: state.company.symbol, include: $$('#chapterList input:checked').map(i => Number(i.value)), review: $('#review').value, purpose: $('#purpose').value, length: $('#length').value };
  // Example mode only: ?fail=3 makes chapter 3 fail so the "redo one chapter" path can be checked.
  const fail = Number(params.get('fail'));
  if (state.config.badge && fail) data.failChapters = [fail];
  $('#start').disabled = true;
  try { const job = await post('/api/company-report/jobs', data); ctl = serverControl(job.id); setView('progress'); renderJob(job); poll(job.id); }
  catch (e) {
    // An unfinished job of mine already exists: show it so it can be continued or cancelled.
    if (e.jobId) { ctl = serverControl(e.jobId); setView('progress'); await poll(e.jobId); $('#progError').textContent = e.message; }
    else $('#startStatus').textContent = e.message;
  }
  finally { $('#start').disabled = false; refreshLabels(); }
}
async function poll(id) {
  clearTimeout(pollTimer);
  try {
    const job = await api(`/api/company-report/jobs/${id}`);
    renderJob(job);
    if (job.status === 'complete' && job.saved) {
      // The saved run now counts toward this month's limits.
      api('/api/company-report/config').then(c => { state.config.usage = c.usage; refreshLabels(); }).catch(() => {});
      return openReport(job.saved);
    }
    if (job.error || job.status.startsWith('waiting:') || job.status === 'partial') return;
    pollTimer = setTimeout(() => poll(id), 400);
  } catch (e) { $('#progError').textContent = e.message; }
}
async function act(id, path, data) {
  $$('#confirmPanel button').forEach(b => { b.disabled = true; });
  try { renderJob(await post(`/api/company-report/jobs/${id}/${path}`, data)); poll(id); }
  catch (e) { $('#progError').textContent = e.message; $$('#confirmPanel button').forEach(b => { b.disabled = false; }); }
}
function renderJob(job) {
  // A partial job failed while drafting chapters, so the marker goes on that stage.
  const t = tr('st'), stages = job.stages, finished = job.status === 'complete';
  const at = stages.findIndex(s => s.id === (job.status === 'partial' ? 'draft' : job.stage));
  const stageName = s => state.lang === 'en' ? STAGE_EN[s.id] || s.label : s.label;
  $('#progTitle').textContent = tr('making')(job.name);
  $('#progStatus').textContent = t[job.status] || t.running;
  $('#progStatus').className = 'cr-chip ' + (finished ? 'ok' : job.status === 'partial' ? 'bad' : job.status.startsWith('waiting:') ? 'warn' : '');
  $('#stageTrack').innerHTML = stages.map((s, i) => {
    const cls = finished || i < at ? 'done' : i === at ? (job.status === 'partial' ? 'failed' : 'current') : 'todo';
    return `<li class="cr-stage ${cls}${s.human ? ' human' : ''}"${cls === 'current' ? ' aria-current="step"' : ''}><span class="cr-stage-dot" aria-hidden="true">${cls === 'done' ? '✓' : i + 1}</span>${esc(stageName(s))}</li>`;
  }).join('');
  $('#progBar').value = job.progress;
  $('#progBar').textContent = job.progress + '%';
  const ch = tr('ch');
  $('#chapterProgress').innerHTML = Object.entries(job.chapters).map(([n, c]) => `<li><span>${esc(n)}. ${esc(c.title)}</span><span class="cr-chip ${c.status === 'failed' ? 'bad' : c.status === 'done' ? 'ok' : ''}">${esc(ch[c.status] || c.status)}${c.flags ? ` · ${esc(tr('numberFlags')(c.flags))}` : ''}</span></li>`).join('');
  $('#progError').textContent = job.error || '';
  $('#cancelJob').hidden = finished;
  $('#cancelJob').onclick = async () => {
    try { await ctl.cancel(); setView('new'); }
    catch (e) { $('#progError').textContent = e.message; }
  };
  const panel = $('#confirmPanel');
  panel.hidden = !['waiting:confirm1', 'waiting:confirm2', 'partial'].includes(job.status);
  if (job.status === 'waiting:confirm1') {
    const s = job.summary, statusClass = { '확인 필요': 'warn', '충돌': 'bad' };
    panel.innerHTML = `<h2>${esc(tr('c1Title'))}</h2><p>${esc(tr('c1Lead'))}</p><p class="cr-hint">${esc(tr('ledger')(s))}</p>` +
      (job.reviewItems.length ? `<div class="cr-table"><table><thead><tr><th>${esc(tr('colFact'))}</th><th>${esc(tr('colClaim'))}</th><th>${esc(tr('colValue'))}</th><th>${esc(tr('colSource'))}</th><th>${esc(tr('colStatus'))}</th></tr></thead><tbody>${job.reviewItems.map(f => `<tr><th scope="row">${esc(f.fact_id)}</th><td>${esc(f.claim)}</td><td>${esc(f.value)}${f.unit && f.unit !== '%' ? ' ' + esc(f.unit) : ''}</td><td>${esc(f.source_id)} · ${esc(f.sourceTitle)}<br><small>${esc(f.location)}</small></td><td><span class="cr-chip ${statusClass[f.status] || ''}">${esc(f.status)}</span><br><small>${esc(f.limits)}</small></td></tr>`).join('')}</tbody></table></div>` : `<p class="cr-hint">${esc(tr('c1Empty'))}</p>`) +
      `<div class="cr-actions"><button class="primary-button" type="button" data-act="approve">${esc(tr('c1Approve'))}</button></div>`;
  } else if (job.status === 'waiting:confirm2') {
    const flags = Object.fromEntries(Object.entries(job.chapters).filter(([, c]) => c.flags).map(([n, c]) => [n, c.flags]));
    panel.innerHTML = `<h2>${esc(tr('c2Title'))}</h2><p>${esc(tr('c2Lead'))}</p>${issueList(job.chapters, job.facts)}<div class="cr-preview">${renderMarkdown(job.markdown, { flags, facts: job.facts })}</div><div class="cr-actions"><button class="primary-button" type="button" data-act="approve">${esc(tr('c2Approve'))}</button></div>`;
    applyFigureSizes(panel);
  } else if (job.status === 'partial') {
    const failed = Object.entries(job.chapters).filter(([, c]) => c.status === 'failed');
    panel.innerHTML = `<h2>${esc(tr('failTitle'))}</h2><p>${esc(tr('failLead'))}</p><ul class="cr-fail-list">${failed.map(([n, c]) => `<li><span>${esc(c.error || '')}</span><button class="primary-button" type="button" data-regen="${esc(n)}">${esc(tr('regen')(n))}</button></li>`).join('')}</ul>`;
  } else panel.innerHTML = '';
  const run = fn => () => { panel.querySelectorAll('button').forEach(b => { b.disabled = true; }); try { fn(); } catch (e) { $('#progError').textContent = e.message; panel.querySelectorAll('button').forEach(b => { b.disabled = false; }); } };
  panel.querySelectorAll('[data-act="approve"]').forEach(b => { b.onclick = run(() => ctl.approve()); });
  panel.querySelectorAll('[data-regen]').forEach(b => { b.onclick = run(() => ctl.regenerate(Number(b.dataset.regen))); });
}

// ── My own API (runs in this tab; nothing is sent to or stored on our server) ──
const keyStore = createKeyStore({ onExpire: () => { resetModels(); $('#keyStatus').textContent = tr('keyExpired'); updateStep2(); } });
let ownTransport = null;
async function transport() {
  if (ownTransport) return ownTransport;
  // Example mode: a stand-in served by the example server. Otherwise the real services (CSP-limited).
  const example = state.config.own?.exampleTransport;
  if (example) { const { createMockTransport } = await import(example); ownTransport = createMockTransport({ failChapters: Number(params.get('fail')) ? [Number(params.get('fail'))] : [] }); }
  else ownTransport = fetchTransport;
  return ownTransport;
}
function resetModels() { $('#model').innerHTML = `<option value="">${esc(tr('modelAfterKey'))}</option>`; $('#model').disabled = true; }
async function checkOwnKey() {
  const service = $('#service').value, input = $('#apiKey'), key = input.value.trim();
  // The field is emptied at once; from here the key lives only in keyStore.
  input.value = '';
  const ok = checkKey(service, key);
  if (!ok.ok) { $('#keyStatus').textContent = ok.message; return; }
  $('#checkKey').disabled = true; $('#keyStatus').textContent = tr('keyChecking');
  try {
    keyStore.set(service, key);
    const models = await listModels({ service, key: keyStore.use().key, transport: await transport() });
    $('#model').innerHTML = models.map(m => `<option value="${esc(m.id)}">${esc(m.name)}</option>`).join('');
    $('#model').disabled = !models.length;
    $('#keyStatus').textContent = tr('keyReady');
  } catch (e) { keyStore.clear(); resetModels(); $('#keyStatus').textContent = e.message; }
  finally { $('#checkKey').disabled = false; updateStep2(); }
}
function clearOwnKey() { keyStore.clear(); $('#apiKey').value = ''; resetModels(); $('#keyStatus').textContent = tr('keyCleared'); updateStep2(); }

let ownJob = null;
async function startOwnJob() {
  $('#start').disabled = true;
  try {
    const ledger = await api(`/api/company-report/ledger?symbol=${encodeURIComponent(state.company.symbol)}`);
    ownJob = createOwnJob({ ledger, include: $$('#chapterList input:checked').map(i => Number(i.value)), review: $('#review').value, purposeLabel: $('#purpose').selectedOptions[0].textContent, length: $('#length').value,
      skill: state.config.skill, model: $('#model').value, keyStore, transport: await transport(),
      onUpdate: view => { renderJob(view); if (view.status === 'complete') openOwnResult(ownJob.result()); } });
    const job = ownJob;
    ctl = { approve: () => job.approve(), regenerate: n => job.regenerate(n), cancel: async () => job.cancel() };
    setView('progress'); renderJob(job.view()); job.run();
  } catch (e) { $('#startStatus').textContent = e.message; }
  finally { $('#start').disabled = false; refreshLabels(); }
}

// ── Library and document view ────────────────────────────────────────
const doc = { reports: [], current: null };
async function openLibrary() {
  setView('doc');
  try {
    doc.reports = (await api('/api/company-report/library')).reports;
    if (doc.reports[0]) return openReport(doc.reports[0], { keepList: true });
    renderDocEmpty();
  } catch (e) { $('#docBody').innerHTML = `<p class="cr-status">${esc(e.message)}</p>`; }
}
function renderDocEmpty() {
  $('#libraryList').innerHTML = libraryList(doc.reports, null); bindLibrary();
  $('#toc').innerHTML = ''; $('#reportSide').innerHTML = '';
  $('#docBody').innerHTML = `<p class="cr-hint">${esc(tr('libEmpty'))}</p>`; $('#factPanel').innerHTML = factPanel(null, []);
}
async function openReport(ref, { keepList = false } = {}) {
  clearTimeout(pollTimer);
  setView('doc');
  try {
    if (!keepList) doc.reports = (await api('/api/company-report/library')).reports;
    const r = await api(`/api/company-report/report?symbol=${encodeURIComponent(ref.symbol)}&receipt=${encodeURIComponent(ref.receipt)}&version=${Number(ref.version)}`);
    doc.current = r; doc.own = false;
    renderDoc();
  } catch (e) { $('#docBody').innerHTML = `<p class="cr-status">${esc(e.message)}</p>`; }
}
// My own API result: shown like a saved report, but only downloadable and gone with the tab.
function openOwnResult(result) {
  clearTimeout(pollTimer);
  doc.current = result; doc.own = true;
  setView('doc'); renderDoc();
}
function download(kind) {
  const r = doc.current, m = r.meta, base = `${new Date().toISOString().slice(0, 10)}_${m.name.replace(/[\\/:*?"<>|\s]+/g, '')}_${String(m.purposeLabel).replace(/\s+/g, '')}`;
  if (kind === 'print') { window.print(); return; }
  // CSV gets one byte-order mark so spreadsheet apps read Korean correctly.
  const bom = text => '﻿' + String(text).replace(/^﻿/, '');
  const files = { md: [r.markdown, 'text/markdown', base + '.md'], facts: [bom(r.factsCsv), 'text/csv', base + '_fact-ledger.csv'], sources: [bom(r.sourcesCsv), 'text/csv', base + '_source-register.csv'] };
  const [body, type, name] = files[kind];
  const url = URL.createObjectURL(new Blob([body], { type: type + ';charset=utf-8' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  doc.downloaded = true;
}
// Leaving the page discards an own-API result, so ask once if nothing was downloaded yet.
window.addEventListener('beforeunload', event => { if (doc.own && doc.current && !doc.downloaded) { event.preventDefault(); event.returnValue = ''; } });

function renderDoc() {
  const r = doc.current;
  const flags = Object.fromEntries(Object.entries(r.meta.chapters || {}).filter(([, c]) => c.flags).map(([n, c]) => [n, c.flags]));
  $('#libraryList').innerHTML = doc.own ? `<p class="cr-hint">${esc(tr('ownNotSaved'))}</p>` : libraryList(doc.reports, r.meta); bindLibrary();
  $('#toc').innerHTML = tocList(r.meta);
  // The report text is Korean only (see the note under the heading in English).
  $('#docBody').innerHTML = `<header class="cr-doc-head"><h1 lang="ko">${esc(r.meta.name)} 기업 리포트</h1><p class="cr-hint">${esc(r.meta.symbol)} · ${esc(r.meta.market)} · ${esc(r.meta.basisReport)} · ${esc(r.meta.receipt)}</p>${r.meta.flags?.financial ? `<p class="cr-warn">${esc(tr('financialWarn'))}</p>` : ''}${issueList(r.meta.chapters, r.facts)}</header><div lang="ko">${renderMarkdown(r.markdown, { flags, facts: r.facts })}</div>`;
  applyFigureSizes($('#docBody'));
  $('#reportSide').innerHTML = doc.own ? ownSide(r.meta) : reportSide(r.meta);
  $$('#reportSide [data-dl]').forEach(b => { b.onclick = () => download(b.dataset.dl); });
  $('#factPanel').innerHTML = factPanel(null, []);
  $('#docBody').querySelectorAll('[data-fact]').forEach(b => { b.onclick = () => showFact(b.dataset.fact, b); });
}
function showFact(id, button) {
  const fact = doc.current?.facts.find(f => f.fact_id === id);
  $$('#docBody .cr-cite[aria-pressed="true"]').forEach(b => b.setAttribute('aria-pressed', 'false'));
  button?.setAttribute('aria-pressed', 'true');
  $('#factPanel').innerHTML = factPanel(fact, doc.current?.sources || [], issuesOf(doc.current?.meta.chapters).get(id));
  // Below 1100px the evidence panel sits under the text, so bring it into view.
  if (matchMedia('(max-width: 1100px)').matches) $('#factPanel').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}
function bindLibrary() {
  $$('#libraryList [data-open]').forEach(b => { b.onclick = () => { const [symbol, receipt, version] = b.dataset.open.split('|'); openReport({ symbol, receipt, version: Number(version) }, { keepList: true }); }; });
}
function renderSelected() {
  const c = state.company; if (!c) return;
  const partial = c.flags?.financial || c.flags?.listedUnderOneYear;
  $('#selected').hidden = false;
  $('#selected').innerHTML = `<div><strong>${esc(tr('choose'))}: ${esc(c.name)}</strong> <small>${esc(c.symbol)} · ${esc(c.market)}</small><p class="cr-hint">${esc(c.basisReport)} · ${esc(c.receipt)} · ${esc(tr('ledger')(c.ledger))}</p>${c.flags?.financial ? `<p class="cr-warn">${esc(tr('financialWarn'))}</p>` : ''}${c.flags?.listedUnderOneYear ? `<p class="cr-warn">${esc(tr('youngWarn'))}</p>` : ''}</div><span class="cr-chip ${partial ? 'warn' : 'ok'}">${esc(tr(partial ? 'partial' : 'ready'))}</span>`;
}
function renderChapters() {
  const fin = state.company?.flags?.financial;
  $('#chapterList').innerHTML = state.config.chapters.map((title, i) => `<label class="cr-check"><input type="checkbox" value="${i + 1}" checked> ${i + 1}. ${esc(title)}${fin && (i === 2 || i === 3) ? ` <span class="cr-chip warn">${esc(tr('excluded'))}</span>` : ''}</label>`).join('');
}

const mode = () => $$('[name="mode"]').find(r => r.checked)?.value || null;
function updateStep2() {
  $('#ownPanel').hidden = mode() !== 'own';
  // My own API needs a checked key and a model before moving on.
  $('#toStep3').disabled = !mode() || (mode() === 'own' && (!keyStore.has() || !$('#model').value));
  $('#clearKey').disabled = !keyStore.has();
  $$('.cr-mode').forEach(l => l.classList.toggle('selected', l.querySelector('input').checked));
}
const won = n => state.lang === 'en' ? `KRW ${Math.round(n).toLocaleString('en')}` : `${Math.round(n).toLocaleString('ko-KR')}원`;
// Monthly limits: members 2 site-provided reports; the whole site has a spending cap (80% warns).
function renderUsage() {
  const u = state.config.usage, admin = state.config.role === 'admin', own = mode() === 'own';
  $('#siteQuota').textContent = admin ? tr('adminQuota') : tr('memberLeft')(u.left, u.limit);
  $('#left').textContent = own ? tr('ownNoLimit') : admin ? tr('noLimit') : `${u.left} / ${u.limit}`;
  $('#estimate').textContent = own ? tr('costOwn') : u.runCost ? `${tr('about')} ${won(u.runCost)}` : `${tr('about')} [금액]`;
  const note = $('#usageNote');
  const pct = Math.round(u.ratio * 100);
  note.hidden = own || !(u.warn || (!admin && u.left === 0));
  note.className = 'cr-usage' + (u.capReached || (!admin && u.left === 0) ? ' stop' : '');
  note.textContent = !admin && u.capReached ? tr('capStop') : !admin && u.left === 0 ? tr('memberStop')(u.limit) : u.capReached ? tr('capAdmin')(pct) : tr('capWarn')(pct);
  // A member who cannot start a site-provided run can still use my own API.
  const blocked = !admin && (u.capReached || u.left === 0);
  $('#start').disabled = blocked && !own;
}
function refreshLabels() {
  const admin = state.config.role === 'admin';
  $('#roleChip').textContent = tr(admin ? 'roleAdmin' : 'roleMember');
  if (state.config.usage) renderUsage();
  $('#costTag').textContent = tr(mode() === 'own' ? 'costOwn' : 'costSite');
  $('#easyText').textContent = tr(mode() === 'own' ? 'easyOwn' : 'easySite');
  renderRecent(); if (state.company) renderSelected();
  if (state.company) { const checked = new Set($$('#chapterList input:checked').map(i => i.value)); renderChapters(); $$('#chapterList input').forEach(i => { i.checked = checked.has(i.value); }); }
}

// Optional link parameters: ?symbol=…&lang=en&theme=dark&step=4 (applies to this view only, not saved).
const params = new URLSearchParams(location.search);

async function init() {
  if (['dark', 'light'].includes(params.get('theme'))) document.documentElement.dataset.theme = params.get('theme');
  if (['ko', 'en'].includes(params.get('lang'))) { state.lang = params.get('lang'); applyLanguageView(state.lang); }
  else { try { applyLanguage(localStorage.getItem('mpl-lang')); } catch { applyLanguage('ko'); } }
  $$('[data-lang]').forEach(b => b.onclick = () => applyLanguage(b.dataset.lang));
  try { state.config = await api('/api/company-report/config'); }
  catch (e) { if (e.status === 401) { location.assign('/login.html?next=%2Fcompany-report'); return; } $('#pageStatus').textContent = e.message; $('#step1').hidden = true; return; }
  if (state.config.badge) { $('#exampleBadge').textContent = state.config.badge; $('#exampleBadge').hidden = false; }
  $('#skillLabel').textContent = state.config.skill;
  $('#review').value = state.config.role === 'admin' ? 'staged' : 'direct';
  refreshLabels();
  $('#openLibrary').onclick = openLibrary;
  $('#newReport').onclick = () => { setView('new'); };
  // ?view=library or ?open=symbol|receipt|version opens the library (also works before data is connected).
  const open = String(params.get('open') || '').split('|');
  if (open.length === 3 && Number(open[2]) > 0) { openReport({ symbol: open[0], receipt: open[1], version: Number(open[2]) }); }
  else if (params.get('view') === 'library') openLibrary();
  if (!state.config.ready) { $('#pageStatus').textContent = state.config.notReady; $('#query').disabled = true; return; }
  $('#query').oninput = () => { clearTimeout(searchTimer); searchTimer = setTimeout(search, 200); };
  try { const saved=localStorage.getItem('company-report-search-market'); if(['ALL','KOSPI','KOSDAQ'].includes(saved))state.market=saved; } catch {}
  $('#reportSearchMarket').value=state.market;
  $('#reportSearchMarket').onchange=()=>{state.market=$('#reportSearchMarket').value;try{localStorage.setItem('company-report-search-market',state.market);}catch{}search();};
  // Without the site-provided API (real filings only) just the own-API connection is offered.
  if (state.config.siteMode === false) { const site = $('[name="mode"][value="site"]'); if (site) { site.disabled = true; site.closest('label').hidden = true; const own = $('[name="mode"][value="own"]'); if (own) own.checked = true; } }
  $$('[name="mode"]').forEach(r => r.onchange = () => { updateStep2(); refreshLabels(); });
  $('#toStep3').onclick = () => { $('#step3').hidden = false; $('#step3').scrollIntoView({ block: 'start' }); };
  $('#toStep4').onclick = () => { if (!$$('#chapterList input:checked').length) { $('#pageStatus').textContent = tr('needChapter'); return; } $('#pageStatus').textContent = ''; $('#step4').hidden = false; refreshLabels(); $('#step4').scrollIntoView({ block: 'start' }); };
  $('#cancel').onclick = () => location.reload();
  $('#start').onclick = () => {
    const status = $('#startStatus');
    if (!state.company) status.textContent = tr('needCompany');
    else if (!$$('#chapterList input:checked').length) status.textContent = tr('needChapter');
    else if (mode() === 'own' && !keyStore.has()) status.textContent = tr('keyExpired');
    else { status.textContent = ''; mode() === 'own' ? startOwnJob() : startJob(); }
  };
  $('#service').innerHTML = (state.config.own?.services || []).map(s => `<option value="${esc(s.id)}">${esc(s.label)}</option>`).join('');
  $('#service').onchange = () => { if (keyStore.has()) clearOwnKey(); };
  $('#checkKey').onclick = checkOwnKey;
  $('#apiKey').onkeydown = event => { if (event.key === 'Enter') checkOwnKey(); };
  $('#clearKey').onclick = clearOwnKey;
  $('#model').onchange = updateStep2;
  resetModels(); updateStep2();
  const pre = params.get('symbol');
  if (pre && /^[A-Za-z0-9-]{1,20}$/.test(pre)) {
    $('#query').value = pre; await choose(pre);
    const step = Number(params.get('step'));
    if (state.company && step >= 3) {
      $(`[name="mode"][value="${params.get('mode') === 'own' ? 'own' : 'site'}"]`).checked = true; updateStep2(); refreshLabels();
      $('#step3').hidden = false; if (step >= 4) $('#step4').hidden = false;
      // Example mode only: ?autostart=1 starts right away (used for screenshots).
      if (step >= 4 && state.config.badge && params.get('autostart') === '1') {
        if (['staged', 'direct'].includes(params.get('review'))) $('#review').value = params.get('review');
        if (params.get('mode') !== 'own') startJob();
        else {
          // The fake test key comes from the example stand-in, never from this file.
          const { exampleKey } = await import(state.config.own.exampleTransport);
          const service = $('#service').value;
          keyStore.set(service, exampleKey(service));
          const models = await listModels({ service, key: keyStore.use().key, transport: await transport() });
          $('#model').innerHTML = models.map(m => `<option value="${esc(m.id)}">${esc(m.name)}</option>`).join('');
          $('#model').disabled = false; $('#keyStatus').textContent = tr('keyReady'); updateStep2();
          startOwnJob();
        }
      }
    }
  }
  search();
}
init();
