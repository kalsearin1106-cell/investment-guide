import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';

// Public files are immutable within a release; deployment restarts the process.
export function createStaticAssetHandler({ root, files, mime, read = readFile }) {
  const assets = new Map();
  return async (pathname, request, response) => {
    const path = pathname === '/' ? '/index.html' : pathname;
    if (!files.has(path) || path === '/admin.html') return false;
    if (!assets.has(path)) {
      const pending = Promise.resolve().then(() => read(join(root, path.slice(1)))).then(body => ({
        body, etag: `"${createHash('sha256').update(body).digest('base64url')}"`,
      })).catch(error => { assets.delete(path); throw error; });
      assets.set(path, pending);
    }
    const { body, etag } = await assets.get(path);
    const matches = String(request.headers['if-none-match'] || '').split(',').some(value => {
      const tag = value.trim();
      return tag === '*' || tag.replace(/^W\//, '') === etag;
    });
    response.writeHead(matches ? 304 : 200, {
      'content-type': mime[extname(path)], 'cache-control': 'no-cache',
      'x-content-type-options': 'nosniff', etag,
    });
    response.end(matches ? undefined : body);
    return true;
  };
}
