import { validatePortfolio } from './portfolio-model.js';

export const HISTORY_LIMIT = 100;
const reject = message => { throw Object.assign(new Error(message), { status: 400 }); };
const stamp = s => typeof s === 'string' && Number.isFinite(Date.parse(s));
export const holdingKey = h => JSON.stringify([h.market.trim().toUpperCase(), h.symbol, h.currency]);

// History requires an actual evaluation price; average cost is never a substitute.
export function evaluateHistory(portfolio) {
  const missing = [], warnings = [];
  const convert = (amount, currency) => currency === 'KRW' ? amount : amount === 0 ? 0 : portfolio.fx ? amount * portfolio.fx.rate : null;
  const holdings = portfolio.holdings.map(h => {
    const localValue = h.price ? h.quantity * h.price.value : null;
    const value = localValue === null ? null : convert(localValue, h.currency);
    if (value === null) missing.push(`${h.name}: ${localValue === null ? '평가 가격 누락' : '환율 누락'}`);
    if (h.price?.failed) warnings.push(`${h.name}: 갱신 실패 후 이전 가격 사용`);
    return { key: holdingKey(h), name: h.name, symbol: h.symbol, market: h.market, currency: h.currency, quantity: h.quantity, price: h.price, localValue, value };
  });
  const cash = ['KRW','USD'].map(currency => {
    const item = portfolio.cash[currency], value = item ? convert(item.amount, currency) : 0;
    if (value === null) missing.push(`${currency} 현금: 환율 누락`);
    return { currency, amount: item?.amount ?? null, updatedAt: item?.updatedAt ?? null, value };
  });
  const cashTotal = cash.reduce((sum, h) => sum + (h.value ?? 0), 0);
  const total = holdings.reduce((sum, h) => sum + (h.value ?? 0), cashTotal);
  if (!Number.isFinite(total)) reject('평가 금액이 너무 큽니다. 수량과 가격을 확인해 주세요.');
  const complete = missing.length === 0;
  for (const h of [...holdings, ...cash]) h.share = complete && total > 0 ? h.value / total * 100 : null;
  return { holdings, cash, total, cashTotal, complete, missing, warnings };
}

export function createHistoryRecord(portfolio, { id, createdAt, name, memo = '', cashFlow = { KRW: 0, USD: 0 } }) {
  const source = validatePortfolio(portfolio);
  // Select the known fields to avoid recursively storing unrelated account data.
  const frozen = Object.fromEntries(['version','holdings','cash','themes','fx'].map(key => [key, source[key]]));
  return { id, createdAt, name, memo, cashFlow: structuredClone(cashFlow), portfolio: frozen, valuation: evaluateHistory(frozen) };
}

export function validateHistory(records = []) {
  if (!Array.isArray(records) || records.length > HISTORY_LIMIT) reject(`변화 기록은 최대 ${HISTORY_LIMIT}개까지 보관할 수 있습니다.`);
  const ids = new Set();
  return records.map(r => {
    if (!r || typeof r.id !== 'string' || !/^[a-zA-Z0-9_-]{1,150}$/.test(r.id) || ids.has(r.id) || !stamp(r.createdAt) || typeof r.name !== 'string' || !r.name.trim() || r.name.length > 100 || typeof r.memo !== 'string' || r.memo.length > 4000) reject('변화 기록의 이름·메모·기준 시각을 확인해 주세요.');
    ids.add(r.id);
    if (!r.cashFlow || ['KRW','USD'].some(c => typeof r.cashFlow[c] !== 'number' || !Number.isFinite(r.cashFlow[c]) || Math.abs(r.cashFlow[c]) > 1e15)) reject('입출금 메모의 금액을 확인해 주세요.');
    const normalized = createHistoryRecord(r.portfolio, r);
    if (JSON.stringify(normalized.valuation) !== JSON.stringify(r.valuation)) reject('기록 당시 평가 결과가 보유 자료와 일치하지 않습니다.');
    return normalized;
  });
}

export function compareHistory(before, after) {
  const a = before.valuation, b = after.valuation;
  const keys = [...new Set([...a.holdings, ...b.holdings].map(h => h.key))];
  const complete = a.complete && b.complete;
  const holdings = keys.map(key => {
    const old = a.holdings.find(h => h.key === key), current = b.holdings.find(h => h.key === key);
    const av = old ? old.value : 0, bv = current ? current.value : 0;
    return { key, old, current, quantityDelta: (current?.quantity ?? 0) - (old?.quantity ?? 0), valueDelta: av === null || bv === null ? null : bv - av,
      shareDelta: complete && a.total > 0 && b.total > 0 ? (current?.share ?? 0) - (old?.share ?? 0) : null };
  });
  const delta = complete ? b.total - a.total : null;
  const cashComplete = [...a.cash,...b.cash].every(c => c.value !== null);
  return { complete, holdings, delta, changeRate: delta === null || a.total <= 0 ? null : delta / a.total * 100, cashDelta: cashComplete ? b.cashTotal - a.cashTotal : null };
}
