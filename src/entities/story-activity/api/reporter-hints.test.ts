import assert from 'node:assert/strict';
import test from 'node:test';

import { generateReporterHints } from './activity-work-api';

test('기자 힌트는 선택한 취재 방향과 원장 세션을 보내며 주제 없는 이전 진입도 지원한다', async () => {
  const original = globalThis.fetch;
  const requests: Record<string, unknown>[] = [];
  globalThis.fetch = async (_url, init) => {
    requests.push(JSON.parse(String(init?.body)) as Record<string, unknown>);
    return new Response(JSON.stringify({ hints: [' 어떤 마음이었어? '], version: 'REPORTER_HINT_V2' }), { status: 200 });
  };
  try {
    const signal = new AbortController().signal;
    assert.deepEqual(await generateReporterHints('SLEEP', 'SLEEP-SPK-DUDU', 'same-session', signal, ' 단이 대신 잠자기 '), ['어떤 마음이었어?']);
    assert.deepEqual(requests[0], { activity: 'REPORTER', selection: 'SLEEP-SPK-DUDU', sessionId: 'same-session', angle: '단이 대신 잠자기' });
    await generateReporterHints('SLEEP', 'SLEEP-SPK-DUDU', 'same-session', signal);
    assert.equal(Object.hasOwn(requests[1], 'angle'), false);
    await generateReporterHints('SLEEP', 'SLEEP-SPK-DUDU', 'same-session', signal, '가'.repeat(241));
    assert.equal(String(requests[2].angle).length, 240);
  } finally {
    globalThis.fetch = original;
  }
});
