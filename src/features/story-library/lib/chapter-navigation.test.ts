import assert from 'node:assert/strict';
import test from 'node:test';

import { chapterNavigationFor, chapterPlaybackPath, chapterReturnNavigation, storyChaptersPath, type ChapterNavigation } from './chapter-navigation';

const navigation: ChapterNavigation = {
  storyId: 'SLEEP', position: 'SLEEP-F03', sessionId: 'same-reading',
  playerPath: '/stories/SLEEP/play?lessonId=lesson-1&setting=SMALL_GROUP&rec=1&tutorStudentId=student-1&kiosk=class-1&scene=SLEEP-F03',
  playerState: { kioskChildName: '하늘' },
};

test('챕터 메뉴를 왕복해도 수업·학생·녹화 설정은 유지하고 새로 고른 첫 장을 재생한다', () => {
  const detail = new URL(storyChaptersPath(navigation.storyId, navigation.playerPath.split('?')[1]), 'https://qstory.test');
  assert.equal(detail.pathname, '/stories/SLEEP');
  assert.equal(detail.searchParams.get('tab'), 'chapters');
  const play = new URL(chapterPlaybackPath(navigation, 'SLEEP-F01'), detail);
  assert.equal(play.pathname, '/stories/SLEEP/play');
  assert.equal(play.searchParams.get('scene'), 'SLEEP-F01');
  assert.equal(play.searchParams.get('resume'), '1');
  assert.equal(play.searchParams.has('tab'), false);
  for (const key of ['lessonId', 'setting', 'rec', 'tutorStudentId', 'kiosk']) {
    assert.equal(play.searchParams.get(key), detail.searchParams.get(key));
  }
});

test('기본 정보 탭에서 이어갈 때는 예전에 지정한 챕터를 다시 적용하지 않는다', () => {
  const path = chapterPlaybackPath({ ...navigation, playerPath: '/stories/SLEEP/play?childId=child-2&scene=SLEEP-F01' }, null);
  const params = new URL(path, 'https://qstory.test').searchParams;
  assert.equal(params.get('childId'), 'child-2');
  assert.equal(params.get('resume'), '1');
  assert.equal(params.has('scene'), false);
});

test('처음 상세에 들어오거나 다른 책의 이동 정보가 남은 경우는 일반 시작 흐름을 쓴다', () => {
  assert.equal(chapterNavigationFor(null, 'SLEEP'), null);
  assert.equal(chapterNavigationFor({ chapterNavigation: navigation }, 'HG'), null);
  assert.equal(chapterNavigationFor({ chapterNavigation: { ...navigation, playerPath: 'https://elsewhere.test/play' } }, 'SLEEP'), null);
  assert.equal(chapterNavigationFor({ chapterNavigation: navigation }, 'SLEEP'), navigation);
});

test('무료 데모에서 챕터를 골라도 데모 경로로 돌아간다', () => {
  assert.equal(chapterPlaybackPath({ ...navigation, playerPath: '/demo' }, 'HG-F02'), '/demo?resume=1&scene=HG-F02');
});

test('뒤로 갈 history 항목은 같은 회차를 재개하고 예전 장 선택을 다시 적용하지 않는다', () => {
  const target = chapterReturnNavigation(navigation);
  const params = new URL(target.to, 'https://qstory.test').searchParams;
  assert.equal(params.get('resume'), '1');
  assert.equal(params.has('scene'), false);
  assert.equal(params.get('tutorStudentId'), 'student-1');
  assert.equal(target.state.chapterReturnSessionId, 'same-reading');
  assert.equal(target.state.kioskChildName, '하늘');
  assert.deepEqual(navigation.playerState, { kioskChildName: '하늘' });
});

test('챕터를 새로 선택하면 같은 회차와 선택한 장을 함께 전달한다', () => {
  const target = chapterReturnNavigation(navigation, 'SLEEP-F01');
  assert.equal(new URL(target.to, 'https://qstory.test').searchParams.get('scene'), 'SLEEP-F01');
  assert.equal(target.state.chapterReturnSessionId, 'same-reading');
});
