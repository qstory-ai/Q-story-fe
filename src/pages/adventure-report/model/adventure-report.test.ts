import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { AdventureReportDay } from '@/entities/winter-order';

import { fallbackHighlight, reportBookState, reportDays, reportStats, reportSummaryLine, timelineLine } from './adventure-report';

function day(step: AdventureReportDay['step'], payload: Record<string, unknown> | null, done = true): AdventureReportDay {
  return { step, opensOn: '2027-01-04', done, completedAt: done ? '2027-01-04T01:00:00Z' : null, payload };
}

test('summary names the days still open', () => {
  const all = reportDays({ days: [day('READ', {}), day('TALK', {}), day('CREATE', {})] });
  assert.equal(reportSummaryLine(all), '세 번의 모험을 모두 마쳤어요.');
  const noTalk = reportDays({ days: [day('READ', {}), day('TALK', null, false), day('CREATE', {})] });
  assert.equal(reportSummaryLine(noTalk), '두 번의 모험을 마쳤어요. 비밀 우체국은 주말에 이어 할 수 있어요.');
  const mondayOnly = reportDays({ days: [day('READ', {}), day('TALK', null, false), day('CREATE', null, false)] });
  assert.equal(reportSummaryLine(mondayOnly), '한 번의 모험을 마쳤어요. 비밀 우체국과 상상력 연구소는 주말에 이어 할 수 있어요.');
});

test('stats turn gray when nothing was recorded', () => {
  const days = reportDays({ days: [day('READ', { questions: ['왜?', '어디?'], durationSec: 600 }), day('TALK', null, false), day('CREATE', { gifts: ['a'] })] });
  const stats = Object.fromEntries(reportStats(days).map((s) => [s.key, s]));
  assert.equal(stats.read.value, '완독');
  assert.equal(stats.questions.value, '2개');
  assert.equal(stats.talk.empty, true);
  assert.equal(stats.gifts.value, '1개');
  assert.equal(stats.minutes.value, '10분');
  const none = Object.fromEntries(reportStats(reportDays({ days: [day('READ', null, false)] })).map((s) => [s.key, s]));
  assert.equal(none.minutes.value, '기록 전');
  assert.equal(none.minutes.empty, true);
});

test('timeline, highlight and book states', () => {
  const days = reportDays({
    days: [day('READ', { highlight: { text: '나는 아빠랑 눈싸움해!', context: '스케이트장 장면을 보며' } }), day('TALK', {}), day('CREATE', null, false)],
  });
  assert.deepEqual(timelineLine(days[0]), { context: '스케이트장 장면을 보며', text: '나는 아빠랑 눈싸움해!', missing: false });
  assert.equal(timelineLine(days[1]).text, '모험을 마쳤어요. 남긴 말은 없어요.');
  assert.equal(timelineLine(days[2]).missing, true);
  assert.equal(fallbackHighlight(days)?.quote, '나는 아빠랑 눈싸움해!');
  assert.deepEqual(reportBookState(days), { kind: 'filling', next: 'CREATE' });
  const made = reportDays({ days: [day('CREATE', { title: '수박 수영장', imageUrl: 'x.png' })] });
  assert.equal(reportBookState(made).kind, 'filled');
  assert.deepEqual(reportBookState(reportDays({ days: [day('CREATE', { title: '수박 수영장' })] })), { kind: 'notSaved', title: '수박 수영장' });
});
