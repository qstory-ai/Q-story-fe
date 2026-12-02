import { useMemo } from 'react';

import {
  buildCaptionTrack,
  captionCueAtProgress,
  captionCueWindowAtProgress,
  personalizeStoryText,
} from '@/entities/narration';
import type { StoryRuntimeState } from '@/entities/story-runtime';
import type { StoryRuntimePackage } from '@/entities/story';
import type { LocalStoryProgress } from '@/entities/analytics';
import type { useStoryNarration } from '@/features/narrate-story';

import {
  getBranchFamily,
  getRuntimeClip,
  getSceneIndex as getSceneIndexForPackage,
  getVisualAssetId,
} from '../lib/runtime-view';
import {
  attemptBackdropKey,
  attemptBackdropView,
  type AttemptBackdropState,
} from '../lib/attempt-backdrop';
import { nameInvitePrompt } from '../lib/invite-name';

interface BranchCaption {
  text: string;
  speakerId: string;
  progress: number | null;
}

interface UseOneStoryDerivedViewParams {
  runtimeState: StoryRuntimeState;
  storyPackage: StoryRuntimePackage;
  narrationState: ReturnType<typeof useStoryNarration>['state'];
  childName: string;
  activeBranchVisualId: string | null;
  branchCaption: BranchCaption | null;
  resumeCandidate: LocalStoryProgress | null;
  /** 질문 초대 시도 장면 배경(그레텔 대화가 막힌 줄에서 세운다) - 없으면 null. */
  attemptBackdrop?: AttemptBackdropState | null;
}

/**
 * use-one-story-runtime의 순수 파생 view 상태(현재 클립/화자/자막/삽화 등)를 계산한다.
 * 상태를 소유하지 않고 부수효과도 없다 - 매 렌더마다 runtimeState 등으로부터 다시 계산된다.
 */
export function useOneStoryDerivedView({
  runtimeState,
  storyPackage,
  narrationState,
  childName,
  activeBranchVisualId,
  branchCaption,
  resumeCandidate,
  attemptBackdrop = null,
}: UseOneStoryDerivedViewParams) {
  const storyManifest = storyPackage.manifest;
  const storyPresentation = storyPackage.presentation;

  const currentClip = getRuntimeClip(runtimeState, storyPackage);
  const currentPresentation = currentClip
    ? storyPresentation.utteranceByClipId[currentClip.id]
    : null;
  const sceneIndex = getSceneIndexForPackage(runtimeState, storyPackage);
  const displayedSceneIndex =
    runtimeState.status === 'idle' && resumeCandidate
      ? getSceneIndexForPackage(resumeCandidate.state, storyPackage)
      : sceneIndex;
  const scene = storyPresentation.scenes[sceneIndex];
  const speaker = currentClip
    ? storyManifest.speakers.find(
        (candidate) => candidate.id === currentClip.speakerId,
      )
    : null;
  const questionInviteAnchor =
    runtimeState.status === 'playing-fixed' &&
    currentPresentation?.role.startsWith('QUESTION_INVITE:')
      ? (storyManifest.questionAnchors.find(
          (anchor) => anchor.afterAudioGroupId === runtimeState.audioGroupId,
        ) ?? null)
      : null;
  const activeQuestionAnchor =
    questionInviteAnchor ??
    ('anchorId' in runtimeState
      ? (storyManifest.questionAnchors.find(
          (anchor) => anchor.id === runtimeState.anchorId,
        ) ?? null)
      : null);
  const isQuestionInvitePlayback = questionInviteAnchor !== null;
  const branch = getBranchFamily(runtimeState, storyPackage);
  const isBranchPlaybackState =
    runtimeState.status === 'playing-response' && branch !== null;
  const isPlaybackDockState =
    (runtimeState.status === 'playing-fixed' && !isQuestionInvitePlayback) ||
    isBranchPlaybackState;
  // 질문 초대 바로 앞 대사(피그마 「2차 수정안」 큐돌이 14, 1333:3693) - 이 대사가 끝나면 화면을 어둡게 하고
  // 오른쪽 아래 큐돌이 버튼만 밝게 남겨 아이가 누르기를 기다린다(runtime inviteBeckonActive).
  // 다음 클립은 같은 묶음의 다음 클립이고, 묶음 끝이면 장면의 다음 묶음 첫 클립이다(runtime의 nextAfterAudioGroup 순서).
  const nextFixedClip = (() => {
    if (runtimeState.status !== 'playing-fixed' || isQuestionInvitePlayback) return undefined;
    const group = storyManifest.audioGroups.find((candidate) => candidate.id === runtimeState.audioGroupId);
    const inGroup = group?.clips[runtimeState.clipIndex + 1];
    if (inGroup || !group) return inGroup;
    // 이 묶음 뒤에 질문이 걸려 있으면 다음은 질문 대기라 초대 대사가 아니다.
    if (storyManifest.questionAnchors.some((anchor) => anchor.afterAudioGroupId === group.id)) return undefined;
    const sceneGroups = storyManifest.scenes.find((candidate) => candidate.id === runtimeState.sceneId)?.audioGroupIds ?? [];
    const nextGroupId = sceneGroups[sceneGroups.indexOf(group.id) + 1];
    return storyManifest.audioGroups.find((candidate) => candidate.id === nextGroupId)?.clips[0];
  })();
  const isBeforeQuestionInvite =
    nextFixedClip !== undefined &&
    (storyPresentation.utteranceByClipId[nextFixedClip.id]?.role.startsWith('QUESTION_INVITE:') ?? false);
  // 질문 초대 대사는 "너도"를 아이 이름으로 바꿔 말한다(invite-name.ts, QA 12-02 2차).
  const spokenText = currentClip
    ? questionInviteAnchor
      ? nameInvitePrompt(personalizeStoryText(currentClip.transcript, childName), childName)
      : personalizeStoryText(currentClip.transcript, childName)
    : '';
  // 재생 진행률이 갱신될 때마다 다시 렌더되므로 전체 클립 탐색은 captionRequestId가 바뀔 때만 한다.
  const captionRequestId = narrationState.captionRequestId;
  const captionClip = useMemo(
    () =>
      captionRequestId
        ? (storyManifest.audioGroups
            .flatMap((group) => group.clips)
            .find((clip) => clip.id === captionRequestId) ?? null)
        : null,
    [captionRequestId, storyManifest.audioGroups],
  );
  const captionSpeaker = captionClip
    ? storyManifest.speakers.find(
        (candidate) => candidate.id === captionClip.speakerId,
      )
    : null;
  const captionIsInvite = captionClip
    ? (storyPresentation.utteranceByClipId[captionClip.id]?.role.startsWith('QUESTION_INVITE:') ?? false)
    : false;
  const captionText = captionClip
    ? captionIsInvite
      ? nameInvitePrompt(personalizeStoryText(captionClip.transcript, childName), childName)
      : personalizeStoryText(captionClip.transcript, childName)
    : '';
  const activeCaptionTrack = useMemo(
    () => buildCaptionTrack(captionText),
    [captionText],
  );
  const displayedSubtitle = captionCueAtProgress(
    activeCaptionTrack,
    narrationState.progress,
  );
  const branchCaptionSpeaker = branchCaption
    ? storyManifest.speakers.find(
        (candidate) => candidate.id === branchCaption.speakerId,
      )
    : null;
  const activeBranchCaptionTrack = useMemo(
    () => buildCaptionTrack(branchCaption?.text ?? ''),
    [branchCaption?.text],
  );
  const displayedBranchSubtitle = captionCueAtProgress(
    activeBranchCaptionTrack,
    branchCaption?.progress ?? narrationState.progress,
  );
  // 플레이어 자막 카드(player-caption)용 - 지금 줄 안 진행률과 다음 줄.
  const subtitleWindow = isBranchPlaybackState
    ? captionCueWindowAtProgress(activeBranchCaptionTrack, branchCaption?.progress ?? narrationState.progress)
    : captionCueWindowAtProgress(activeCaptionTrack, narrationState.progress);
  const plannedBranchFamilyId =
    runtimeState.status === 'playing-response' ? runtimeState.plan.actionFamilyId : null;
  const plannedBranchAssetId = storyPackage.branchIllustrationAssetId(
    plannedBranchFamilyId,
  );
  const visualAssetId = getVisualAssetId({
    state: runtimeState,
    currentVisualId: currentPresentation?.visualId ?? null,
    branchVisualId: activeBranchVisualId ?? plannedBranchAssetId,
    storyPackage,
  });
  const illustration = storyPackage.illustrationForAssetId(visualAssetId);
  // 그림 우선순위 맨 앞 - 시도 장면 배경. 질문 초대를 벗어나면(이야기 재개·장면 이동) 저절로 풀린다. 배경 화면은 지금 그림
  // (illustration) 위에 이 그림을 겹쳐 크로스페이드하고, 그림이 없으면 지금 그림을 강조한다.
  const attemptBackdropAt = attemptBackdropKey(
    runtimeState.status,
    sceneIndex,
    'anchorId' in runtimeState ? runtimeState.anchorId : null,
  );
  const attemptBackdropShown = attemptBackdropView(
    attemptBackdrop,
    attemptBackdropAt,
    storyPackage.imageAssets,
  );

  return {
    currentClip,
    sceneIndex,
    displayedSceneIndex,
    scene,
    speaker,
    questionInviteAnchor,
    activeQuestionAnchor,
    isQuestionInvitePlayback,
    isBranchPlaybackState,
    isPlaybackDockState,
    isBeforeQuestionInvite,
    spokenText,
    captionSpeaker,
    displayedSubtitle,
    branchCaptionSpeaker,
    displayedBranchSubtitle,
    subtitleWindow,
    illustration,
    visualAssetId,
    attemptBackdropAt,
    attemptBackdropShown,
  };
}
