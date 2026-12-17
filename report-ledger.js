// Source register (S01…) and fact ledger (F001…) shared by the server and the browser.
export const CHAPTERS = Object.freeze(['한눈에 보기', '사업 구조', '실적 추이', '재무 안정성', '주주와 자본 정책', '최근 공시 타임라인', '확인할 점', '출처 장부']);
export const STAGES = Object.freeze([
  { id: 'collect', label: '자료 수집' }, { id: 'ledger', label: '근거 장부' }, { id: 'confirm1', label: '확인 1', human: true },
  { id: 'draft', label: '장별 초안' }, { id: 'check', label: '숫자 대조' }, { id: 'pdf', label: 'PDF 조립' }, { id: 'confirm2', label: '확인 2', human: true },
]);
export const EVIDENCE_TYPES = Object.freeze(['문서 기재', '회사 주장', '제3자', '해석']);
export const FACT_STATUSES = Object.freeze(['검증', '확인 필요', '충돌', '제외']);

export function parseCsv(text) {
  const rows = [];
  let row = [], cell = '', quoted = false;
  const src = String(text).replace(/^﻿/, '');
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"' && src[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && src[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += ch;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  const [head, ...body] = rows.filter(r => r.some(Boolean));
  return body.map(r => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ''])));
}

export function toCsv(records, columns) {
  const cell = v => /[",\r\n]/.test(String(v ?? '')) ? `"${String(v).replaceAll('"', '""')}"` : String(v ?? '');
  return '﻿' + [columns, ...records.map(r => columns.map(c => r[c]))].map(r => r.map(cell).join(',')).join('\r\n') + '\r\n';
}

export function validateLedger(facts, sources) {
  const ids = new Set(sources.map(s => s.source_id)), problems = [];
  for (const f of facts) {
    if (!/^F\d{3}$/.test(f.fact_id)) problems.push(`${f.fact_id}: 사실 ID 형식`);
    if (!EVIDENCE_TYPES.includes(f.evidence_type)) problems.push(`${f.fact_id}: 근거 종류`);
    if (!FACT_STATUSES.includes(f.status)) problems.push(`${f.fact_id}: 상태`);
    if (!ids.has(f.source_id)) problems.push(`${f.fact_id}: 출처 ${f.source_id} 없음`);
  }
  return problems;
}

export function ledgerSummary(facts) {
  return Object.fromEntries(FACT_STATUSES.map(s => [s, facts.filter(f => f.status === s).length]));
}

// Items a person must review at confirmation 1: only "확인 필요" and "충돌".
export const reviewItems = facts => facts.filter(f => f.status === '확인 필요' || f.status === '충돌');

export const citedFacts = text => [...new Set([...String(text).matchAll(/\[(F\d{3})\]/g)].map(m => m[1]))];
