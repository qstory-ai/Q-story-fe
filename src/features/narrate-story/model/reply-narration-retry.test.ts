import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { StoryId } from '@/entities/story-runtime';

import { fetchReplyNarrationWithRetry } from './line-narration';

const line = { storyId: 'HG' as StoryId, speakerId: 'HG-GUIDE', text: '네가 상상한 로봇은 아주 멋지네!' };
const audio = { mimeType: 'audio/wav', dataBase64: 'AAAA' };

test('잠시 실패한 대사 음성을 다시 받고 성공한 음성은 중복 요청하지 않는다', async () => {
  const requests: unknown[] = [];
  const fetcher: typeof fetch = async (_url, init) => {
    requests.push(JSON.parse(String(init?.body)));
    return requests.length < 3 ? new Response('', { status: 503 }) : Response.json({ ok: true, audio });
  };
  assert.deepEqual(await fetchReplyNarrationWithRetry(line, new AbortController().signal, fetcher, 'https://qa.test'), audio);
  assert.equal(requests.length, 3);
  assert(requests.every(value => JSON.stringify(value) === JSON.stringify(requests[0])));
});

test('계속 실패하는 음성은 세 번까지만 요청하고 글로 진행할 수 있게 한다', async () => {
  let calls = 0;
  const fetcher: typeof fetch = async () => { calls++; return new Response('', { status: 503 }); };
  assert.equal(await fetchReplyNarrationWithRetry(line, new AbortController().signal, fetcher, 'https://qa.test'), null);
  assert.equal(calls, 3);
});

test('화면을 떠났으면 음성을 새로 요청하거나 재시도하지 않는다', async () => {
  const controller = new AbortController();
  let calls = 0;
  const fetcher: typeof fetch = async () => { calls++; controller.abort(); return new Response('', { status: 503 }); };
  assert.equal(await fetchReplyNarrationWithRetry(line, controller.signal, fetcher, 'https://qa.test'), null);
  assert.equal(calls, 1);
  assert.equal(await fetchReplyNarrationWithRetry(line, controller.signal, fetcher, 'https://qa.test'), null);
  assert.equal(calls, 1);
});
