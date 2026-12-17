// Number check: a number written next to a citation ([F001]) must not contradict the ledger fact it cites.
// Only a real contradiction is marked: the sentence has a number of the same kind (an amount next to an amount,
// a percent next to a percent) and none of them equals the ledger value. A sentence without a comparable number
// is left alone: nothing is reported for what is not there.
// Handles 원·천원·백만원·억원·조원 and written forms like "333조 6,059억 원" / "(68조 5,122억 원)" (compared as amounts,
// within the written rounding), negatives, % and %p as different units, example placeholders like "[금액 A]",
// ledger series ("a, b, c") and long text excerpts (numbers written about them must appear in the excerpt).
// Mismatches are not corrected; the citation is marked "[F015 · 숫자 확인 필요]".
import { koreanAmount } from './report-format.js';
export const MARK = ' · 숫자 확인 필요';
const AMOUNT = { '원': 1, '천원': 1e3, '백만원': 1e6, '억원': 1e8, '조원': 1e12 };
const UNITS = ['조원', '억원', '백만원', '천원', '원', '%p', '%', '배', '건', '주', '개월', '분기', '년', '일', '월', '명', '개', '곳', '회'];   // the last ones only keep "12개월" or "2025년" from being read as a plain 12 or 2025
const unitPattern = UNITS.map(u => u.replace('%', '\\%')).join('|');
const NUM = '\\d[\\d,]*(?:\\.\\d+)?';
const SIGN = '[-△▲]?\\(?';
// "333조 6,059억 원", "(68조 5,122억 원)", "6,059억 원", then a placeholder "[금액 A]" or a plain number with an optional unit.
const COMPOSITE = `${SIGN}${NUM}\\s?조(?:\\s?${NUM}\\s?억)?(?:\\s?${NUM}\\s?만)?\\s?원?\\)?|${SIGN}${NUM}\\s?억(?:\\s?${NUM}\\s?만)?\\s?원?\\)?`;
const TOKEN = new RegExp(`\\[(?!F\\d{3})[^\\]\\n]{1,20}\\]|${COMPOSITE}|${SIGN}${NUM}\\)?\\s?(?:${unitPattern.replace(/(조|억|백만|천)원/g, '$1\\s?원')})?`, 'g');
const shown = v => v.kind === 'amount' ? koreanAmount(v.value) : v.value;
const toNumber = text => Number(String(text).replace(/,/g, ''));
const NEGATIVE_WORDS = /유출|감소|줄|적자|손실|마이너스|하락|차감|순유출/;

// "333조 6,059억 원" → { kind: 'amount', value: 333605900000000, step: 1e8 }; a leading "-", "△" or a "(…)" makes it negative.
function parseComposite(raw) {
  const negative = /^[-△▲]/.test(raw) || /^\(.*\)$/.test(raw);
  const body = raw.replace(/^[-△▲]?\(?\s*/, '').replace(/\)$/, '').trim();
  const m = body.match(new RegExp(`^(${NUM})\\s?조(?:\\s?(${NUM})\\s?억)?(?:\\s?(${NUM})\\s?만)?\\s?원?$`)) || body.match(new RegExp(`^()(${NUM})\\s?억(?:\\s?(${NUM})\\s?만)?\\s?원?$`));
  if (!m) return null;
  const [, jo, eok, man] = m;
  const smallest = man ? [man, 1e4] : eok ? [eok, 1e8] : [jo, 1e12];
  const decimals = (smallest[0].split('.')[1] || '').length;
  const value = (jo ? toNumber(jo) * 1e12 : 0) + (eok ? toNumber(eok) * 1e8 : 0) + (man ? toNumber(man) * 1e4 : 0);
  return { kind: 'amount', value: negative ? -value : value, step: 10 ** -decimals * smallest[1] };
}

// "1,234 억원" → { kind: 'amount', value: 123400000000, step } ; "(12.5)%" → { kind: '%', value: -12.5 }.
export function parseValue(text, unit = '') {
  const raw = String(text).trim();
  if (/^\[.*\]$/.test(raw)) return { kind: 'placeholder', value: raw.replace(/\s+/g, ' ') };
  const composite = parseComposite(raw);
  if (composite) return composite;
  const m = raw.match(/^([-△▲]?)\s*(\()?\s*(\d[\d,]*(?:\.\d+)?)\s*(\))?\s*([^\d()]*)$/);
  if (!m) return null;
  const negative = m[1] === '-' || m[1] === '△' || (m[2] && m[4]);
  const number = Number(m[3].replace(/,/g, ''));
  const u = (m[5] || unit || '').replace(/\s+/g, '');
  const decimals = (m[3].split('.')[1] || '').length;
  const factor = AMOUNT[u];
  return { kind: factor ? 'amount' : (u || 'number'), value: (negative ? -number : number) * (factor || 1), step: 10 ** -decimals * (factor || 1) };
}

// Same unit kind, and the written number equals the ledger within its own rounding.
export function sameValue(written, ledger) {
  if (!written || !ledger) return { ok: false, reason: '값을 읽지 못했습니다' };
  if (written.kind === 'placeholder' || ledger.kind === 'placeholder') return written.value === ledger.value ? { ok: true } : { ok: false, reason: `장부 ${ledger.value} ↔ 본문 ${written.value}` };
  if (written.kind !== ledger.kind) return { ok: false, reason: `단위가 다릅니다 (장부 ${ledger.kind} ↔ 본문 ${written.kind})` };
  const tolerance = written.step / 2 + Math.abs(ledger.value) * 1e-9;
  return Math.abs(written.value - ledger.value) <= tolerance ? { ok: true } : { ok: false, reason: `값이 다릅니다 (장부 ${shown(ledger)} ↔ 본문 ${shown(written)})` };
}

const SENTENCE_END = /(?<=[.!?。])\s+|\n/;
const tokenUnit = (token, fact) => (/[가-힣%]$/.test(token) || token.startsWith('[') ? '' : fact.unit);
// A ledger value holding several numbers ("a, b, c": a series) is a list of values.
const ledgerValues = fact => {
  const parts = String(fact.value).split(/\s*,\s+/);
  if (parts.length > 1 && parts.every(p => /^[-△▲]?\(?\d[\d]*(?:\.\d+)?\)?$/.test(p.trim()))) return parts.map(p => parseValue(p, fact.unit));
  return [parseValue(fact.value, fact.unit)];
};
// % and %p are different units but the same kind of number: writing one for the other is a real mistake.
const family = v => (v.kind === '%' || v.kind === '%p' ? 'percent' : v.kind);
const digits = text => String(text).replace(/[^\d.]/g, '');

export function checkChapter(text, facts) {
  const byId = new Map(facts.map(f => [f.fact_id, f]));
  const flags = [], seen = new Set();
  const flag = entry => { const key = entry.fact + '|' + entry.reason; if (!seen.has(key)) { seen.add(key); flags.push(entry); } };
  const out = String(text).replace(/\[(F\d{3})(?: · 숫자 확인 필요)?\]/g, (whole, id, offset, all) => {
    const fact = byId.get(id);
    if (!fact) { flag({ fact: id, reason: '장부에 없는 근거 번호입니다' }); return `[${id}${MARK}]`; }
    if (fact.status === '제외') { flag({ fact: id, reason: '제외된 사실을 인용했습니다' }); return `[${id}${MARK}]`; }
    // The sentence up to the citation (without the citation marks); when the citation follows a full stop, the sentence before it.
    const parts = all.slice(0, offset).replace(/\[F\d{3}[^\]]*\]/g, ' ').trimEnd().split(SENTENCE_END);
    const sentence = parts.pop() || '';
    const tokens = (sentence.match(TOKEN) || []).map(t => t.trim()).filter(t => !/^\d{4}$/.test(t) || fact.unit === '');
    const ledgers = ledgerValues(fact);
    const first = ledgers[0];
    // A long text excerpt: numbers written about it must appear in the excerpt itself.
    if (!first && String(fact.value).length > 12) {
      const missing = tokens.filter(t => digits(t) && !digits(fact.value).includes(digits(t)));
      if (!missing.length) return `[${id}]`;
      flag({ fact: id, found: missing[0], reason: `원문 발췌에 없는 숫자입니다 (${missing[0]})` });
      return `[${id}${MARK}]`;
    }
    // A name or an opinion type, or no number next to the citation: nothing to compare.
    if (!first || !tokens.length) return `[${id}]`;
    let best = null;
    for (const token of tokens) {
      const written = parseValue(token, tokenUnit(token, fact));
      for (const ledger of ledgers) {
        const result = sameValue(written, ledger);
        if (result.ok) return `[${id}]`;
        // A written outflow may leave out the minus sign ("68조 5,122억 원이 유출").
        if (written && ledger && written.kind === ledger.kind && ledger.value < 0 && NEGATIVE_WORDS.test(sentence) && sameValue({ ...written, value: -Math.abs(written.value) }, ledger).ok) return `[${id}]`;
        // Only a number of the same kind can contradict the ledger; the rest (a year, "100%" next to an amount) is not compared.
        if (written && ledger && family(written) === family(ledger)) best = { token, result };
      }
    }
    if (!best) return `[${id}]`;
    flag({ fact: id, expected: `${fact.value}${fact.unit && !/^\[/.test(fact.value) ? ' ' + fact.unit : ''}`, found: best.token, reason: best.result.reason });
    return `[${id}${MARK}]`;
  });
  return { text: out, flags };
}
