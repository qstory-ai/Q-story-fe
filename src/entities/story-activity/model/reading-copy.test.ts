// @ts-nocheck -- Node test runner.
import assert from 'node:assert/strict';
import test from 'node:test';

import { parseActivityContent } from './activity-copy';
import { READING_COPY, readingCopy } from './reading-copy';

test('서버 문구가 없으면 기록 알림은 기본 문구다', () => {
  assert.equal(readingCopy(null).savedToast, READING_COPY.savedToast);
  assert.equal(readingCopy(parseActivityContent({ READING: { savedToast: '  ' } })).savedToast, READING_COPY.savedToast);
});

test('이야기별 기록 알림 문구에 이야기 변수를 채운다', () => {
  // BE 118의 SLEEP 행과 108의 COMMON.vars를 합친 activity-context content 모양.
  const content = parseActivityContent({
    COMMON: { vars: { buddy: '두두', hero: '단이' } },
    READING: { savedToast: '큐돌이와 나눈 이야기를 기록해 뒀어. {hero:과/와} {buddy}의 이야기를 이어서 들어 보자!' },
  });
  assert.equal(readingCopy(content).savedToast, '큐돌이와 나눈 이야기를 기록해 뒀어. 단이와 두두의 이야기를 이어서 들어 보자!');
});
