import assert from 'node:assert/strict';
import { test } from 'node:test';

import { adventureBookPath, adventureWeekRange, readAdventureRecord, readReportInsights } from './adventure-record';

test('reads the highlight first, then plain answers', () => {
  const r = readAdventureRecord({ highlight: { text: '너는 왜 트럭 안에만 있어?', context: '월요일' }, questions: ['왜?', ' '], durationSec: 430 });
  assert.equal(r.quote, '너는 왜 트럭 안에만 있어?');
  assert.equal(r.context, '월요일');
  assert.deepEqual(r.questions, ['왜?']);
  assert.equal(r.minutes, 7);
  assert.equal(readAdventureRecord({ answer: '수박!' }).quote, '수박!');
  assert.equal(readAdventureRecord({ questions: ['첫 질문'] }).quote, '첫 질문');
});

test('reads dialogue turns and the friday work notes', () => {
  const r = readAdventureRecord({
    turns: [{ scene: '8장', from: 'qdori', text: '너는 눈이 오면 뭐 하고 놀아?' }, { speaker: 'child', text: '눈싸움!' }, { from: 'child', text: ' ' }],
    design: ['수영장', ''],
    pickedFrom: 2,
    ideas: ['얼음 주스'],
  });
  assert.deepEqual(r.turns, [
    { scene: '8장', from: 'guide', text: '너는 눈이 오면 뭐 하고 놀아?' },
    { scene: null, from: 'child', text: '눈싸움!' },
  ]);
  assert.deepEqual(r.design, ['수영장', '']);
  assert.equal(r.picked, true);
  assert.deepEqual(r.ideas, ['얼음 주스']);
  assert.equal(readAdventureRecord({}).picked, false);
});

test('missing or odd payloads come back empty, not broken', () => {
  for (const payload of [null, undefined, {}, { gifts: 'x', minutes: -1, imageUrl: 3 }]) {
    const r = readAdventureRecord(payload as Record<string, unknown> | null);
    assert.equal(r.quote, null);
    assert.equal(r.imageUrl, null);
    assert.equal(r.minutes, null);
    assert.equal(r.gifts, null);
  }
  assert.equal(readAdventureRecord({ gifts: [1, 2] }).gifts, 2);
  assert.equal(readAdventureRecord({ giftCount: 3 }).gifts, 3);
});

test('insights drop half-written items', () => {
  const i = readReportInsights({
    observations: [{ title: '질문이 많아요', body: '본문', evidence: { step: 'READ', quote: '왜?' } }, { title: '제목만' }],
    talk: { opener: '동글이는 어떤 여름을 좋아할까?', prompts: [{ kind: '경험 이야기', text: '가' }, { text: '' }], together: { title: '함께하기' } },
  });
  assert.equal(i.observations.length, 1);
  assert.equal(i.observations[0].evidence?.step, 'READ');
  assert.equal(i.talk?.prompts.length, 1);
  assert.equal(i.talk?.together?.title, '함께하기');
  assert.equal(i.highlight, null);
  const empty = readReportInsights(null);
  assert.deepEqual(empty, { highlight: null, observations: [], talk: null });
});

test('week range and book path', () => {
  assert.equal(adventureWeekRange('2027-01-04'), '2027. 1. 4 (월) – 1. 10 (일)');
  assert.equal(adventureWeekRange('2026-12-28'), '2026. 12. 28 (월) – 2027. 1. 3 (일)');
  assert.equal(adventureBookPath('c1', 2), '/library/adventure-book?child=c1&week=2');
  assert.equal(adventureBookPath(), '/library/adventure-book');
});
