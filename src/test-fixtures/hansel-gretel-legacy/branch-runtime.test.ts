// @ts-nocheck -- Node test assertions intentionally drive runtime union states.
// 행동 분기(A·C 행동 대본, 합류, 대화로 확정한 행동)는 지금 HG 40쪽판에 없다.
// 런타임의 분기 처리는 그대로 남아 있으니, 개편 전 HG 사본으로 계속 검증한다.
import assert from 'node:assert/strict';
import test from 'node:test';

import { transitionStoryRuntime, type StoryRuntimeState } from '@/entities/story-runtime';

import { legacyHanselGretelStoryPackage } from './manifest';

const hanselGretelManifest = legacyHanselGretelStoryPackage.manifest;
const hanselGretelPresentation = legacyHanselGretelStoryPackage.presentation;

test('every fallback resolves to an allowed rejoin with playable content', () => {
  for (const fallback of hanselGretelManifest.fallbackFamilies) {
    const presentation =
      hanselGretelPresentation.fallbackByFamilyId[fallback.id];
    assert.ok(presentation, `missing presentation for ${fallback.id}`);
    assert.ok(
      presentation.segments.some((segment) => segment.kind === 'utterance'),
      `fallback ${fallback.id} has no utterance`,
    );
    assert.ok(
      hanselGretelManifest.rejoinAnchors.some(
        (anchor) => anchor.id === fallback.rejoinAnchorId,
      ),
      `fallback ${fallback.id} has an orphan rejoin`,
    );
  }
});

test('A and C action scripts show the chosen action and rejoin after the base beat', () => {
  const fallbackById = Object.fromEntries(
    hanselGretelPresentation.fallbacks.map((fallback) => [fallback.id, fallback]),
  );
  const visualAssetIds = (familyId: string) =>
    fallbackById[familyId].segments
      .filter((segment) => segment.kind === 'visual')
      .map((segment) => segment.assetId);

  // A-1·A-2: 각자의 행동 그림 → 새를 따라가는 그림 → 04-4 과자집 발견.
  assert.deepEqual(visualAssetIds('A_OBSERVE_BIRD'), ['a-observe-bird-01', 'white-bird-leads']);
  assert.deepEqual(visualAssetIds('A_SPEAK_TO_BIRD'), ['a-speak-to-bird-01', 'white-bird-leads']);
  // C-1은 마녀가 선반으로 돌아선 그림, C-2는 헨젤을 보는 마녀 - 둘 다 07-4로 합류한다.
  assert.deepEqual(visualAssetIds('C_WAIT_FOR_WITCH_TURN'), ['c-wait-for-witch-turn-01']);
  assert.deepEqual(visualAssetIds('C_DISTRACT_AND_TAKE_KEYS'), ['c-distract-and-take-keys-01']);
  for (const family of hanselGretelManifest.fallbackFamilies) {
    assert.equal(
      family.rejoinAnchorId,
      family.id.startsWith('A_') ? 'HG-F04-CANDY-HOUSE-REVEAL' : 'HG-F07-KEYS-TAKEN',
    );
  }

  // C-1은 07-3 기본 원고와 같은 행동이다(아이 제안으로 실행했는지는 기록에서만 구분한다).
  const compact = (texts: string[]) => texts.join('').replace(/\s+/g, '');
  const baseC = hanselGretelPresentation.scenes
    .find((scene) => scene.id === 'HG-F07')
    .segments.filter(
      (segment) => segment.kind === 'utterance' && segment.visualId === 'HG-VIS-F07-02',
    )
    .map((segment) => segment.text);
  const c1 = fallbackById.C_WAIT_FOR_WITCH_TURN.segments
    .filter((segment) => segment.kind === 'utterance')
    .map((segment) => segment.text);
  assert.equal(compact(c1), compact(baseC));
});

test('C action scripts continue at 07-4 without replaying 07-3 and reach F08', () => {
  for (const familyId of ['C_WAIT_FOR_WITCH_TURN', 'C_DISTRACT_AND_TAKE_KEYS']) {
    const family = hanselGretelManifest.fallbackFamilies.find(
      (candidate) => candidate.id === familyId,
    );
    assert.ok(family);
    let state: StoryRuntimeState = {
      status: 'playing-response',
      sceneId: 'HG-F07',
      anchorId: 'HG-Q-C',
      questionRound: 1,
      plan: {
        kind: 'route',
        route: 'DIRECT_ACTION',
        text: '좋아, 열쇠를 가져와 보자.',
        speakerId: 'HG-SPK-GRETEL',
        childRelevantMeaning: '들키지 않고 열쇠를 가져온다.',
        actionFamilyId: familyId,
        rejoinAt: family.rejoinAnchorId,
        fallbackFamilyId: familyId,
        options: [],
      },
    };
    let transition = transitionStoryRuntime(hanselGretelManifest, state, {
      type: 'RESPONSE_AUDIO_ENDED',
    });
    assert.equal(transition.ok, true);
    if (!transition.ok) return;
    state = transition.state;
    assert.equal(state.status, 'playing-fixed');

    const playedTranscripts: string[] = [];
    let guard = 0;
    while (state.status === 'playing-fixed' && state.sceneId === 'HG-F07' && guard < 40) {
      guard += 1;
      const clip = hanselGretelManifest.audioGroups.find(
        (group) => group.id === state.audioGroupId,
      )?.clips[state.clipIndex];
      assert.ok(clip);
      playedTranscripts.push(clip.transcript);
      transition = transitionStoryRuntime(hanselGretelManifest, state, {
        type: 'AUDIO_ENDED',
        clipId: clip.id,
      });
      assert.equal(transition.ok, true);
      if (!transition.ok) return;
      state = transition.state;
    }
    assert.equal(playedTranscripts[0], '그레텔은 작은 은색 열쇠로 쇠창살 문을 열었어요.');
    assert.ok(
      playedTranscripts.every((text) => !text.includes('선반 안을 뒤적였어요')),
      `${familyId} must not replay the 07-3 base beat`,
    );
    assert.equal(state.status, 'playing-fixed');
    assert.equal(state.sceneId, 'HG-F08');
  }
});

test('a dialogue-confirmed action plays its prepared branch and rejoins (Q-31)', () => {
  const anchor = hanselGretelManifest.questionAnchors.find((candidate) => candidate.id === 'HG-Q-C');
  const family = hanselGretelManifest.fallbackFamilies.find(
    (candidate) => candidate.id === 'C_WAIT_FOR_WITCH_TURN',
  );
  assert.ok(anchor && family);
  const awaiting = {
    status: 'awaiting-question',
    sceneId: anchor.sceneId,
    anchorId: anchor.id,
    questionRound: 1,
  };
  const plan = {
    kind: 'route',
    route: 'DIRECT_ACTION',
    childRelevantMeaning: '마녀가 등 돌릴 때까지 기다려',
    coverageStatus: 'exact',
    coverageReason: 'dialogue-confirmed',
    text: family.acknowledgementText,
    speakerId: anchor.promptSpeakerId,
    actionFamilyId: family.id,
    rejoinAt: family.rejoinAnchorId,
    fallbackFamilyId: family.id,
    options: [],
    versions: {
      modelId: 'dialogue',
      promptVersion: 'dialogue',
      storyManifestVersion: hanselGretelManifest.contentVersion,
      routePolicyVersion: 'dialogue',
    },
  };
  const confirmed = transitionStoryRuntime(hanselGretelManifest, awaiting, { type: 'ACTION_CONFIRMED', plan });
  assert.equal(confirmed.ok, true);
  assert.equal(confirmed.state.status, 'playing-response');
  assert.equal(confirmed.state.plan.actionFamilyId, family.id);
  assert.deepEqual(confirmed.commands.map((command) => command.type), ['PLAY_RESPONSE']);

  // 다른 지점의 행동이나 DIRECT_ACTION이 아닌 계획은 받지 않는다.
  const otherFamily = transitionStoryRuntime(hanselGretelManifest, awaiting, {
    type: 'ACTION_CONFIRMED',
    plan: { ...plan, actionFamilyId: 'A_OBSERVE_BIRD', fallbackFamilyId: 'A_OBSERVE_BIRD' },
  });
  assert.equal(otherFamily.ok, false);
  const notAction = transitionStoryRuntime(hanselGretelManifest, awaiting, {
    type: 'ACTION_CONFIRMED',
    plan: { ...plan, route: 'ANSWER_RESUME' },
  });
  assert.equal(notAction.ok, false);
});
