import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import type { GeneratedStoryContent } from '@/entities/story';

import { buildReadingLines, chapterOf, lineDuration, readingQuestion, speakerVariant, withAnswer } from './reading';

const content = JSON.parse(
  readFileSync(new URL('../../../../content/stories/snowman-summer/generated/generated-story-content.json', import.meta.url), 'utf-8'),
) as GeneratedStoryContent;

test('장면 id가 장 번호다', () => {
  assert.equal(chapterOf('SN-C01'), 1);
  assert.equal(chapterOf('SN-C13'), 13);
  assert.equal(chapterOf('X'), 0);
});

test('1~3장 줄은 GUIDE를 빼고 3장 마지막 낭독으로 끝난다', () => {
  const lines = buildReadingLines(content.scenes, 1, 3);
  assert.ok(lines.length > 20);
  assert.equal(lines[0].chapter, 1);
  assert.equal(lines[0].assetId, 'p01-icicle-drip');
  assert.ok(lines.every((line) => line.speaker !== 'GUIDE'));
  const last = lines[lines.length - 1];
  assert.equal(last.chapter, 3);
  assert.equal(last.text, '트럭이 골목을 돌아 사라질 때까지 여름이는 두 손을 흔들었지.');
});

test('세 독서 화면이 13장을 빠짐없이 나눠 읽는다', () => {
  const chapters = new Set([...buildReadingLines(content.scenes, 1, 3), ...buildReadingLines(content.scenes, 4, 8), ...buildReadingLines(content.scenes, 9, 13)].map((line) => line.chapter));
  assert.deepEqual([...chapters], [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13]);
});

test('화자는 장면에 맞는 시안 변형으로 보인다', () => {
  assert.equal(speakerVariant('NARRATOR', 1, ''), '해설');
  assert.equal(speakerVariant('DONGGLE', 1, ''), '동글이 · 목도리 없음');
  assert.equal(speakerVariant('DONGGLE', 5, ''), '동글이 · 앞치마');
  assert.equal(speakerVariant('DONGGLE', 12, ''), '동글이 · 고깔모자');
  assert.equal(speakerVariant('YEOREUM', 3, ''), '여름이 · 겨울옷');
  assert.equal(speakerVariant('YEOREUM', 10, ''), '여름이');
  assert.equal(speakerVariant('KID', 8, '내 생일에도 눈이 왔으면 좋겠다!'), '스케이트장 아이 2');
  assert.equal(speakerVariant('KID', 8, '눈싸움하자!'), '스케이트장 아이 1');
  assert.equal(speakerVariant('CUSTOMER', 6, ''), '빙수 가게 손님 · 할머니');
});

test('녹음이 없을 때 한 줄 시간은 글 길이를 따르되 너무 짧거나 길지 않다', () => {
  assert.equal(lineDuration(''), 2800);
  assert.equal(lineDuration('가'.repeat(500)), 9000);
});

test('withAnswer: 같은 질문에 다시 답하면 앞의 답을 바꾸고 다른 질문은 남긴다', () => {
  const first = withAnswer(undefined, '표지', 'Q1', '처음 답');
  const second = withAnswer([...first, ...withAnswer(undefined, '읽다가', 'Q2', '둘째')], '표지', 'Q1', '다시 답');
  assert.deepEqual(second, [
    { scene: '읽다가', from: 'guide', text: 'Q2' },
    { scene: '읽다가', from: 'child', text: '둘째' },
    { scene: '표지', from: 'guide', text: 'Q1' },
    { scene: '표지', from: 'child', text: '다시 답' },
  ]);
});

test('큐돌이 질문은 "너는" 대신 아이를 부르는 이름으로 묻는다(피그마 MON-07)', () => {
  assert.equal(readingQuestion('mon-07', '아름이'), '여름이는 벌써 생일이 기다려지나 봐!\n아름이는 생일날 뭐가 제일 기다려져?');
  assert.equal(readingQuestion('mon-13', '하루'), '우와, 다들 신났네!\n하루는 눈이 오면 뭐 하고 놀아?');
  assert.equal(readingQuestion('mon-07', '  '), '여름이는 벌써 생일이 기다려지나 봐!\n너는 생일날 뭐가 제일 기다려져?');
});
