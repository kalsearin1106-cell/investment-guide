// Site-provided run limits (my own API is never counted — the user pays for it).
//  · members: 2 saved reports a month; opening an existing report does not count
//  · whole site: a monthly spending cap; 80% shows a warning, 100% stops members
//  · the operator has no run limit and sees the warning but is not stopped
// Months are counted in Korea time. Settings come from the environment:
//   COMPANY_REPORT_MONTHLY_BUDGET (원) · COMPANY_REPORT_RUN_COST (원 per run, estimate)
// The test version keeps the count in a local JSON file per month.
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const MEMBER_MONTHLY_RUNS = 2;
export const WARN_RATIO = 0.8;
export const DEFAULT_USAGE_ROOT = fileURLToPath(new URL('./data/report-usage/', import.meta.url));

export function usageSettings(env = process.env) {
  const amount = name => { const n = Number(env[name]); return Number.isFinite(n) && n > 0 ? n : null; };
  return { budget: amount('COMPANY_REPORT_MONTHLY_BUDGET'), runCost: amount('COMPANY_REPORT_RUN_COST') };
}

// "2026-10" for a moment in Korea time (UTC+9, no daylight saving).
export const monthOf = date => new Date(date.getTime() + 9 * 3600e3).toISOString().slice(0, 7);

export function createUsageStore(root = DEFAULT_USAGE_ROOT) {
  let queue = Promise.resolve();
  const file = month => join(root, `${month}.json`);
  async function read(month) {
    try { return JSON.parse(await readFile(file(month), 'utf8')); } catch (error) { if (error.code === 'ENOENT') return { runs: [] }; throw error; }
  }
  // Writes are serialised and replace the file atomically.
  function add(month, run) {
    queue = queue.then(async () => {
      await mkdir(root, { recursive: true });
      const data = await read(month);
      data.runs.push(run);
      const tmp = file(month) + '.' + process.pid + '.tmp';
      await writeFile(tmp, JSON.stringify(data, null, 2));
      await rename(tmp, file(month));
    });
    return queue;
  }
  return { read, add };
}

export function usageView({ runs, userId, role, settings, month }) {
  const used = runs.filter(r => r.owner === userId).length;
  const spend = runs.reduce((s, r) => s + (Number(r.cost) || 0), 0);
  const ratio = settings.budget ? spend / settings.budget : 0;
  const admin = role === 'admin';
  return {
    month, used, limit: admin ? null : MEMBER_MONTHLY_RUNS, left: admin ? null : Math.max(0, MEMBER_MONTHLY_RUNS - used),
    runs: runs.length, spend: settings.budget || settings.runCost ? spend : null, budget: settings.budget, runCost: settings.runCost,
    ratio: Math.round(ratio * 1000) / 1000, warn: ratio >= WARN_RATIO, capReached: ratio >= 1,
  };
}

// Whether a new site-provided run may start.
export function startCheck(view, role) {
  if (role === 'admin') return { ok: true };
  if (view.capReached) return { ok: false, code: 'cap_reached', message: '이번 달 사이트 제공 리포트의 전체 사용 한도에 도달했어요. 다음 달에 다시 이용하거나 내 API로 만들어 주세요.' };
  if (view.left <= 0) return { ok: false, code: 'member_limit', message: `이번 달 사이트 제공 리포트 ${MEMBER_MONTHLY_RUNS}건을 모두 사용했어요. 이미 만들어진 리포트 열람과 내 API는 계속 쓸 수 있어요.` };
  return { ok: true };
}
