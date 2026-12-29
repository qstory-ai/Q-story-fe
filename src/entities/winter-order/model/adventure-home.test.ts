import assert from 'node:assert/strict';
import test from 'node:test';

import type { WinterSchedule } from '../api/winter-order-api';
import { addDays, adventureChildLine, adventureChildSummary, adventureWeek, currentAdventureWeek } from './adventure-home';

function schedule(openUntil: string): WinterSchedule {
  const startsOn = '2027-01-04';
  const weeks = [1, 2, 3, 4].map((week) => {
    const monday = addDays(startsOn, (week - 1) * 7);
    const steps = [
      { step: 'READ', label: '그림책 세계', opensOn: monday },
      { step: 'TALK', label: '비밀 우체국', opensOn: addDays(monday, 2) },
      { step: 'CREATE', label: '상상력 연구소', opensOn: addDays(monday, 4) },
      { step: 'REVIEW', label: '모험록', opensOn: addDays(monday, 5) },
    ].map((step) => ({ ...step, open: step.opensOn <= openUntil }));
    return { week, storyId: `story-${week}`, steps };
  });
  return {
    startsOn,
    endsOn: '2027-01-31',
    today: openUntil,
    day: 1,
    weeks,
    next: null,
  } as unknown as WinterSchedule;
}

test('아직 아무 주도 안 열렸으면 1주차 카드가 모두 잠겨 있고 월요일을 기다린다', () => {
  const week = adventureWeek(schedule('2027-01-01'), []);
  assert.ok(week);
  assert.equal(week.week, 1);
  assert.deepEqual(week.days.map((day) => day.state), ['locked', 'locked', 'locked']);
  assert.deepEqual(week.focus, { kind: 'waiting', step: 'READ', opensOn: '2027-01-04', lastDone: null });
});

test('월요일에 읽고 나면 수요일 편지를 기다린다(HOME-08)', () => {
  const week = adventureWeek(schedule('2027-01-05'), [{ week: 1, step: 'READ' }]);
  assert.ok(week);
  assert.deepEqual(week.days.map((day) => day.state), ['done', 'locked', 'locked']);
  assert.deepEqual(week.focus, { kind: 'waiting', step: 'TALK', opensOn: '2027-01-06', lastDone: 'READ' });
  assert.equal(week.reportOpensOn, '2027-01-10');
});

test('수요일인데 월요일을 안 했으면 월요일이 오늘의 모험이고 수요일은 열린 채로 둔다', () => {
  const week = adventureWeek(schedule('2027-01-06'), []);
  assert.ok(week);
  assert.deepEqual(week.days.map((day) => day.state), ['today', 'open', 'locked']);
  assert.deepEqual(week.focus, { kind: 'today', step: 'READ' });
});

test('금요일에 앞의 두 모험을 마쳤으면 상상력 연구소가 오늘의 모험이다(HOME-11)', () => {
  const week = adventureWeek(schedule('2027-01-08'), [
    { week: 1, step: 'READ' },
    { week: 1, step: 'TALK' },
  ]);
  assert.ok(week);
  assert.deepEqual(week.focus, { kind: 'today', step: 'CREATE' });
  assert.equal(week.doneCount, 2);
});

test('세 모험을 다 마치면 주간 완료이고 다음 주 월요일을 알려 준다', () => {
  const week = adventureWeek(schedule('2027-01-09'), [
    { week: 1, step: 'READ' },
    { week: 1, step: 'TALK' },
    { week: 1, step: 'CREATE' },
  ]);
  assert.ok(week);
  assert.deepEqual(week.focus, { kind: 'weekDone', reportOpensOn: '2027-01-10', nextWeekOpensOn: '2027-01-11' });
});

test('2주차 월요일이 열리면 이번 주는 2주차이고 1주차 기록은 섞이지 않는다', () => {
  const s = schedule('2027-01-11');
  assert.equal(currentAdventureWeek(s), 2);
  const week = adventureWeek(s, [{ week: 1, step: 'READ' }]);
  assert.ok(week);
  assert.equal(week.week, 2);
  assert.equal(week.storyId, 'story-2');
  assert.deepEqual(week.days.map((day) => day.state), ['today', 'locked', 'locked']);
});

test('이용권 화면 한 줄은 이번 주 마친 수로 쓴다', () => {
  const s = schedule('2027-01-08');
  assert.equal(adventureChildLine(adventureChildSummary(s, [])), null);
  assert.equal(
    adventureChildLine(adventureChildSummary(s, [{ week: 1, step: 'READ' }, { week: 1, step: 'TALK' }])),
    '1주차 · 세 번의 모험 중 두 번을 마쳤어요',
  );
  assert.equal(
    adventureChildLine(adventureChildSummary(s, [{ week: 1, step: 'READ' }, { week: 1, step: 'TALK' }, { week: 1, step: 'CREATE' }])),
    '1주차 · 세 번의 모험을 모두 마쳤어요',
  );
});

test('요일 잠금 없이 다 열린 일정(QA 테스트 계정, dev)도 이번 주는 날짜로 고른다', () => {
  const s = schedule('2027-12-31');
  // 다 열렸지만 오늘은 아직 모험대 시작 전이다.
  const before = { ...s, today: '2026-12-29' } as WinterSchedule;
  assert.equal(currentAdventureWeek(before), 1);
  assert.equal(adventureWeek(before, [])?.storyId, 'story-1');
  // 3주차 월요일이 지나면 3주차다. 4주차는 열려 있어도 아직이다.
  assert.equal(currentAdventureWeek({ ...s, today: '2027-01-18' } as WinterSchedule), 3);
  // today가 없는 예전 응답은 열림만 본다.
  assert.equal(currentAdventureWeek({ ...s, today: undefined } as unknown as WinterSchedule), 4);
});
