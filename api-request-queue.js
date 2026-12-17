import { requestJson } from './fetch-json.js';
// Limit concurrent requests, space their starts, and share upstream cooldowns.
export function createApiRequestQueue({request, delay=ms=>new Promise(resolve=>setTimeout(resolve,ms)), now=Date.now, gap=500, maxConcurrent=1, adaptive=false, timeoutMs=30000, maxWaitMs=30000, maxPending=128}={}) {
  let active=0,lastStart=-Infinity,startGate=Promise.resolve(),cooldown=0,currentGap=gap,learnedGap=gap,lastLimited=-Infinity;
  const waiting=[];
  const timedOut=()=>Object.assign(new Error('시세 요청 대기 시간이 초과되었습니다. 잠시 후 다시 시도해 주세요.'),{status:504,code:'upstream_queue_timeout'});
  const acquire=()=>active<maxConcurrent?(active++,Promise.resolve()):new Promise((resolve,reject)=>{
    if(waiting.length>=maxPending)return reject(Object.assign(new Error('시세 조회가 많습니다. 잠시 후 다시 시도해 주세요.'),{status:503,code:'upstream_queue_full',retryAfter:1}));
    const entry={resolve:()=>{clearTimeout(entry.timer);resolve();}};
    entry.timer=setTimeout(()=>{const index=waiting.indexOf(entry);if(index>=0)waiting.splice(index,1);reject(timedOut());},maxWaitMs);
    waiting.push(entry);
  });
  const release=()=>{const next=waiting.shift();if(next)next.resolve();else active--;};
  const start=(deadline)=>{
    const turn=startGate.catch(()=>{}).then(async()=>{
      if(adaptive&&now()-lastLimited>=30000)currentGap=learnedGap;
      let wait=Math.max(0,currentGap-(now()-lastStart),cooldown-now());
      do {
        const remaining=deadline-now();
        if(remaining<=0)throw timedOut();
        // Keep the provider cooldown, but never leave a user waiting for minutes.
        if(wait>=remaining){
          if(cooldown>now())throw Object.assign(new Error('시세 API 호출 한도에 도달했습니다. 잠시 후 다시 시도해 주세요.'),{status:429,code:'rate-limit-exceeded',retryAfter:Math.ceil((cooldown-now())/1000)});
          throw timedOut();
        }
        await delay(wait);
        wait=Math.max(0,currentGap-(now()-lastStart),cooldown-now());
      } while(wait>0);
      lastStart=now();
    });
    startGate=turn;
    return turn;
  };
  return async (...args)=>{
    const deadline=now()+maxWaitMs;
    await acquire();
    try {
      for(let attempt=0;attempt<4;attempt++) {
        await start(deadline);
        const { response, payload } = await requestJson(request, args, Math.max(1,Math.min(timeoutMs,deadline-now())));
        const limited=response.status===429||['rate-limit-exceeded','rate_limited'].includes(payload?.error?.code);
        const limit=Number(response.headers.get('x-ratelimit-limit'));
        if(adaptive&&limit>0&&Number.isFinite(limit)){
          learnedGap=Math.max(gap,Math.ceil(1100/limit));
          currentGap=Math.max(currentGap,learnedGap);
        }
        if(limited)lastLimited=now();
        if(!limited)return {response,payload};
        const header=response.headers.get('retry-after');
        const retryAfter=header?(Number.isFinite(Number(header))?Number(header)*1000:Math.max(0,Date.parse(header)-now())):0;
        if(adaptive)currentGap=Math.min(5000,Math.max(currentGap*2,500));
        cooldown=Math.max(cooldown,now()+Math.max(1000*2**attempt,Number.isFinite(retryAfter)?retryAfter:0));
        if(retryAfter>30000||attempt===3)return {response,payload};
      }
    } finally { release(); }
  };
}
