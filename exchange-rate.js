export function createExchangeRateProvider(toss, { now = () => Date.now() } = {}) {
  let cached, pending;
  return async () => {
    if (cached && now() < Math.min(Date.parse(cached.validUntil), Date.parse(cached.updatedAt) + 60000)) return cached;
    if (pending) return pending;
    pending = (async () => {
      const value = await toss('/api/v1/exchange-rate?baseCurrency=USD&quoteCurrency=KRW');
      const rate = Number(value?.midRate);
      if (value?.baseCurrency !== 'USD' || value?.quoteCurrency !== 'KRW' || !Number.isFinite(rate) || rate <= 0 || !Number.isFinite(Date.parse(value.validFrom)) || !Number.isFinite(Date.parse(value.validUntil)) || Date.parse(value.validUntil) <= now() || Date.parse(value.validFrom) > now()) throw new Error('유효한 USD/KRW 환율을 받지 못했습니다.');
      cached = { rate, source:'toss', basis:'midRate', date:new Intl.DateTimeFormat('sv-SE', { timeZone:'Asia/Seoul' }).format(new Date(value.validFrom)), asOf:value.validFrom, validUntil:value.validUntil, updatedAt:new Date(now()).toISOString() };
      return cached;
    })();
    try { return await pending; } finally { pending = null; }
  };
}
