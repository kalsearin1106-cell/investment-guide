export function createStockSearchIndex() {
  const indexes = new WeakMap();
  const collator = new Intl.Collator('ko');
  return (universe, needle) => {
    let index = indexes.get(universe);
    if (!index) {
      index = universe.map(stock => ({ stock,
        name: stock.name.toLocaleLowerCase('ko-KR'), symbol: stock.symbol.toLowerCase(),
        text: `${stock.name} ${stock.englishName || ''} ${stock.symbol}`.toLocaleLowerCase('ko-KR'),
      })).sort((a, b) => collator.compare(a.stock.name, b.stock.name));
      indexes.set(universe, index);
    }
    const exact = [], prefix = [], remaining = [];
    for (const entry of index) {
      if (needle && !entry.text.includes(needle)) continue;
      const bucket = entry.symbol === needle || entry.name === needle ? exact
        : entry.symbol.startsWith(needle) || entry.name.startsWith(needle) ? prefix : remaining;
      bucket.push(entry.stock);
    }
    return [...exact, ...prefix, ...remaining];
  };
}
