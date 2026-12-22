/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { betaEventSource } from './beta-events';
import {
  currentWinterEntry,
  readWinterEntry,
  rememberWinterEntry,
  winterEntryFromHref,
  winterEntryMetadata,
  winterPreregEntryBody,
  winterProgramHref,
} from './winter-entry';

const now = new Date('2026-12-28T01:00:00.000Z');

/** node에는 localStorage가 없어 메모리 저장소로 대신한다. */
function withMemoryStorage(run: () => void) {
  const memory = new Map<string, string>();
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key: string) => memory.get(key) ?? null,
      setItem: (key: string, value: string) => memory.set(key, value),
      removeItem: (key: string) => memory.delete(key),
    },
  });
  try {
    run();
  } finally {
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous);
    else Reflect.deleteProperty(globalThis, 'localStorage');
  }
}

test('주소의 from과 utm으로 사전신청 경로를 읽는다', () => {
  assert.deepEqual(winterEntryFromHref('https://demo.qstory.ai.kr/login?next=/&from=email', now), {
    from: 'email',
    utmSource: null,
    utmMedium: null,
    utmCampaign: null,
    utmContent: null,
    seenAt: '2026-12-28T01:00:00.000Z',
  });
  const promo = winterEntryFromHref('https://qstory.ai.kr/?utm_source=instagram&utm_campaign=winter_beta', now);
  assert.equal(promo?.from, null);
  assert.equal(promo?.utmSource, 'instagram');
  // 모르는 from(알림 등)만 있으면 사전신청 경로로 치지 않는다.
  assert.equal(winterEntryFromHref('https://demo.qstory.ai.kr/reports/1?from=notification', now), null);
  assert.equal(winterEntryFromHref('https://demo.qstory.ai.kr/', now), null);
  assert.equal(winterEntryFromHref('not a url', now), null);
});

test('경로 이름은 from, 없으면 utm, 둘 다 없으면 direct', () => {
  assert.deepEqual(winterEntryMetadata(winterEntryFromHref('https://qstory.ai.kr/?from=landing&utm_source=email', now)), {
    entry_from: 'landing',
    utm_source: 'email',
    utm_medium: null,
    utm_campaign: null,
    utm_content: null,
  });
  assert.equal(winterEntryMetadata(winterEntryFromHref('https://qstory.ai.kr/?utm_source=daangn', now)).entry_from, 'utm');
  assert.deepEqual(winterPreregEntryBody(null), {
    entryFrom: 'direct',
    utmSource: null,
    utmMedium: null,
    utmCampaign: null,
    utmContent: null,
  });
});

test('메일로 로그인 화면에 들어와 신청 페이지로 넘어가도 기기에 적어 둔 경로를 쓴다', () => {
  withMemoryStorage(() => {
    rememberWinterEntry('https://demo.qstory.ai.kr/login?next=/&from=email', now);
    // 경로 없는 주소로 다시 열어도 지우지 않는다.
    rememberWinterEntry('https://demo.qstory.ai.kr/', now);
    assert.equal(currentWinterEntry('https://demo.qstory.ai.kr/winter', now)?.from, 'email');
    // 신청 페이지 주소에 경로가 있으면 그것이 먼저다.
    assert.equal(currentWinterEntry('https://demo.qstory.ai.kr/winter?from=home_banner', now)?.from, 'home_banner');
    // 새 경로로 다시 들어오면 최근 값으로 덮는다.
    rememberWinterEntry('https://demo.qstory.ai.kr/?from=report', now);
    assert.equal(readWinterEntry(now)?.from, 'report');
    // 7일이 지나면 쓰지 않는다.
    assert.equal(readWinterEntry(new Date('2027-01-05T01:00:01.000Z')), null);
  });
});

test('사전신청 이벤트는 앱 출처로 보낸다', () => {
  assert.equal(betaEventSource('winter_prereg_view'), 'app');
  assert.equal(betaEventSource('winter_prereg_submitted'), 'app');
});

test('사전신청으로 보내는 주소에 from을 붙인다', () => {
  assert.equal(winterProgramHref('https://qstory.ai.kr', 'home_banner'), 'https://qstory.ai.kr/?from=home_banner');
  assert.equal(winterProgramHref('https://qstory.ai.kr/winter?utm_source=x#a', 'report'), 'https://qstory.ai.kr/winter?utm_source=x&from=report#a');
  assert.equal(winterProgramHref('https://qstory.ai.kr/?from=email', 'report'), 'https://qstory.ai.kr/?from=email');
  assert.equal(winterProgramHref('/relative', 'report'), '/relative');
});
