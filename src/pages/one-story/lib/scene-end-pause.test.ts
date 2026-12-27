// @ts-nocheck -- Node 테스트 러너 타입은 Expo 번들에서 의도적으로 제외한다.
import assert from 'node:assert/strict';
import test from 'node:test';

import { hanselGretelManifest, hanselGretelStoryPackage as storyPackage } from '@/test-fixtures/hansel-gretel/manifest';

import {
  LINE_GAP_MS,
  LINE_PICTURE_PAUSE_MS,
  SCENE_END_PROMPTS,
  dialogueResumePlan,
  isSceneEndClip,
  linePicturePauseMs,
  offersSceneEndPrompt,
  sceneEndPrompt,
} from './scene-end-pause';

const manifest = hanselGretelManifest;
const groupOf = (id) => manifest.audioGroups.find((group) => group.id === id);
const anchorAfter = (scene, groupId) =>
  manifest.questionAnchors.some((anchor) => anchor.sceneId === scene.id && anchor.afterAudioGroupId === groupId);

// 질문 초대 없이 다음 장면으로 넘어가는 장면(마지막 묶음 뒤에 앵커가 없고 다음 장면이 있음).
const plainScene = manifest.scenes.find(
  (scene) => scene.nextSceneId && !anchorAfter(scene, scene.audioGroupIds.at(-1)),
);

const stateAt = (scene, groupId, clipIndex) => ({
  status: 'playing-fixed',
  sceneId: scene.id,
  audioGroupId: groupId,
  clipIndex,
});

test('fixture has a scene that flows straight into the next scene', () => {
  assert.ok(plainScene);
});

test('장면의 마지막 대사가 끝나면 다음 장면으로 넘어가기 전 쉼 자리다', () => {
  const lastGroupId = plainScene.audioGroupIds.at(-1);
  const lastGroup = groupOf(lastGroupId);
  const lastIndex = lastGroup.clips.length - 1;
  assert.equal(isSceneEndClip(manifest, stateAt(plainScene, lastGroupId, lastIndex), lastGroup.clips[lastIndex].id), true);
});

test('장면 안의 다음 대사·질문 초대로 가는 대사는 쉬지 않는다', () => {
  const firstGroupId = plainScene.audioGroupIds[0];
  const firstGroup = groupOf(firstGroupId);
  if (firstGroup.clips.length > 1) {
    assert.equal(isSceneEndClip(manifest, stateAt(plainScene, firstGroupId, 0), firstGroup.clips[0].id), false);
  }
  const anchor = manifest.questionAnchors[0];
  const anchorScene = manifest.scenes.find((scene) => scene.id === anchor.sceneId);
  const inviteGroup = groupOf(anchor.afterAudioGroupId);
  const lastIndex = inviteGroup.clips.length - 1;
  assert.equal(
    isSceneEndClip(manifest, stateAt(anchorScene, inviteGroup.id, lastIndex), inviteGroup.clips[lastIndex].id),
    false,
  );
  assert.equal(isSceneEndClip(manifest, { status: 'idle' }, 'x'), false);
});

test('대화를 닫으면: 장면 끝 쉼이면 다음 장면, 낭독 중이었으면 멈춘 문장을 다시, 아니면 그대로', () => {
  assert.equal(dialogueResumePlan({ sceneEndPending: true, status: 'playing-fixed' }), 'advance');
  assert.equal(dialogueResumePlan({ sceneEndPending: false, status: 'playing-fixed' }), 'replay');
  assert.equal(dialogueResumePlan({ sceneEndPending: false, status: 'playing-response' }), 'replay');
  assert.equal(dialogueResumePlan({ sceneEndPending: false, status: 'awaiting-question' }), 'none');
  assert.equal(dialogueResumePlan({ sceneEndPending: true, status: 'awaiting-choice' }), 'none');
});

test('장면 끝 그레텔 말은 장면마다 돌아가며 바뀐다', () => {
  assert.deepEqual([0, 1, 2, 3].map((index) => sceneEndPrompt(index)), [
    '여기까지 나랑\n이야기해 보고 싶은 거 있어?',
    '여기까지 듣고\n나한테 물어보고 싶은 거 있어?',
    '지금 나랑\n하고 싶은 이야기 있어?',
    '여기까지 나랑\n이야기해 보고 싶은 거 있어?',
  ]);
  // 아이 이름을 부른다(QA 12-12). 받침이 있으면 "이"를 붙인다.
  assert.equal(sceneEndPrompt(0, '민준'), '민준이는 여기까지 나랑\n이야기해 보고 싶은 거 있어?');
  assert.equal(sceneEndPrompt(2, '서아'), '서아는 지금 나랑\n하고 싶은 이야기 있어?');
  assert.equal(sceneEndPrompt(-1), SCENE_END_PROMPTS[2]);
  assert.equal(sceneEndPrompt(Number.NaN), SCENE_END_PROMPTS[0]);
});

test('같은 장면의 다음 줄로 넘어갈 때 쉬고, 그림이 바뀌면 더 오래 쉰다', async () => {
  const { transitionStoryRuntime } = await import('@/entities/story-runtime');
  const utterances = storyPackage.presentation.utteranceByClipId;
  const clipOf = (state) => groupOf(state.audioGroupId).clips[state.clipIndex];
  let changed = 0;
  let same = 0;
  for (const scene of manifest.scenes) {
    let state = stateAt(scene, scene.audioGroupIds[0], 0);
    for (;;) {
      const clip = clipOf(state);
      const next = transitionStoryRuntime(manifest, state, { type: 'AUDIO_ENDED', clipId: clip.id });
      const pause = linePicturePauseMs(manifest, utterances, state, clip.id);
      if (!next.ok || next.state.status !== 'playing-fixed' || next.state.sceneId !== scene.id) {
        assert.equal(pause, 0);
        break;
      }
      const a = utterances[clip.id]?.visualId;
      const b = utterances[clipOf(next.state).id]?.visualId;
      if (a && b && a !== b) {
        assert.equal(pause, LINE_PICTURE_PAUSE_MS);
        changed += 1;
      } else {
        assert.equal(pause, LINE_GAP_MS);
        same += 1;
      }
      state = next.state;
    }
  }
  assert.ok(changed > 0);
  assert.ok(same > 0);
});

test('장면 끝 질문은 두 장면에 한 번만 묻는다', () => {
  assert.deepEqual([0, 1, 2, 3, 4].map(offersSceneEndPrompt), [false, true, false, true, false]);
  assert.equal(offersSceneEndPrompt(Number.NaN), false);
});
