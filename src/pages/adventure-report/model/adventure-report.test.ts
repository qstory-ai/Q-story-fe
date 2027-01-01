import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { AdventureReportDay } from '@/entities/winter-order';

import {
  createProcess,
  dialogueScenes,
  fallbackHighlight,
  reportBookState,
  reportDays,
  reportStats,
  reportExpired,
  reportSummaryLine,
  sceneShots,
  timelineLine,
} from './adventure-report';

function day(step: AdventureReportDay['step'], payload: Record<string, unknown> | null, done = true): AdventureReportDay {
  return { step, opensOn: '2027-01-04', done, completedAt: done ? '2027-01-04T01:00:00Z' : null, payload };
}

test('summary names the days still open', () => {
  const all = reportDays({ days: [day('READ', {}), day('TALK', {}), day('CREATE', {})] });
  assert.equal(reportSummaryLine(all), '세 번의 모험을 모두 마쳤어요.');
  const noTalk = reportDays({ days: [day('READ', {}), day('TALK', null, false), day('CREATE', {})] });
  assert.equal(reportSummaryLine(noTalk, '2027-02-03'), '두 번의 모험을 마쳤어요. 비밀 우체국은 2월 3일까지 이어 할 수 있어요.');
  const mondayOnly = reportDays({ days: [day('READ', {}), day('TALK', null, false), day('CREATE', null, false)] });
  assert.equal(reportSummaryLine(mondayOnly, '2027-02-03'), '모험 1을 마쳤어요. 남은 모험은 2월 3일까지 이어 할 수 있어요.');
  assert.equal(reportSummaryLine(mondayOnly), '모험 1을 마쳤어요. 남은 모험은 이용 기간 안에 이어 할 수 있어요.');
  const noCreate = reportDays({ days: [day('READ', {}), day('TALK', {}), day('CREATE', null, false)] });
  assert.equal(reportSummaryLine(noCreate, '2027-02-10'), '두 번의 모험을 마쳤어요. 상상력 연구소는 2월 10일까지 이어 할 수 있어요.');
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
  assert.equal(none.gifts.value, '0개');
  assert.equal(none.talk.value, '참여 전');
});

test('missing days use the figma copy', () => {
  const days = reportDays({ days: [day('READ', {}), day('TALK', null, false), day('CREATE', null, false)] });
  assert.deepEqual(timelineLine(days[1]), { context: '아직 참여하지 않았어요', text: '주말에 동글이의 편지를 열어 볼 수 있어요', missing: true });
  assert.equal(timelineLine(days[2]).text, '주말에 동글이의 여름을 만들 수 있어요');
  assert.deepEqual(reportBookState(days), { kind: 'filling', next: 'TALK' });
});

test('scene pictures follow which days were done', () => {
  const mondayOnly = reportDays({ days: [day('READ', { caption: '스케이트장에서 눈놀이하는 동글이' }), day('TALK', null, false), day('CREATE', null, false)] });
  assert.deepEqual(sceneShots(mondayOnly, '아름').map((s) => [s.step, s.title]), [['READ', '스케이트장에서 눈놀이하는 동글이']]);
  const noFriday = reportDays({ days: [day('READ', {}), day('TALK', { caption: '트럭 안에 있는 동글이' }), day('CREATE', null, false)] });
  assert.deepEqual(sceneShots(noFriday, '아름').map((s) => s.title), ['동글이가 선물한 겨울', '트럭 안에 있는 동글이']);
  const picked = reportDays({ days: [day('READ', {}), day('TALK', {}), day('CREATE', { picked: true, title: '동글이의 수박 수영장' })] });
  assert.equal(sceneShots(picked, '아름')[1].title, '아름이가 고른 여름');
  assert.equal(timelineLine(picked[2]).context, '두 그림 중에서 골랐어요');
  assert.equal(sceneShots(reportDays({ days: [day('READ', null, false)] }), '하루').length, 0);
});

test('expanded records group dialogue by scene and list the friday steps', () => {
  const [read] = reportDays({
    days: [
      day('READ', {
        turns: [
          { scene: '3장', from: 'guide', text: '너는 생일날 뭐가 제일 기다려져?' },
          { scene: '3장', from: 'child', text: '케이크 먹는 거!' },
          { scene: '8장', from: 'guide', text: '너는 눈이 오면 뭐 하고 놀아?' },
          { from: 'child', text: '나는 아빠랑 눈싸움해!' },
        ],
      }),
    ],
  });
  assert.deepEqual(dialogueScenes(read).map((s) => [s.scene, s.turns.length]), [['3장', 2], ['8장', 2]]);
  const [talk] = reportDays({ days: [day('TALK', { summer: '엄마랑 수영장 가!', question: '너는 왜 트럭 안에만 있어?' })] });
  assert.deepEqual(dialogueScenes(talk).map((s) => s.scene), ['동글이의 편지를 읽고', '여름 사진첩']);
  assert.equal(dialogueScenes(talk)[0].turns[0].text, '너는 여름에 뭐 하고 노는 게 제일 재미있어?');
  const [create] = reportDays({ days: [day('CREATE', { design: ['수영장', '', '수박 껍질 미끄럼틀'] })] });
  const process = createProcess(create);
  assert.deepEqual(process.steps.map((s) => s.question), ['무엇을 하고 놀까?', '어떤 재미가 있을까?']);
  assert.deepEqual(process.ideas, ['수영장', '수박 껍질 미끄럼틀']);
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

test('이용 기간이 끝난 뒤 리포트는 참여를 권하지 않고 한 일만 적는다', () => {
  const mondayOnly = [
    { step: 'READ' as const, done: true },
    { step: 'TALK' as const, done: false },
    { step: 'CREATE' as const, done: false },
  ];
  assert.equal(reportExpired('2027-02-03', '2027-02-03'), false);
  assert.equal(reportExpired('2027-02-03', '2027-02-04'), true);
  assert.equal(reportExpired(null, '2027-02-04'), false);
  assert.equal(reportSummaryLine(mondayOnly, '2027-02-03', '2027-02-03'), '모험 1을 마쳤어요. 남은 모험은 2월 3일까지 이어 할 수 있어요.');
  assert.equal(reportSummaryLine(mondayOnly, '2027-02-03', '2027-02-04'), '모험 1을 마쳤어요.');
  assert.equal(reportSummaryLine(mondayOnly.map((day) => ({ ...day, done: false })), '2027-02-03', '2027-02-04'), '이번 주에는 모험을 하지 않았어요.');
  const noTalk = mondayOnly.map((day) => ({ ...day, done: day.step !== 'TALK' }));
  assert.equal(reportSummaryLine(noTalk, '2027-02-03', '2027-02-10'), '두 번의 모험을 마쳤어요.');
});

test('이용 기간이 끝나면 안 한 날 줄에 주말 안내 대신 하지 않았다고만 쓴다', () => {
  const [missing] = reportDays({ days: [day('TALK', null, false)] });
  assert.equal(timelineLine(missing).text, '주말에 동글이의 편지를 열어 볼 수 있어요');
  assert.deepEqual(timelineLine(missing, true), { context: '참여하지 않았어요', text: '이용 기간 안에 하지 않은 모험이에요', missing: true });
});
