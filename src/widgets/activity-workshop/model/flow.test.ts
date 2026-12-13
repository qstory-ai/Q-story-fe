// @ts-nocheck -- Node test runner.
import test from 'node:test';

test('a child can continue beyond eight turns and stop explicitly', () => {
  let state = initialWorkshopState;
  for (let i = 0; i < 12; i++) state = run([{ type: 'more' }, ...say(`생각 ${i}`)], state);
  assert.equal(state.turns.length, 12);
  assert.equal(state.stage, 'reply');
  assert.match(workshopNotes(state).at(-1)!, /생각 11/);
  const ended = run([{ type: 'type' }, { type: 'edit', text: '그만할래' }, { type: 'submit' },
    { type: 'reply', text: '알겠어.', wantsToEnd: true }], state);
  assert.equal(run([{ type: 'type' }, { type: 'edit', text: '늦은 입력' }, { type: 'submit' }], ended).stage, 'heard');
});
import assert from 'node:assert/strict';
import { authorBookPages, authorStageTopic, confirmedTurns, initialWorkshopState, savedBookPages, shouldAutoSubmitTurn, workshopNotes, workshopReducer } from './flow';
const run = (actions, state = initialWorkshopState) => actions.reduce(workshopReducer, state);
const say = text => [{ type: 'type' }, { type: 'edit', text }, { type: 'submit' }, { type: 'reply', text: `${text}에 대한 실제 답` }];
test('microphone and transcription do not invent notes or send before child confirmation', () => {
  const state = run([{ type: 'request-mic' }, { type: 'listening' }, { type: 'transcribing' }, { type: 'transcribed', text: ' 초록 날개 ' }]);
  assert.equal(state.stage, 'heard'); assert.equal(state.draft, '초록 날개'); assert.deepEqual(confirmedTurns(state), []);
  const sent = run([{ type: 'edit', text: '파란 날개' }, { type: 'submit' }, { type: 'reply', text: '파란 날개로 날아가고 싶구나.' }], state);
  assert.equal(confirmedTurns(sent)[0].child, '파란 날개'); assert.equal(confirmedTurns(sent)[0].inputMode, 'VOICE');
});
test('failures retain the input and retries commit a single note', () => {
  const failed = run([...say('왜 잠을 안 자?').slice(0, 3), { type: 'failure', text: '잠시 뒤 다시 보내 줘.' }]);
  assert.equal(failed.draft, '왜 잠을 안 자?'); assert.equal(failed.turns.length, 0);
  const retried = run([{ type: 'submit' }, { type: 'reply', text: '나는 로봇이라 잠을 안 자.' }, { type: 'reply', text: '중복' }], failed);
  assert.equal(retried.turns.length, 1); assert.match(workshopNotes(retried)[0], /로봇이라/);
});
test('pausing invalidates late replies and preserves an unsent thought', () => {
  const state = run([...say('달에 갈래').slice(0, 3), { type: 'pause' }, { type: 'reply', text: '늦은 응답' }, { type: 'resume' }]);
  assert.equal(state.draft, '달에 갈래'); assert.equal(state.stage, 'heard'); assert.equal(state.turns.length, 0);
});
test('editing replaces only the chosen thought after a successful reply', () => {
  const state = run([...say('노란 꽃'), { type: 'more' }, ...say('빨간 달'), { type: 'replace', index: 0 }, { type: 'edit', text: '보라 꽃' }, { type: 'submit' }]);
  assert.equal(state.turns[0].child, '노란 꽃');
  const updated = workshopReducer(state, { type: 'reply', text: '보라 꽃이 피었구나.' });
  assert.deepEqual(updated.turns.map(turn => turn.child), ['보라 꽃', '빨간 달']);
});
test('help, safety redirects and closing requests are not fabricated article material', () => {
  for (const flag of ['asksForHelp', 'redirected', 'wantsToEnd']) {
    const state = run([...say('도와줘').slice(0, 3), { type: 'reply', text: '함께 생각해 보자.', [flag]: true }]);
    assert.deepEqual(workshopNotes(state), []);
  }
});
test('generation uses selected scene context and actual confirmed dialogue', () => {
  const state = run([{ type: 'topic', topic: '마지막 장면 뒤 · 새로운 친구' }, ...say('별 모양 친구를 만나')]);
  const notes = workshopNotes(state).join('\n');
  assert.match(notes, /새로운 친구/); assert.match(notes, /별 모양 친구/); assert.doesNotMatch(notes, /아름|양말 깃발|쿠키 배/);
});
test('author turn pictures attach to their own turn, even while paused, and a failed picture stops waiting', () => {
  const first = run([{ type: 'type' }, { type: 'edit', text: '빨래섬' }, { type: 'submit' }, { type: 'reply', text: '우와!', imageJobId: 'job-1' }]);
  assert.equal(first.turns[0].imageJobId, 'job-1');
  const both = run([{ type: 'more' }, { type: 'type' }, { type: 'edit', text: '양말 배' }, { type: 'submit' }, { type: 'reply', text: '좋아!', imageJobId: 'job-2' }, { type: 'pause' }], first);
  const drawn = run([{ type: 'turn-image', jobId: 'job-2', imageUrl: 'https://cdn/2.jpg' }, { type: 'turn-image', jobId: 'job-1', imageUrl: null }], both);
  assert.equal(drawn.turns[1].imageUrl, 'https://cdn/2.jpg');
  assert.equal(drawn.turns[0].imageJobId, undefined); assert.equal(drawn.turns[0].imageUrl, undefined);
});
test('author book pages put the original scene first and attach each thought picture by number', () => {
  const confirmed = [{ child: '용', imageUrl: 'https://cdn/0.jpg' }, { child: '불', imageJobId: 'job-1' }, { child: '끝' }];
  const pages = authorBookPages([{ turn: null, text: '로봇이 잠들었어.' }, { turn: 0, text: '용이 왔어.' }, { turn: 1, text: '불을 뿜었어.' }, { turn: 2, text: '잘 자.' }], confirmed, 'https://cdn/scene.jpg');
  assert.deepEqual(pages, [
    { text: '로봇이 잠들었어.', imageUrl: 'https://cdn/scene.jpg' }, { text: '용이 왔어.', imageUrl: 'https://cdn/0.jpg' },
    { text: '불을 뿜었어.', drawing: true }, { text: '잘 자.' }]);
  assert.deepEqual(savedBookPages(pages).map(page => Object.keys(page)), [['text', 'imageUrl'], ['text', 'imageUrl'], ['text'], ['text']]);
});
test('author book pages fall back to confirmed thoughts when the server sends no panels', () => {
  assert.deepEqual(authorBookPages(undefined, [{ child: '용', imageUrl: 'https://cdn/0.jpg' }], null), [{ text: '용', imageUrl: 'https://cdn/0.jpg' }]);
  assert.deepEqual(authorBookPages([{ turn: null, text: '시작' }], [], null), [{ text: '시작' }]);
});
test('author questions move from the chosen theme to details and then to the ending', () => {
  assert.equal(authorStageTopic(0, '새로운 모험'), '새로운 모험');
  assert.match(authorStageTopic(1, '새로운 모험'), /자세히 상상하기/);
  assert.match(authorStageTopic(2, '새로운 모험'), /이야기의 끝/);
  assert.match(authorStageTopic(5, '새로운 모험'), /이야기의 끝/);
});

test('말로 한 질문만 받아 적자마자 보낸다', () => {
  const heard = run([{ type: 'request-mic' }, { type: 'listening' }, { type: 'transcribing' }, { type: 'transcribed', text: '깃발은 왜 만들었어?' }]);
  assert.equal(shouldAutoSubmitTurn(heard), true);
  assert.equal(shouldAutoSubmitTurn({ ...heard, paused: true }), false);
  assert.equal(shouldAutoSubmitTurn(run([{ type: 'type' }, { type: 'edit', text: '글로 쓴 질문' }])), false);
  assert.equal(shouldAutoSubmitTurn(run([{ type: 'submit' }], heard)), false);
  const replacing = run([...say('첫 질문'), { type: 'replace', index: 0 }]);
  assert.equal(shouldAutoSubmitTurn({ ...replacing, inputMode: 'VOICE' }), false);
});

test('saying stop in one scene does not lock the next scene', () => {
  const ended = run([...say('별을 모았어'), { type: 'more' }, { type: 'type' }, { type: 'edit', text: '그만할래' }, { type: 'submit' },
    { type: 'reply', text: '알겠어.', wantsToEnd: true }]);
  assert.equal(ended.wantsToEnd, true);
  const next = run([{ type: 'topic', topic: '장면 2' }], ended);
  assert.equal(next.wantsToEnd, false);
  assert.equal(run([{ type: 'type' }, { type: 'edit', text: '반짝이 새' }, { type: 'submit' }], next).stage, 'thinking');
  assert.equal(run([{ type: 'more' }], ended).wantsToEnd, false);
});
test('말로 한 답을 서버가 다듬어 줬으면 그 글을 노트에 남긴다(QA 12-12)', () => {
  const state = run([{ type: 'request-mic' }, { type: 'listening' }, { type: 'transcribing' }, { type: 'transcribed', text: '두두는 왜 안자' },
    { type: 'submit' }, { type: 'reply', text: '궁금하구나.', childText: '두두는 왜 안 자?' }]);
  assert.equal(confirmedTurns(state)[0].child, '두두는 왜 안 자?');
});
