export function publicOrigin() {
  const value = process.env.PUBLIC_ORIGIN?.trim();
  if (!value) return '';
  const url = new URL(value);
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.pathname !== '/' || url.search || url.hash) {
    throw new Error('PUBLIC_ORIGIN에는 경로 없는 http/https 서비스 주소를 설정하세요.');
  }
  return url.origin;
}

export const requestOrigin = url => publicOrigin() || url.origin;
