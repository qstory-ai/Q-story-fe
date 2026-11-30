// @ts-nocheck -- Node 테스트 러너 타입은 번들에서 의도적으로 제외한다.
import assert from 'node:assert/strict';
import test from 'node:test';

import { autoAdvanceMs, chatMessages, initialPreReadingState, isChatStage, preReadingPayload, preReadingReducer } from './flow';
import { askLine, preReadingScript } from './script';

const run = (actions, from = initialPreReadingState) =>
  actions.reduce((state, type) => preReadingReducer(state, { type }), from);

test('시작 버튼을 누르면 첫 질문으로 가고 시간이 지나면 말하기 안내가 나온다', () => {
  assert.equal(initialPreReadingState.stage, 'intro');
  assert.equal(run(['start']).stage, 'ask');
  assert.equal(run(['start', 'tick']).stage, 'prompt');
  assert.equal(autoAdvanceMs('prompt'), null);
  assert.ok(autoAdvanceMs('ask') > 0);
});

test('마이크를 누르면 듣는 중이 되고 다시 누르면 아이 말이 대화창에 들어간다', () => {
  const listening = run(['start', 'tick', 'mic']);
  assert.equal(listening.stage, 'listening');
  const heard = run(['mic'], listening);
  assert.equal(heard.stage, 'heard');
  assert.ok(isChatStage(heard.stage));
  assert.deepEqual(chatMessages(heard), [{ key: 'me-0', role: 'me', text: preReadingScript.childAnswer, pending: true }]);
});

test('큐돌이가 생각한 뒤 대답하고 대화 횟수가 하나 는다', () => {
  const thinking = run(['start', 'mic', 'mic', 'tick']);
  assert.equal(thinking.stage, 'thinking');
  assert.equal(chatMessages(thinking).at(-1).thinking, true);
  const reply = run(['tick'], thinking);
  assert.equal(reply.stage, 'reply');
  assert.equal(reply.turns, 1);
  assert.deepEqual(chatMessages(reply).map((message) => message.text), [preReadingScript.childAnswer, preReadingScript.buddyReply]);
  // 대답 화면은 아이가 누를 때까지 기다린다.
  assert.equal(run(['tick'], reply).stage, 'reply');
});

test('말하기는 다시 듣는 중으로, 그만하기는 마무리 말로 간다', () => {
  const reply = run(['start', 'mic', 'mic', 'tick', 'tick']);
  assert.equal(run(['speak'], reply).stage, 'listening');
  assert.equal(run(['speak', 'mic', 'tick', 'tick'], reply).turns, 2);
  assert.equal(run(['stop'], reply).stage, 'closing1');
  assert.equal(run(['stop', 'next', 'tick'], reply).stage, 'done');
  // 완료 화면에서는 더 넘어가지 않는다.
  assert.equal(run(['stop', 'next', 'next', 'next', 'tick'], reply).stage, 'done');
});

test('멈춘 동안에는 넘어가지 않고 이어 하면 그 자리에서 계속한다', () => {
  const paused = run(['start', 'pause']);
  assert.equal(paused.paused, true);
  assert.equal(run(['tick', 'mic'], paused).stage, 'ask');
  const resumed = run(['resume', 'mic'], paused);
  assert.deepEqual(resumed, { stage: 'listening', turns: 0, paused: false });
});

test('첫 질문은 이름 받침에 맞춰 부르고 이름이 없으면 부르는 말을 뺀다', () => {
  assert.equal(askLine('하윤'), '표지를 보니 하윤아, 앞으로\n어떤 이야기가 전개될 것 같아?');
  assert.equal(askLine('민서'), '표지를 보니 민서야, 앞으로\n어떤 이야기가 전개될 것 같아?');
  assert.equal(askLine(null), '표지를 보니 앞으로\n어떤 이야기가 전개될 것 같아?');
});

test('저장할 내용에는 끝까지 주고받은 대화만 담긴다', () => {
  assert.deepEqual(preReadingPayload({ stage: 'done', turns: 0, paused: false }).turns, []);
  const payload = preReadingPayload({ stage: 'done', turns: 2, paused: false });
  assert.equal(payload.scripted, true);
  assert.equal(payload.question, preReadingScript.prompt);
  assert.equal(payload.turns.length, 2);
  assert.deepEqual(payload.turns[0], { child: preReadingScript.childAnswer, buddy: preReadingScript.buddyReply });
});
