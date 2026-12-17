import {createPasswordAuthProvider} from './password-auth-provider.js';
// Service credentials stay on the Oracle server. All identities come from verified sessions.
import { POLICY_VERSION } from './legal-documents.js';
import { ANONYMOUS_USAGE_VERSION } from './anonymous-usage-policy.js';
export function createCustomerStore({ origin = process.env.SUPABASE_URL, key = process.env.SUPABASE_SECRET_KEY, fetcher = fetch } = {}) {
  if (!origin && !key) return null;
  if (!origin || !key || !/^sb_secret_[A-Za-z0-9_-]+$/.test(key)) throw new Error('Supabase 서버 URL과 Secret key를 함께 설정해 주세요.');
  const url = new URL(origin);
  if (url.protocol !== 'https:' || !url.hostname.endsWith('.supabase.co') || url.pathname !== '/') throw new Error('Supabase 프로젝트 URL을 확인해 주세요.');
  async function request(path, { method = 'GET', body, prefer = '' } = {}) {
    let response;
    try {
      response = await fetcher(new URL('/rest/v1/' + path, url), {
        method, headers: { apikey: key, 'Content-Type': 'application/json', ...(prefer ? { Prefer: prefer } : {}) },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }), signal: AbortSignal.timeout(12000),
      });
    } catch { throw Object.assign(new Error('고객 데이터 저장소에 연결하지 못했습니다.'), { status: 503 }); }
    const payload = await response.json().catch(() => null);
    if (!response.ok) {
      const conflict = payload?.code === '40001';
      throw Object.assign(new Error(conflict ? '다른 탭에서 자료가 변경되었습니다. 새로고침해 주세요.' : '고객 데이터 저장소 요청에 실패했습니다.'), { status: conflict ? 409 : 503 });
    }
    return payload;
  }
  return {
    async isAdmin(user) {
      if (!user?.id || !user.email) return false;
      const rows = await request('finance_admins?singleton=eq.true&select=email&limit=1');
      return rows.length === 1 && rows[0].email === user.email.trim().toLowerCase();
    },
    async profile(user, login = false) {
      const existing = await request('customer_profiles?user_id=eq.' + encodeURIComponent(user.id) + '&select=user_id&limit=1');
      if (!login && existing.length) return;
      await request('customer_profiles?on_conflict=user_id', { method: 'POST', prefer: 'resolution=merge-duplicates', body: { user_id: user.id, email: user.email, last_login_at: new Date().toISOString() } });
    },
    async consent(userId, version) {
      const rows = await request('customer_consents?user_id=eq.' + encodeURIComponent(userId) + '&policy_version=eq.' + encodeURIComponent(version) + '&select=policy_version,policy_hash,accepted_at,age_confirmed,usage_consent&limit=1');
      return rows[0] || null;
    },
    async register(user, receipt) {
      return request('rpc/finance_register_customer', { method: 'POST', body: { p_user_id: user.id, p_email: user.email, p_receipt: receipt } });
    },
    async load(user, initial) {
      await this.profile(user);
      const path = 'customer_accounts?user_id=eq.' + encodeURIComponent(user.id) + '&select=revision,data';
      let rows = await request(path);
      if (!rows.length) {
        await request('customer_accounts?on_conflict=user_id', { method: 'POST', prefer: 'resolution=ignore-duplicates', body: { user_id: user.id, revision: initial.revision, data: initial.data } });
        rows = await request(path);
      }
      if (!rows[0]) throw Object.assign(new Error('계정 자료를 준비하지 못했습니다.'), { status: 503 });
      return rows[0];
    },
    async save(userId, revision, data) {
      const rows = await request('rpc/finance_save_account', { method: 'POST', body: { p_user_id: userId, p_revision: revision, p_data: data } });
      return rows[0];
    },
    async withdraw(userId) {
      const result=await request('rpc/finance_withdraw_account', { method: 'POST', body: { p_user_id: userId } });
      if(userId.startsWith('supabase:'))await createPasswordAuthProvider({env:{SUPABASE_URL:origin,SUPABASE_SECRET_KEY:key},fetcher}).removeIdentity(userId);
      return result;
    },
    async event(event, { anonymousConsent } = {}) {
      if (event.user_id ? !(await this.consent(event.user_id, POLICY_VERSION))?.usage_consent : anonymousConsent !== ANONYMOUS_USAGE_VERSION) return false;
      await request('usage_events?on_conflict=event_id', { method: 'POST', prefer: 'resolution=ignore-duplicates', body: event });
      return true;
    },
    deleteGuestVisit(visit) {
      if (!/^[0-9a-f-]{36}$/i.test(visit)) throw new Error('방문 식별자가 올바르지 않습니다.');
      return request('usage_events?user_id=is.null&visit_id=eq.' + encodeURIComponent(visit), { method: 'DELETE' });
    },
    summary(days = 30, audience = 'all') { return request('rpc/finance_admin_audience_summary', { method: 'POST', body: { p_days: days, p_audience: audience } }); },
    customers(offset = 0, query = '') {
      const params = new URLSearchParams({ select: 'user_id,email,joined_at,last_login_at', order: 'joined_at.desc', limit: '50', offset: String(offset) });
      if (query) {
        if (!/^[a-zA-Z0-9@.+_-]{1,150}$/.test(query)) throw Object.assign(new Error('검색 형식을 확인해 주세요.'), { status: 400 });
        const term = query.replace(/_/g, '\\_');
        params.set('or', `(email.ilike.*${term}*,user_id.ilike.*${term}*)`);
      }
      return request('customer_profiles?' + params);
    },
    async customer(userId) {
      const rows = await request('customer_profiles?user_id=eq.' + encodeURIComponent(userId) + '&select=*&limit=1');
      if (!rows[0]) return null;
      const saved = await request('customer_accounts?user_id=eq.' + encodeURIComponent(userId) + '&select=revision,data,updated_at&limit=1');
      return { profile: rows[0], account: saved[0] || null };
    },
  };
}
let instance;
export const customerStore = () => instance === undefined ? (instance = createCustomerStore()) : instance;
// Never authorize from browser input, user-editable metadata, or an environment allowlist.
export const isAdminUser = async user => {
  if (!user?.id || !user.email) return false;
  const store = customerStore();
  return store ? store.isAdmin(user) : false;
};
