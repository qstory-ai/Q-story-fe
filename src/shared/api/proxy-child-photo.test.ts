/// <reference types="node" />
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';

/** 아이 프로필 사진(be 114)은 data URL JSON이라 보호자 경로의 기본 상한(8KB)보다 크다. 사진 경로만 상한을 늘린다. */
const corePath = join(fileURLToPath(new URL('.', import.meta.url)), '..', '..', '..', 'api', '_qstory-proxy-core.mjs');

type Proxy = (request: Request) => Promise<Response>;
const loadProxy = async (fetchImpl: (url: URL, init: RequestInit) => Promise<Response>) => {
  const core = (await import(pathToFileURL(corePath).href)) as { createQStoryProxy: (options: object) => Proxy };
  return core.createQStoryProxy({ upstreamUrl: 'https://backend.example', fetchImpl, logger: {} });
};

const CHILD = '11111111-2222-3333-4444-555555555555';

function put(path: string, bytes: number) {
  const body = JSON.stringify({ dataUrl: `data:image/jpeg;base64,${'A'.repeat(bytes)}` });
  return new Request(`https://demo.example/api/qstory-proxy?path=${path}`, {
    method: 'PUT',
    headers: { 'content-type': 'application/json', authorization: 'Bearer t' },
    body,
  });
}

test('a resized child photo (about 300KB of base64) passes the proxy', async () => {
  let called = false;
  const proxy = await loadProxy(async () => {
    called = true;
    return new Response('{"photoUpdatedAt":"2026-12-01T00:00:00Z"}', { status: 200, headers: { 'content-type': 'application/json' } });
  });
  const response = await proxy(put(`v1/parents/me/children/${CHILD}/photo`, 300 * 1024));
  assert.equal(response.status, 200);
  assert.equal(called, true);
});

test('an original phone photo is stopped at the proxy, and other parent paths keep the small cap', async () => {
  const proxy = await loadProxy(async () => new Response('{}', { status: 200, headers: { 'content-type': 'application/json' } }));
  assert.equal((await proxy(put(`v1/parents/me/children/${CHILD}/photo`, 2 * 1024 * 1024))).status, 413);
  const patch = new Request(`https://demo.example/api/qstory-proxy?path=v1/parents/me/children/${CHILD}`, {
    method: 'PATCH',
    headers: { 'content-type': 'application/json', authorization: 'Bearer t' },
    body: JSON.stringify({ name: 'A'.repeat(20_000) }),
  });
  assert.equal((await proxy(patch)).status, 413);
});

test('student credential photo uses the photo cap without opening other roster routes', async () => {
  const paths: string[] = [];
  const proxy = await loadProxy(async url => {
    paths.push(url.pathname);
    return new Response('{}', { status: 200, headers: { 'content-type': 'application/json' } });
  });
  assert.equal((await proxy(put(`v1/tutor-students/${CHILD}/photo`, 300 * 1024))).status, 200);
  assert.equal((await proxy(put(`v1/tutor-students/${CHILD}/photo`, 2 * 1024 * 1024))).status, 413);
  assert.equal((await proxy(put(`v1/tutor-students/${CHILD}/other`, 20))).status, 404);
  assert.deepEqual(paths, [`/v1/tutor-students/${CHILD}/photo`]);
});
