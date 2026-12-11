import assert from 'node:assert/strict';
import { test } from 'node:test';

import { activityExit, beforeReadingNavigation, homeExit, completedPreReadingNavigation, needsPreReading, readingPlayerPath, trialReportPath } from './reading-flow';

const storyId = 'SLEEP';
const kioskSearch = '?tutorStudentId=student-1&kiosk=class-1&scene=SLEEP-F02';

test('every fresh entry uses pre-reading, including kiosk, home, library, lesson and report', () => {
  for (const search of [
    '', '?from=home&childId=child-1', '?from=library', '?from=report&childId=child-1',
    '?lessonId=lesson-1&setting=GROUP&rec=1', '?tutorStudentId=student-1&kiosk=class-1',
  ]) {
    const url = new URL(`/stories/SLEEP/play${search}`, 'https://qstory.ai.kr');
    assert.equal(needsPreReading(storyId, url.search, null), true, url.href);
    const before = beforeReadingNavigation(storyId, url.pathname, url.search, null);
    assert.equal(before.to, `/stories/SLEEP/before${url.search}`);
    const done = completedPreReadingNavigation(storyId, url.search, before.state);
    assert.equal(done.to, url.pathname + url.search);
    assert.equal(needsPreReading(storyId, url.search, done.state), false);
  }
});

test('2장 이후를 고른 입장(scene=)은 독서 전 활동으로 보내지 않는다', () => {
  for (const search of ['?tutorStudentId=student-1&scene=SLEEP-F02', '?childId=child-1&scene=SLEEP-F03', kioskSearch]) {
    assert.equal(needsPreReading(storyId, search, null), false, search);
  }
});

test('kiosk pre-reading preserves student name, chosen chapter and unrelated player state', () => {
  const playerState = { kioskChildName: '아름', chapterReturnSessionId: 'session-1' };
  const before = beforeReadingNavigation(storyId, '/stories/SLEEP/play', kioskSearch, playerState);
  const done = completedPreReadingNavigation(storyId, kioskSearch, before.state);
  assert.equal(done.state.kioskChildName, '아름');
  assert.equal(done.state.chapterReturnSessionId, 'session-1');
  assert.equal(done.to, `/stories/SLEEP/play${kioskSearch}`);
  assert.equal(needsPreReading(storyId, kioskSearch, done.state), false);
  assert.deepEqual(playerState, { kioskChildName: '아름', chapterReturnSessionId: 'session-1' });
});

const scopeSearch = '?tutorStudentId=student-1&kiosk=class-1';
test('another child, class, lesson or story cannot inherit completion', () => {
  const done = completedPreReadingNavigation(storyId, scopeSearch, null);
  for (const search of [
    scopeSearch.replace('student-1', 'student-2'), scopeSearch.replace('class-1', 'class-2'),
    scopeSearch + '&lessonId=lesson-2', scopeSearch + '&childId=child-2', scopeSearch + '&setting=GROUP',
  ]) assert.equal(needsPreReading(storyId, search, done.state), true);
  assert.equal(needsPreReading('HG', scopeSearch, done.state), true);
  assert.equal(needsPreReading(storyId, scopeSearch, null), true, 'a new start still offers the activity');
});

test('demo returns to /demo and retains acquisition parameters', () => {
  const search = '?from=landing&scene=HG-F02';
  const before = beforeReadingNavigation('HG', '/demo', search, { launch: 'demo' });
  const done = completedPreReadingNavigation('HG', search, before.state);
  assert.equal(before.to, `/stories/HG/before${search}`);
  assert.equal(done.to, `/demo${search}`);
  assert.equal(done.state.launch, 'demo');
  assert.equal(readingPlayerPath('HG', search + '&readingSessionId=session-1', done.state), `/demo${search}&readingSessionId=session-1`);
});

test('direct pre-reading links can finish without creating a redirect loop', () => {
  const done = completedPreReadingNavigation(storyId, '?childId=child-1', null);
  assert.equal(done.to, '/stories/SLEEP/play?childId=child-1');
  assert.equal(needsPreReading(storyId, '?childId=child-1', done.state), false);
});

test('resuming and returning from chapters continues the current reading', () => {
  for (const search of ['?resume=1', kioskSearch + '&resume=1']) {
    assert.equal(needsPreReading(storyId, search, null), false);
  }
  assert.equal(needsPreReading(storyId, '?childId=child-1&resume=0', null), true);
});

test('malformed or foreign return destinations cannot change the book or leave the app', () => {
  const before = beforeReadingNavigation(storyId, '/stories/SLEEP/play', kioskSearch, null);
  for (const playerPath of ['https://example.com', '//example.com', '/stories/HG/play', '/tutor/classes', '/demo?bad=1']) {
    const state = { ...before.state, readingFlow: { ...before.state.readingFlow, playerPath } };
    assert.equal(readingPlayerPath(storyId, kioskSearch, state), `/stories/SLEEP/play${kioskSearch}`);
  }
  for (const state of [null, false, 'bad', [], { readingFlow: null }]) {
    assert.equal(needsPreReading(storyId, '?tutorStudentId=student-1&kiosk=class-1', state), true);
  }
});

test('after-reading keeps kiosk completion/next-child flow, while pre-reading exit returns to names', () => {
  assert.deepEqual(activityExit(kioskSearch, '/tutor/library'), { path: '/tutor/classes/class-1/kiosk/done/student-1', label: '체험 마치기' });
  assert.deepEqual(activityExit(kioskSearch, '/tutor/library', true), { path: '/tutor/classes/class-1/kiosk', label: '이름 고르기로' });
  for (const search of ['', '?childId=child-1', '?lessonId=lesson-1', '?kiosk=class-1', '?tutorStudentId=student-1']) {
    assert.deepEqual(activityExit(search, '/library'), { path: '/library', label: '서재로 가기' });
  }
});

test('anonymous trial ends after-reading at the finish screen, which then opens the in-player parent report', () => {
  const trial = { storyId: 'SLEEP', anonymous: true };
  assert.deepEqual(activityExit('?readingSessionId=session-1&scene=SLEEP-F02&from=landing', '/library', false, trial), {
    path: '/stories/SLEEP/finish?readingSessionId=session-1&scene=SLEEP-F02&from=landing',
    label: '체험 마치기',
  });
  assert.equal(activityExit('', '/library', false, trial).path, '/stories/SLEEP/finish');
  assert.equal(trialReportPath('SLEEP', '?readingSessionId=session-1&scene=SLEEP-F02&from=landing'), '/stories/SLEEP/play?from=landing&resume=1&report=1');
  assert.equal(trialReportPath('SLEEP', ''), '/stories/SLEEP/play?resume=1&report=1');
  // the report URL skips pre-reading because it resumes the finished reading
  assert.equal(needsPreReading(storyId, '?resume=1&report=1', null), false);
  // pre-reading exit, members and kiosk keep their destinations
  assert.deepEqual(activityExit('', '/library', true, trial), { path: '/library', label: '서재로 가기' });
  assert.deepEqual(activityExit('', '/library', false, { storyId: 'SLEEP', anonymous: false }), { path: '/library', label: '서재로 가기' });
  assert.deepEqual(activityExit('', '/library', false, { storyId: undefined, anonymous: true }), { path: '/library', label: '서재로 가기' });
  assert.equal(activityExit(kioskSearch, '/tutor/library', false, trial).label, '체험 마치기');
  assert.equal(activityExit(kioskSearch, '/tutor/library', false, trial).path, '/tutor/classes/class-1/kiosk/done/student-1');
});

test('home button sends the anonymous trial to the main site before and after reading, others keep activityExit', () => {
  const trial = { storyId: 'SLEEP', anonymous: true };
  const site = { path: '/', label: '홈페이지로', externalUrl: 'https://qstory.ai.kr' };
  assert.deepEqual(homeExit('', '/library', true, trial), site);
  assert.deepEqual(homeExit('?readingSessionId=session-1', '/library', false, trial), site);
  // members and kiosk are unchanged
  const member = { storyId: 'SLEEP', anonymous: false };
  assert.deepEqual(homeExit('', '/library', false, member), activityExit('', '/library', false, member));
  assert.deepEqual(homeExit(kioskSearch, '/tutor/library', false, trial), activityExit(kioskSearch, '/tutor/library', false, trial));
  assert.deepEqual(homeExit(kioskSearch, '/tutor/library', true, trial), { path: '/tutor/classes/class-1/kiosk', label: '이름 고르기로' });
});
