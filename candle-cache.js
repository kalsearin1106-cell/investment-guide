import {createResponseCache} from './response-cache.js';

// Keep history separately from quotes; refresh the newest page before reusing old bars.
export function createCandleLoader({fetchPage,now=Date.now,fullTtl=6*3600000}={}) {
  const cache=createResponseCache({now}),pending=new Map();
  const ordered=rows=>[...new Map(rows.map(c=>[c.timestamp,c])).values()].sort((a,b)=>Date.parse(a.timestamp)-Date.parse(b.timestamp));
  async function load(symbol,count,freshMs) {
    const old=cache.get(symbol);
    if(old&&old.rows.length>=count&&now()-old.checkedAt<freshMs)return old.rows.slice(-count);
    const first=await fetchPage({symbol,count:Math.min(200,count),before:''});
    const recent=ordered(first.candles||[]);
    if(!recent.length)throw new Error('시세 자료를 확인하지 못했습니다. 잠시 후 다시 조회해 주세요.');
    let rows=recent,fullAt=now();
    if(old&&old.rows.length>=count&&now()-old.fullAt<fullTtl){
      const byDate=new Map(old.rows.map(c=>[c.timestamp,c]));
      // Today's in-progress close can change without invalidating adjusted history.
      const overlap=recent.filter(c=>byDate.has(c.timestamp)&&c.timestamp!==old.rows.at(-1).timestamp);
      const stable=overlap.length&&overlap.every(c=>Number.isFinite(Number(c.closePrice))&&Number(c.closePrice)>0&&Math.abs(Number(byDate.get(c.timestamp).closePrice)/Number(c.closePrice)-1)<1e-6);
      if(stable){rows=ordered([...old.rows,...recent]);fullAt=old.fullAt;}
    }
    if(rows===recent){
      let before=first.nextBefore;
      let pages=1;
      while(rows.length<count&&before&&pages++<Math.ceil(count/200)+1){
        const page=await fetchPage({symbol,count:Math.min(200,count-rows.length),before});
        rows=ordered([...rows,...(page.candles||[])]);
        if(page.nextBefore===before)break;
        before=page.nextBefore;
      }
    }
    const current=cache.get(symbol);
    if(!current||current.rows.length<=rows.length)cache.set(symbol,{rows,checkedAt:now(),fullAt},fullTtl);
    return rows.slice(-count);
  }
  return (symbol,count,freshMs=60000)=>{
    const key=`${symbol}:${count}:${freshMs}`;
    if(!pending.has(key))pending.set(key,load(symbol,count,freshMs).finally(()=>pending.delete(key)));
    return pending.get(key);
  };
}
