/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { acquisitionBody, firstTouchFromHref } from './acquisition';

const now = new Date('2026-12-22T01:00:00.000Z');

test('주소의 utm을 첫 유입으로 읽는다', () => {
  assert.deepEqual(
    firstTouchFromHref('https://qstory.ai.kr/?utm_source=momcafe&utm_medium=community&utm_campaign=winter_beta&utm_content=post1', now),
    {
      utmSource: 'momcafe',
      utmMedium: 'community',
      utmCampaign: 'winter_beta',
      utmContent: 'post1',
      firstSeenAt: '2026-12-22T01:00:00.000Z',
    },
  );
});

test('utm_source가 없거나 비었으면 첫 유입으로 치지 않는다', () => {
  assert.equal(firstTouchFromHref('https://qstory.ai.kr/?utm_medium=community', now), null);
  assert.equal(firstTouchFromHref('https://qstory.ai.kr/?utm_source=%20', now), null);
  assert.equal(firstTouchFromHref('not a url', now), null);
});

test('빠진 utm은 null로, 긴 값은 잘라서 읽는다', () => {
  const touch = firstTouchFromHref(`https://qstory.ai.kr/?utm_source=${'a'.repeat(200)}`, now);
  assert.equal(touch?.utmSource.length, 120);
  assert.equal(touch?.utmMedium, null);
});

test('첫 유입이 없으면 세션 id만 보낸다(서버가 세션 utm으로 채움)', () => {
  assert.deepEqual(acquisitionBody(null, 'b3c1f6a0-0000-4000-8000-000000000001'), {
    betaSessionId: 'b3c1f6a0-0000-4000-8000-000000000001',
    utmSource: null,
    utmMedium: null,
    utmCampaign: null,
    utmContent: null,
    firstSeenAt: null,
  });
});
