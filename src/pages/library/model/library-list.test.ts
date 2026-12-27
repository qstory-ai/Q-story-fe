// @ts-nocheck
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { afterReadingPathFor, applyQuery, bookCardChips, bookCardStage, emptyShelfCaption, finishedActivityCounts, resumeCtaLabel, pickForTab, sortByTitle, sortStories, tabCounts } from './library-list';

const stories = [
  { storyId: 'HG', title: '헨젤과 그레텔', description: '과자 집', category: '옛이야기' },
  { storyId: 'SL', title: '나 대신 자 줘!', description: '종이 해적선', category: '모험' },
  { storyId: 'AB', title: '가을 소풍', description: null, category: null },
];

test('읽는 중 탭은 진행이 남은 이야기만 보여 준다', () => {
  const picked = pickForTab({ tab: 'in-progress', allStories: stories, readStoryIds: new Set(), inProgressStoryIds: new Set(['SL']) });
  assert.deepEqual(picked.map((s) => s.storyId), ['SL']);
  assert.equal(pickForTab({ tab: 'in-progress', allStories: stories, readStoryIds: new Set(), inProgressStoryIds: new Set() }).length, 0);
  // 서버가 알려 준 이야기가 더해지면 여러 권이 나온다.
  const many = pickForTab({ tab: 'in-progress', allStories: stories, readStoryIds: new Set(), inProgressStoryIds: new Set(['SL', 'AB']) });
  assert.deepEqual(many.map((s) => s.storyId), ['SL', 'AB']);
});

test('다 읽음 탭은 완주 기록이 있고 카탈로그에도 있는 이야기만 보여 준다', () => {
  const picked = pickForTab({ tab: 'read', allStories: stories, readStoryIds: new Set(['HG', '없는-이야기']), inProgressStoryIds: new Set() });
  assert.deepEqual(picked.map((s) => s.storyId), ['HG']);
});

test('검색은 제목 · 설명 · 갈래를 함께 본다', () => {
  assert.deepEqual(applyQuery(stories, ' 해적선 ').map((s) => s.storyId), ['SL']);
  assert.deepEqual(applyQuery(stories, '옛이야기').map((s) => s.storyId), ['HG']);
  assert.equal(applyQuery(stories, '').length, 3);
});

test('목록은 가나다순이다', () => {
  assert.deepEqual(sortByTitle(stories).map((s) => s.storyId), ['AB', 'SL', 'HG']);
});

test('정렬 값이 없으면 인기순과 최신순 모두 가나다순이다', () => {
  assert.deepEqual(sortStories(stories, 'popular').map((s) => s.storyId), ['AB', 'SL', 'HG']);
  assert.deepEqual(sortStories(stories, 'latest').map((s) => s.storyId), ['AB', 'SL', 'HG']);
});

test('서버가 정렬 값을 주면 큰 값과 늦은 날짜가 앞에 온다', () => {
  const ranked = [
    { ...stories[0], popularity: 3, publishedAt: '2026-01-01T00:00:00Z' },
    { ...stories[1], popularity: 10, publishedAt: null },
    { ...stories[2], popularity: null, publishedAt: '2026-11-01T00:00:00Z' },
  ];
  // 인기순: SL(10) · HG(3) · AB(값 없음)
  assert.deepEqual(sortStories(ranked, 'popular').map((s) => s.storyId), ['SL', 'HG', 'AB']);
  // 최신순: AB(11월) · HG(1월) · SL(날짜 없음)
  assert.deepEqual(sortStories(ranked, 'latest').map((s) => s.storyId), ['AB', 'HG', 'SL']);
});

test('서버 응답 모양(마이크로초 ISO 시각, 0명) 그대로 정렬한다', () => {
  // 개발 서버 GET /v1/stories가 주는 모양. Instant는 마이크로초까지 온다.
  const fromServer = [
    { storyId: 'HG', title: '헨젤과 그레텔', popularity: 0, publishedAt: '2026-11-23T04:16:18.435932Z' },
    { storyId: 'SLEEP', title: '나 대신 좀 자 줘!', popularity: 0, publishedAt: '2026-11-23T04:16:19.281056Z' },
  ];
  // 둘 다 0명이면 가나다순이다.
  assert.deepEqual(sortStories(fromServer, 'popular').map((s) => s.storyId), ['SLEEP', 'HG']);
  // 1초 늦게 올라온 SLEEP이 앞이다.
  assert.deepEqual(sortStories(fromServer, 'latest').map((s) => s.storyId), ['SLEEP', 'HG']);
  // HG를 두 명이 읽기 시작하면 인기순 맨 앞으로 온다.
  const read = [{ ...fromServer[0], popularity: 2 }, fromServer[1]];
  assert.deepEqual(sortStories(read, 'popular').map((s) => s.storyId), ['HG', 'SLEEP']);
});

test('탭 숫자는 검색 결과 안에서 센다', () => {
  const shelves = { readStoryIds: new Set(['HG']), inProgressStoryIds: new Set(['SL']) };
  assert.deepEqual(tabCounts({ allStories: stories, ...shelves, query: '' }), { all: 3, 'in-progress': 1, read: 1 });
  assert.deepEqual(tabCounts({ allStories: stories, ...shelves, query: '과자' }), { all: 1, 'in-progress': 0, read: 1 });
});

test('빈 서재 글은 탭마다 다르다', () => {
  assert.equal(emptyShelfCaption('in-progress', false), '읽는 중인 책이 없어요');
  assert.equal(emptyShelfCaption('read', false), '다 읽은 책이 없어요');
  assert.equal(emptyShelfCaption('read', true), '검색에 맞는 책이 없어요');
});

test('책 카드 상태는 읽는 중이 다 읽음보다 먼저다', () => {
  const shelves = { readStoryIds: new Set(['HG', 'SL']), inProgressStoryIds: new Set(['SL']) };
  assert.equal(bookCardStage('AB', shelves), 'new');
  assert.equal(bookCardStage('SL', shelves), 'reading');
  assert.equal(bookCardStage('HG', shelves), 'read');
});

test('책 카드 칩: 새 책은 없고, 독후활동은 마친 게 있을 때만', () => {
  assert.deepEqual(bookCardChips('new', 2), []);
  assert.deepEqual(bookCardChips('reading', 0), [{ label: '읽는 중', tone: 'orange' }]);
  assert.deepEqual(bookCardChips('read', 1), [
    { label: '다 읽음', tone: 'sky' },
    { label: '독후활동 1개 완료', tone: 'green' },
  ]);
});

test('읽는 중 · 다 읽음 탭에서는 상태 칩을 빼고 독후활동 칩만 남긴다', () => {
  assert.deepEqual(bookCardChips('reading', 0, 'in-progress'), []);
  assert.deepEqual(bookCardChips('read', 1, 'read'), [{ label: '독후활동 1개 완료', tone: 'green' }]);
  // 다 읽은 책을 다시 읽는 중이면 다 읽음 탭이 아니라 읽는 중 탭에 나온다. 전체 탭은 그대로다.
  assert.deepEqual(bookCardChips('reading', 2, 'all'), [
    { label: '읽는 중', tone: 'orange' },
    { label: '독후활동 2개 완료', tone: 'green' },
  ]);
});

test('독후활동은 이야기별로 가짓수를 세고 독서 전 활동은 뺀다', () => {
  const counts = finishedActivityCounts([
    { storyId: 'HG', activityType: 'REPORTER' },
    { storyId: 'HG', activityType: 'REPORTER' },
    { storyId: 'HG', activityType: 'ROBOT' },
    { storyId: 'HG', activityType: 'PRE_READING' },
    { storyId: 'SL', activityType: 'PRE_READING' },
  ]);
  assert.equal(counts.get('HG'), 2);
  assert.equal(counts.get('SL'), undefined);
});

test('이어 읽기 버튼은 장 번호를 알 때만 붙인다', () => {
  const chapters = [{ sceneId: 's1', number: 1 }, { sceneId: 's4', number: 4 }];
  assert.equal(resumeCtaLabel(chapters, 's4'), '4장부터 이어 읽기');
  assert.equal(resumeCtaLabel(chapters, 's9'), '이어 읽기');
  assert.equal(resumeCtaLabel(null, 's4'), '이어 읽기');
});

test('독후활동 주소는 아이를 싣는다', () => {
  assert.equal(afterReadingPathFor('HG', 'c1'), '/stories/HG/after?childId=c1');
  assert.equal(afterReadingPathFor('HG', null), '/stories/HG/after');
});
