import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const accountDirectory = new URL('./data/accounts/', import.meta.url);
const jobs = new Map();
let sequence = 0;
const withdrawals = new Map();
export const lifecycleSequence = () => sequence;
export function assertNoWithdrawalSince(userId, startedAt) {
  if ((withdrawals.get(userId)?.sequence || 0) > startedAt) throw Object.assign(new Error('탈퇴 처리 중 계정 인증이 중단되었습니다. 로그인 화면에서 다시 시작해 주세요.'), { status: 409 });
}
export function accountFilename(userId, root = accountDirectory) {
  return join(typeof root === 'string' ? root : fileURLToPath(root), createHash('sha256').update(userId).digest('hex') + '.json');
}
// Login, reads, saves, usage and withdrawal share one queue per verified user.
export async function withUserLock(userId, action) {
  const job = (jobs.get(userId) || Promise.resolve()).catch(() => {}).then(action);
  jobs.set(userId, job);
  try { return await job; }
  finally { if (jobs.get(userId) === job) jobs.delete(userId); }
}
export function assertSessionActive(session) {
  if (!session || session.revoked || (session.expires !== undefined && session.expires <= Date.now())) throw Object.assign(new Error('로그인이 만료되었습니다. 다시 로그인해 주세요.'), { status: 401 });
}
export async function withdrawalPending(userId, root = accountDirectory) {
  try { await readFile(accountFilename(userId, root) + '.withdrawal'); return true; }
  catch (error) { if (error.code === 'ENOENT') return false; throw error; }
}
export async function assertAccountAvailable(userId, root = accountDirectory) {
  if (await withdrawalPending(userId, root)) throw Object.assign(new Error('탈퇴 처리가 완료되지 않았습니다. 마이페이지에서 탈퇴를 다시 시도해 주세요.'), { status: 409 });
}
// The durable marker prevents legacy files being imported after a timeout/restart.
// Run only inside withUserLock. Every delete is idempotent for safe retries.
export async function deleteAccountData(userId, store, root = accountDirectory) {
  const filename = accountFilename(userId, root), marker = filename + '.withdrawal';
  await mkdir(typeof root === 'string' ? root : fileURLToPath(root), { recursive: true });
  await writeFile(marker, 'pending', 'utf8');
  const now = Date.now();
  for (const [id, item] of withdrawals) if (now - item.at > 600000) withdrawals.delete(id);
  withdrawals.set(userId, { sequence: ++sequence, at: now });
  if (store) await store.withdraw(userId);
  await rm(filename, { force: true });
  await rm(filename + '.consent.json', { force: true });
  await rm(marker, { force: true });
}
