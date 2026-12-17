// Built-in references illustrate a shape; they are not historical stock prices.
export const defaultPatterns = [
  { id: 'rising-consolidation', name: '10주 상승 수렴', count: 50, visual: 'lines', description: '상승 흐름 속 가격 진폭이 좁아진 뒤 거래량과 함께 돌파하는 패턴', weights: { price: 7, volume: 2, volatility: 1, indicator: 0 } },
  { id: 'volume-breakout', name: '거래량 동반 돌파', count: 40, visual: 'candles', description: '횡보 구간의 저항선을 넘으며 거래량이 1.5배 이상 증가하는 패턴', weights: { price: 5, volume: 4, volatility: 1, indicator: 0 } },
  { id: 'falling-wedge', name: '하락 쐐기 패턴', count: 60, visual: 'wedge', description: '고점과 저점이 낮아지면서 가격 진폭이 좁아지는 패턴', weights: { price: 8, volume: 1, volatility: 1, indicator: 0 } },
];

export function defaultPatternCandles(pattern) {
  const warmup = 120;
  let previous = 100;
  const candles = [];
  const day = new Date('2025-01-02T00:00:00Z');
  for (let i = 0; i < warmup + pattern.count; i++) {
    while ([0, 6].includes(day.getUTCDay())) day.setUTCDate(day.getUTCDate() + 1);
    const j = i - warmup, t = Math.max(0, j / (pattern.count - 1));
    let close = 100 + Math.sin(i * .55) * .6;
    let volume = 1000000 * (1 + .06 * Math.sin(i * .7));
    if (j >= 0) {
      if (pattern.id === 'rising-consolidation') {
        close = 100 + 8 * t + (4.5 * (1 - t) + .3) * Math.sin(j * .8);
        if (j >= pattern.count - 3) { close += (j - pattern.count + 4) * 1.8; volume *= 1.8; }
      } else if (pattern.id === 'volume-breakout') {
        close = 100 + 2 * Math.sin(j * .65);
        if (j >= pattern.count - 5) { close = 104 + (j - pattern.count + 5) * 2; volume *= 1.8 + .15 * (j - pattern.count + 5); }
      } else {
        close = 100 - 14 * t + (5 * (1 - t) + .4) * Math.sin(j * .65);
        volume *= 1 - .4 * t;
      }
    }
    const open = previous, spread = j < 0 ? .5 : .25 + .65 * (1 - t);
    candles.push({ timestamp: day.toISOString(), open, high: Math.max(open, close) + spread, low: Math.min(open, close) - spread, close, volume: Math.round(volume) });
    previous = close;
    day.setUTCDate(day.getUTCDate() + 1);
  }
  return candles;
}

export const weightKeys = ['price', 'volume', 'volatility', 'indicator'];
export const weightLabels = { price:'가격 모양', volume:'거래량 흐름', volatility:'변동폭', indicator:'이동평균선 상태' };
export function importance(config) {
  const values = weightKeys.map(key => Math.max(0, Number(config[key]) || 0));
  const max = Math.max(...values);
  return Object.fromEntries(weightKeys.map((key,i) => [key, max > 10 ? values[i] * 10 / max : values[i]]));
}
export function ratios(weights) {
  const total = weightKeys.reduce((sum,key)=>sum + weights[key],0);
  return Object.fromEntries(weightKeys.map(key=>[key,total ? weights[key]/total : 0]));
}
export function mean(values) { return values.reduce((a,b)=>a+b,0)/values.length; }
export function deviation(values) { const m=mean(values);return Math.sqrt(mean(values.map(v=>(v-m)**2))); }
export function shapeScore(a,b) {
  const da=deviation(a), db=deviation(b);
  if (!da || !db) return !da && !db ? 100 : 0;
  const ma=mean(a), mb=mean(b);
  return Math.max(0,Math.min(100,mean(a.map((v,i)=>(v-ma)/da*(b[i]-mb)/db))*100));
}
export function relativeVolumes(context,n) {
  return context.slice(-n).map((c,i)=>{
    const end=context.length-n+i;
    const history=context.slice(end-20,end).map(c=>c.volume).sort((a,b)=>a-b);
    if(history.length<20 || history.some(v=>!Number.isFinite(v)||v<0) || !Number.isFinite(c.volume)||c.volume<0) throw new Error('거래량 준비 데이터 부족');
    const median=(history[9]+history[10])/2;
    if(median<=0)throw new Error('거래량 기준값이 0');
    return Math.log1p(c.volume/median);
  });
}
export function maFeatures(context,n) {
  if(context.length<n+59) throw new Error('MA60 준비 데이터 부족');
  if(context.slice(-(n+59)).some(c=>!Number.isFinite(c.close)||c.close<=0))throw new Error('이동평균선 준비 가격 오류');
  return context.slice(-n).map((c,i)=>{
    const end=context.length-n+i;
    const ma20=mean(context.slice(end-19,end+1).map(c=>c.close));
    const ma60=mean(context.slice(end-59,end+1).map(c=>c.close));
    return [c.close/ma20-1,c.close/ma60-1,ma20/ma60-1];
  });
}
export function volatility(candles) {
  return deviation(candles.slice(1).map((c,i)=>Math.log(c.close/candles[i].close)));
}
export function patternScore(baseContext,candidateContext,n,weights) {
  if(n<20 || baseContext.length<n || candidateContext.length<n)throw new Error('동일 봉 수 데이터 부족');
  const base=baseContext.slice(-n), candidate=candidateContext.slice(-n);
  if([...base,...candidate].some(c=>![c.open,c.high,c.low,c.close].every(v=>Number.isFinite(v)&&v>0)))throw new Error('가격 데이터 오류');
  const scores={price:null,volume:null,volatility:null,indicator:null};
  if(weights.price) scores.price=shapeScore(base.map(c=>c.close),candidate.map(c=>c.close));
  if(weights.volume)scores.volume=shapeScore(relativeVolumes(baseContext,n),relativeVolumes(candidateContext,n));
  if(weights.volatility){const a=volatility(base),b=volatility(candidate);scores.volatility=!a&&!b?100:100*Math.min(a,b)/Math.max(a,b);}
  if(weights.indicator){const a=maFeatures(baseContext,n),b=maFeatures(candidateContext,n);scores.indicator=mean(a.flatMap((row,i)=>row.map((v,k)=>100*Math.max(0,1-Math.abs(v-b[i][k])/.1))));}
  const r=ratios(weights);
  return {...scores,total:weightKeys.reduce((s,key)=>s+(scores[key]??0)*r[key],0)};
}
