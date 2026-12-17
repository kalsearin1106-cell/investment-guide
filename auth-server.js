import { randomBytes, randomUUID, createPublicKey, verify, createHash } from 'node:crypto';
import {createPasswordAuthProvider} from './password-auth-provider.js';
import { customerStore, isAdminUser } from './customer-store.js';
import { publicOrigin, requestOrigin } from './deployment-config.js';
import { withUserLock, withdrawalPending, deleteAccountData, lifecycleSequence, assertNoWithdrawalSince, accountDirectory } from './account-lifecycle.js';
import { policyConfig, isCurrentConsent, validateConsent, readConsent, registerConsent } from './consent-server.js';

const sessions = new Map();
const challenges = new Map();
let keyCache = { keys: [], expires: 0 };
const random = () => randomBytes(32).toString('base64url');
const fail = (status, message) => Object.assign(new Error(message), { status });
const cookies = req => Object.fromEntries((req.headers.cookie || '').split(';').map(s => s.trim().split('=')));
const cookie = (name, value, age) => `${name}=${value}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${age}${publicOrigin().startsWith('https:') ? '; Secure' : ''}`;
const cleanup = map => { for (const [id, item] of map) if (item.expires <= Date.now()) map.delete(id); };

export function authenticatedSession(req) {
  cleanup(sessions);
  return sessions.get(cookies(req).mpl_session) || null;
}

export function revokeUserSessions(userId, res) {
  for (const [id, session] of sessions) {
    if (session.user.id === userId) { session.revoked = true; sessions.delete(id); }
  }
  if (res) res.setHeader('Set-Cookie', ['mpl_session', 'mpl_login', 'mpl_visit'].map(name => cookie(name, '', 0)));
}

export async function verifyGoogleToken(token, clientId, nonce, keys) {
  if (typeof token !== 'string' || token.length > 12000) throw fail(401, 'Google 인증 정보가 올바르지 않습니다.');
  const parts = token.split('.');
  if (parts.length !== 3) throw fail(401, 'Google 인증 정보가 올바르지 않습니다.');
  const header = JSON.parse(Buffer.from(parts[0], 'base64url'));
  const payload = JSON.parse(Buffer.from(parts[1], 'base64url'));
  if (header.alg !== 'RS256' || typeof header.kid !== 'string') throw fail(401, 'Google 인증 서명을 확인할 수 없습니다.');
  if (!keys) {
    if (keyCache.expires <= Date.now()) {
      const res = await fetch('https://www.googleapis.com/oauth2/v3/certs', { signal: AbortSignal.timeout(8000) });
      if (!res.ok) throw fail(503, 'Google 인증 서버에 연결할 수 없습니다. 다시 시도해 주세요.');
      const data = await res.json();
      keyCache = { keys: data.keys, expires: Date.now() + Math.min(3600, Number(res.headers.get('cache-control')?.match(/max-age=(\d+)/)?.[1] || 300)) * 1000 };
    }
    keys = keyCache.keys;
  }
  const jwk = keys.find(key => key.kid === header.kid && key.kty === 'RSA');
  if (!jwk || !verify('RSA-SHA256', Buffer.from(`${parts[0]}.${parts[1]}`), createPublicKey({ key: jwk, format: 'jwk' }), Buffer.from(parts[2], 'base64url'))) throw fail(401, 'Google 인증 서명이 올바르지 않습니다.');
  const now = Math.floor(Date.now() / 1000);
  if (!['accounts.google.com', 'https://accounts.google.com'].includes(payload.iss) || payload.aud !== clientId || !Number.isFinite(payload.exp) || payload.exp <= now || !Number.isFinite(payload.iat) || payload.iat > now + 60 || payload.nonce !== nonce || typeof payload.sub !== 'string' || !payload.sub || payload.email_verified !== true || typeof payload.email !== 'string' || payload.email.length < 3 || payload.email.length > 320) throw fail(401, 'Google 인증 정보가 만료되었거나 일치하지 않습니다.');
  return { id: payload.sub, name: String(payload.name || ''), email: String(payload.email || '') };
}

async function body(req) {
  let raw = '';
  for await (const chunk of req) {
    raw += chunk;
    if (Buffer.byteLength(raw) > 16000) throw fail(413, '인증 요청이 너무 큽니다.');
  }
  try { return JSON.parse(raw); } catch { throw fail(400, '인증 요청 형식이 올바르지 않습니다.'); }
}

export function createAuthHandler({ storeFor = customerStore, root = accountDirectory, adminFor = isAdminUser, passwordFor=()=>createPasswordAuthProvider() } = {}) {
 const passwordAttempts=new Map(),signupAttempts=new Map();
 return async function handleAuth(req, res, url, json) {
  if (!url.pathname.startsWith('/api/auth/')) return false;
  const startedAt = lifecycleSequence();
  let createdIdentity=null,registrationCompleted=false;
  cleanup(sessions); cleanup(challenges);
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim() || '';
  const jar = cookies(req);
  try {
    const passwordProvider=passwordFor();
    if (req.method === 'GET' && url.pathname === '/api/auth/policies') {
      json(res, 200, policyConfig());
    } else if (req.method === 'GET' && url.pathname === '/api/auth/session') {
      const user = sessions.get(jar.mpl_session)?.user;
      json(res, 200, { user: user ? { ...user, isAdmin: await adminFor(user) } : null });
    } else if (req.method === 'GET' && url.pathname === '/api/auth/config') {
      if (!clientId&&!passwordProvider&&!sessions.has(jar.mpl_session)) { json(res, 200, { configured: false,passwordConfigured:false }); return true; }
      if (challenges.size >= 1000) throw fail(429, '잠시 후 다시 시도해 주세요.');
      const id = random(), csrf = random(), nonce = random();
      challenges.set(id, { csrf, nonce, expires: Date.now() + 600000 });
      res.setHeader('Set-Cookie', cookie('mpl_login', id, 600));
      json(res, 200, { configured: !!clientId, passwordConfigured:!!passwordProvider,demoProvisionConfigured:!!passwordProvider?.canProvision,usernameSignupConfigured:!!passwordProvider?.canRegister,clientId, csrf, nonce });
    } else if(req.method==='POST'&&url.pathname==='/api/auth/demo-setup'){
      const session=authenticatedSession(req);if(!session)throw fail(401,'운영자 로그인이 필요합니다.');
      if(!await adminFor(session.user))throw fail(403,'운영자만 시연 계정을 준비할 수 있습니다.');
      if(req.headers.origin!==requestOrigin(url)||!req.headers['content-type']?.startsWith('application/json'))throw fail(403,'허용되지 않은 계정 준비 요청입니다.');
      const data=await body(req);if(data?.csrf!==session.csrf)throw fail(403,'로그인 화면을 새로고침해 주세요.');
      if(!passwordProvider?.canProvision)throw fail(503,'시연 계정 관리 연결이 아직 준비되지 않았습니다.');
      json(res,200,await passwordProvider.provision(data.loginId,data.password));
    } else if (req.method === 'POST' && ['/api/auth/google', '/api/auth/password', '/api/auth/register', '/api/auth/complete', '/api/auth/logout'].includes(url.pathname)) {
      if (req.headers.origin !== requestOrigin(url) || !req.headers['content-type']?.startsWith('application/json')) throw fail(403, '허용되지 않은 인증 요청입니다.');
      const data = await body(req);
      if (!data || typeof data !== 'object' || Array.isArray(data)) throw fail(400, '인증 요청 형식이 올바르지 않습니다.');
      const challenge = challenges.get(jar.mpl_login);
      if (!challenge || challenge.csrf !== data.csrf) throw fail(403, '로그인 화면을 새로고침해 주세요.');
      if (url.pathname.endsWith('/logout')) {
        const session = sessions.get(jar.mpl_session); if (session) session.revoked = true;
        sessions.delete(jar.mpl_session);
        res.setHeader('Set-Cookie', cookie('mpl_session', '', 0));
        json(res, 200, { user: null });
      } else {
        let user;
        if (url.pathname.endsWith('/complete')) {
          if (!challenge.user) throw fail(401, '계정 인증을 먼저 진행해 주세요.');
          user = challenge.user;
        } else if(url.pathname.endsWith('/register')){
          if(!passwordProvider?.canRegister)throw fail(503,'아이디 회원가입 연결이 아직 준비되지 않았습니다.');
          validateConsent(data.consent);
          const now=Date.now();for(const[k,v]of signupAttempts)if(v.until<=now)signupAttempts.delete(k);
          if(signupAttempts.size>=2048)throw fail(429,'가입 요청이 많습니다. 잠시 후 다시 시도해 주세요.');
          // Caddy overwrites the rightmost forwarded address; the app listens on loopback only.
          const address=(String(req.headers['x-forwarded-for']||'').split(',').at(-1)||req.socket.remoteAddress||'unknown').trim();
          for(const [key,max]of [[createHash('sha256').update(address).digest('hex'),5],['global',50]]){
            const limit=signupAttempts.get(key)||{count:0,until:now+3600000};signupAttempts.set(key,limit);if(++limit.count>max)throw fail(429,'가입 요청이 많습니다. 잠시 후 다시 시도해 주세요.');
          }
          const identity=await passwordProvider.register(data.identifier,data.password);createdIdentity=identity.user.id;user=identity.user;challenge.user=user;challenge.identityExpiresAt=identity.expiresAt;
        } else if(url.pathname.endsWith('/password')){
          if(!passwordProvider)throw fail(503,'이메일 로그인 연결이 아직 준비되지 않았습니다.');
          const now=Date.now();for(const[k,v]of passwordAttempts)if(v.until<=now)passwordAttempts.delete(k);
          if(passwordAttempts.size>=2048)throw fail(429,'잠시 후 다시 시도해 주세요.');
          const key=createHash('sha256').update(String(data.identifier||'').trim().toLowerCase()).digest('hex');const limit=passwordAttempts.get(key)||{count:0,until:now+600000};if(++limit.count>8)throw fail(429,'로그인 시도가 많습니다. 잠시 후 다시 시도해 주세요.');passwordAttempts.set(key,limit);
          const identity=await passwordProvider.signIn(data.identifier,data.password);user=identity.user;challenge.user=user;challenge.identityExpiresAt=identity.expiresAt;challenge.expires=Math.min(challenge.expires,Date.now()+300000,identity.expiresAt);passwordAttempts.delete(key);
        }else {
          if (!clientId) throw fail(503, 'Google 로그인이 아직 설정되지 않았습니다.');
          try { user = await verifyGoogleToken(data.credential, clientId, challenge.nonce); }
          catch (error) { challenges.delete(jar.mpl_login); throw fail(error.status || 401, error.status ? error.message : 'Google 인증을 확인하지 못했습니다. 다시 시도해 주세요.'); }
          challenge.user = user;
          challenge.expires = Math.min(challenge.expires, Date.now() + 300000);
        }
        await withUserLock(user.id, async () => {
          assertNoWithdrawalSince(user.id, startedAt);
          // Recheck after waiting behind another login/withdrawal request.
          if (challenges.get(jar.mpl_login) !== challenge || challenge.expires <= Date.now()) throw fail(403, '로그인 화면을 새로고침해 주세요.');
          const store = storeFor();
          if (await withdrawalPending(user.id, root)) {
            await deleteAccountData(user.id, store, root);
            revokeUserSessions(user.id, res);
            challenges.delete(jar.mpl_login);
            throw fail(409, '이전 탈퇴 처리를 완료했습니다. 다시 로그인하면 새 계정으로 시작합니다.');
          }
          if (sessions.size >= 1000) throw fail(429, '잠시 후 다시 시도해 주세요.');
          let receipt;
          if (data.consent !== undefined || data.mode === 'signup' || url.pathname.endsWith('/complete')) {
            receipt = validateConsent(data.consent);
            await registerConsent(user, receipt, store, root);
          } else {
            receipt = await readConsent(user.id, store, root);
            if (!isCurrentConsent(receipt)) {
              json(res, 200, { requiresConsent: true });
              return;
            }
          }
          user = { ...user, usageConsent: receipt.usage_consent === true };
          if (store) {
            await store.profile(user, true);
            if (user.usageConsent) {
              const visit = /^[0-9a-f-]{36}$/i.test(jar.mpl_visit || '') ? jar.mpl_visit : randomUUID();
              await store.event({ event_id: randomUUID(), event_name: 'login', user_id: user.id, visit_id: visit, properties: {} }).catch(() => {});
            }
          }
          const previous = sessions.get(jar.mpl_session); if (previous) previous.revoked = true;
          sessions.delete(jar.mpl_session); challenges.delete(jar.mpl_login);
          const id = random();
          sessions.set(id, { user, csrf: random(), expires: Math.min(Date.now() + 3600000,challenge.identityExpiresAt||Infinity) });
          res.setHeader('Set-Cookie', [cookie('mpl_session', id, 3600), cookie('mpl_login', '', 0)]);
          registrationCompleted=true;json(res, 200, { user });
        });
      }
    } else json(res, 404, { error: { message: '요청한 인증 경로를 찾을 수 없습니다.' } });
  } catch (error) {
    if(createdIdentity&&!registrationCompleted){
      challenges.delete(jar.mpl_login);
      try{await withUserLock(createdIdentity,async()=>{await deleteAccountData(createdIdentity,storeFor(),root);await passwordFor()?.removeIdentity(createdIdentity);revokeUserSessions(createdIdentity);});}catch{error=fail(503,'가입 정리가 지연되고 있습니다. 잠시 후 다시 시도해 주세요.');}
    }
    json(res, error.status || 503, { error: { message: error.status ? error.message : '가입·로그인 또는 동의 기록 저장에 실패했습니다. 다시 시도해 주세요.', ...(error.code === 'invalid_consent' ? { code: error.code } : {}) } }); }
  return true;
 };
}

export const handleAuth = createAuthHandler();
