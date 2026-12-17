import {createRequestBudget} from './request-budget.js';

// Budgets count worker jobs. A library job can make multiple HTTP requests.
export function createResourcePolicy({gap=1000,ttl=60000,maxEntries=128,maxPending=16,maxPerMinute=30,maxPerDay=1000,now=Date.now,delay=ms=>new Promise(r=>setTimeout(r,ms))}={}) {
  const cache=new Map(),pending=new Map(),budget=createRequestBudget({maxPerMinute,maxPerDay,now});
  let tail=Promise.resolve(),waiting=0,lastStart=-Infinity;
  return function reuse(key,load,cacheMs=ttl) {
    const saved=cache.get(key);
    if(saved&&now()-saved.at<cacheMs)return Promise.resolve(saved.value);
    if(pending.has(key))return pending.get(key);
    if(waiting>=maxPending)return Promise.reject(Object.assign(new Error('조회가 많습니다. 잠시 후 다시 조회해 주세요.'),{status:429,retryAfter:10}));
    const queuedAt=now();waiting++;
    const job=tail.catch(()=>{}).then(async()=>{
      if(now()-queuedAt>=30000)throw Object.assign(new Error('조회 대기 시간이 초과되었습니다.'),{status:504});
      const wait=Math.max(0,gap-(now()-lastStart));
      if(now()-queuedAt+wait>=30000)throw Object.assign(new Error('조회 대기 시간이 초과되었습니다.'),{status:504});
      await delay(wait);budget.reserve();lastStart=now();
      try {
        const value=await load();
        if(cache.size>=maxEntries)cache.delete(cache.keys().next().value);
        cache.set(key,{value,at:now()});return value;
      } catch(error) {
        if(error.status===429){error.retryAfter=Math.max(60,error.retryAfter||0);budget.cooldown(error.retryAfter);}
        throw error;
      }
    }).finally(()=>{waiting--;pending.delete(key);});
    tail=job;pending.set(key,job);return job;
  };
}
