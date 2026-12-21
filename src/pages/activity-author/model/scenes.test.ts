// @ts-nocheck -- Node test runner.
import assert from 'node:assert/strict';
import test from 'node:test';
import { groupPicture, pageQuote, sceneGroups, sceneIdea, sceneNotes, scenePages, scenePicture, sceneTurnCount } from './scenes';

const turn = (child, extra = {}) => ({ child, buddy: '좋아', topic: '', inputMode: 'VOICE', ignored: false, ...extra });

test('장면 2를 시작할 때의 턴 개수로 장면을 가른다', () => {
  const turns = [turn('깃발'), turn('도와줘', { ignored: true }), turn('과자 섬', { imageUrl: 'b.png' }), turn('쿠키 배', { imageJobId: 'j' })];
  assert.equal(sceneTurnCount(turns, 2, 1), 1);
  assert.equal(sceneTurnCount(turns, 2, 2), 2);
  assert.equal(sceneTurnCount(turns, null, 1), 3);
  assert.deepEqual(scenePicture(turns, 2, 2), { drawing: true });
  assert.deepEqual(scenePicture(turns, 2, 1), {});
});

test('서버 컷은 확인한 턴 번호라 state.turns 번호와 장면으로 바꾼다', () => {
  const turns = [turn('깃발'), turn('도와줘', { ignored: true }), turn('과자 섬'), turn('쿠키 배')];
  const pages = [{ text: '시작' }, { text: '깃발' }, { text: '과자 섬' }, { text: '쿠키 배' }];
  const panels = [{ turn: null }, { turn: 0 }, { turn: 1 }, { turn: 2 }];
  const result = scenePages(pages, panels, turns, 2);
  assert.deepEqual(result.map((page) => [page.scene, page.turn]), [[1, null], [1, 0], [2, 2], [2, 3]]);
  assert.deepEqual(sceneGroups(result).map((group) => [group.scene, group.pages.length]), [[1, 2], [2, 2]]);
  // 컷이 없으면 쪽 순서가 확인한 턴 순서다. 장면 2를 시작하지 않았으면 모두 장면 1이다.
  assert.deepEqual(scenePages(pages.slice(0, 3), undefined, turns, null).map((page) => page.turn), [0, 2, 3]);
  assert.deepEqual(sceneGroups(scenePages(pages.slice(0, 3), undefined, turns, null)).length, 1);
});

test('장면 완성 화면에는 그 장면에서 아이가 마지막으로 한 말을 보여 준다', () => {
  const turns = [turn('양말로  깃발을\n만들래'), turn('도와줘', { ignored: true }), turn('과자 섬')];
  assert.equal(sceneIdea(turns, 2, 1), '양말로 깃발을 만들래');
  assert.equal(sceneIdea(turns, 2, 2), '과자 섬');
  assert.equal(sceneIdea([turn('가'.repeat(50))], null, 1, 10), `${'가'.repeat(10)}…`);
  assert.equal(sceneIdea([], null, 1), '');
});

test('장면 지도 카드는 시작 컷의 책 삽화보다 아이 말로 그린 그림을 쓴다 (QA 12-08)', () => {
  const opening = { text: '책 장면', imageUrl: 'book.jpg', scene: 1 as const, turn: null };
  const drawn = { text: '무지개 깃발', imageUrl: 'flag.jpg', scene: 1 as const, turn: 0 };
  const later = { text: '더 꾸민 깃발', imageUrl: 'flag2.jpg', scene: 1 as const, turn: 1 };
  assert.equal(groupPicture([opening, drawn]), 'flag.jpg');
  assert.equal(groupPicture([opening, drawn, later]), 'flag2.jpg');
  assert.equal(groupPicture([opening, { text: '그리는 중', scene: 1 as const, turn: 0, drawing: true }]), 'book.jpg');
  assert.equal(groupPicture([]), undefined);
});

test('그림책 쪽 인용은 그 쪽이 나온 턴의 말만 쓰고 시작 컷에는 붙이지 않는다', () => {
  const turns = [turn('하얀 조약돌로 표시할래'), turn('조약돌 따라 집에 돌아왔어')];
  const pages = scenePages([{ text: '시작' }, { text: '조약돌' }, { text: '집' }], [{ turn: null }, { turn: 0 }, { turn: 1 }], turns, null);
  assert.deepEqual(pages.map((page) => pageQuote(page, turns)), [undefined, '하얀 조약돌로 표시할래', '조약돌 따라 집에 돌아왔어']);
  assert.equal(pageQuote({ turn: 0 }, [turn('  ')]), undefined);
});

test('장면 2 질문에는 장면 2에서 한 말만 넘긴다(12/22 검수)', () => {
  const turn = (child: string, ignored = false) => ({ topic: 't', question: 'q', child, buddy: 'b', inputMode: 'TEXT' as const, ignored });
  const turns = [turn('달나라 떡'), turn('버린 말', true), turn('과자 섬 배')];
  assert.equal(sceneNotes(turns, 2, 1).length, 2);
  assert.deepEqual(sceneNotes(turns, 2, 2), ['t\n아이: 과자 섬 배\n대화: b']);
  assert.deepEqual(sceneNotes(turns, 3, 2), []);
});
