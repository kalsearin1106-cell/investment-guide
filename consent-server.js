import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile, rename, rm } from 'node:fs/promises';
import { dirname } from 'node:path';
import { accountFilename, accountDirectory } from './account-lifecycle.js';
import { policies, POLICY_VERSION } from './legal-documents.js';

export const POLICY_HASH = createHash('sha256').update(JSON.stringify(policies)).digest('hex');
export const policyConfig = () => ({ ...policies, hash: POLICY_HASH });
export const isCurrentConsent = value => value?.policy_version === POLICY_VERSION && value.policy_hash === POLICY_HASH && value.age_confirmed === true;
export function validateConsent(value) {
  if (!value || value.version !== POLICY_VERSION || value.hash !== POLICY_HASH || value.terms !== true || value.privacy !== true || value.transfer !== true || value.adult !== true || typeof value.usage !== 'boolean') {
    throw Object.assign(new Error('현재 약관과 개인정보·국외 처리 안내, 만 19세 이상 확인이 필요합니다.'), { status: 400, code: 'invalid_consent' });
  }
  return { policy_version: POLICY_VERSION, policy_hash: POLICY_HASH, accepted_at: new Date().toISOString(), age_confirmed: true, usage_consent: value.usage, policy_snapshot: policies };
}
export async function readConsent(userId, store, root = accountDirectory) {
  if (store) return store.consent(userId, POLICY_VERSION);
  try { return JSON.parse(await readFile(accountFilename(userId, root) + '.consent.json', 'utf8')); }
  catch (error) { if (error.code === 'ENOENT') return null; throw error; }
}
export async function registerConsent(user, receipt, store, root = accountDirectory) {
  if (store) { await store.register(user, receipt); return; }
  const filename = accountFilename(user.id, root) + '.consent.json', temp = filename + '.tmp';
  await mkdir(dirname(filename), { recursive: true });
  try { await writeFile(temp, JSON.stringify(receipt), 'utf8'); await rename(temp, filename); }
  finally { await rm(temp, { force: true }); }
}
