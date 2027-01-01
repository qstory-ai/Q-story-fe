import assert from 'node:assert/strict';
import { test } from 'node:test';

import { buildDraft, DRAFT_MAX_AGE_MS, parseDraft, pickDraft, resumeChapter, resumeScreen, type AdventureDraft } from './resume';

const NOW = Date.parse('2027-01-08T03:00:00Z');

function draft(change: Partial<AdventureDraft>): AdventureDraft {
  return { v: 1, screen: 'mon-10', history: [], answers: {}, savedAt: NOW, ...change };
}

test('첫 화면에서 아무것도 안 했거나 완료 화면이면 남기지 않는다', () => {
  assert.equal(buildDraft('READ', { screen: 'mon-01', history: [], answers: {} }, NOW), null);
  assert.equal(buildDraft('TALK', { screen: 'done', history: ['wed-12'], answers: { summer: '수영' } }, NOW), null);
  assert.ok(buildDraft('TALK', { screen: 'wed-00', history: [], answers: { summer: '수영' } }, NOW));
});

test('독서 화면에서는 읽던 장을, 금요일은 큐돌이 질문을 같이 남긴다', () => {
  const read = buildDraft('READ', { screen: 'mon-10', history: ['mon-01', 'mon-06'], answers: {}, chapter: 6 }, NOW);
  assert.equal(read?.chapter, 6);
  assert.deepEqual(read?.history, ['mon-01', 'mon-06']);
  const question = buildDraft('READ', { screen: 'mon-13', history: [], answers: {}, chapter: 8 }, NOW);
  assert.equal(question?.chapter, undefined);
  const create = buildDraft('CREATE', { screen: 'fri-05', history: [], answers: { design: ['수영장'] }, designPrompts: ['a', 'b', 'c'] }, NOW);
  assert.deepEqual(create?.designPrompts, ['a', 'b', 'c']);
});

test('대화는 마지막 40줄만 남긴다', () => {
  const turns = Array.from({ length: 50 }, (_, index) => ({ from: 'child' as const, text: `말 ${index}` }));
  const saved = buildDraft('TALK', { screen: 'wed-08', history: [], answers: { turns } }, NOW);
  assert.equal(saved?.answers.turns?.length, 40);
  assert.equal(saved?.answers.turns?.[0].text, '말 10');
});

test('모양이 다르거나 다른 요일 화면인 기록은 버린다', () => {
  assert.equal(parseDraft('READ', null), null);
  assert.equal(parseDraft('READ', { ...draft({}), v: 2 }), null);
  assert.equal(parseDraft('READ', draft({ screen: 'wed-04' })), null);
  assert.equal(parseDraft('READ', draft({ screen: 'done' })), null);
  assert.equal(parseDraft('READ', { ...draft({}), answers: [] }), null);
  const parsed = parseDraft('READ', { ...draft({ chapter: 5 }), history: ['mon-06', 'wed-04', 'done'] });
  assert.deepEqual(parsed?.history, ['mon-06']);
  assert.equal(parsed?.chapter, 5);
});

test('예전 여름휴가 두 컷 화면(wed-09) 기록은 크게 보는 화면(wed-08)으로 이어 연다', () => {
  const old = { ...draft({}), screen: 'wed-09' } as unknown;
  assert.equal(parseDraft('TALK', old)?.screen, 'wed-08');
});

test('두 곳 가운데 나중 것을 고르고, 오래됐거나 마친 뒤의 옛 기록은 버린다', () => {
  const local = draft({ savedAt: NOW - 60_000 });
  const server = draft({ savedAt: NOW - 1_000, screen: 'mon-14' });
  assert.equal(pickDraft([local, server], { now: NOW })?.screen, 'mon-14');
  assert.equal(pickDraft([null, local], { now: NOW }), local);
  assert.equal(pickDraft([draft({ savedAt: NOW - DRAFT_MAX_AGE_MS - 1 })], { now: NOW }), null);
  assert.equal(pickDraft([local], { now: NOW, finishedAt: new Date(NOW - 30_000).toISOString() }), null);
  assert.equal(pickDraft([local], { now: NOW, finishedAt: new Date(NOW - 120_000).toISOString() }), local);
});

test('금요일 설계 노트는 채운 칸을 건너뛰고 다음 질문부터 연다', () => {
  assert.equal(resumeScreen('CREATE', draft({ screen: 'fri-03', answers: { design: ['수영장', '', ''] } })), 'fri-05');
  assert.equal(resumeScreen('CREATE', draft({ screen: 'fri-05', answers: { design: ['수영장', '', ''] } })), 'fri-05');
  assert.equal(resumeScreen('CREATE', draft({ screen: 'fri-05', answers: { design: ['수영장', '튜브', ''] } })), 'fri-06');
  assert.equal(resumeScreen('CREATE', draft({ screen: 'fri-06', answers: { design: ['수영장', '튜브', '미끄럼틀'] } })), 'fri-08');
  assert.equal(resumeScreen('CREATE', draft({ screen: 'fri-02', answers: { design: ['수영장'] } })), 'fri-05');
  assert.equal(resumeScreen('CREATE', draft({ screen: 'fri-07', answers: { design: ['수영장'] } })), 'fri-07');
});

test('작품 만드는 중과 그 뒤는 그림이 있으면 배달부터, 없으면 확인부터 연다', () => {
  assert.equal(resumeScreen('CREATE', draft({ screen: 'fri-09', answers: {} })), 'fri-08');
  assert.equal(resumeScreen('CREATE', draft({ screen: 'fri-12', answers: { work: { imageUrl: 'https://x/y.png' } } })), 'fri-10');
  assert.equal(resumeScreen('READ', draft({ screen: 'mon-14' })), 'mon-14');
  assert.equal(resumeScreen('TALK', draft({ screen: 'wed-08' })), 'wed-08');
});

test('읽던 장은 그 독서 화면이 맡은 장 안에서만 잇는다', () => {
  assert.equal(resumeChapter('mon-10', 6), 6);
  assert.equal(resumeChapter('mon-10', 4), null);
  assert.equal(resumeChapter('mon-10', 9), null);
  assert.equal(resumeChapter('mon-13', 8), null);
  assert.equal(resumeChapter('mon-14', null), null);
});
