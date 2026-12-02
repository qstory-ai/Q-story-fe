import assert from 'node:assert/strict';
import { test } from 'node:test';
import { requestJson } from './http-request';

test('cancelling print preparation aborts the API fetch without dropping authentication', async () => {
  const controller = new AbortController();
  let started!: () => void;
  const ready = new Promise<void>((resolve) => { started = resolve; });
  const request = requestJson(Error, '/reports', { method: 'GET' }, {
    baseUrl: 'https://api.invalid', token: 'parent-session', signal: controller.signal,
    fetchImpl: (async (_input, init) => {
      assert.equal(new Headers(init?.headers).get('Authorization'), 'Bearer parent-session');
      assert.equal(init?.signal, controller.signal);
      started();
      return new Promise<Response>((_resolve, reject) => init?.signal?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError'))));
    }) as typeof fetch,
  });
  await ready;
  controller.abort();
  await assert.rejects(request, { name: 'AbortError' });
});
