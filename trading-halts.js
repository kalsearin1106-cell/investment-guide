const markets = ['KOSPI', 'KOSDAQ'];
export const koreaDate = timestamp => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(timestamp));

export function createTradingHaltsProvider(toss, { now = Date.now } = {}) {
  let cache, pending;
  const lists = new Map();
  return async () => {
    const date = koreaDate(now());
    if (cache?.date === date && now() - Date.parse(cache.fetchedAt) < (cache.complete ? 600000 : 60000)) return cache;
    if (pending) return pending;
    pending = (async () => {
      const stocks = new Map(), issues = [];
      for (const market of markets) {
        try {
          const saved = lists.get(market);
          const list = saved?.date === date ? saved.list : await toss(`/api/v1/stocks/all?market=${market}&status=ACTIVE&securityType=STOCK`);
          if (!Array.isArray(list) || !list.length) throw new Error('종목 목록을 확인하지 못했습니다.');
          lists.set(market, {date, list});
          for (const stock of list) if (stock.symbol) stocks.set(stock.symbol, { ...stock, market });
        } catch (error) { issues.push({ market, reason: error.message }); }
      }
      const symbols = [...stocks.keys()], halted = [], unknown = [];
      for (let i = 0; i < symbols.length; i += 200) {
        const batch = symbols.slice(i, i + 200);
        try {
          const details = await toss(`/api/v1/stocks?symbols=${encodeURIComponent(batch.join(','))}`);
          if (!Array.isArray(details)) throw new Error('거래정지 상태 응답을 확인하지 못했습니다.');
          const bySymbol = new Map(details.map(stock => [stock.symbol, stock]));
          for (const symbol of batch) {
            const stock = bySymbol.get(symbol), info = stock?.koreanMarketDetail;
            const exchanges = [];
            if (info?.krxTradingSuspended === true) exchanges.push('KRX');
            if (info?.nxtSupported === true && info.nxtTradingSuspended === true) exchanges.push('NXT');
            if (exchanges.length) halted.push({ symbol, name: stock.name || stocks.get(symbol).name, market: stocks.get(symbol).market, exchanges });
            if (typeof info?.krxTradingSuspended !== 'boolean' || typeof info?.nxtSupported !== 'boolean' || (info.nxtSupported && typeof info.nxtTradingSuspended !== 'boolean')) {
              unknown.push({ symbol, name: stocks.get(symbol).name, reason: '거래정지 상태 미제공' });
            }
          }
        } catch (error) {
          unknown.push(...batch.map(symbol => ({ symbol, name: stocks.get(symbol).name, reason: error.message })));
        }
      }
      cache = { date, fetchedAt: new Date(now()).toISOString(), source: 'Toss Securities Open API',
        markets, scannedCount: symbols.length, knownCount: symbols.length - unknown.length, complete: !issues.length && !unknown.length,
        stocks: halted, count: halted.length, unknown, issues };
      return cache;
    })();
    try { return await pending; } finally { pending = null; }
  };
}
