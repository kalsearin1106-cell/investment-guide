import { createResponseCache } from './response-cache.js';

// Search only: ALL and universe/capitalisation requests retain their existing contract.
export function createUnifiedStockSearch({ localSearch, foreignSearch, now = Date.now, deadlineMs = 8000 }) {
  const cache = createResponseCache({ maxEntries: 200, maxBytes: 2 * 1024 * 1024, now });
  const pending = new Map();
  const bounded = work => { let timer; return Promise.race([work,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Object.assign(new Error('시장 조회 대기 시간이 초과됐습니다.'),{status:504})),deadlineMs);})]).finally(()=>clearTimeout(timer)); };
  return async function search(rawQuery, rawLimit = 30) {
    const query = String(rawQuery || '').trim().slice(0, 100);
    const limit = Math.min(100, Math.max(1, Number(rawLimit) || 30));
    if (!query) return { query, market: 'UNIFIED', stocks: [], total: 0, complete: false, unavailable: [] };
    const key = query.toLocaleLowerCase();
    let payload = cache.get(key);
    if (!payload) {
      if (!pending.has(key)) {
        const work = (async () => {
          const upper = query.toUpperCase();
          // A fully qualified symbol has only one exchange; Japanese indexes share one listing search.
          const scopes = upper.endsWith('.T') || /^[0-9][A-Z0-9]{3}$/.test(upper) ? ['JP']
            : upper.endsWith('.DE') ? ['DE'] : /^\d{6}$/.test(query) || query.length < 2 ? ['KR_US'] : ['KR_US', 'JP', 'DE'];
          const settled = await Promise.allSettled(scopes.map(scope => scope === 'KR_US' ? localSearch(query, 'ALL', 100) : (scopes.length>1 ? bounded(foreignSearch(scope === 'JP' ? 'NIKKEI' : 'DAX', query)) : foreignSearch(scope === 'JP' ? 'NIKKEI' : 'DAX', query))));
          const fulfilled = settled.filter(item => item.status === 'fulfilled');
          if (!fulfilled.length) throw settled[0].reason;
          const stocks = [...new Map(fulfilled.flatMap(item => item.value.stocks || []).map(stock => [stock.symbol, stock])).values()];
          stocks.sort((a,b) => Number(b.symbol.toUpperCase()===upper)-Number(a.symbol.toUpperCase()===upper));
          const unavailable = scopes.filter((_, i) => settled[i].status === 'rejected');
          const result = { query, market: 'UNIFIED', stocks, total: stocks.length, complete: false, unavailable, fetchedAt: new Date(now()).toISOString() };
          // Partial failures remain retryable, never a durable empty-success entry.
          if (!unavailable.length) cache.set(key, result, 5 * 60 * 1000);
          return result;
        })();
        pending.set(key, work);
        work.finally(() => pending.delete(key)).catch(() => {});
      }
      payload = await pending.get(key);
    }
    // Reserve space for each country, keeping exact ticker matches first.
    const groups = [payload.stocks.filter(s => !/\.(T|DE)$/.test(s.symbol)), payload.stocks.filter(s => s.symbol.endsWith('.T')), payload.stocks.filter(s => s.symbol.endsWith('.DE'))];
    const stocks = [], seen = new Set();
    const exact = payload.stocks.find(s => s.symbol.toUpperCase() === query.toUpperCase());
    if (exact) { stocks.push(exact); seen.add(exact.symbol); }
    for (let i=0; stocks.length<limit && groups.some(g=>i<g.length); i++) for (const group of groups) {
      const stock = group[i]; if (stock && !seen.has(stock.symbol) && stocks.length<limit) { stocks.push(stock); seen.add(stock.symbol); }
    }
    return { ...payload, stocks };
  };
}
