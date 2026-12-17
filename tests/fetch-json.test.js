import test from 'node:test';
import assert from 'node:assert/strict';
import { requestJson } from '../fetch-json.js';
import { createApiRequestQueue } from '../api-request-queue.js';

test('stalled headers abort, release the queue slot and permit the next request', async () => {
  let calls = 0, aborted = false;
  const queue = createApiRequestQueue({ gap: 0, timeoutMs: 30, request: async (_, { signal }) => {
    if (++calls === 1) return new Promise((_, reject) => signal.addEventListener('abort', () => { aborted = true; reject(signal.reason); }, { once: true }));
    return new Response('{"result":"recovered"}');
  } });
  const failure = assert.rejects(queue('https://fixture.test'), error => error.status === 504 && error.code === 'upstream_timeout');
  const recovery = queue('https://fixture.test');
  await failure;
  assert.equal(aborted, true);
  assert.equal((await recovery).payload.result, 'recovered');
});

test('stalled body consumption is also bounded by the same deadline', async () => {
  let aborted = false;
  await assert.rejects(requestJson(async (_, { signal }) => new Response(new ReadableStream({
    start(controller) {
      controller.enqueue(new TextEncoder().encode('{"result":'));
      signal.addEventListener('abort', () => { aborted = true; controller.error(signal.reason); }, { once: true });
    },
  })), ['https://fixture.test'], 30), error => error.code === 'upstream_timeout');
  assert.equal(aborted, true);
});

test('caller cancellation propagates and successful or malformed responses retain existing behavior', async () => {
  const controller = new AbortController(); controller.abort(new Error('caller left'));
  await assert.rejects(requestJson(async () => new Response('{}'), ['https://fixture.test', { signal: controller.signal }]), /caller left/);
  assert.deepEqual((await requestJson(async () => new Response('{"value":1}'), ['https://fixture.test'])).payload, { value: 1 });
  assert.deepEqual((await requestJson(async () => new Response('not json'), ['https://fixture.test'])).payload, {});
});
