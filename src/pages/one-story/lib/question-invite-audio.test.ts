// @ts-nocheck -- Node 테스트 러너 타입은 Expo 번들에서 의도적으로 제외한다.
import assert from 'node:assert/strict';
import test from 'node:test';

// 초대 대사 녹음이 모두 있는 패키지가 필요해서 개편 전 HG 사본으로 본다(새 40쪽판은 아직 녹음 전).
import { legacyHanselGretelStoryPackage as storyPackage } from '@/test-fixtures/hansel-gretel-legacy/manifest';

import { inviteNeedsLiveNarration, inviteSpeech, questionInviteClipId } from './question-invite-audio';

test('질문 초대 클립은 앵커 앞 묶음의 QUESTION_INVITE 대사다', () => {
  const anchors = storyPackage.manifest.questionAnchors;
  assert.ok(anchors.length >= 3);
  for (const anchor of anchors) {
    const clipId = questionInviteClipId(storyPackage, anchor);
    assert.ok(clipId, anchor.id);
    assert.match(storyPackage.presentation.utteranceByClipId[clipId].role, /^QUESTION_INVITE:/);
    assert.equal(storyPackage.presentation.utteranceByClipId[clipId].text, anchor.prompt);
  }
});

test('녹음이 있는 질문 초대는 모두 미리 녹음돼 있어 실시간 TTS를 부르지 않는다', () => {
  for (const anchor of storyPackage.manifest.questionAnchors) {
    assert.equal(inviteNeedsLiveNarration(storyPackage, anchor), false, anchor.id);
  }
});

test('고정 음성이 없는 초대만 실시간으로 만든다', () => {
  const anchor = storyPackage.manifest.questionAnchors[0];
  const clipId = questionInviteClipId(storyPackage, anchor);
  const withoutClip = { ...storyPackage, audioAssets: { ...storyPackage.audioAssets, [clipId]: undefined } };
  assert.equal(inviteNeedsLiveNarration(withoutClip, anchor), true);
  assert.equal(inviteNeedsLiveNarration(storyPackage, { afterAudioGroupId: 'missing' }), true);
});

test('초대 대사에 "너도"가 있고 이름이 있으면 이름을 넣어 실시간으로 만든다', () => {
  const anchor = storyPackage.manifest.questionAnchors[0];
  const clipId = questionInviteClipId(storyPackage, anchor);
  const line = '너도 자야 하는데 더 놀고 싶었던 적 있어?';
  const named = {
    ...storyPackage,
    manifest: {
      ...storyPackage.manifest,
      audioGroups: storyPackage.manifest.audioGroups.map((group) => ({
        ...group,
        clips: group.clips.map((clip) => (clip.id === clipId ? { ...clip, transcript: line } : clip)),
      })),
    },
  };
  assert.deepEqual(inviteSpeech(named, anchor, '민준'), { text: '민준이도 자야 하는데 더 놀고 싶었던 적 있어?', live: true });
  // 이름이 없으면 녹음한 음성을 그대로 쓴다.
  assert.deepEqual(inviteSpeech(named, anchor, ''), { text: line, live: false });
});

test('"너"가 없는 초대는 이름이 있어도 녹음한 음성을 쓴다', () => {
  for (const anchor of storyPackage.manifest.questionAnchors) {
    assert.equal(inviteSpeech(storyPackage, anchor, '민준').live, false, anchor.id);
  }
});
