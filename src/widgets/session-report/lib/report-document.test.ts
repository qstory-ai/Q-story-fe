/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { ReadingActivity } from './reading-activities';
import { activityLines, askedCount, choiceLine, journeyPhases, formatClock, formatMinutes, formatMonthDayWeek, objectParticle, reportChips, reportMetrics } from './report-document';

const activity = (activityType: ReadingActivity['activityType']): ReadingActivity => ({
  id: activityType,
  activityType,
  label: activityType,
  createdAt: '2026-12-02T07:00:00Z',
  title: '로봇',
  body: '',
  pairsTitle: '',
  pairs: [],
  answeredBy: '',
  notes: [],
});

test('받침에 따라 을/를을 고른다', () => {
  assert.equal(objectParticle('바다 그림'), '을');
  assert.equal(objectParticle('불 켜 주기'), '를');
  assert.equal(objectParticle('robot'), '를');
});

test('말 없이 고른 것은 따옴표로 묶고 마지막 말에 조사를 붙인다', () => {
  assert.equal(choiceLine(['바다 그림']), "'바다 그림'을 골랐어요");
  assert.equal(choiceLine(['불 켜 주기', '옆에 있어 주기']), "'불 켜 주기', '옆에 있어 주기'를 골랐어요");
});

test('질문 수는 분석 질문이 있으면 그것, 없으면 저장된 질문 기록 수', () => {
  assert.equal(askedCount(null, 3), 3);
  assert.equal(askedCount({ status: 'PENDING' } as never, 2), 2);
  assert.equal(
    askedCount({ status: 'READY', questions: [{ kind: 'QUESTION' }, { kind: 'ANSWER' }, { kind: 'QUESTION' }] } as never, 9),
    2,
  );
});

test('01 숫자 - 중도 종료와 읽기 전 활동은 따로 센다', () => {
  const metrics = reportMetrics({ endStatus: 'EXITED', askedQuestions: 2, activities: [activity('PRE_READING'), activity('ROBOT')], durationSeconds: 1080 });
  assert.deepEqual(metrics, { storyValue: '중도', askedValue: '2개', activityValue: '1개', timeValue: '18분' });
  assert.equal(reportMetrics({ endStatus: 'COMPLETED', askedQuestions: 0, activities: [], durationSeconds: null }).timeValue, '-');
  assert.deepEqual(reportChips('COMPLETED', [activity('ROBOT')]), ['본편 완료', '독후 활동 완료']);
  assert.deepEqual(reportChips('EXITED', [activity('PRE_READING')]), ['중도 종료']);
});

test('날짜와 시간 표기', () => {
  const at = new Date(2026, 11, 2, 16, 12).toISOString();
  assert.equal(formatMonthDayWeek(at), '12월 2일 (수)');
  assert.equal(formatClock(at), '오후 4:12');
  assert.equal(formatClock(new Date(2026, 11, 2, 0, 5).toISOString()), '오전 12:05');
  assert.equal(formatMinutes(1080), '18분');
  assert.equal(formatMinutes(null), '');
});

test('읽은 후 활동은 활동마다 단계를 만들고, 기자단은 아이가 묻고 책 속 친구가 답한다', () => {
  const base = { createdAt: '2026-12-14T00:00:00Z', body: '', pairsTitle: '', notes: [] };
  const reporter = { ...base, id: 'r', activityType: 'REPORTER', label: '꼬마 기자단', title: '기사', answeredBy: '헨젤',
    pairs: [{ question: '조약돌은 어디서 주웠어?', answer: '마당에서 주웠어.' }] } as unknown as ReadingActivity;
  const author = { ...base, id: 'a', activityType: 'AUTHOR', label: '오늘은 내가 동화작가', title: '동화', answeredBy: '', pairs: [] } as unknown as ReadingActivity;
  const phases = journeyPhases({ storyPackage: {} as never, turns: [], activities: [author, reporter], endStatus: 'COMPLETED' as never, readThroughSceneId: null, askedQuestions: 0 });
  assert.deepEqual(phases.map((phase) => [phase.id, phase.title, phase.results.length]), [['after-a', '오늘은 내가 동화작가', 1], ['after-r', '꼬마 기자단', 1]]);
  assert.deepEqual(activityLines(reporter).map((line) => [line.who, line.speaker, line.text]), [['child', undefined, '조약돌은 어디서 주웠어?'], ['qdori', '헨젤', '마당에서 주웠어.']]);
});
