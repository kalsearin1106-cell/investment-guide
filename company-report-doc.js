import './report-check.js';
// Company report — library + document view (site-provided results).
// Left: my library and the selected report's contents. Centre: report body.
// Right: this report (saved, version, downloads) and the evidence panel.
// Screen labels follow the language choice; the report text itself is Korean only.
import { chapterFigure } from './report-figures.js';
import { displayValue } from './report-format.js';
export const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const STATUS_CLASS = { '검증': 'ok', '확인 필요': 'warn', '충돌': 'bad', '제외': '' };
const LABELS = {
  ko: { hint: '본문의 근거 번호를 누르면 출처와 상태를 보여 드려요.', fact: '근거', claim: '내용', value: '장부 값', type: '근거 종류', source: '출처', location: '위치', period: '기간 · 기준', limits: '한계 · 계산', origin: '원문',
    empty: '아직 저장된 리포트가 없어요.', lib: '보관함', site: '사이트 제공', financial: '금융업 · 일부 제외', failed: '실패', check: '확인 필요', thisReport: '이 리포트', saved: '보관함에 저장됨',
    method: '방식', staged: '단계 검토', direct: '바로 초안', version: '버전', noOverwrite: '덮어쓰기 없음', basis: '기준 공시', purpose: '목적 · 분량', pages: '쪽', left: '남은 확인', count: '건', savedAt: '저장', pdf: 'PDF 내려받기', ledger: '장부 CSV',
    own: '내 API', model: '모델', made: '만든 시각', notSaved: '저장되지 않음', ownWarn: '이 결과는 어디에도 저장되지 않아요. 탭을 닫거나 새로고침하면 사라지니 지금 내려받아 주세요.', print: 'PDF로 인쇄', sources: '출처 CSV',
    mismatch: '숫자 확인 필요', issuesTitle: n => `숫자 대조에서 장부와 다른 곳 ${n}건 · 고치지 않고 표시만 했어요` },
  en: { hint: 'Select an evidence number in the text to see its source and status.', fact: 'Fact', claim: 'Claim', value: 'Ledger value', type: 'Evidence type', source: 'Source', location: 'Location', period: 'Period · basis', limits: 'Limits · calculation', origin: 'Original',
    empty: 'No saved reports yet.', lib: 'Library', site: 'Site-provided', financial: 'Financial · partly excluded', failed: 'Failed', check: 'To check', thisReport: 'This report', saved: 'Saved to library',
    method: 'Method', staged: 'staged review', direct: 'direct draft', version: 'Version', noOverwrite: 'never overwritten', basis: 'Filing', purpose: 'Purpose · length', pages: ' pages', left: 'Left to check', count: '', savedAt: 'Saved', pdf: 'Download PDF', ledger: 'Ledger CSV',
    own: 'My API', model: 'Model', made: 'Made', notSaved: 'Not saved', ownWarn: 'This result is not saved anywhere. It disappears when you close or reload the tab, so download it now.', print: 'Print to PDF', sources: 'Sources CSV',
    mismatch: 'Number to check', issuesTitle: n => `Number check: ${n} place(s) differ from the ledger · marked, not changed` },
};
let L = LABELS.ko, locale = 'ko-KR';
export function setDocLanguage(lang) { L = LABELS[lang] || LABELS.ko; locale = lang === 'en' ? 'en-GB' : 'ko-KR'; }

// The report markdown uses only "# n. title" and paragraphs with [F001] citations. Each chapter's figure is drawn
// from the ledger (`facts`) under the heading. Older drafts may still carry a "> **쉽게 말하면** …" line: it is
// dropped when the chapter has a figure, and kept only when no figure can be drawn.
export function renderMarkdown(markdown, { flags = {}, facts = null } = {}) {
  const out = [];
  let figure = false;
  // Citations are shown as 1, 2, 3… in order of first appearance (the ledger ids stay inside the page).
  const order = [...new Set([...String(markdown).matchAll(/\[(F\d{3})(?: · 숫자 확인 필요)?\]/g)].map(m => m[1]))];
  citeNumbers = facts ? new Map(order.filter(id => facts.some(f => f.fact_id === id)).map((id, i) => [id, i + 1])) : null;
  citeClaims = new Map((facts || []).map(f => [f.fact_id, f.claim]));
  for (const block of String(markdown).replace(/\r\n?/g, '\n').split(/\n{2,}/).map(b => b.trim()).filter(Boolean)) {
    const heading = block.match(/^#\s+(\d+)\.\s+(.+)$/);
    if (heading) { const n = heading[1]; out.push(`<h2 id="ch-${esc(n)}" tabindex="-1">${esc(n)}. ${esc(heading[2])}${flags[n] ? ` <span class="cr-chip warn">${esc(L.check)} ${esc(flags[n])}</span>` : ''}</h2>`);
      const fig = facts ? chapterFigure(n, facts) : ''; figure = !!fig; if (fig) out.push(fig); continue; }
    if (/^#\s/.test(block)) continue; // document title is shown in the header
    const easy = block.match(/^>\s*\*\*(.+?)\*\*\s*(.*)$/s);
    if (easy) { if (!figure) out.push(`<div class="easy-card cr-easy"><p><strong>${esc(easy[1])}</strong> ${cite(easy[2])}</p></div>`); continue; }
    out.push(`<p>${cite(block)}</p>`);
  }
  return out.join('');
}
// "[F015 · 숫자 확인 필요]" comes from the number check: the citation is shown as a warning.
let citeNumbers = null, citeClaims = new Map();
const cite = text => esc(text).replace(/\[(F\d{3})( · 숫자 확인 필요)?\]/g, (_, id, flagged) => flagged
  ? `<button type="button" class="cr-cite warn" data-fact="${id}" aria-label="근거 ${esc(citeClaims.get(id) || id)} · ${esc(L.mismatch)}">${citeNumbers?.get(id) ?? id} ⚠</button>`
  : `<button type="button" class="cr-cite" data-fact="${id}" aria-label="근거 보기: ${esc(citeClaims.get(id) || id)}">${citeNumbers?.get(id) ?? id}</button>`);

// Number-check issues per fact id, from the chapters in a job view or saved meta.
export const issuesOf = chapters => new Map(Object.values(chapters || {}).flatMap(c => (c.issues || []).map(i => [i.fact, i])));
export function issueList(chapters, facts = []) {
  const names = new Map(facts.map(f => [f.fact_id, f.claim]));
  const rows = Object.entries(chapters || {}).flatMap(([n, c]) => (c.issues || []).map(i => `<li><strong>${esc(n)}장 · ${esc(names.get(i.fact) || i.fact)}</strong> ${esc(i.reason)}</li>`));
  return rows.length ? `<div class="cr-issues" role="note"><strong>${esc(L.issuesTitle(rows.length))}</strong><ul>${rows.join('')}</ul></div>` : '';
}

export function factPanel(fact, sources, issue = null) {
  if (!fact) return `<p class="cr-hint">${esc(L.hint)}</p>`;
  const src = sources.find(s => s.source_id === fact.source_id);
  const exact = `${fact.value}${fact.unit && fact.unit !== '%' ? ' ' + fact.unit : ''}`, shown = displayValue(fact);
  const rows = [[L.claim, fact.claim], [L.value, shown && shown !== exact && !shown.startsWith(exact) && exact.length < 40 ? `${shown} (${exact})` : shown || exact], [L.type, fact.evidence_type], [L.source, `${fact.source_id} · ${src?.title || '—'}`], [L.location, fact.location], [L.period, `${fact.period} · ${fact.basis}`]];
  if (fact.limits) rows.push([L.limits, fact.limits]);
  const warn = issue ? `<p class="cr-warn"><strong>${esc(L.mismatch)}</strong> · ${esc(issue.reason)}</p>` : '';
  return warn + `<div class="cr-fact-head"><strong>${esc(L.fact)} · ${esc(fact.claim)}</strong><span class="cr-chip ${STATUS_CLASS[fact.status] ?? ''}">${esc(fact.status)}</span></div><dl class="cr-dl">${rows.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>${src?.url ? `<p class="cr-hint">${esc(L.origin)}: ${esc(src.url)}</p>` : ''}`;
}

export const fileUrl = (m, kind) => `/api/company-report/file?symbol=${encodeURIComponent(m.symbol)}&receipt=${encodeURIComponent(m.receipt)}&version=${m.version}&kind=${kind}`;
const date = v => v ? new Date(v).toLocaleString(locale, { hour12: false }) : '—';
const same = (a, b) => !!b && a.symbol === b.symbol && a.receipt === b.receipt && a.version === b.version;

export function libraryList(reports, selected) {
  if (!reports.length) return `<p class="cr-hint">${esc(L.empty)}</p>`;
  return reports.map(r => `<button type="button" class="cr-lib-item${same(r, selected) ? ' selected' : ''}" data-open="${esc(r.symbol)}|${esc(r.receipt)}|${r.version}" aria-current="${same(r, selected)}"><span><strong>${esc(r.name)}</strong> <small>${esc(r.symbol)}</small></span><span class="cr-chip ok">${esc(L.lib)} · v${r.version}</span><small>${esc(L.site)} · ${esc(date(r.savedAt))}</small>${r.flags?.financial ? `<span class="cr-chip">${esc(L.financial)}</span>` : ''}</button>`).join('');
}

export function tocList(meta) {
  return Object.entries(meta.chapters || {}).map(([n, c]) => `<li><a href="#ch-${esc(n)}" data-toc="${esc(n)}">${esc(n)}. ${esc(c.title)}</a>${c.status === 'failed' ? ` <span class="cr-chip bad">${esc(L.failed)}</span>` : c.flags ? ` <span class="cr-chip warn">${esc(L.check)} ${esc(c.flags)}</span>` : ''}</li>`).join('');
}

// My own API: nothing is saved, so only download buttons (made in the browser).
export function ownSide(meta) {
  const left = Object.values(meta.chapters || {}).reduce((s, c) => s + (c.flags || 0), 0);
  const rows = [[L.method, `${L.own} · ${meta.service}`], [L.model, meta.model], [L.basis, `${meta.basisReport} · ${meta.receipt}`], [L.purpose, `${meta.purposeLabel} · ${meta.length}${L.pages}`], [L.left, `${left}${L.count}`], ['skill', meta.skill], [L.made, date(meta.createdAt)]];
  return `<div class="cr-side-head"><h2>${esc(L.thisReport)}</h2><span class="cr-chip warn">${esc(L.notSaved)}</span></div><p class="cr-warn">${esc(L.ownWarn)}</p><dl class="cr-dl">${rows.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
  <div class="cr-downloads"><button class="primary-button" type="button" data-dl="print">${esc(L.print)}</button><button class="secondary-button" type="button" data-dl="md">Markdown</button><button class="secondary-button" type="button" data-dl="facts">${esc(L.ledger)}</button><button class="secondary-button" type="button" data-dl="sources">${esc(L.sources)}</button></div>`;
}

export function reportSide(meta) {
  const left = Object.values(meta.chapters || {}).reduce((s, c) => s + (c.flags || 0), 0);
  const rows = [[L.method, `${L.site} · ${meta.review === 'direct' ? L.direct : L.staged}`], [L.version, `v${meta.version} · ${L.noOverwrite}`], [L.basis, `${meta.basisReport} · ${meta.receipt}`], [L.purpose, `${meta.purposeLabel} · ${meta.length}${L.pages}`], [L.left, `${left}${L.count}`], ['skill', meta.skill], [L.savedAt, date(meta.savedAt)]];
  return `<div class="cr-side-head"><h2>${esc(L.thisReport)}</h2><span class="cr-chip ok">${esc(L.saved)}</span></div><dl class="cr-dl">${rows.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
  <div class="cr-downloads"><a class="primary-button" href="${fileUrl(meta, 'pdf')}" download>${esc(L.pdf)}</a><a class="secondary-button" href="${fileUrl(meta, 'md')}" download>Markdown</a><a class="secondary-button" href="${fileUrl(meta, 'facts')}" download>${esc(L.ledger)}</a></div>`;
}
