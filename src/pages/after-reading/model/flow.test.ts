// @ts-nocheck -- Node 테스트 러너 타입은 번들에서 의도적으로 제외한다.
import assert from 'node:assert/strict';
import test from 'node:test';

import { activityPath, activityToStart, afterReadingReducer, completedActivities, ctaLabel, initialAfterReadingState, returningAfterReadingState, visibleActivities } from './flow';
import { doneVoiceLine } from './script';

const run = (actions, from = initialAfterReadingState) => actions.reduce(afterReadingReducer, from);

test('완료 화면에서 버튼을 누르면 활동 고르기로 넘어간다', () => {
  assert.equal(initialAfterReadingState.step, 'done');
  assert.equal(ctaLabel(initialAfterReadingState), '독후활동 하러 가기');
  const next = run([{ type: 'openPicker' }]);
  assert.deepEqual(next, { step: 'pick', selected: null, paused: false });
});

test('아무것도 고르지 않으면 꼬마 기자단으로 시작한다', () => {
  const picker = run([{ type: 'openPicker' }]);
  assert.equal(ctaLabel(picker), '시작하기');
  assert.equal(activityToStart(picker), 'reporter');
});

test('카드를 고르면 갈 곳이 바뀌고 버튼 글은 시작하기로 같다', () => {
  const author = run([{ type: 'openPicker' }, { type: 'select', id: 'author' }]);
  assert.equal(author.selected, 'author');
  assert.equal(ctaLabel(author), '시작하기');
  // 웹 시안: 직접 고른 카드는 이름을 붙인다.
  assert.equal(ctaLabel(author, null, undefined, { author: '작가 되기' }), '작가 되기 시작하기');
  // 고르지 않았으면 기본 활동이어도 이름을 붙이지 않는다(QA 12-02).
  assert.equal(ctaLabel(run([{ type: 'openPicker' }]), null, undefined, { reporter: '꼬마 기자단' }), '시작하기');
  // 고른 활동이 닫혀 다른 활동으로 가면 이름을 붙이지 않는다.
  assert.equal(ctaLabel(author, ['reporter'], undefined, { author: '작가 되기', reporter: '꼬마 기자단' }), '시작하기');
  assert.equal(activityPath('s1', activityToStart(author)), '/stories/s1/activities/author');
  assert.equal(
    activityPath('s1', activityToStart(author), '?lessonId=lesson-1&setting=WHOLE_CLASS'),
    '/stories/s1/activities/author?lessonId=lesson-1&setting=WHOLE_CLASS',
  );

  const robot = run([{ type: 'select', id: 'robot' }], author);
  assert.equal(activityPath('s1', activityToStart(robot)), '/stories/s1/activities/robot');

  const reporter = run([{ type: 'select', id: 'reporter' }], robot);
  assert.equal(ctaLabel(reporter), '시작하기');
  assert.equal(activityPath('s1', activityToStart(reporter)), '/stories/s1/activities/reporter');
});

test('완료 화면에서는 카드를 고를 수 없다', () => {
  const next = run([{ type: 'select', id: 'robot' }]);
  assert.equal(next, initialAfterReadingState);
});

test('일시정지 덮개가 떠 있으면 화면이 넘어가지 않고 이어 하면 그대로 돌아온다', () => {
  const paused = run([{ type: 'pause' }]);
  assert.equal(paused.paused, true);
  assert.equal(run([{ type: 'openPicker' }], paused).step, 'done');

  const pausedPicker = run([{ type: 'openPicker' }, { type: 'select', id: 'author' }, { type: 'pause' }]);
  assert.equal(run([{ type: 'select', id: 'robot' }], pausedPicker).selected, 'author');
  assert.deepEqual(run([{ type: 'resume' }], pausedPicker), { step: 'pick', selected: 'author', paused: false });
});

test('열린 활동이 정해져 있으면 그 카드만 보이고 시작도 그 안에서 고른다', () => {
  const all = [{ id: 'reporter' }, { id: 'author' }, { id: 'robot' }];
  assert.equal(visibleActivities(all, null).length, 3);
  assert.deepEqual(visibleActivities(all, ['robot', 'author']).map((a) => a.id), ['author', 'robot']);

  const picker = run([{ type: 'openPicker' }]);
  // 꼬마 기자단이 닫혀 있으면 열린 활동 가운데 첫 번째로 간다.
  assert.equal(activityToStart(picker, ['author', 'robot']), 'author');
  assert.equal(ctaLabel(picker, ['author', 'robot']), '시작하기');
  assert.equal(activityToStart(picker, ['reporter', 'robot']), 'reporter');

  // 고른 뒤에 목록이 도착해 그 활동이 닫힌 것으로 드러나면 열린 활동으로 바꾼다.
  const robot = run([{ type: 'select', id: 'robot' }], picker);
  assert.equal(activityToStart(robot, ['author']), 'author');
  assert.equal(activityToStart(robot, ['author', 'robot']), 'robot');
});

test('열린 활동이 하나도 없으면 버튼은 서재로 돌려보낸다', () => {
  const picker = run([{ type: 'openPicker' }]);
  assert.equal(activityToStart(picker, []), null);
  assert.equal(ctaLabel(picker, []), '서재로');
  assert.equal(visibleActivities([{ id: 'reporter' }], []).length, 0);
});

test('완료 인사는 이름 받침에 맞춰 부르고, 이름이 없으면 이름 없이 말한다', () => {
  assert.equal(doneVoiceLine('지민'), '지민이가 오늘 책 읽기를 완료했구나! 그럼 재밌는 독후활동을 해볼까?');
  assert.equal(doneVoiceLine('하나'), '하나가 오늘 책 읽기를 완료했구나! 그럼 재밌는 독후활동을 해볼까?');
  assert.equal(doneVoiceLine(null), '오늘 책 읽기를 완료했구나! 그럼 재밌는 독후활동을 해볼까?');
});

test('결과물이 남은 체험 활동만 완료로 친다', () => {
  assert.deepEqual(completedActivities([]), []);
  assert.deepEqual(completedActivities([{ activityType: 'ROBOT' }, { activityType: 'PRE_READING' }, { activityType: 'ROBOT' }, { activityType: 'REPORTER' }]), ['robot', 'reporter']);
});

test('다른 독후활동 하기로 돌아오면 바로 고르기 화면이고 안 한 활동부터 고른다', () => {
  assert.equal(returningAfterReadingState(initialAfterReadingState, ['reporter']).step, 'pick');
  assert.equal(returningAfterReadingState(initialAfterReadingState, []).step, 'done');
  const picker = returningAfterReadingState(initialAfterReadingState, ['reporter']);
  assert.equal(activityToStart(picker, null, ['reporter']), 'author');
  assert.equal(activityToStart(picker, ['reporter', 'robot'], ['reporter']), 'robot');
  assert.equal(activityToStart(picker, null, ['reporter', 'author', 'robot']), 'reporter');
  assert.equal(activityToStart({ ...picker, selected: 'reporter' }, null, ['reporter']), 'reporter');
});
