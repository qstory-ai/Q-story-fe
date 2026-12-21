import assert from 'node:assert/strict';
import test from 'node:test';

import { reportArrival, type ArrivalCompletion } from './report-arrival';

// 2026-12-23(수) 낮. 이번 주는 12-21(월) 0시부터.
const now = new Date(2026, 11, 23, 12);
const at = (day: number, hour = 10) => new Date(2026, 11, day, hour).toISOString();
const titles: Record<string, string> = { NAP: '나 대신 좀 자 줘!', HG: '헨젤과 그레텔', SUN: '해님 달님' };
const storyTitle = (id: string) => titles[id] ?? null;
const row = (id: string, storyId: string, completedAt: string, exited = false): ArrivalCompletion => ({ id, storyId, completedAt, exited });

test('체험 직후에는 체험에서 읽은 이야기를 안내한다', () => {
  const card = reportArrival({ childName: '이아름', trialStoryId: 'NAP', completions: [row('c1', 'NAP', at(22))], seenAt: null, storyTitle, now });
  assert.equal(card?.kind, 'trial');
  assert.equal(card?.title, '아름이의 첫 독서 기록을 저장했어요');
  assert.equal(card?.body, '체험에서 읽은 <나 대신 좀 자 줘!>의 리포트를 볼 수 있어요.');
  assert.equal(card?.completionId, 'c1');
});

test('이번 주 새 리포트가 하나면 그 이야기를 을/를에 맞춰 안내한다', () => {
  const card = reportArrival({ childName: '이아름', trialStoryId: null, completions: [row('c1', 'HG', at(22))], seenAt: null, storyTitle, now });
  assert.equal(card?.kind, 'single');
  assert.equal(card?.body, '<헨젤과 그레텔>을 읽고 나눈 이야기를 담았어요.');
  const sun = reportArrival({ childName: '서아', trialStoryId: null, completions: [row('c2', 'SUN', at(22))], seenAt: null, storyTitle, now });
  assert.equal(sun?.title, '서아의 새 리포트가 도착했어요');
  assert.equal(sun?.body, '<해님 달님>을 읽고 나눈 이야기를 담았어요.');
});

test('새 리포트가 둘 이상이면 이번 주 편수를 센다', () => {
  const completions = [row('c1', 'HG', at(21)), row('c2', 'SUN', at(22)), row('c3', 'NAP', at(23, 9)), row('old', 'HG', at(19))];
  const card = reportArrival({ childName: '이아름', trialStoryId: null, completions, seenAt: null, storyTitle, now });
  assert.equal(card?.kind, 'weekly');
  assert.equal(card?.title, '이번 주에 동화 3편을 읽었어요');
  assert.equal(card?.body, '아름이가 어떤 이야기에 관심을 보였는지 확인해 보세요.');
  assert.equal(card?.completionId, null);
});

test('닫은 뒤 새 리포트가 없거나 지난주 기록·멈춘 기록뿐이면 띄우지 않는다', () => {
  const completions = [row('c1', 'HG', at(22)), row('old', 'SUN', at(19)), row('stop', 'NAP', at(23, 9), true)];
  assert.equal(reportArrival({ childName: '이아름', trialStoryId: null, completions, seenAt: at(22), storyTitle, now }), null);
});
