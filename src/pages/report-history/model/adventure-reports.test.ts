/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { WinterSchedule } from '@/entities/winter-order';
import {
  adventureReportList,
  adventureStartedLine,
  completeLine,
  featuredStory,
  preparingLine,
  reportOpensAt,
  weekRowLabel,
} from './adventure-reports';

const MONDAYS = ['2027-01-04', '2027-01-11', '2027-01-18', '2027-01-25'];

function schedule(today: string): WinterSchedule {
  return {
    startsOn: '2027-01-04',
    endsOn: '2027-01-31',
    today,
    day: null,
    next: null,
    weeks: MONDAYS.map((monday, index) => ({
      week: index + 1,
      storyId: `story-${index + 1}`,
      steps: [
        { step: 'READ', label: '월', opensOn: monday, open: monday <= today },
        { step: 'TALK', label: '수', opensOn: addDays(monday, 2), open: addDays(monday, 2) <= today },
        { step: 'CREATE', label: '금', opensOn: addDays(monday, 4), open: addDays(monday, 4) <= today },
      ],
    })),
  };
}

function addDays(date: string, days: number): string {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

const at = (iso: string) => Date.parse(iso);
const done = (week: number, step: 'READ' | 'TALK' | 'CREATE', completedAt = '2027-01-04T03:00:00Z') => ({ week, step, completedAt });

test('리포트는 그 주 6일 차 오전 9시(한국)에 열린다', () => {
  assert.equal(reportOpensAt('2027-01-09'), at('2027-01-09T00:00:00Z'));
});

test('RPT-20 평일에 기록이 있으면 준비 중 카드와 2~4주차 예정', () => {
  const list = adventureReportList(schedule('2027-01-07'), [done(1, 'READ'), done(1, 'TALK')], at('2027-01-07T03:00:00Z'));
  assert.equal(list.top?.kind, 'preparing');
  if (list.top?.kind !== 'preparing') return;
  assert.deepEqual(list.top.week.days.map((day) => day.state), ['done', 'done', 'locked']);
  assert.deepEqual(list.upcoming.map((week) => week.week), [2, 3, 4]);
  assert.deepEqual(list.past, []);
});

test('RPT-21 이번 주 기록이 없으면 빈 카드', () => {
  const list = adventureReportList(schedule('2027-01-10'), [], at('2027-01-10T01:00:00Z'));
  assert.deepEqual(list.top, { kind: 'empty', week: 1 });
  assert.deepEqual(list.upcoming.map((week) => week.week), [2, 3, 4]);
});

test('6일 차(토요일) 오전 9시 전에는 아직 준비 중이다', () => {
  const list = adventureReportList(schedule('2027-01-09'), [done(1, 'READ')], at('2027-01-08T23:59:00Z'));
  assert.equal(list.top?.kind, 'preparing');
});

test('RPT-19 1주차 리포트가 열리면 새 리포트 카드', () => {
  const list = adventureReportList(schedule('2027-01-10'), [done(1, 'READ')], at('2027-01-10T00:00:00Z'));
  assert.equal(list.top?.kind, 'featured');
  if (list.top?.kind !== 'featured') return;
  assert.equal(list.top.week.week, 1);
  assert.equal(list.top.fresh, true);
  assert.deepEqual(list.past, []);
  assert.deepEqual(list.upcoming.map((week) => week.week), [2, 3, 4]);
});

test('RPT-25 2주차가 열리면 1주차는 지난 리포트로 내려간다', () => {
  const list = adventureReportList(schedule('2027-01-17'), [done(1, 'READ'), done(2, 'READ')], at('2027-01-17T02:00:00Z'));
  assert.equal(list.top?.kind === 'featured' && list.top.week.week, 2);
  assert.deepEqual(list.past.map((week) => week.week), [1]);
  assert.deepEqual(list.upcoming.map((week) => week.week), [3, 4]);
});

test('다음 주 평일에 아직 기록이 없으면 지난주 리포트를 그대로 띄운다', () => {
  const list = adventureReportList(schedule('2027-01-12'), [done(1, 'READ')], at('2027-01-12T02:00:00Z'));
  assert.equal(list.top?.kind === 'featured' && list.top.week.week, 1);
  assert.deepEqual(list.upcoming.map((week) => week.week), [2, 3, 4]);
});

test('RPT-26 네 주가 모두 열리면 모험록 완성 카드와 지난 리포트 네 줄', () => {
  const list = adventureReportList(schedule('2027-02-01'), [done(1, 'READ')], at('2027-02-01T02:00:00Z'));
  assert.deepEqual(list.top, { kind: 'complete', firstMondayOn: '2027-01-04', lastSundayOn: '2027-01-30', weeks: 4 });
  assert.deepEqual(list.past.map((week) => week.week), [1, 2, 3, 4]);
  assert.deepEqual(list.upcoming, []);
});

test('일정이 없으면 아무 카드도 없다', () => {
  assert.deepEqual(adventureReportList(null, []), { top: null, past: [], upcoming: [] });
});

test('문구', () => {
  assert.equal(weekRowLabel(2), '2주차 · 마음을 잇는 친구');
  assert.equal(weekRowLabel(1, '눈사람은 여름에 뭘 할까?'), '1주차 · 눈사람은 여름에 뭘 할까?');
  assert.equal(preparingLine(1, '2027-01-09'), '첫 리포트는 1월 9일 토요일 오전 9시에 열려요.');
  assert.equal(preparingLine(2, '2027-01-16'), '2주차 리포트는 1월 16일 토요일 오전 9시에 열려요.');
  assert.equal(adventureStartedLine([done(1, 'TALK', '2027-01-06T01:00:00Z'), done(1, 'READ', '2027-01-03T16:00:00Z')]), '1월 4일에 모험을 시작했어요.');
  assert.equal(adventureStartedLine([]), null);
  assert.equal(completeLine('아름이', 4, 4), '네 권의 그림책과 아름이가 만든 네 작품을 담았어요.');
  assert.equal(completeLine('서아', 2, 0), '두 권의 그림책을 담았어요.');
});

test('열린 리포트 카드는 정리 글 문장과 금요일 작품 이름을 쓴다', () => {
  const rows = [
    { week: 1, step: 'READ' as const, payload: { answer: '눈사람도 여름이 좋을까?', imageUrl: 'read.png' } },
    { week: 1, step: 'CREATE' as const, payload: { title: '수박 수영장', imageUrl: 'create.png' } },
    { week: 2, step: 'READ' as const, payload: { answer: '다른 주' } },
  ];
  assert.deepEqual(featuredStory(rows, 1, '아름이', { quote: '수박 껍질로 미끄럼틀도 만들어 줘!', body: null }), {
    quote: '수박 껍질로 미끄럼틀도 만들어 줘!',
    line: '아름이가 동글이에게 수박 수영장을 선물했어요.',
    imageUrl: 'create.png',
    doneSteps: ['READ', 'CREATE'],
  });
  const fallback = featuredStory(rows.slice(0, 1), 1, '서아', null);
  assert.equal(fallback.quote, '눈사람도 여름이 좋을까?');
  assert.equal(fallback.line, null);
  assert.equal(fallback.imageUrl, 'read.png');
  const owned = featuredStory([{ week: 1, step: 'CREATE' as const, payload: { title: '동글이의 수박 수영장' } }], 1, '아름이', null);
  assert.equal(owned.line, '아름이가 동글이에게 수박 수영장을 선물했어요.');
});
