import assert from 'node:assert/strict';
import test from 'node:test';

import { afterReadingPath, finishedActivities, moreActivitiesState } from './more-activities';

const free = { allowed: null, program: false };

test('활동 하나를 마치면 마친 활동을 state에 쌓고 원래 state도 남긴다', () => {
  assert.deepEqual(moreActivitiesState('robot', { from: 'library' }, free), { from: 'library', afterReadingDone: ['robot'] });
  assert.deepEqual(moreActivitiesState('author', { afterReadingDone: ['robot'] }, free), { afterReadingDone: ['robot', 'author'] });
});

test('모험대(프로그램) 동화에는 다른 독후활동 버튼이 없다', () => {
  assert.equal(moreActivitiesState('robot', null, { allowed: null, program: true }), null);
});

test('남은 활동이 없으면 버튼이 없다', () => {
  assert.equal(moreActivitiesState('reporter', { afterReadingDone: ['robot', 'author'] }, free), null);
  assert.equal(moreActivitiesState('robot', null, { allowed: ['robot'], program: false }), null);
  assert.deepEqual(moreActivitiesState('robot', null, { allowed: ['robot', 'author'], program: false }), { afterReadingDone: ['robot'] });
});

test('state 모양이 이상하면 마친 활동이 없는 것으로 본다', () => {
  assert.deepEqual(finishedActivities(undefined), []);
  assert.deepEqual(finishedActivities({ afterReadingDone: 'robot' }), []);
  assert.deepEqual(finishedActivities({ afterReadingDone: ['robot', 'x', 'robot'] }), ['robot']);
});

test('돌아갈 주소는 고르기 화면이고 주소 뒤 조건을 그대로 붙인다', () => {
  assert.equal(afterReadingPath('s1', '?childId=c1'), '/stories/s1/after?childId=c1');
});
