// @ts-nocheck
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { applyQuery, bylineFor, pickForTab, sortByTitle } from './library-list';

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
