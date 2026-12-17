// Company report access. Until the owner finishes self-review, only the operator
// account may use it. Members are added later by turning on
// COMPANY_REPORT_MEMBER_ACCESS=1 on the server; guests are never allowed.
export const REPORT_FEATURE_ID = 'company-report';

export function memberAccessOpen(env = process.env) {
  return env.COMPANY_REPORT_MEMBER_ACCESS === '1';
}

export function reportAccess(user, env = process.env) {
  if (!user?.id) return { allowed: false, role: 'guest', reason: '로그인한 운영자만 사용할 수 있습니다.' };
  if (user.isAdmin === true) return { allowed: true, role: 'admin' };
  if (memberAccessOpen(env)) return { allowed: true, role: 'member' };
  return { allowed: false, role: 'member', reason: '기업 리포트는 운영자 검수 중이라 아직 공개되지 않았습니다.' };
}
