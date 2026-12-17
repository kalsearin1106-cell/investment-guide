import { randomUUID } from 'node:crypto';
import { ANONYMOUS_USAGE_VERSION } from './anonymous-usage-policy.js';
import { customerStore, isAdminUser } from './customer-store.js';
import { authenticatedSession } from './auth-server.js';
import { requestOrigin, publicOrigin } from './deployment-config.js';
import { withUserLock, assertSessionActive, assertAccountAvailable } from './account-lifecycle.js';
import { FEATURE_CATALOG, hasFeature } from './feature-catalog.js';

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const eventNames = new Set(['page_view','analysis','pattern','backtest','preset_save','feature_use']);
const fail = (status, message) => Object.assign(new Error(message), { status });
export const visitId = (req, guest = false) => {
  const name = guest ? 'mpl_guest_visit=' : 'mpl_visit=';
  const value = (req.headers.cookie || '').split(';').map(s => s.trim()).find(s => s.startsWith(name))?.slice(name.length);
  return uuid.test(value || '') ? value : randomUUID();
};
export function validateUsage(value, catalog = FEATURE_CATALOG) {
  if (!value || !uuid.test(value.id || '') || !eventNames.has(value.event)) throw fail(400, '이용 기록 형식이 올바르지 않습니다.');
  const properties = {};
  const input = value.properties || {};
  if (input.view !== undefined) {
    if (!hasFeature(input.view, catalog)) throw fail(400, '화면 이름이 올바르지 않습니다.');
    properties.view = input.view;
  }
  if (value.event === 'feature_use') {
    if (!hasFeature(input.feature, catalog) || !['view','run','save'].includes(input.action)) throw fail(400, '등록된 기능과 이용 유형을 확인해 주세요.');
    properties.feature = input.feature;
    properties.action = input.action;
  }
  if (input.symbol !== undefined) {
    if (typeof input.symbol !== 'string' || !/^[A-Za-z0-9.^:_-]{1,40}$/.test(input.symbol)) throw fail(400, '종목 식별자가 올바르지 않습니다.');
    properties.symbol = input.symbol;
  }
  if (input.timeframe !== undefined) {
    if (!['1d','1w','1m'].includes(input.timeframe)) throw fail(400, '차트 주기가 올바르지 않습니다.');
    properties.timeframe = input.timeframe;
  }
  return { event_id: value.id, event_name: value.event, properties };
}

export function createUsageHandler({ storeFor = customerStore, sessionFor = authenticatedSession, adminFor = isAdminUser, clock = Date.now, featureCatalog = FEATURE_CATALOG } = {}) {
  const limits = new Map();
  return async function handle(req, res, url, json) {
    if (url.pathname !== '/api/usage' && !url.pathname.startsWith('/api/admin/')) return false;
    try {
      const session = sessionFor(req);
      if (url.pathname.startsWith('/api/admin/')) {
        if (!session) throw fail(401, '운영자 계정으로 로그인해 주세요.');
        if (!await adminFor(session.user)) throw fail(403, '운영자만 접근할 수 있습니다.');
        if (req.method !== 'GET') throw fail(405, '지원하지 않는 요청입니다.');
        const store = storeFor();
        if (!store) throw fail(503, '고객 데이터 연결 준비 중입니다.');
        if (url.pathname === '/api/admin/summary') {
          const days = Number(url.searchParams.get('days') || 30);
          const audience = url.searchParams.get('audience') || 'all';
          if (!['all','member','guest'].includes(audience)) throw fail(400, '이용자 구분을 확인해 주세요.');
          if (!Number.isInteger(days) || days < 1 || days > 90) throw fail(400, '통계 기간을 확인해 주세요.');
          json(res, 200, await store.summary(days, audience));
        } else if (url.pathname === '/api/admin/customers') {
          const offset = Number(url.searchParams.get('offset') || 0);
          if (!Number.isInteger(offset) || offset < 0 || offset > 100000) throw fail(400, '목록 위치를 확인해 주세요.');
          const query = (url.searchParams.get('q') || '').trim();
          if (query && !/^[a-zA-Z0-9@.+_-]{1,150}$/.test(query)) throw fail(400, '이메일 또는 계정 ID를 입력해 주세요.');
          json(res, 200, { customers: await store.customers(offset, query), offset });
        } else if (url.pathname === '/api/admin/customer') {
          const id = url.searchParams.get('id') || '';
          if (!id || id.length > 150) throw fail(400, '회원을 선택해 주세요.');
          const customer = await store.customer(id);
          if (!customer) throw fail(404, '회원을 찾지 못했습니다.');
          json(res, 200, customer);
        } else throw fail(404, '운영자 경로를 찾지 못했습니다.');
        return true;
      }
      if (!['POST','DELETE'].includes(req.method)) throw fail(405, '지원하지 않는 요청입니다.');
      if (req.headers.origin !== requestOrigin(url) || !req.headers['content-type']?.startsWith('application/json')) throw fail(403, '허용되지 않은 이용 기록 요청입니다.');
      if (req.method === 'DELETE') {
        // Clear only the guest visit belonging to this browser, never member data.
        const current = (req.headers.cookie || '').split(';').map(s=>s.trim()).find(s=>s.startsWith('mpl_guest_visit='))?.slice(16);
        if (uuid.test(current || '')) {
          const store = storeFor();
          if (!store) throw fail(503, '통계 저장소에 연결하지 못했습니다.');
          await store.deleteGuestVisit(current);
        }
        res.setHeader('Set-Cookie', `mpl_guest_visit=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0${publicOrigin().startsWith('https:') ? '; Secure' : ''}`);
        json(res, 200, { cleared: true }); return true;
      }
      // Operator browsing is for service administration and must never enter usage analytics.
      if (session && await adminFor(session.user)) { json(res, 200, { recorded: false }); return true; }
      const anonymousConsent = !session && req.headers['x-anonymous-usage-consent'] === ANONYMOUS_USAGE_VERSION;
      if (session ? !session.user.usageConsent : !anonymousConsent) { json(res, 200, { recorded: false }); return true; }
      const address = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress).split(',').at(-1).trim();
      const now = clock();
      for (const [key, value] of limits) if (now - value.start >= 60000) limits.delete(key);
      if (!limits.has(address) && limits.size >= 2000) throw fail(429, '잠시 후 다시 시도해 주세요.');
      const limit = limits.get(address) || { start: now, count: 0 };
      if (++limit.count > 120) throw fail(429, '이용 기록 요청이 너무 많습니다.');
      limits.set(address, limit);
      let raw = '';
      for await (const chunk of req) {
        raw += chunk;
        if (Buffer.byteLength(raw) > 4096) throw fail(413, '이용 기록이 너무 큽니다.');
      }
      let value;
      try { value = JSON.parse(raw); } catch { throw fail(400, '이용 기록을 확인해 주세요.'); }
      const event = validateUsage(value, featureCatalog);
      const store = storeFor();
      if (!store) { json(res, 200, { recorded: false }); return true; }
      const visit = visitId(req, !session);
      let recorded;
      if (session) {
        recorded = await withUserLock(session.user.id, async () => {
          assertSessionActive(session);
          await assertAccountAvailable(session.user.id);
          return store.event({ ...event, visit_id: visit, user_id: session.user.id });
        });
      } else recorded = await store.event({ ...event, visit_id: visit, user_id: null }, { anonymousConsent: ANONYMOUS_USAGE_VERSION });
      if (recorded === false) { json(res, 200, { recorded: false }); return true; }
      res.setHeader('Set-Cookie', `${session ? 'mpl_visit' : 'mpl_guest_visit'}=${visit}; HttpOnly; SameSite=Strict; Path=/; Max-Age=1800${publicOrigin().startsWith('https:') ? '; Secure' : ''}`);
      json(res, 200, { recorded: true });
    } catch (error) { json(res, error.status || 503, { error: { message: error.status ? error.message : '고객 데이터 요청에 실패했습니다.' } }); }
    return true;
  };
}
export const handleUsage = createUsageHandler();
