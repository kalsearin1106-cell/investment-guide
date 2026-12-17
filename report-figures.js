// Chapter figures drawn from the evidence ledger (replaces the one-line "쉽게 말하면" summary).
// Only ledger values are drawn. A value that is still a placeholder such as "[금액 A]" is shown as a
// dashed, hatched shape with its label: it never implies a trend, size or direction.
// figureModel() turns the ledger into plain data (sizes in percent); the page draws it as HTML
// (chapterFigure) and the PDF assembler draws the same model with vector shapes.
import { displayValue } from './report-format.js';
// The page's CSP blocks style attributes, so sizes travel as data-* and are applied through the CSSOM.
const num = v => Number(v.toFixed(1));
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export function numeric(value) {
  const text = String(value ?? '').replace(/[,\s]/g, '').replace(/^\+/, '').replace('−', '-');
  return /^-?\d+(\.\d+)?$/.test(text) ? Number(text) : null;
}
const usable = facts => (facts || []).filter(f => f.status !== '제외');
const inChapter = (facts, n) => usable(facts).filter(f => Number(f.chapter) === Number(n));
const find = (facts, re) => facts.find(f => re.test(f.claim));
const unitOf = f => (f.unit && f.unit !== '%' ? ' ' + f.unit : '');
const PLACEHOLDER_NOTE = '점선 모양은 예시 자리 표시예요. 실제 값이 들어오면 크기로 그려져요.';
const NA_NOTE = '점선 모양은 공시에서 값을 가져오지 못한 항목이에요(자료 없음·조회 실패). 공시 원문에서 확인하세요.';
// A value written as a bracket placeholder (example data) is a placeholder; any other missing value is real "no data".
const isPlaceholder = r => /^\[.*\]$/.test(String(r.text));
const NOTE_FOR = rows => rows.filter(r => r && r.ph).every(r => !isPlaceholder(r)) ? NA_NOTE : PLACEHOLDER_NOTE;

// One ledger fact as a model row. `n` is the number or null (placeholder). `text` is the value as shown.
const item = f => {
  const n = numeric(f.value);
  const text = n === null ? String(f.value ?? '') : displayValue(f);
  return { id: f.fact_id, label: f.claim, text, n, ph: n === null, flag: f.status === '확인 필요' || f.status === '충돌' ? f.status : '', limits: f.limits || '' };
};
const pct = (n, max = 100) => num(Math.max(0, Math.min(100, n / max * 100)));
const anyPh = rows => rows.some(r => r.ph);

function tiles(facts) {
  const picked = facts.filter(f => /매출|영업이익|순이익/.test(f.claim)).slice(0, 4).map(item);
  if (!picked.length) return null;
  const top = Math.max(0, ...picked.filter(r => !r.ph).map(r => Math.abs(r.n)));
  return { kind: 'tiles', title: '핵심 숫자 한눈에', items: picked.map(r => ({ ...r, w: r.ph ? null : num(top ? Math.abs(r.n) / top * 100 : 0) })), note: anyPh(picked) ? NOTE_FOR(picked) : '막대는 세 숫자의 상대 크기예요.' };
}

function share(facts) {
  const picked = facts.filter(f => f.unit === '%' || /비중|지분/.test(f.claim)).slice(0, 5);
  // Long text (excerpts of the report) is for the AI and the evidence panel, not for the picture.
  const others = facts.filter(f => !picked.includes(f) && numeric(f.value) === null && !/^\[%/.test(f.value) && String(f.value).length <= 30).slice(0, 3).map(item);
  if (!picked.length) return null;   // chips alone (an industry name, a product list) are not a "share" picture
  const rows = picked.map(item).map(r => ({ ...r, w: r.ph ? null : pct(r.n) }));
  return { kind: 'share', title: '사업 구성 비중', rows, chips: others, note: anyPh(rows) ? NOTE_FOR(rows) : '막대 길이는 전체를 100%로 본 비중이에요.' };
}

function trend(facts) {
  const s = find(facts, /추이/), g = find(facts, /변화율/), m = find(facts, /이익률/);
  const model = { kind: 'trend', title: '실적이 움직인 모양', series: null, rows: [], note: '' };
  if (s) {
    const values = String(s.value).split(/\s*[,/→~]\s*/).map(numeric);
    const real = values.length > 1 && values.every(n => n !== null);
    const top = real ? Math.max(...values.map(Math.abs)) : 1;
    model.series = { ...item(s), real, bars: real ? values.map(v => num(Math.max(4, Math.abs(v) / top * 100))) : [null, null, null, null, null], caption: real ? '5개년 막대(왼쪽이 오래된 해)' : String(s.value) };
  }
  model.rows = [g, m].filter(Boolean).map(item).map(r => ({ ...r, w: r.ph ? null : pct(r.n) }));
  if (!model.series && !model.rows.length) return null;
  const missing = [...(model.series && !model.series.real ? [model.series] : []), ...model.rows.filter(r => r.ph)];
  model.note = missing.length ? NOTE_FOR(missing.map(r => ({ ...r, ph: true }))) : '';
  return model;
}

function stability(facts) {
  const d = find(facts, /부채비율/), o = find(facts, /영업활동/), i = find(facts, /투자활동/);
  const model = { kind: 'stability', title: '빚과 현금 흐름', debt: null, cash: [], note: '' };
  if (d) { const r = item(d), max = Math.max(300, r.n || 0); model.debt = { ...r, w: r.ph ? null : pct(r.n, max), ref: num(100 / max * 100) }; }
  const cash = [o, i].filter(Boolean).map(item);
  const top = Math.max(0, ...cash.map(r => Math.abs(r.n ?? 0)));
  model.cash = cash.map(r => ({ ...r, w: num(r.ph ? 50 : top ? Math.abs(r.n) / top * 50 : 0), side: !r.ph && r.n < 0 ? 'r' : 'l' }));
  if (!model.debt && !model.cash.length) return null;
  model.note = anyPh([...(model.debt ? [model.debt] : []), ...model.cash]) ? NOTE_FOR([...(model.debt ? [model.debt] : []), ...model.cash]) : '부채비율 막대의 세로선은 100%(빚과 자본이 같은 수준)예요.';
  return model;
}

function ownership(facts) {
  const hs = facts.filter(f => /지분율/.test(f.claim)).slice(0, 2), dv = find(facts, /배당/);
  const model = { kind: 'ownership', title: '주주 구성과 배당', holders: [], dividend: null, note: '' };
  model.holders = hs.map(h => { const r = item(h); return { ...r, w: r.ph ? null : num(Math.min(100, r.n)), rest: r.ph ? null : num(Math.max(0, 100 - r.n)) }; });
  if (dv) model.dividend = item(dv);
  if (!model.holders.length && !model.dividend) return null;
  model.note = [...model.holders, model.dividend].some(r => r && r.ph) ? NOTE_FOR([...model.holders, model.dividend]) : '';
  return model;
}

function timeline(facts) {
  const c = find(facts, /건수|공시/);
  if (!c) return null;
  const r = item(c);
  return { kind: 'timeline', title: '최근 12개월 공시', count: { ...r, unit: r.ph || (c.unit && c.unit !== '%') ? '' : '건' }, note: '이 장부에는 공시 날짜가 없어 위치는 그리지 않고 건수만 보여 줘요.' };
}

function checklist(facts) {
  const picked = facts.slice(0, 6).map(item);
  return picked.length ? { kind: 'check', title: '직접 확인할 점', items: picked, note: '' } : null;
}

const BUILDERS = { 1: tiles, 2: share, 3: trend, 4: stability, 5: ownership, 6: timeline, 7: checklist };
export function figureModel(chapter, facts) {
  const builder = BUILDERS[Number(chapter)];
  return builder ? builder(inChapter(facts, chapter)) : null;
}

// ---- HTML ----
// An "i" button, not the fact number: the evidence panel opens with the claim's name.
const cite = r => `<button type="button" class="cr-cite cr-cite-i" data-fact="${esc(r.id)}" aria-label="근거 보기: ${esc(r.label)}" title="근거 보기">i</button>`;
const label = r => `${esc(r.label)} ${cite(r)}`;
const flagChip = r => r.flag ? `<span class="cr-chip warn">${esc(r.flag)}</span>` : '';
const wrap = (m, body) => `<figure class="cr-fig cr-fig-${m.kind}" aria-label="${esc(m.title)}"><figcaption>${esc(m.title)}</figcaption>${body}${m.note ? `<p class="cr-fig-note">${esc(m.note)}</p>` : ''}</figure>`;
const trackRow = (r, ref = null) => `<div class="cr-row"><span class="cr-row-label">${label(r)}</span><div class="cr-track${r.ph ? ' is-ph' : ''}" role="img" aria-label="${esc(r.label)} ${esc(r.text)}">${r.ph ? '<i class="ph"></i>' : `<i data-w="${r.w}"></i>${ref === null ? '' : `<u data-left="${ref}" aria-hidden="true"></u>`}`}</div><strong class="cr-row-value">${esc(r.text)}</strong>${flagChip(r)}</div>`;
const tile = (r, bar) => `<div class="cr-tile${r.ph ? ' is-ph' : ''}"><small>${label(r)}</small><strong>${esc(r.text)}</strong>${bar ? `<div class="cr-track mini">${r.ph ? '<i class="ph"></i>' : `<i data-w="${r.w}"></i>`}</div>` : ''}${flagChip(r)}</div>`;

const HTML = {
  tiles: m => wrap(m, `<div class="cr-tiles-fig">${m.items.map(r => tile(r, true)).join('')}</div>`),
  share: m => wrap(m, m.rows.map(r => trackRow(r)).join('') + (m.chips.length ? `<ul class="cr-chips">${m.chips.map(r => `<li>${label(r)} <b>${esc(r.text)}</b></li>`).join('')}</ul>` : '')),
  trend: m => {
    const s = m.series;
    const series = s ? `<div class="cr-bars${s.real ? '' : ' is-ph'}" role="img" aria-label="${esc(s.label)} ${esc(s.text)}">${s.bars.map((h, i) => `<div class="cr-bar"><i${s.real ? ` data-h="${h}"` : ' class="ph"'}></i><small>${s.real ? i + 1 : '○'}</small></div>`).join('')}</div><p class="cr-fig-caption">${label(s)} · ${esc(s.caption)}</p>` : '';
    return wrap(m, series + m.rows.map(r => trackRow(r)).join(''));
  },
  stability: m => wrap(m, (m.debt ? trackRow(m.debt, m.debt.ref) : '') + (m.cash.length ? `<div class="cr-diverge" role="group" aria-label="현금 흐름 방향">${m.cash.map(r => `<div class="cr-row"><span class="cr-row-label">${label(r)}</span><div class="cr-track center${r.ph ? ' is-ph' : ''}"><span class="axis" aria-hidden="true"></span><i class="${r.ph ? 'ph' : r.n < 0 ? 'neg' : 'pos'}" data-w="${r.w}" data-side="${r.side}"></i></div><strong class="cr-row-value">${esc(r.text)}</strong>${flagChip(r)}</div>`).join('')}<p class="cr-fig-caption">가운데 선 오른쪽은 들어온 돈, 왼쪽은 나간 돈이에요.</p></div>` : '')),
  ownership: m => wrap(m, m.holders.map(h => `<div class="cr-stack${h.ph ? ' is-ph' : ''}" role="img" aria-label="${esc(h.label)} ${esc(h.text)}">${h.ph ? '<i class="ph"></i>' : `<i data-w="${h.w}"></i><i class="rest" data-w="${h.rest}"></i>`}</div><p class="cr-fig-caption">${label(h)} · ${esc(h.text)}${h.rest === null ? '' : ` · 나머지 ${h.rest.toLocaleString('ko-KR', { maximumFractionDigits: 1 })}%`}${flagChip(h)}</p>`).join('') + (m.dividend ? tile(m.dividend, false) : '')),
  timeline: m => wrap(m, `<ol class="cr-axis${m.count.ph ? ' is-ph' : ''}" aria-label="최근 12개월">${Array.from({ length: 12 }, (_, i) => `<li><i></i><small>${i === 0 ? '12개월 전' : i === 11 ? '지금' : ''}</small></li>`).join('')}</ol><p class="cr-fig-caption">${label(m.count)} · <strong>${esc(m.count.text)}${esc(m.count.unit)}</strong></p>`),
  check: m => wrap(m, `<ul class="cr-checklist">${m.items.map(r => `<li><span class="box" aria-hidden="true"></span><span>${label(r)} <b>${esc(r.text)}</b>${r.limits ? `<small>${esc(r.limits)}</small>` : ''}</span>${flagChip(r)}</li>`).join('')}</ul>`),
};
export function chapterFigure(chapter, facts) {
  const model = figureModel(chapter, facts);
  return model ? HTML[model.kind](model) : '';
}

export function applyFigureSizes(root) {
  for (const el of root.querySelectorAll('[data-w]')) el.style.width = el.dataset.w + '%';
  for (const el of root.querySelectorAll('[data-h]')) el.style.height = el.dataset.h + '%';
  for (const el of root.querySelectorAll('[data-left]')) el.style.left = el.dataset.left + '%';
  for (const el of root.querySelectorAll('[data-side]')) { if (el.dataset.side === 'r') el.style.right = '50%'; else el.style.left = '50%'; }
}
