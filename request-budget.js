// Application safety budgets, not a claim about a provider's contractual quota.
export function configuredRequestBudget(prefix,env=process.env) {
  const read=(suffix,fallback)=>{
    const raw=env[`${prefix}_${suffix}`];if(raw===undefined||raw==='')return fallback;
    const value=Number(raw);if(!Number.isSafeInteger(value)||value<1)throw new Error(`${prefix}_${suffix}는 양의 정수여야 합니다.`);
    return value;
  };
  return createRequestBudget({maxPerMinute:read('REQUESTS_PER_MINUTE',240),maxPerDay:read('REQUESTS_PER_DAY',20000)});
}
export function createRequestBudget({maxPerMinute=240,maxPerDay=20000,now=Date.now}={}) {
  let day='', daily=0, starts=[], blockedUntil=0;
  const limited=retryAfter=>Object.assign(new Error('조회 한도에 도달했습니다. 잠시 후 다시 조회해 주세요.'),{status:429,code:'rate-limit-exceeded',retryAfter});
  return {
    reserve() {
      const time=now(), date=new Date(time+9*3600000).toISOString().slice(0,10);
      if(date!==day){day=date;daily=0;}
      starts=starts.filter(t=>time-t<60000);
      const midnight=Date.parse(date+'T00:00:00+09:00')+86400000;
      if(time<blockedUntil)throw limited(Math.max(1,Math.ceil((blockedUntil-time)/1000)));
      if(daily>=maxPerDay)throw limited(Math.max(1,Math.ceil((midnight-time)/1000)));
      if(starts.length>=maxPerMinute)throw limited(Math.max(1,Math.ceil((starts[0]+60000-time)/1000)));
      starts.push(time);daily++;
    },
    cooldown(seconds) { if(Number.isFinite(seconds)&&seconds>0)blockedUntil=Math.max(blockedUntil,now()+seconds*1000); },
  };
}
