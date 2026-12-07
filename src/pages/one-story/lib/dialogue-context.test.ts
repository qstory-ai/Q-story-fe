// @ts-nocheck -- Node 테스트 러너 타입은 Expo 번들에서 의도적으로 제외한다.
import assert from 'node:assert/strict';
import test from 'node:test';

import { hanselGretelStoryPackage as storyPackage } from '@/test-fixtures/hansel-gretel/manifest';

import { buildDialogueScene, helpStepForPress, wrapUpFor } from './dialogue-context';

test('scene context carries only what the child has heard so far', () => {
  // F02 끝에서 질문 초대(“너라면 빵 대신 어떤 걸로 길을 표시했을 것 같아?”)까지 들은 시점.
  const inviteClip = Object.values(storyPackage.presentation.utteranceByClipId).find(
    (utterance) => utterance.sceneId === 'HG-F02' && utterance.role === 'QUESTION_INVITE:A',
  );
  assert.ok(inviteClip);
  const scene = buildDialogueScene(storyPackage, 'HG-F02', inviteClip.clipId);
  assert.ok(scene);
  assert.equal(scene.title, '사라진 빵 조각');
  assert.match(scene.recentLines.at(-1), /^큐돌이: .*빵 대신 어떤 걸로 길을 표시했을 것 같아\?/);
  assert.ok(scene.recentLines.some((line) => line.startsWith('내레이터: 그런데 새들이 빵을')));
  // 아직 듣지 않은 대사(하얀 새를 따라가 과자집 발견)는 없다.
  assert.ok(scene.recentLines.every((line) => !line.includes('과자')));
  // 지난 장면 줄거리만 - 지금 장면(F02) 줄거리는 넣지 않는다.
  assert.equal(scene.storySoFar.length, 1);
  assert.ok(scene.storySoFar.every((line) => !line.includes('과자집')));
  assert.match(scene.visual, /HANSEL/);
});

test('a clip from another scene sends no heard lines rather than the wrong ones', () => {
  const scene = buildDialogueScene(storyPackage, 'HG-F02', 'f01-002');
  assert.deepEqual(scene.recentLines, []);
});

test('turn budget suggests returning after three exchanges and closes after two more', () => {
  assert.equal(wrapUpFor(1, false), 'NONE');
  assert.equal(wrapUpFor(3, false), 'SUGGEST_RETURN');
  assert.equal(wrapUpFor(4, true), 'NONE');
  assert.equal(wrapUpFor(5, true), 'NONE');
});

test('continuing a conversation never forces closure by turn count', () => {
  for (const turn of [4, 5, 10, 50]) {
    assert.equal(wrapUpFor(turn, true), 'NONE');
    assert.equal(wrapUpFor(turn, false), 'NONE');
  }
});

test('도와줘는 단계를 다 써도 마지막 단계로 계속 돕는다(QA 12-03)', () => {
  assert.equal(helpStepForPress(1, 1), 1);
  assert.equal(helpStepForPress(2, 1), 1);
  assert.equal(helpStepForPress(5, 3), 3);
  assert.equal(helpStepForPress(2, 3), 2);
  assert.equal(helpStepForPress(1, 0), 0);
});
