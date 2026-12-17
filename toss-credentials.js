import { readFile } from 'node:fs/promises';

export async function credentials(env = process.env, read = readFile) {
  const clientId = env.TOSS_CLIENT_ID?.trim();
  const clientSecret = env.TOSS_CLIENT_SECRET?.trim();
  if (clientId && clientSecret) return { clientId, clientSecret };
  if (clientId || clientSecret) throw new Error('TOSS_CLIENT_ID와 TOSS_CLIENT_SECRET을 함께 설정하세요.');
  let raw;
  try { raw = await read(new URL('./toss_api.txt', import.meta.url), 'utf8'); }
  catch (error) {
    if (error.code !== 'ENOENT') throw error;
    throw new Error('서버의 TOSS_CLIENT_ID와 TOSS_CLIENT_SECRET 설정이 필요합니다.');
  }
  const values = Object.fromEntries(raw.split(/\r?\n/).filter(line => line.includes(':')).map(line => {
    const separator = line.indexOf(':');
    return [line.slice(0, separator).trim().toLowerCase().replaceAll(' ', '_'), line.slice(separator + 1).trim()];
  }));
  if (!values.client_id || !values.client_secret) throw new Error('토스 API 자격 증명이 필요합니다.');
  return { clientId: values.client_id, clientSecret: values.client_secret };
}
