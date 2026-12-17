// Register each feature once. Account storage, usage validation and admin labels share this catalog.
export const FEATURE_CATALOG = Object.freeze({
  home: { title: '홈' },
  analysis: { title: '종목 분석' },
  'technical-reading': { title: '기술적 지표 해석', fields: { timeframe:'차트 주기' } },
  'derivatives-research': { title: '선물·옵션 연구', fields: { action:'분석·저장' } },
  financial: { title: '재무 상태' },
  trade: { title: '대한민국 수출입' },
  pattern: { title: '패턴 검색' },
  backtest: { title: '백테스트' },
  saved: { title: '저장한 분석' },
  recent: { title: '최근 분석' },
  'recent-results': { title: '최근 분석 결과 다시 보기', fields: { cacheState: '계정 저장·기기 임시·저장 실패', accountResult: '계정에 보관한 실행 결과', savedAt: '실행 당시 기준 시각' } },
  settings: { title: '분석 설정' },
  'display-layout': { title: '화면 보기', fields: { mode: '모바일·PC 보기' } },
  'display-theme': { title: '화면 테마', fields: { mode: '화면 모드' } },
  mypage: { title: '마이페이지' },
  portfolio: { title: '포트폴리오' },
  watchlist: { title: '관심종목' },
  'my-pattern-analysis': { title: '나의 패턴 분석' },
  'data-quality': { title: '데이터 품질' },
  'portfolio-history': { title: '포트폴리오 변화 기록' },
});

export const ACCOUNT_SECTION_LABELS = Object.freeze({
  watchlist: '관심종목', analyses: '저장한 분석', presets: '프리셋', journals: '분석 기록',
  recent: '최근 분석', portfolio: '포트폴리오', portfolioHistory: '포트폴리오 변화 기록',
  settings: '분석 설정', colors: '차트 색상', preferences: '종목별 차트 설정',
});
export const hasFeature = (id, catalog = FEATURE_CATALOG) => typeof id === 'string' && /^[a-z][a-z0-9-]{0,63}$/.test(id) && Object.hasOwn(catalog, id);
export const featureTitle = (id, catalog = FEATURE_CATALOG) => hasFeature(id, catalog) ? catalog[id].title : String(id ?? '');
export const sectionTitle = key => key.startsWith('features.') ? featureTitle(key.slice(9)) : ACCOUNT_SECTION_LABELS[key] || key;
const fail = message => Object.assign(new Error(message), { status: 400 });
const plain = value => value && typeof value === 'object' && [Object.prototype, null].includes(Object.getPrototypeOf(value));
const forbidden = new Set(['__proto__', 'prototype', 'constructor', 'password', 'apikey', 'clientsecret', 'accesstoken', 'refreshtoken', 'credential', 'csrf', 'secretkey']);

export function validateFeatureData(id, value, catalog = FEATURE_CATALOG) {
  if (!hasFeature(id, catalog)) throw fail('등록되지 않은 기능입니다.');
  if (!Array.isArray(value) && !plain(value)) throw fail('기능 자료는 객체 또는 목록으로 저장해 주세요.');
  let nodes = 0;
  const check = (item, depth) => {
    if (++nodes > 10000 || depth > 10) throw fail('기능 자료의 항목 수나 중첩이 너무 많습니다.');
    if (item === null || typeof item === 'boolean') return;
    if (typeof item === 'string' && item.length <= 20000) return;
    if (typeof item === 'number' && Number.isFinite(item)) return;
    if (Array.isArray(item)) {
      if (item.length > 1000) throw fail('기능별 목록은 최대 1,000개까지 저장할 수 있습니다.');
      for (const entry of item) check(entry, depth + 1);
      return;
    }
    if (plain(item)) {
      for (const [key, entry] of Object.entries(item)) {
        if (key.length > 100 || forbidden.has(key.toLowerCase().replace(/[-_]/g, '')) || ['__proto__','prototype','constructor'].includes(key)) throw fail('기능 자료에 인증 정보나 허용되지 않은 항목을 넣을 수 없습니다.');
        check(entry, depth + 1);
      }
      return;
    }
    throw fail('기능 자료의 값이 올바르지 않습니다.');
  };
  check(value, 0);
  if (new TextEncoder().encode(JSON.stringify(value)).length > 128 * 1024) throw fail('기능별 저장 자료는 최대 128KB입니다.');
  // Add a feature-specific validator here when its business rules require one.
  catalog[id].validate?.(value);
  return structuredClone(value);
}

export function validateFeatureCollections(value = {}, catalog = FEATURE_CATALOG) {
  if (!plain(value) || Object.keys(value).length > 50) throw fail('추가 기능 저장 형식이 올바르지 않습니다.');
  const result = {};
  for (const [id, data] of Object.entries(value)) result[id] = validateFeatureData(id, data, catalog);
  if (new TextEncoder().encode(JSON.stringify(result)).length > 512 * 1024) throw fail('추가 기능 자료의 전체 크기는 최대 512KB입니다.');
  return result;
}
