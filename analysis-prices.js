// Display the selected history and the latest available price without mixing their time bases.
export function resolveAnalysisPrices({ selectedBars = [], dailyCandles = [], quote = null } = {}) {
  const validPrice = value => value !== null && value !== undefined && Number.isFinite(Number(value)) && Number(value) > 0;
  const validTime = value => value !== null && value !== undefined && value !== '' && Number.isFinite(new Date(value).getTime());
  const selected = selectedBars.filter(bar => validPrice(bar.close) && validTime(bar.timestamp));
  const daily = dailyCandles.filter(bar => validPrice(bar.close) && validTime(bar.timestamp));
  const latestDaily = daily.reduce((latest, bar) =>
    !latest || new Date(bar.timestamp) > new Date(latest.timestamp) ? bar : latest, null);
  const usableQuote = validPrice(quote?.lastPrice) && validTime(quote?.timestamp)
    && (!latestDaily || new Date(quote.timestamp) >= new Date(latestDaily.timestamp));
  return {
    start: selected.length ? { price: Number(selected[0].close), timestamp: selected[0].timestamp } : null,
    end: selected.length ? { price: Number(selected.at(-1).close), timestamp: selected.at(-1).timestamp } : null,
    latest: usableQuote
      ? { kind: 'quote', price: Number(quote.lastPrice), timestamp: quote.timestamp, currency: quote.currency || null }
      : latestDaily
        ? { kind: 'close', price: Number(latestDaily.close), timestamp: latestDaily.timestamp, currency: null }
        : { kind: 'unavailable', price: null, timestamp: null, currency: null },
  };
}
