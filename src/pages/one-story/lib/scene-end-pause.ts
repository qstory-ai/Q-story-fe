import {
  transitionStoryRuntime,
  type AudioClipId,
  type StoryManifest,
  type StoryRuntimeState,
} from '@/entities/story-runtime';

/** 장면 끝에서 다음 장면으로 넘어가기 전에 쉬는 시간(3초, PM 요청 "3초 뒤 다음 챕터") - 아이가 그레텔에게 물어볼 틈. */
export const SCENE_END_PAUSE_MS = 3_000;

/** 장면 끝 쉼에서 큐돌이가 건네는 말 - 장면마다 돌아가며 바꿔 같은 말이 매번 반복되지 않게 한다(PM 요청). */
export const SCENE_END_PROMPTS = ['여기까지 궁금한 거 있어?', '나한테 물어볼 거 있어?', '지금 하고 싶은 말이 있어?'] as const;

/**
 * 이 장면 끝에서 큐돌이가 말을 걸지(QA 12-02, 너무 자주 나온다).
 * 두 장면에 한 번만 묻는다. 둘째, 넷째 장면처럼 홀수 번째 index에서만 묻고 나머지는 쉬지 않고 바로 넘어간다.
 */
export function offersSceneEndPrompt(sceneIndex: number): boolean {
  return Number.isFinite(sceneIndex) && Math.trunc(sceneIndex) % 2 === 1;
}

export function sceneEndPrompt(sceneIndex: number): string {
  const count = SCENE_END_PROMPTS.length;
  const index = Number.isFinite(sceneIndex) ? ((Math.trunc(sceneIndex) % count) + count) % count : 0;
  return SCENE_END_PROMPTS[index];
}

/**
 * 이 대사가 끝나면 다음 장면의 고정 낭독으로 바로 넘어가는지(= 장면 끝 쉼을 둘 자리인지).
 * 같은 장면 안의 다음 대사, 질문 초대, 완주로 가는 경우는 쉬지 않는다.
 */
export function isSceneEndClip(
  manifest: StoryManifest,
  state: StoryRuntimeState,
  clipId: AudioClipId,
): boolean {
  if (state.status !== 'playing-fixed') return false;
  const next = transitionStoryRuntime(manifest, state, { type: 'AUDIO_ENDED', clipId });
  return next.ok && next.state.status === 'playing-fixed' && next.state.sceneId !== state.sceneId;
}

/**
 * 그레텔 대화를 닫고 이야기로 돌아갈 때 할 일.
 * - advance: 장면 끝에서 쉬던 중이었다 - 다음 장면으로 넘어간다.
 * - replay: 낭독 중에 대화를 열었다 - 멈춘 문장을 처음부터 다시 들려준다(대화가 낭독을 끊어 두었다).
 * - none: 이어 갈 낭독이 없다(질문 초대·선택 대기 등은 그 화면이 이어 받는다).
 */
export type DialogueResumePlan = 'advance' | 'replay' | 'none';

export function dialogueResumePlan(input: {
  sceneEndPending: boolean;
  status: StoryRuntimeState['status'];
}): DialogueResumePlan {
  if (input.status === 'playing-fixed' && input.sceneEndPending) return 'advance';
  if (input.status === 'playing-fixed' || input.status === 'playing-response') return 'replay';
  return 'none';
}

/**
 * 같은 장면 안에서 대사가 끝나고 그림이 바뀌는 줄로 넘어갈 때 쉬는 시간(QA 12-02).
 * 쉼 없이 넘기면 토끼 속도에서 아이가 그림을 볼 틈이 없다. 그림이 그대로면 쉬지 않는다.
 */
export const LINE_PICTURE_PAUSE_MS = 1_200;

export function linePicturePauseMs(
  manifest: StoryManifest,
  utteranceByClipId: Readonly<Record<string, { visualId?: string | null } | undefined>>,
  state: StoryRuntimeState,
  clipId: AudioClipId,
): number {
  if (state.status !== 'playing-fixed') return 0;
  const next = transitionStoryRuntime(manifest, state, { type: 'AUDIO_ENDED', clipId });
  if (!next.ok || next.state.status !== 'playing-fixed' || next.state.sceneId !== state.sceneId) return 0;
  const nextState = next.state;
  const nextGroup = manifest.audioGroups.find((group) => group.id === nextState.audioGroupId);
  const nextClip = nextGroup?.clips[nextState.clipIndex];
  if (!nextClip) return 0;
  const currentVisual = utteranceByClipId[clipId]?.visualId ?? null;
  const nextVisual = utteranceByClipId[nextClip.id]?.visualId ?? null;
  return currentVisual && nextVisual && currentVisual !== nextVisual ? LINE_PICTURE_PAUSE_MS : 0;
}

/** ms만큼 기다린다. signal이 끊기면 AbortError로 바로 끝난다. */
export function waitUnlessAborted(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const abortError = () => Object.assign(new Error('aborted'), { name: 'AbortError' });
    if (signal.aborted) {
      reject(abortError());
      return;
    }
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    function onAbort() {
      clearTimeout(timer);
      reject(abortError());
    }
    signal.addEventListener('abort', onAbort, { once: true });
  });
}
