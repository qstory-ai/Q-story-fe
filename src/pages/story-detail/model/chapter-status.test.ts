// @ts-nocheck
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { beforeReadingPath, canPickChapter, chapterRows, detailChips, keywordChips, pickedSceneId, readingStage, resumeLabel, splitColumns, startPath } from './chapter-status';

const scenes = [
  { id: 's1', title: '하나' },
  { id: 's2', title: '둘' },
  { id: 's3', title: '셋' },
];

test('진행이 없으면 첫 장이 이어 읽을 곳이고 나머지는 잠긴다', () => {
  assert.deepEqual(chapterRows(scenes, null).map((row) => row.status), ['current', 'locked', 'locked']);
});

test('읽던 장 앞은 완료, 뒤는 잠김이다', () => {
  assert.deepEqual(chapterRows(scenes, 's2').map((row) => row.status), ['done', 'current', 'locked']);
});

test('끝까지 읽었으면 모두 완료다', () => {
  assert.deepEqual(chapterRows(scenes, 'complete').map((row) => row.status), ['done', 'done', 'done']);
});

test('모르는 장면 id는 처음부터로 본다', () => {
  assert.equal(chapterRows(scenes, '없음')[0].status, 'current');
});

test('다 읽은 장과 이어 읽을 장만 고를 수 있다', () => {
  assert.deepEqual(chapterRows(scenes, 's2').map(canPickChapter), [true, true, false]);
  assert.deepEqual(chapterRows(scenes, null).map(canPickChapter), [true, false, false]);
});

test('고른 장의 장면 id를 싣는다. 첫 장과 못 고르는 장은 싣지 않는다', () => {
  const rows = chapterRows(scenes, 's2');
  assert.equal(pickedSceneId(rows, 's2'), 's2');
  assert.equal(pickedSceneId(rows, 's1'), null);
  assert.equal(pickedSceneId(rows, 's3'), null);
  assert.equal(pickedSceneId(rows, null), null);
  assert.equal(pickedSceneId(rows, '없음'), null);
});

test('두 열로 나누면 왼쪽이 하나 더 길다', () => {
  assert.deepEqual(splitColumns([1, 2, 3, 4, 5]), [[1, 2, 3], [4, 5]]);
});

test('독서 전 경로는 쿼리를 그대로 가진다', () => {
  assert.equal(beforeReadingPath('/stories/HG/play?childId=c1'), '/stories/HG/before?childId=c1');
  assert.equal(beforeReadingPath('/stories/HG/play'), '/stories/HG/before');
});

test('서버 장 목록의 번호가 있으면 그 번호를 쓴다', () => {
  const rows = chapterRows([{ id: 's1', title: '하나', number: 3 }, { id: 's2', title: '둘' }], null);
  assert.deepEqual(rows.map((row) => row.number), [3, 2]);
});

test('독서 전 활동이 없는 이야기는 바로 플레이어로 간다', () => {
  assert.equal(startPath('/stories/HG/play?childId=c1', true), '/stories/HG/before?childId=c1');
  assert.equal(startPath('/stories/HG/play?childId=c1', false), '/stories/HG/play?childId=c1');
});

test('반 수업의 독서 전 진입에서도 수업과 진행 형태·녹화 설정을 유지한다', () => {
  for (const setting of ['WHOLE_CLASS', 'SMALL_GROUP', 'INDIVIDUAL']) {
    const query = `?lessonId=lesson-1&setting=${setting}&rec=1`;
    assert.equal(startPath(`/stories/HG/play${query}`, true), `/stories/HG/before${query}`);
    assert.equal(startPath(`/stories/HG/play${query}`, false), `/stories/HG/play${query}`);
  }
});

test('2장 이후를 고르면 독서 전 활동 없이 아이와 고른 장으로 바로 간다', () => {
  const query = '?childId=child-2&scene=SLEEP-F02';
  assert.equal(startPath(`/stories/SLEEP/play${query}`, true), `/stories/SLEEP/play${query}`);
});

test('반 수업에서 2장 이후를 골라도 수업 설정을 유지한 채 바로 그 장으로 간다', () => {
  const query = '?lessonId=lesson-1&setting=SMALL_GROUP&rec=1&scene=SLEEP-F02';
  assert.equal(startPath(`/stories/SLEEP/play${query}`, true), `/stories/SLEEP/play${query}`);
  assert.equal(startPath(`/stories/HG/play${query}`, false), `/stories/HG/play${query}`);
});

test('키워드는 서버 값이 있으면 그걸, 없으면 갈래 하나를 쓴다', () => {
  assert.deepEqual(keywordChips({ keywords: ['용기', ' 남매 ', ''], category: '옛이야기' }), ['용기', '남매']);
  assert.deepEqual(keywordChips({ keywords: [], category: '옛이야기' }), ['옛이야기']);
  assert.deepEqual(keywordChips({ category: '옛이야기' }), ['옛이야기']);
  assert.deepEqual(keywordChips({ category: null }), []);
});

test('읽기 단계는 진행 위치로 정한다', () => {
  assert.equal(readingStage(null), 'new');
  assert.equal(readingStage('s2'), 'reading');
  assert.equal(readingStage('complete'), 'complete');
});

test('읽는 중이면 칩은 읽는 중 하나다', () => {
  assert.deepEqual(detailChips({ requiresEntitlement: false, chapterCount: 12 }, 'reading', null).map((chip) => chip.label), ['읽는 중']);
});

test('무료인 책은 무료와 장 수 칩을 단다', () => {
  assert.deepEqual(detailChips({ requiresEntitlement: false, chapterCount: 12 }, 'new', null).map((chip) => chip.label), ['무료', '12장']);
  assert.deepEqual(detailChips({ requiresEntitlement: true, homeExperienceAvailable: true }, 'new', 5).map((chip) => chip.label), ['무료', '5장']);
  assert.deepEqual(detailChips({ requiresEntitlement: true }, 'complete', null), []);
});

test('이어 읽기 버튼은 지금 장 번호를 쓴다', () => {
  assert.equal(resumeLabel(chapterRows([...scenes, { id: 's4', title: '넷' }], 's4')), '4장부터 이어 읽기');
  assert.equal(resumeLabel(null), '이어 읽기');
});
