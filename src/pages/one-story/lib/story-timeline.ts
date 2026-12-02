import type {
  AudioClipId,
  AudioGroupId,
  QuestionAnchorId,
  SceneId,
  StoryManifest,
  StoryRuntimeState,
} from '@/entities/story-runtime';

/**
 * 이야기 전체를 한 줄로 편 타임라인. 상단 진행 막대가 "전체 길이 중 지금 어디"를 그리고,
 * 막대를 끌어 놓은 자리의 대사로 옮길 때 쓴다.
 *
 * 낭독 소리는 그때그때 받아 오므로 대사별 실제 길이를 미리 알 수 없다. 그래서 대사 글자 수로
 * 길이를 어림한다(낭독 시간은 글자 수에 거의 비례한다). 재생 중에 값을 고쳐 쓰지 않으니
 * 막대 전체 길이가 중간에 바뀌지 않는다.
 */
export type TimelineClip = {
  clipId: AudioClipId;
  sceneId: SceneId;
  audioGroupId: AudioGroupId;
  clipIndex: number;
  /** 이야기 처음부터 이 대사 시작까지의 길이(어림 단위). */
  start: number;
  /** 이 대사의 길이(어림 단위). */
  length: number;
};

export type StoryTimeline = {
  clips: readonly TimelineClip[];
  total: number;
};

/** 대사 사이 숨 고르는 틈. 아주 짧은 대사("응!")도 막대에서 자리를 갖게 한다. */
const CLIP_GAP_UNITS = 4;

function clipLength(transcript: string) {
  return transcript.replace(/\s+/g, '').length + CLIP_GAP_UNITS;
}

export function buildStoryTimeline(manifest: StoryManifest): StoryTimeline {
  const groupById = new Map(manifest.audioGroups.map((group) => [group.id, group]));
  const clips: TimelineClip[] = [];
  let cursor = 0;
  for (const scene of manifest.scenes) {
    for (const audioGroupId of scene.audioGroupIds) {
      const group = groupById.get(audioGroupId);
      if (!group) continue;
      group.clips.forEach((clip, clipIndex) => {
        const length = clipLength(clip.transcript);
        clips.push({ clipId: clip.id, sceneId: scene.id, audioGroupId, clipIndex, start: cursor, length });
        cursor += length;
      });
    }
  }
  return { clips, total: cursor };
}

function clamp01(value: number) {
  return Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : 0;
}

/** 묶음(audio group)의 마지막 대사가 끝나는 지점. 질문은 그 묶음 뒤에 열린다. */
function groupEnd(timeline: StoryTimeline, audioGroupId: AudioGroupId): number | null {
  let end: number | null = null;
  for (const clip of timeline.clips) {
    if (clip.audioGroupId === audioGroupId) end = clip.start + clip.length;
  }
  return end;
}

function anchorPoint(timeline: StoryTimeline, manifest: StoryManifest, anchorId: QuestionAnchorId): number | null {
  const anchor = manifest.questionAnchors.find((candidate) => candidate.id === anchorId);
  return anchor ? groupEnd(timeline, anchor.afterAudioGroupId) : null;
}

/**
 * 전체 길이 중 지금 위치(0~1).
 *
 * - 낭독 중: 지금 대사 시작 + 대사 안 진행률. 진행률(clipProgress)은 자막에 떠 있는 대사
 *   (captionClipId)의 것이다. 다음 대사를 준비하는 동안 자막은 아직 앞 대사이므로, 그때는
 *   앞 대사의 끝(= 지금 대사의 시작)에 그대로 둔다. 그래서 대사가 바뀔 때 막대가 되돌아가지 않는다.
 * - 질문·대화 중: 질문이 열린 자리(그 묶음의 끝)에 멈춰 있다.
 */
export function timelineFraction(
  timeline: StoryTimeline,
  manifest: StoryManifest,
  state: StoryRuntimeState,
  narration: { captionClipId: string | null; clipProgress: number },
): number {
  if (state.status === 'complete') return 1;
  if (state.status === 'idle' || timeline.total <= 0) return 0;

  if (state.status === 'playing-fixed') {
    const index = timeline.clips.findIndex(
      (clip) => clip.audioGroupId === state.audioGroupId && clip.clipIndex === state.clipIndex,
    );
    if (index < 0) return 0;
    const current = timeline.clips[index];
    const inClip = narration.captionClipId === current.clipId ? clamp01(narration.clipProgress) : 0;
    return clamp01((current.start + current.length * inClip) / timeline.total);
  }

  const point = anchorPoint(timeline, manifest, state.anchorId);
  if (point !== null) return clamp01(point / timeline.total);
  const sceneStart = timeline.clips.find((clip) => clip.sceneId === state.sceneId)?.start ?? 0;
  return clamp01(sceneStart / timeline.total);
}

/** 막대의 한 지점(0~1)에 놓인 대사. 끌어 놓으면 이 대사의 처음부터 다시 읽는다. */
export function timelineClipAt(timeline: StoryTimeline, fraction: number): TimelineClip | null {
  if (timeline.clips.length === 0) return null;
  const point = clamp01(fraction) * timeline.total;
  for (const clip of timeline.clips) {
    if (point < clip.start + clip.length) return clip;
  }
  return timeline.clips[timeline.clips.length - 1];
}

/**
 * 막대로 옮겼을 때 질문 기록을 나눈다. 옮겨 간 자리보다 앞에서 열린 질문의 기록은 남기고(kept),
 * 그 자리부터 다시 듣게 될 질문의 기록은 버린다(discarded). 다시 들으면서 새로 쌓이기 때문이다.
 * 장면 단위로 나누는 splitQuestionOutcomesAtScene과 같은 규칙을 대사 단위로 옮긴 것이다.
 */
export function splitQuestionOutcomesAtClip<T extends { anchorId: QuestionAnchorId }>(
  outcomes: readonly T[],
  manifest: StoryManifest,
  timeline: StoryTimeline,
  target: TimelineClip,
) {
  const kept: T[] = [];
  const discarded: T[] = [];
  for (const outcome of outcomes) {
    const point = anchorPoint(timeline, manifest, outcome.anchorId);
    if (point !== null && point <= target.start) kept.push(outcome);
    else discarded.push(outcome);
  }
  return { kept, discarded };
}
