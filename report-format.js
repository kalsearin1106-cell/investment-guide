// Readable forms of ledger values. The ledger keeps the exact value ("333605938000000 원"); people and the AI
// read "333조 6,059억 원". The reading is rounded to 억 (or 만 below 1억), which the number check accepts.
const MONEY = { '원': 1, '천원': 1e3, '백만원': 1e6, '억원': 1e8, '조원': 1e12 };
const grouped = n => Number(n).toLocaleString('en-US');

export function koreanAmount(won) {
  if (!Number.isFinite(won)) return null;
  const sign = won < 0 ? '-' : '', abs = Math.abs(won);
  if (abs >= 1e8) {
    let jo = Math.floor(abs / 1e12), eok = Math.round((abs - jo * 1e12) / 1e8);
    if (eok >= 10000) { jo += 1; eok -= 10000; }
    return `${sign}${jo ? grouped(jo) + '조' : ''}${jo && eok ? ' ' : ''}${eok ? grouped(eok) + '억' : ''} 원`.replace(/^(-?)\s/, '$1');
  }
  if (abs >= 1e6) return `${sign}${grouped(Math.round(abs / 1e4))}만 원`;
  return `${sign}${grouped(abs)} 원`;
}

// Display text of one ledger fact: money as 조/억, a percent as "29.94%", anything else as written.
export function displayValue(fact) {
  const raw = String(fact.value ?? '').trim();
  const unit = String(fact.unit ?? '').trim();
  if (/^-?\d+(\.\d+)?$/.test(raw.replace(/,/g, ''))) {
    const n = Number(raw.replace(/,/g, ''));
    if (MONEY[unit]) return koreanAmount(n * MONEY[unit]);
    if (unit === '%') return `${n.toLocaleString('en-US', { maximumFractionDigits: 2 })}%`;
    if (unit) return `${n.toLocaleString('en-US')} ${unit}`;
  }
  return raw;
}

// The value as the AI is shown it: the readable form first, the exact ledger value in brackets when different.
export function promptValue(fact) {
  const shown = displayValue(fact);
  const exact = `${fact.value}${fact.unit && fact.unit !== '%' ? ' ' + fact.unit : fact.unit === '%' ? '%' : ''}`.trim();
  return shown && shown !== exact && MONEY[fact.unit] ? `${shown} (정확한 값 ${exact})` : shown || exact;
}
