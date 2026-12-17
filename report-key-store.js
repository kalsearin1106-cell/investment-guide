// Holds one AI service key in this module's memory only — never in localStorage,
// sessionStorage, cookies, IndexedDB, Cache, the URL, history or the console.
// It is erased after 30 minutes without use, on clear(), and when the page is
// closed or reloaded (the memory goes with the page).
export const IDLE_MS = 30 * 60 * 1000;

export function createKeyStore({ idleMs = IDLE_MS, onExpire = () => {}, timers = globalThis } = {}) {
  let key = null, service = null, timer = null;
  const stop = () => { if (timer) timers.clearTimeout(timer); timer = null; };
  // unref: in Node (tests) a pending expiry must not keep the process alive; browsers ignore it.
  const arm = () => { stop(); timer = timers.setTimeout(() => { wipe(); onExpire(); }, idleMs); timer?.unref?.(); };
  const wipe = () => { key = null; service = null; stop(); };
  return {
    set(nextService, nextKey) { key = String(nextKey); service = nextService; arm(); },
    // Each use restarts the 30-minute window.
    use() { if (!key) throw Object.assign(new Error('API 키가 지워졌습니다. 다시 입력해 주세요.'), { code: 'key_missing' }); arm(); return { service, key }; },
    has: () => key !== null,
    service: () => service,
    clear: wipe,
    // Keeps the key out of JSON.stringify / console output by accident.
    toJSON: () => ({ hasKey: key !== null, service }),
  };
}
