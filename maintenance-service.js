import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { authenticatedSession } from './auth-server.js';
import { isAdminUser } from './customer-store.js';
import { requestOrigin } from './deployment-config.js';

const dataDirectory = fileURLToPath(new URL('./data/', import.meta.url));
const fail = (status, message) => Object.assign(new Error(message), { status });

export function createMaintenanceHandler({ filename = join(dataDirectory, 'maintenance.json'), sessionFor = authenticatedSession, adminFor = isAdminUser } = {}) {
  async function readState() {
    try {
      const state = JSON.parse(await readFile(filename, 'utf8'));
      return { enabled: state.enabled === true, updatedAt: typeof state.updatedAt === 'string' ? state.updatedAt : null };
    } catch (error) {
      if (error.code === 'ENOENT') return { enabled: false, updatedAt: null };
      throw error;
    }
  }

  return async function handleMaintenance(req, res, url, json) {
    if (url.pathname !== '/api/maintenance' && url.pathname !== '/api/admin/maintenance') return false;
    try {
      if (url.pathname === '/api/maintenance') {
        if (req.method !== 'GET') throw fail(405, 'GET 요청만 지원합니다.');
        json(res, 200, await readState());
        return true;
      }

      const session = sessionFor(req);
      if (!session) throw fail(401, '운영자 계정으로 로그인해 주세요.');
      if (!await adminFor(session.user)) throw fail(403, '운영자만 접근할 수 있습니다.');
      if (req.method === 'GET') {
        json(res, 200, { ...await readState(), csrf: session.csrf });
        return true;
      }
      if (req.method !== 'POST') throw fail(405, '지원하지 않는 요청입니다.');
      if (req.headers.origin !== requestOrigin(url) || req.headers['x-csrf-token'] !== session.csrf || !req.headers['content-type']?.startsWith('application/json')) throw fail(403, '허용되지 않은 설정 변경 요청입니다.');
      let raw = '';
      for await (const chunk of req) {
        raw += chunk;
        if (Buffer.byteLength(raw) > 1024) throw fail(413, '요청이 너무 큽니다.');
      }
      let input;
      try { input = JSON.parse(raw); } catch { throw fail(400, '설정 내용을 확인해 주세요.'); }
      if (!input || typeof input.enabled !== 'boolean') throw fail(400, '점검 상태를 확인해 주세요.');
      const state = { enabled: input.enabled, updatedAt: new Date().toISOString() };
      await mkdir(dataDirectory, { recursive: true });
      const temporary = `${filename}.${process.pid}.${randomUUID()}.tmp`;
      await writeFile(temporary, JSON.stringify(state), { mode: 0o600 });
      await rename(temporary, filename);
      json(res, 200, state);
      return true;
    } catch (error) {
      json(res, error.status || 503, { error: { message: error.status ? error.message : '점검 설정을 저장하지 못했습니다.' } });
      return true;
    }
  };
}

export const handleMaintenance = createMaintenanceHandler();
