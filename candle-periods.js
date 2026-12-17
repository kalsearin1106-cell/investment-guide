// Candle timestamps carry an exchange session date; UTC conversion can change it.
export function sessionCalendarDate(timestamp){
  const text=String(timestamp);
  const date=/^\d{4}-\d{2}-\d{2}/.test(text)?text.slice(0,10):new Date(timestamp).toISOString().slice(0,10);
  return new Date(date+'T00:00:00Z');
}
export function aggregateCandles(candles,timeframe){
  if(timeframe==='1d')return candles;
  const grouped=new Map();
  for(const candle of candles){
    const day=sessionCalendarDate(candle.timestamp);
    const monday=new Date(Date.UTC(day.getUTCFullYear(),day.getUTCMonth(),day.getUTCDate()-(day.getUTCDay()+6)%7));
    const key=timeframe==='1w'?monday.toISOString().slice(0,10):`${day.getUTCFullYear()}-${day.getUTCMonth()}`;
    if(!grouped.has(key))grouped.set(key,[]);
    grouped.get(key).push(candle);
  }
  return [...grouped.values()].map(group=>({timestamp:group.at(-1).timestamp,open:group[0].open,
    high:Math.max(...group.map(c=>c.high)),low:Math.min(...group.map(c=>c.low)),close:group.at(-1).close,
    volume:group.reduce((sum,c)=>sum+c.volume,0)}));
}
