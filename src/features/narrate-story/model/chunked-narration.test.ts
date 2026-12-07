import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { StoryId } from '@/entities/story-runtime';
import { narrationChunks } from '@/entities/narration';
import type { ResponseAudio } from '@/shared/lib';

import { playNarrationInChunks, REPLY_CHUNK_MERGE_CHARS } from './chunked-narration';
import { LOADING_VOICE_HOLD_MAX_MS, nextLoadingHold } from './loading-hold';

const reply = '좋은 생각이야! 두두가 잠옷을 입고 침대에 누우면 정말 귀엽겠다. 그럼 단이는 그동안 뭘 하고 있을까?';
const input = { storyId: 'SLEEP' as StoryId, speakerId: 'SLEEP-SPK-GUIDE', text: reply };
const audioOf = (text: string): ResponseAudio => ({ mimeType: 'audio/wav', dataBase64: text });

test('두 문장 답은 문장 조각으로 나뉘고 짧은 감탄은 다음 문장에 붙는다', () => {
  assert.deepEqual(narrationChunks(reply, REPLY_CHUNK_MERGE_CHARS), [
    '좋은 생각이야! 두두가 잠옷을 입고 침대에 누우면 정말 귀엽겠다.',
    '그럼 단이는 그동안 뭘 하고 있을까?',
  ]);
  // 기본값은 서버 한도 120자 안에서 붙인다.
  assert.deepEqual(narrationChunks(reply), [reply]);
});

test('120자가 넘는 답도 조각마다 서버 한도 안에 든다', () => {
  const long = `${'아주 긴 이야기를 해 볼게. '.repeat(8)}끝!`;
  const chunks = narrationChunks(long, REPLY_CHUNK_MERGE_CHARS);
  assert(chunks.length > 1);
  assert(chunks.every(chunk => chunk.length <= 120));
});

test('조각을 차례로 모두 읽고 다음 조각은 지금 조각을 읽는 동안 미리 받는다', async () => {
  const events: string[] = [];
  const played = await playNarrationInChunks(input, new AbortController().signal, {
    mergeUpTo: REPLY_CHUNK_MERGE_CHARS,
    fetchChunk: async ({ text }) => { events.push(`fetch:${text.slice(0, 4)}`); return audioOf(text); },
    play: async (audio) => { events.push(`play:${(audio as { dataBase64: string }).dataBase64.slice(0, 4)}`); return true; },
  });
  assert.equal(played, true);
  assert.deepEqual(events, ['fetch:좋은 생', 'fetch:그럼 단', 'play:좋은 생', 'play:그럼 단']);
});

test('한 조각을 못 받아도 나머지 조각은 읽는다', async () => {
  const playedTexts: string[] = [];
  const played = await playNarrationInChunks(input, new AbortController().signal, {
    mergeUpTo: REPLY_CHUNK_MERGE_CHARS,
    fetchChunk: async ({ text }) => (text.startsWith('좋은') ? null : audioOf(text)),
    play: async (audio) => { playedTexts.push((audio as { dataBase64: string }).dataBase64); return true; },
  });
  assert.equal(played, true);
  assert.deepEqual(playedTexts, ['그럼 단이는 그동안 뭘 하고 있을까?']);
});

test('멈추면 남은 조각은 읽지 않는다', async () => {
  const controller = new AbortController();
  let plays = 0;
  await playNarrationInChunks(input, controller.signal, {
    mergeUpTo: REPLY_CHUNK_MERGE_CHARS,
    fetchChunk: async ({ text }) => audioOf(text),
    play: async () => { plays += 1; controller.abort(); return false; },
  });
  assert.equal(plays, 1);
});

test('로딩이 끝날 때 안내가 나오는 중이면 붙잡고, 안내가 끝나면 놓은 뒤 다시 붙잡지 않는다', () => {
  let hold = { wasLoading: true, held: false };
  hold = nextLoadingHold(hold, true, true);
  assert.equal(hold.held, false);
  hold = nextLoadingHold(hold, false, true);
  assert.equal(hold.held, true);
  hold = nextLoadingHold(hold, false, true);
  assert.equal(hold.held, true);
  hold = nextLoadingHold(hold, false, false);
  assert.equal(hold.held, false);
  // 다음 화면 안내가 시작돼도 로딩 화면으로 돌아가지 않는다.
  hold = nextLoadingHold(hold, false, true);
  assert.equal(hold.held, false);
});

test('로딩이 끝날 때 안내가 이미 끝났으면 바로 넘어간다', () => {
  assert.equal(nextLoadingHold({ wasLoading: true, held: false }, false, false).held, false);
  assert(LOADING_VOICE_HOLD_MAX_MS <= 10_000);
});
