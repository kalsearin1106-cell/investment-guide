import {calculateIchimoku} from './ichimoku.js';
import {aggregateCandles} from './candle-periods.js';
function sma(values, period) {
  return values.map((_, index) => index < period - 1 ? null : values.slice(index - period + 1, index + 1).reduce((a, b) => a + b, 0) / period);
}
function ema(values, period) {
  const k = 2 / (period + 1);
  let last = values[0];
  return values.map((value, index) => index ? (last = value * k + last * (1 - k)) : last);
}
function rollingMid(candles, period) {
  return candles.map((_,index) => {
    if (index < period-1) return null;
    const window = candles.slice(index-period+1,index+1);
    return (Math.max(...window.map(c=>c.high))+Math.min(...window.map(c=>c.low)))/2;
  });
}
function rsi(values, period = 14) {
  const result = Array(values.length).fill(null);
  if (values.length <= period) return result;
  let gains=0,losses=0;
  for(let i=1;i<=period;i++){const change=values[i]-values[i-1];gains+=Math.max(0,change);losses+=Math.max(0,-change);}
  let avgGain=gains/period,avgLoss=losses/period;
  result[period]=avgLoss===0?(avgGain===0?null:100):100-100/(1+avgGain/avgLoss);
  for(let i=period+1;i<values.length;i++){const change=values[i]-values[i-1];avgGain=(avgGain*(period-1)+Math.max(0,change))/period;avgLoss=(avgLoss*(period-1)+Math.max(0,-change))/period;result[i]=avgLoss===0?(avgGain===0?null:100):100-100/(1+avgGain/avgLoss);}
  return result;
}
export function indicators(candles) {
  const closes = candles.map(c => c.close);
  const ma5 = sma(closes, 5);
  const ma20 = sma(closes, 20);
  const ma60 = sma(closes, 60);
  const ma120 = sma(closes, 120);
  const ema12 = ema(closes, 12);
  const ema26 = ema(closes, 26);
  const macd = ema12.map((value, index) => value - ema26[index]);
  const signal = ema(macd, 9);
  const bollinger = closes.map((_, index) => {
    if (index < 19) return null;
    const window = closes.slice(index - 19, index + 1);
    const mean = window.reduce((a, b) => a + b, 0) / 20;
    const sd = Math.sqrt(window.reduce((sum, value) => sum + (value - mean) ** 2, 0) / 20);
    return { upper: mean + 2 * sd, lower: mean - 2 * sd };
  });
  const {conversion,base,spanA,spanB,lagging} = calculateIchimoku(candles);
  return { ma5, ma20, ma60, ma120, macd, signal, bollinger, conversion, base, spanA, spanB, lagging, rsi:rsi(closes) };
}
export function bandRegime(bands, means) {
  const widths = bands.map((band,index)=>band && means[index]>0 ? (band.upper-band.lower)/means[index]*100 : null);
  const current = widths.at(-1);
  const prior = widths.slice(0,-1).filter(Number.isFinite).slice(-120);
  const fiveDaysAgo = widths.at(-6);
  // Midrank makes a constant history neutral rather than an artificial squeeze.
  const rank = prior.length>=60 && Number.isFinite(current)
    ? (prior.filter(value=>value<current).length + prior.filter(value=>value===current).length/2)/prior.length*100 : null;
  const change = fiveDaysAgo>0 && Number.isFinite(current) ? (current/fiveDaysAgo-1)*100 : null;
  const compressed = current>0 && rank!==null && rank<=20;
  const expanded = rank!==null && rank>=80 && change!==null && change>=20;
  return { current, fiveDaysAgo, rank, change, comparisonCount:prior.length, compressed, expanded };
}


// Compute before cropping. Otherwise long averages disappear on the left of the
// chart even when the requested history contains enough observations.
export function chartIndicators(raw,timeframe,visible) {
  const data=indicators(aggregateCandles(raw,timeframe));
  return Object.fromEntries(Object.entries(data).map(([k,v])=>[k,v.slice(-visible.length)]));
}
export function quoteUnit(stock,payload) {
  if(stock.currency)return stock.currency;
  if(/\.T$/.test(stock.symbol)||['JP','TOPIX','NIKKEI'].includes(stock.market))return 'JPY';
  if(/\.DE$/.test(stock.symbol)||['DE','DAX'].includes(stock.market))return 'EUR';
  return payload?.currency||payload?.current?.currency||(['KOSPI','KOSDAQ'].includes(stock.market)?'KRW':'USD');
}
const ok=Number.isFinite;
const pct=(a,b)=>ok(a)&&ok(b)&&b>0?(a/b-1)*100:null;
const avg=a=>a.reduce((s,v)=>s+v,0)/a.length;
const sign=x=>!ok(x)||Math.abs(x)<1e-9?0:Math.sign(x);
const cross=(a,b)=>!ok(a)||!ok(b)?0:b>0&&a<=0?1:b<0&&a>=0?-1:0;
export function readSeries(bars,start=0) {
  if(!bars.length)return null;
  const d=indicators(bars),last=bars.at(-1),n=bars.length,close=last.close;
  const ma={};
  for(const k of [5,20,60,120]){
    const line=d['ma'+k],now=line.at(-1),prev=line.at(-2);
    const diff=pct(close,now),slope=pct(now,line.at(-6));
    ma[k]={now,prev,diff,slope,side:sign(diff),cross:cross(pct(bars.at(-2)?.close,prev),diff)};
  }
  const spread=(a,b,off)=>ok(d[a].at(off))&&ok(d[b].at(off))?d[a].at(off)-d[b].at(off):null;
  const gap=spread('macd','signal',-1),prior=spread('macd','signal',-2);
  const macd=n>=35?{line:d.macd.at(-1),signal:d.signal.at(-1),gap,prior,cross:cross(prior,gap),side:sign(gap),change:sign(gap-prior)}:null;
  const rsi=d.rsi.at(-1),prevRsi=d.rsi.at(-2);
  const band=d.bollinger.at(-1),width=bandRegime(d.bollinger,d.ma20);
  const position=band?.upper>band?.lower?100*(close-band.lower)/(band.upper-band.lower):null;
  const vols=bars.slice(-25).map(c=>c.volume);
  let volume=null;
  if(vols.length===25&&vols.every(x=>ok(x)&&x>=0)){
    const base=avg(vols.slice(0,20)),recent=avg(vols.slice(-5));
    if(base>0)volume={base,recent,ratio:recent/base};
  }
  const a=d.spanA.at(-1),b=d.spanB.at(-1);
  const cloud=ok(a)&&ok(b)?{high:Math.max(a,b),low:Math.min(a,b),side:close>Math.max(a,b)?1:close<Math.min(a,b)?-1:0,conversion:d.conversion.at(-1),base:d.base.at(-1)}:null;
  const prior20=bars.slice(-21,-1);
  const channel=n>=21?{high:Math.max(...prior20.map(c=>c.high)),low:Math.min(...prior20.map(c=>c.low))}:null;
  const five=pct(close,bars.at(-6)?.close);
  const selection=bars.slice(start);
  let peak=selection[0],dd=0,from=null,to=null;
  for(const x of selection){
    if(x.close>peak.close)peak=x;
    const decline=pct(x.close,peak.close);
    if(ok(decline)&&decline<dd){dd=decline;from=peak.timestamp;to=x.timestamp}
  }
  const priceDir=ma[20].side;
  // Use the same four-bar slope rule as the detailed daily assessment.
  const slope4=sign(pct(ma[20].now,d.ma20.at(-5)));
  const trend=macd&&priceDir===slope4&&priceDir===sign(macd.line)?priceDir:0;
  return {n,end:last.timestamp,close,ma,macd,rsi,prevRsi,band,width,position,volume,cloud,channel,five,trend,slope4,priceDir,
    maCross:cross(spread('ma5','ma20',-2),spread('ma5','ma20',-1)),
    range:{count:selection.length,change:selection.length>1?pct(close,selection[0].close):null,start:selection[0].timestamp,peak:peak.close,dd,from,to,drawdown:pct(close,peak.close)}};
}
export function readPeriods(raw,timeframe,selected) {
  if(!selected?.length)return null;
  // Slice before aggregation. Aggregating the entire week/month would leak
  // future sessions when the comparison point falls in the middle of it.
  const end=selected.at(-1).timestamp;
  const known=raw.filter(c=>c.timestamp<=end);
  if(!known.length)return null;
  const frames={};
  for(const tf of ['1d','1w','1m']){
    const bars=aggregateCandles(known,tf);
    frames[tf]=readSeries(bars,tf===timeframe?Math.max(0,bars.length-selected.length):0);
  }
  return {frames,tf:timeframe,primary:frames[timeframe],historical:end!==raw.at(-1).timestamp};
}
