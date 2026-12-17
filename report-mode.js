// Example mode for the company report. It runs only when ALL hold:
// REPORT_MOCK=1, the server is bound to loopback, and NODE_ENV is not production.
// In production the switch is ignored and a warning is printed at startup.
const LOOPBACK = new Set(['127.0.0.1', '::1', 'localhost']);

export function reportMockEnabled({ env = process.env, host = env.BIND_HOST || '127.0.0.1' } = {}) {
  if (env.REPORT_MOCK !== '1') return false;
  if (env.NODE_ENV === 'production') return false;
  return LOOPBACK.has(String(host));
}

export function reportModeWarning({ env = process.env, host = env.BIND_HOST || '127.0.0.1' } = {}) {
  if (env.REPORT_MOCK !== '1' || reportMockEnabled({ env, host })) return null;
  return env.NODE_ENV === 'production'
    ? '운영 환경에서는 REPORT_MOCK을 무시합니다. 기업 리포트 예시 모드가 꺼져 있습니다.'
    : '127.0.0.1이 아닌 주소에서는 기업 리포트 예시 모드를 켜지 않습니다.';
}
