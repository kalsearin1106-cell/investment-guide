// Saved company reports (site-provided path only). Layout:
//   <root>/<symbol>/<receipt>/v<n>/report.md, sources/*.csv, visuals/, output/pdf/<file>.pdf, meta.json
// A new run always creates the next version; existing versions are never overwritten.
// Reports made with a user's own API key are never stored here.
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

export const DEFAULT_REPORT_ROOT = fileURLToPath(new URL('./data/reports/', import.meta.url));
const SAFE = /^[A-Za-z0-9._-]{1,40}$/;
const fail = (message, status = 400) => Object.assign(new Error(message), { status });

function check(symbol, receipt) {
  if (!SAFE.test(symbol) || symbol.includes('..')) throw fail('종목 코드가 올바르지 않습니다.');
  if (!SAFE.test(receipt) || receipt.includes('..')) throw fail('공시 접수번호가 올바르지 않습니다.');
}

export async function listVersions(root, symbol, receipt) {
  check(symbol, receipt);
  try {
    return (await readdir(join(root, symbol, receipt), { withFileTypes: true }))
      .filter(e => e.isDirectory() && /^v\d+$/.test(e.name)).map(e => Number(e.name.slice(1))).sort((a, b) => a - b);
  } catch (error) { if (error.code === 'ENOENT') return []; throw error; }
}

// Latest saved report for the same company and the same disclosure, if any.
export async function findExisting(root, symbol, receipt) {
  const versions = await listVersions(root, symbol, receipt);
  if (!versions.length) return null;
  const version = versions.at(-1);
  const meta = JSON.parse(await readFile(join(root, symbol, receipt, 'v' + version, 'meta.json'), 'utf8'));
  return { version, meta };
}

// Every saved version's meta.json, newest first.
export async function listReports(root) {
  const out = [];
  const dirs = async path => { try { return (await readdir(path, { withFileTypes: true })).filter(e => e.isDirectory()).map(e => e.name); } catch (error) { if (error.code === 'ENOENT') return []; throw error; } };
  for (const symbol of await dirs(root)) for (const receipt of await dirs(join(root, symbol))) for (const v of await dirs(join(root, symbol, receipt))) {
    if (!/^v\d+$/.test(v)) continue;
    try { out.push(JSON.parse(await readFile(join(root, symbol, receipt, v, 'meta.json'), 'utf8'))); } catch { /* incomplete version */ }
  }
  return out.sort((a, b) => String(b.savedAt).localeCompare(String(a.savedAt)));
}

export async function readReportFile(root, { symbol, receipt, version, path }) {
  check(symbol, receipt);
  if (!Number.isInteger(version) || version < 1 || path.split(/[\\/]/).includes('..') || path.startsWith('/')) throw fail('파일 경로가 올바르지 않습니다.');
  return readFile(join(root, symbol, receipt, 'v' + version, path));
}

export async function saveReport(root, { symbol, receipt, meta, files }) {
  check(symbol, receipt);
  for (const path of Object.keys(files)) if (path.startsWith('/') || path.split(/[\\/]/).includes('..') || path === 'meta.json') throw fail('결과물 경로가 올바르지 않습니다.');
  await mkdir(join(root, symbol, receipt), { recursive: true });
  // mkdir without recursive fails if the version already exists, so a concurrent
  // save can never overwrite; it moves to the next number instead.
  for (let attempt = 0; attempt < 20; attempt++) {
    const version = ((await listVersions(root, symbol, receipt)).at(-1) || 0) + 1;
    const dir = join(root, symbol, receipt, 'v' + version);
    try { await mkdir(dir); } catch (error) { if (error.code === 'EEXIST') continue; throw error; }
    for (const [path, body] of Object.entries(files)) {
      await mkdir(dirname(join(dir, path)), { recursive: true });
      await writeFile(join(dir, path), body, { flag: 'wx' });
    }
    const saved = { ...meta, symbol, receipt, version, savedAt: new Date().toISOString(), files: Object.keys(files) };
    await writeFile(join(dir, 'meta.json'), JSON.stringify(saved, null, 2), { flag: 'wx' });
    return saved;
  }
  throw fail('리포트 버전을 만들지 못했습니다. 다시 시도해 주세요.', 503);
}
