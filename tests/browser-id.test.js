import test from 'node:test';
import assert from 'node:assert/strict';
import { webcrypto } from 'node:crypto';
import { createRecordId } from '../browser-id.js';

test('record IDs work when randomUUID is unavailable on public HTTP origins', () => {
  const httpCrypto = { getRandomValues: bytes => webcrypto.getRandomValues(bytes) };
  const ids = Array.from({ length: 1000 }, () => createRecordId(httpCrypto));
  assert.equal(new Set(ids).size, ids.length);
  for (const id of ids) assert.match(id, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
});

test('record IDs use native randomUUID when available', () => {
  const id = 'b62aa4f5-b9fb-47b7-8cb5-a724e217f91a';
  assert.equal(createRecordId({ randomUUID: () => id }), id);
});
