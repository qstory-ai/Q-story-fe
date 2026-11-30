// @ts-nocheck -- Node 테스트 러너 타입은 번들에서 의도적으로 제외한다.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { authorPayload, authorReducer, initialAuthorState, isListening, isWorkStep } from './flow';
import { NOTES, WORK_SCREENS } from './script';

const run = (actions, from = initialAuthorState) => actions.reduce((state, type) => authorReducer(state, { type }), from);

const TO_SCENE1 = ['next', 'next', 'next', 'confirmRecall'];
const TO_FOLLOWUP = [...TO_SCENE1, 'mic', 'mic', 'pickIsland', 'mic'];
const TO_VIEW = [...TO_FOLLOWUP, 'sayDone', 'generated', 'next'];

test('큰 버튼으로 활동 고르기에서 생각 떠올리기까지 간다', () => {
  assert.equal(run(['next']).step, 'intro');
  assert.equal(run(['next', 'next']).step, 'pickSpot');
  assert.equal(run(['next', 'next', 'next']).step, 'recall');
  // 생각 떠올리기 화면은 큰 버튼이 없다.
  assert.equal(run(['next', 'next', 'next', 'next']).step, 'recall');
});

test('좋아와 다시 말할래는 둘 다 장면 1 이야기로 간다', () => {
  assert.equal(run(TO_SCENE1).step, 'scene1Ask');
  assert.equal(run(['next', 'next', 'next', 'retryRecall']).step, 'scene1Ask');
});

test('마이크를 누르면 듣는 중이 되고 다시 누르면 노트에 적고 넘어간다', () => {
  const listening = run([...TO_SCENE1, 'mic']);
  assert.equal(listening.step, 'scene1Listen');
  assert.equal(isListening(listening.step), true);
  assert.equal(listening.noteCount, 0);

  const picked = run(['mic'], listening);
  assert.equal(picked.step, 'pickIsland');
  assert.equal(picked.noteCount, 1);
});

test('섬을 고르거나 마음대로 말하면 장면 2 듣는 중으로 간다', () => {
  const island = run([...TO_SCENE1, 'mic', 'mic']);
  assert.equal(run(['pickIsland'], island).step, 'scene2Listen');
  assert.equal(run(['speakFreely'], island).step, 'scene2Listen');
});

test('더 말하면 이어 묻기로 돌아오고 알림이 뜬다', () => {
  const followup = run(TO_FOLLOWUP);
  assert.equal(followup.step, 'scene2Followup');
  assert.equal(followup.noteCount, 2);
  assert.equal(followup.toast, false);

  const more = run(['sayMore', 'mic'], followup);
  assert.equal(more.step, 'scene2Followup');
  assert.equal(more.toast, true);
  assert.equal(more.noteCount, 2);
});

test('다 말하면 그리는 중을 거쳐 새 장면을 본다', () => {
  const generating = run([...TO_FOLLOWUP, 'sayDone']);
  assert.equal(generating.step, 'generating');
  // 그리는 중에는 버튼으로 넘어가지 않는다.
  assert.equal(run(['next', 'mic'], generating).step, 'generating');
  assert.equal(run(['generated'], generating).step, 'made');
  assert.equal(run(TO_VIEW).step, 'view');
});

test('마음에 들면 끝나고 고칠래는 다시 그리고 돌아온다', () => {
  const view = run(TO_VIEW);
  assert.equal(run(['like'], view).step, 'done');

  const fixing = run(['fix'], view);
  assert.equal(fixing.step, 'fixAsk');
  assert.equal(run(['mic', 'mic'], fixing).step, 'generating');
  assert.equal(run(['mic', 'mic', 'generated', 'next'], fixing).step, 'view');
});

test('일시정지 중에는 화면이 넘어가지 않는다', () => {
  const paused = run(['pause']);
  assert.equal(paused.paused, true);
  assert.equal(run(['next'], paused).step, 'pickActivity');
  assert.equal(run(['resume', 'next'], paused).step, 'intro');
});

test('이야기 노트는 작업 화면에서만 열리고 열린 동안 뒤 화면을 막는다', () => {
  assert.equal(run(['openNotes']).notesOpen, false);

  const open = run([...TO_FOLLOWUP, 'sayMore', 'mic', 'openNotes']);
  assert.equal(open.notesOpen, true);
  assert.equal(run(['sayDone'], open).step, 'scene2Followup');

  const closed = run(['closeNotes'], open);
  assert.equal(closed.notesOpen, false);
  assert.equal(closed.toast, false);
});

test('작업 화면 단계마다 대본이 있고 노트 수가 대본을 넘지 않는다', () => {
  for (const step of Object.keys(WORK_SCREENS)) assert.equal(isWorkStep(step), true);
  assert.equal(isWorkStep('view'), false);
  assert.ok(run(TO_VIEW).noteCount <= NOTES.length);
});

test('저장할 내용에는 노트에 적힌 장면까지만 담긴다', () => {
  const payload = authorPayload({ noteCount: 1 });
  assert.equal(payload.scripted, true);
  assert.deepEqual(payload.spot, { id: 'flag', title: '내가 만든 깃발' });
  assert.deepEqual(payload.island, { id: 'cookie', title: '과자 섬' });
  assert.deepEqual(payload.scenes, [NOTES[0]]);
  assert.equal(authorPayload({ noteCount: 2 }).scenes.length, 2);
});
