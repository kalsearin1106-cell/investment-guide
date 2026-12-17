import { isDeepStrictEqual } from 'node:util';
import { createHash, randomUUID } from 'node:crypto';
import { mkdir, readFile, writeFile, rename, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { authenticatedSession, revokeUserSessions } from './auth-server.js';
import { withUserLock, assertSessionActive, withdrawalPending, assertAccountAvailable, deleteAccountData } from './account-lifecycle.js';
import { emptyPortfolio, validatePortfolio } from './portfolio-model.js';
import { validateHistory } from './portfolio-history-model.js';
import { requestOrigin } from './deployment-config.js';
import { customerStore } from './customer-store.js';
import { FEATURE_CATALOG, validateFeatureCollections } from './feature-catalog.js';
import {validateAccountResult,RESULT_LIMITS} from './account-result-snapshot.js';

const directory = new URL('./data/accounts/', import.meta.url);
const fail = (status, message) => Object.assign(new Error(message), { status });
const empty = () => ({ watchlist: [], presets: [], analyses: [], recent: [], journals: [], settings: {}, colors: {}, preferences: {}, imported: false, portfolio: emptyPortfolio(), portfolioHistory: [], features: {} });
const validSettings = value => value && typeof value === 'object' && !Array.isArray(value) && Object.entries(value).every(([key, amount]) => ['price','volume','volatility','indicator','fee','slippage'].includes(key) && Number.isFinite(amount) && amount >= 0 && amount <= (['fee','slippage'].includes(key) ? 5 : 100));

function validate(data, featureCatalog) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw fail(400, '저장 형식이 올바르지 않습니다.');
  const result = empty();
  for (const key of ['watchlist', 'presets', 'analyses', 'recent', 'journals']) {
    if (!Array.isArray(data[key]) || data[key].length > 500) throw fail(400, '자료는 종류별 최대 500개까지 저장할 수 있습니다.');
    const ids = new Set();
    for (const item of data[key]) {
      if (!item || typeof item.id !== 'string' || !/^[a-zA-Z0-9_-]{1,150}$/.test(item.id) || ids.has(item.id)) throw fail(400, '자료 식별자가 올바르지 않습니다.');
      ids.add(item.id);
      if(['recent','analyses'].includes(key)&&item.accountResult){try{validateAccountResult(item.accountResult,{type:item.type,stockSymbol:item.stock?.symbol});}catch{throw fail(400,'최근 분석 결과의 형식·크기·종목을 확인해 주세요.');}}
      if(key==='journals'&&item.snapshot?.replayRecord){const record=item.snapshot.replayRecord;try{validateAccountResult(record.accountResult,{type:item.type,stockSymbol:item.stock?.symbol});}catch{throw fail(400,'저장한 분석 결과의 형식을 확인해 주세요.');}}
      const stock = key === 'watchlist' ? item : item.stock;
      if (!stock || typeof stock.symbol !== 'string' || !stock.symbol || stock.symbol.length > 50 || typeof stock.name !== 'string' || typeof stock.market !== 'string') throw fail(400, '종목 정보가 올바르지 않습니다.');
      if (key === 'journals' && (!['pattern', 'backtest'].includes(item.type) || typeof item.name !== 'string' || !item.name.trim() || item.name.length > 100 || typeof item.memo !== 'string' || item.memo.length > 4000 || !item.snapshot || typeof item.snapshot !== 'object')) throw fail(400, '분석 이름·메모·결과를 확인해 주세요.');
      if (key === 'journals') {
        const snap = item.snapshot;
        if (snap.type !== item.type || !['1d','1w','1m'].includes(snap.timeframe) || !Number.isInteger(snap.selectionCount) || !Array.isArray(snap.rangeDates) || !validSettings(snap.settings) || !snap.result || !Array.isArray(item.type === 'pattern' ? snap.result.results : snap.result.cases) || (item.type === 'backtest' && !Array.isArray(snap.result.curve))) throw fail(400, '분석 조건과 결과 형식이 올바르지 않습니다.');
      }
      if (key === 'presets' && (!['1d','1w','1m'].includes(item.timeframe) || typeof item.name !== 'string' || !Array.isArray(item.selection) || item.selection.length !== 2 || item.selection.some(value => !Number.isInteger(value) || value < 0))) throw fail(400, '패턴 조건이 올바르지 않습니다.');
    }
    result[key] = data[key];
  }
  for (const key of ['settings', 'colors', 'preferences']) {
    if (!data[key] || typeof data[key] !== 'object' || Array.isArray(data[key])) throw fail(400, '설정 형식이 올바르지 않습니다.');
    result[key] = data[key];
  }
  result.imported = data.imported === true;
  result.portfolio = validatePortfolio(data.portfolio ?? emptyPortfolio());
  result.portfolioHistory = validateHistory(data.portfolioHistory);
  if(result.recent.reduce((sum,item)=>sum+(item.accountResult?JSON.stringify(item.accountResult).length:0),0)>RESULT_LIMITS.totalBytes)throw fail(400,'최근 분석 결과의 계정 보관 용량을 초과했습니다.');
  result.features = validateFeatureCollections(data.features, featureCatalog);
  if (!validSettings(result.settings)) throw fail(400, '분석 설정이 올바르지 않습니다.');
  const colorSets = [result.colors, ...result.presets.map(item => item.colors || {}), ...result.journals.map(item => item.snapshot.colors || {}), ...Object.values(result.preferences).map(item => item.colors || {})];
  if (colorSets.some(colors => Object.values(colors).some(color => typeof color !== 'string' || !/^#[a-fA-F0-9]{6}$/.test(color)))) throw fail(400, '차트 색상이 올바르지 않습니다.');
  for (const pref of Object.values(result.preferences)) {
    if (!pref || !['1d','1w','1m'].includes(pref.timeframe) || !pref.indicators || Object.values(pref.indicators).some(value => typeof value !== 'boolean')) throw fail(400, '주기·지표 설정이 올바르지 않습니다.');
  }
  return result;
}

export function createAccountHandler({ root = directory, sessionFor = authenticatedSession, storeFor = customerStore, revokeFor = revokeUserSessions, featureCatalog = FEATURE_CATALOG } = {}) {
  return async function handleAccount(req, res, url, json) {
    if (url.pathname !== '/api/account') return false;
    try {
      const session = sessionFor(req);
      if (!session) throw fail(401, '로그인이 만료되었습니다. 다시 로그인해 주세요.');
      await withUserLock(session.user.id, async () => {
        assertSessionActive(session);
        const filename = join(typeof root === 'string' ? root : fileURLToPath(root), createHash('sha256').update(session.user.id).digest('hex') + '.json');
        const store = storeFor();
        const readLocal = async () => {
          try { const saved = JSON.parse(await readFile(filename, 'utf8')); saved.data.portfolio ??= emptyPortfolio(); saved.data.portfolioHistory ??= []; return saved; }
          catch (error) { if (error.code === 'ENOENT') return { revision: 0, data: empty() }; throw error; }
        };
        const read = async () => store ? store.load(session.user, await readLocal()) : readLocal();
        if (req.method === 'GET') {
          if (await withdrawalPending(session.user.id, root)) {
            json(res, 200, { revision: 0, data: empty(), withdrawalPending: true, csrf: session.csrf, user: session.user });
            return;
          }
          const saved = await read();
          saved.data.features ??= {};
          json(res, 200, { ...saved, csrf: session.csrf, user: session.user });
        } else if (req.method === 'DELETE') {
          if (req.headers.origin !== requestOrigin(url) || req.headers['x-csrf-token'] !== session.csrf || !req.headers['content-type']?.startsWith('application/json')) throw fail(403, '허용되지 않은 탈퇴 요청입니다.');
          let raw = '';
          // Preserve Korean text split across request chunks.
          req.setEncoding?.('utf8');
          for await (const chunk of req) { raw += chunk; if (Buffer.byteLength(raw) > 4096) throw fail(413, '탈퇴 요청이 너무 큽니다.'); }
          let payload;
          try { payload = JSON.parse(raw); } catch { throw fail(400, '탈퇴 요청 형식이 올바르지 않습니다.'); }
          if (!payload || typeof payload !== 'object' || Array.isArray(payload) || payload.confirmation !== '탈퇴') throw fail(400, '탈퇴 확인 문구를 입력해 주세요.');
          try { await deleteAccountData(session.user.id, store, root); }
          catch { throw fail(503, '탈퇴 처리를 완료하지 못했습니다. 자료 삭제를 마치려면 탈퇴를 다시 시도해 주세요.'); }
          revokeFor(session.user.id, res);
          session.revoked = true;
          json(res, 200, { deleted: true });
        } else if (req.method === 'PUT') {
          if (req.headers.origin !== requestOrigin(url) || req.headers['x-csrf-token'] !== session.csrf || !req.headers['content-type']?.startsWith('application/json')) throw fail(403, '허용되지 않은 저장 요청입니다.');
          await assertAccountAvailable(session.user.id, root);
          let raw = '';
          // Preserve Korean text split across request chunks.
          req.setEncoding?.('utf8');
          for await (const chunk of req) { raw += chunk; if (Buffer.byteLength(raw) > 4 * 1024 * 1024) throw fail(413, '저장 자료가 너무 큽니다. 기록을 정리해 주세요.'); }
          let payload;
          try { payload = JSON.parse(raw); } catch { throw fail(400, '저장 요청 형식이 올바르지 않습니다.'); }
          const data = validate(payload.data, featureCatalog);
          const update = async () => {
            const saved = await read();
            if (payload.revision !== saved.revision) throw fail(409, '다른 탭에서 자료가 변경되었습니다. 입력 내용을 복사한 뒤 새로고침해 주세요.');
            // Older tabs do not send the new namespace; preserve newer feature data in that case.
            if (!Object.hasOwn(payload.data, 'features')) data.features = saved.data.features ?? {};
            for (const record of data.portfolioHistory) {
              const old = saved.data.portfolioHistory?.find(item => item.id === record.id);
              if (old && ['portfolio','valuation','createdAt','cashFlow'].some(key => !isDeepStrictEqual(old[key],record[key]))) throw fail(400, '저장 당시 자산·가격·환율·입출금은 변경할 수 없습니다. 새 기록으로 저장해 주세요.');
            }
            for (const entry of data.journals) {
              const old = saved.data.journals.find(item => item.id === entry.id);
              if (old && (!isDeepStrictEqual(old.snapshot,entry.snapshot) || !isDeepStrictEqual(old.stock,entry.stock) || old.type !== entry.type || old.createdAt !== entry.createdAt)) throw fail(400, '저장 당시 분석 결과는 변경할 수 없습니다. 새 기록으로 저장해 주세요.');
            }
            if (store) {
              const next = await store.save(session.user.id, saved.revision, data);
              const visit = (req.headers.cookie || '').split(';').map(s => s.trim()).find(s => s.startsWith('mpl_visit='))?.slice(10);
            if (session.user.usageConsent) await store.event({ event_id: randomUUID(), event_name: 'account_save', user_id: session.user.id, visit_id: /^[0-9a-f-]{36}$/i.test(visit || '') ? visit : randomUUID(), properties: {} }).catch(() => {});
              return next;
            }
            await mkdir(root, { recursive: true });
            const temp = filename + '.' + randomUUID() + '.tmp';
            const next = { revision: saved.revision + 1, data };
            try { await writeFile(temp, JSON.stringify(next), 'utf8'); await rename(temp, filename); }
            finally { await rm(temp, { force: true }).catch(() => {}); }
            return next;
          };
          json(res, 200, await update());
        } else json(res, 405, { error: { message: '지원하지 않는 요청입니다.' } });
      });
    } catch (error) { json(res, error.status || 503, { error: { message: error.status ? error.message : '계정 자료를 읽거나 저장하지 못했습니다. 다시 시도해 주세요.' } }); }
    return true;
  };
}

export const handleAccount = createAccountHandler();
