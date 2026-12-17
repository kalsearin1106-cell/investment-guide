export const emptyPortfolio = () => ({ version: 1, holdings: [], cash: { KRW: null, USD: null }, themes: ['기술', 'AI', '화장품', '반도체', '소비재', '기타'], fx: null });
const number = (value, positive = false) => typeof value === 'number' && Number.isFinite(value) && value >= 0 && (!positive || value > 0) && value <= 1e15;
const text = (value, max = 100) => typeof value === 'string' && value.trim().length > 0 && value.length <= max;
const timestamp = value => typeof value === 'string' && Number.isFinite(Date.parse(value));
const day = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;
const validPurchase = item => item && text(item.id, 150) && day(item.date) && number(item.quantity, true) && number(item.price) && timestamp(item.createdAt);

export function addHoldingPurchase(holding, purchase) {
  const reject = message => { throw Object.assign(new Error(message), { status: 400 }); };
  if (!validPurchase(purchase)) reject('추가 매수의 날짜·수량·단가를 확인해 주세요.');
  // A failed save can be retried without applying the purchase twice.
  if (holding.purchases?.some(item => item.id === purchase.id)) return structuredClone(holding);
  const quantity = holding.quantity + purchase.quantity;
  const averageCost = (holding.quantity * holding.averageCost + purchase.quantity * purchase.price) / quantity;
  if (!number(quantity, true) || !number(averageCost)) reject('합산 수량과 평균 매수가가 허용 범위를 초과합니다.');
  return { ...structuredClone(holding), quantity, averageCost, updatedAt: purchase.createdAt,
    purchases: [...(holding.purchases || []), structuredClone(purchase)] };
}
export function validatePortfolio(value) {
  const reject = message => { throw Object.assign(new Error(message), { status: 400 }); };
  if (!value || value.version !== 1 || !Array.isArray(value.holdings) || value.holdings.length > 500 || !Array.isArray(value.themes) || value.themes.length > 100 || !value.cash) reject('포트폴리오 형식과 자료 개수를 확인해 주세요.');
  if (value.themes.some(theme => !text(theme, 60)) || new Set(value.themes).size !== value.themes.length) reject('테마 이름은 중복 없이 60자 이내로 입력해 주세요.');
  const ids = new Set(), stocks = new Set();
  for (const item of value.holdings) {
    if (!item || !text(item.id, 150) || ids.has(item.id) || !text(item.symbol, 50) || item.symbol !== item.symbol.trim().toUpperCase() || !text(item.name) || !text(item.market, 60) || !text(item.country, 60) || !['domestic', 'overseas'].includes(item.region) || !['KRW', 'USD'].includes(item.currency)) reject('보유 종목의 식별자·시장·통화 정보를 확인해 주세요.');
    ids.add(item.id);
    const key = JSON.stringify([item.market.trim().toUpperCase(), item.symbol, item.currency]);
    if (stocks.has(key)) reject('같은 시장·종목·통화가 이미 등록되어 있습니다. 기존 종목의 추가 매수 버튼을 이용해 주세요.');
    stocks.add(key);
    if (!number(item.quantity, true) || !number(item.averageCost) || !timestamp(item.updatedAt)) reject('수량은 양수, 평균 매수가는 0 이상의 유한한 숫자로 입력해 주세요.');
    if (item.purchases !== undefined && (!Array.isArray(item.purchases) || item.purchases.length > 1000 || item.purchases.some(purchase => !validPurchase(purchase)) || new Set(item.purchases.map(purchase => purchase.id)).size !== item.purchases.length)) reject('추가 매수 내역의 날짜·수량·단가를 확인해 주세요. 내역은 종목별 최대 1,000건입니다.');
    if (item.theme !== null && !value.themes.includes(item.theme)) reject('대표 테마를 확인해 주세요.');
    if (!Array.isArray(item.tags) || item.tags.length > 20 || item.tags.some(tag => !text(tag, 60)) || typeof item.memo !== 'string' || item.memo.length > 4000) reject('태그·메모 입력을 확인해 주세요.');
    if (item.price !== null && (!item.price || !number(item.price.value) || !['manual', 'chart'].includes(item.price.source) || !timestamp(item.price.asOf) || !timestamp(item.price.updatedAt) || typeof item.price.failed !== 'boolean')) reject('평가 가격과 기준 시각을 확인해 주세요.');
  }
  for (const currency of ['KRW', 'USD']) {
    const cash = value.cash[currency];
    if (cash !== null && (!cash || !number(cash.amount) || !timestamp(cash.updatedAt))) reject('현금 잔액은 0 이상의 숫자로 입력해 주세요.');
  }
  if (value.fx !== null && (!value.fx || !number(value.fx.rate, true) || !day(value.fx.date) || !timestamp(value.fx.updatedAt))) reject('환율은 양수로, 적용 기준일은 유효한 날짜로 입력해 주세요.');
  return structuredClone(value);
}

export function evaluatePortfolio(portfolio) {
  const missing = [], regions = { domestic: 0, overseas: 0 }, currencies = { KRW: 0, USD: 0 }, themes = Object.create(null), tags = Object.create(null);
  const conversion = currency => currency === 'KRW' ? 1 : portfolio.fx?.rate ?? null;
  let stockTotal = 0, cashTotal = 0, gain = 0;
  const holdings = portfolio.holdings.map(item => {
    const fx = conversion(item.currency);
    const basis = item.price ? 'price' : 'cost';
    const localValue = item.quantity * (item.price?.value ?? item.averageCost);
    const value = localValue === null || (fx === null && localValue !== 0) ? null : localValue * (fx ?? 0);
    const cost = item.quantity * item.averageCost;
    const localGain = item.price ? localValue - cost : null;
    if (value === null) missing.push(`${item.name}: 환율 조회 필요 (${localValue} ${item.currency})`);
    else {
      stockTotal += value; regions[item.region] += value; currencies[item.currency] += value;
      const theme = item.theme || '미분류';
      themes[theme] ??= { domestic: 0, overseas: 0, value: 0 };
      themes[theme][item.region] += value; themes[theme].value += value;
      for (const tag of new Set(item.tags)) tags[tag] = (tags[tag] || 0) + value;
    }
    if (localGain !== null && fx !== null) gain += localGain * fx;
    return { ...item, value, cost, basis, localValue, localGain, returnRate: cost > 0 && localGain !== null ? localGain / cost * 100 : null };
  });
  const cash = ['KRW', 'USD'].map(currency => {
    const item = portfolio.cash[currency], fx = conversion(currency);
    const value = !item ? 0 : fx === null && item.amount !== 0 ? null : item.amount * (fx ?? 0);
    if (value === null) missing.push(`${currency} 현금: 환율 조회 필요`);
    else { cashTotal += value; currencies[currency] += value; }
    return { currency, ...item, value };
  });
  const total = stockTotal + cashTotal, complete = missing.length === 0;
  const stocksComplete = holdings.every(item => item.value !== null);
  const gainComplete = holdings.every(item => item.localGain !== null && (item.currency === 'KRW' || portfolio.fx));
  const share = (value, denominator, valid = complete) => valid && denominator > 0 ? value / denominator * 100 : null;
  const sorted = [...holdings].filter(item => item.value !== null).sort((a,b) => b.value - a.value);
  return { holdings, cash, total, stockTotal, cashTotal, gain, gainComplete, missing, complete, stocksComplete, regions, currencies, themes, tags, share, costBased:holdings.some(item => item.basis === 'cost'),
    cashShare: share(cashTotal, total), top: sorted[0], topCount: Math.min(3, sorted.length), topShare: share(sorted.slice(0,3).reduce((sum,item) => sum + item.value, 0), total) };
}
