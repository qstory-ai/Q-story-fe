// @ts-nocheck
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { applyQuery, bylineFor, pickForTab, sortByTitle, sortStories } from './library-list';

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

test('읽기 완료 탭은 완주 기록이 있고 카탈로그에도 있는 이야기만 보여 준다', () => {
  const picked = pickForTab({ tab: 'read', allStories: stories, readStoryIds: new Set(['HG', '없는-이야기']), inProgressStoryIds: new Set() });
  assert.deepEqual(picked.map((s) => s.storyId), ['HG']);
});

test('저자 자리에는 저자가 있으면 저자를, 없으면 갈래를 적는다', () => {
  assert.equal(bylineFor({ author: '그림 형제', category: '옛이야기' }), '그림 형제');
  assert.equal(bylineFor({ author: '  ', category: '옛이야기' }), '옛이야기');
  assert.equal(bylineFor({ author: null, category: '옛이야기' }), '옛이야기');
  assert.equal(bylineFor({ category: null }), null);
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
