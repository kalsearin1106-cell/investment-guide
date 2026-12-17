import { account, persist } from './account.js';
import { validateFeatureData, validateFeatureCollections, hasFeature } from './feature-catalog.js';
import { trackFeatureUsage } from './usage.js';

export function getFeatureData(id, fallback = {}) {
  if (!hasFeature(id)) throw new Error('등록되지 않은 기능입니다.');
  return structuredClone(account.data?.features?.[id] ?? fallback);
}

export async function saveFeatureData(id, value) {
  if (!account.user || !account.data) throw new Error('로그인 후 기능 자료를 저장해 주세요.');
  const data = validateFeatureData(id, value);
  account.data.features = validateFeatureCollections({ ...account.data.features, [id]: data });
  await persist();
  // Successful saves are counted only for members who opted in to usage statistics.
  await trackFeatureUsage(id, 'save');
}
