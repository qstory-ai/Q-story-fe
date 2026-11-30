import type { ReadingProgressEntry, ReadingProgressInput } from '../api/reading-progress-api';

/** 서버 진행과 기기 진행을 합치는 순수 함수. 화면과 떼어 두어 node 테스트로 확인한다. */

/** 응답이 목록이 아니거나 모양이 다른 항목이 섞여 있으면 걸러 낸다. */
export function sanitizeReadingProgress(value: unknown): ReadingProgressEntry[] {
  if (!Array.isArray(value)) return [];
  return (value as ReadingProgressEntry[]).filter(
    (entry) => entry && typeof entry.storyId === 'string' && (entry.status === 'IN_PROGRESS' || entry.status === 'COMPLETED'),
  );
}

/**
 * 서재 탭에 쓸 이야기 id 묶음. 서버와 기기 기록의 합집합이다.
 * 서버 진행을 못 받았으면(null) 기기 기록만 쓴다.
 * 다 읽은 뒤 다시 읽는 이야기는 두 탭에 모두 나온다.
 */
export function mergeReadingShelves({
  server,
  localInProgressStoryId,
  localReadStoryIds,
}: {
  server: readonly ReadingProgressEntry[] | null;
  /** 이 기기에 남은 이어 읽기 기록의 이야기. 없으면 null. */
  localInProgressStoryId: string | null;
  /** 완주 기록으로 이미 알고 있는 다 읽은 이야기. */
  localReadStoryIds: Iterable<string>;
}): { inProgressStoryIds: Set<string>; readStoryIds: Set<string> } {
  const inProgressStoryIds = new Set<string>(localInProgressStoryId ? [localInProgressStoryId] : []);
  const readStoryIds = new Set<string>(localReadStoryIds);
  for (const entry of server ?? []) {
    if (entry.status === 'IN_PROGRESS') inProgressStoryIds.add(entry.storyId);
    if (entry.status === 'COMPLETED' || entry.completedAt) readStoryIds.add(entry.storyId);
  }
  return { inProgressStoryIds, readStoryIds };
}

export function readingProgressFor(
  server: readonly ReadingProgressEntry[] | null,
  storyId: string | null | undefined,
): ReadingProgressEntry | null {
  if (!server || !storyId) return null;
  return server.find((entry) => entry.storyId === storyId) ?? null;
}

/**
 * 챕터 보기의 지금 위치. 'complete'는 끝까지 읽음, 그 밖에는 장면 id, 진행이 없으면 null.
 * 서버 진행이 있으면 그걸 먼저 쓴다. 서버가 장면을 모르면 기기 기록으로 채운다.
 */
export function chapterPosition(server: ReadingProgressEntry | null, localPosition: string | null): string | null {
  if (!server) return localPosition;
  if (server.status === 'COMPLETED') return 'complete';
  return server.sceneId ?? localPosition;
}

type RuntimeStateLike = { status: string; sceneId?: unknown; completedSceneId?: unknown };

/** 플레이어 상태를 서버에 보낼 진행으로 바꾼다. 시작 전(idle)처럼 보낼 게 없으면 null. */
export function readingProgressReport(state: RuntimeStateLike): ReadingProgressInput | null {
  if (state.status === 'complete') {
    return { status: 'COMPLETED', ...(typeof state.completedSceneId === 'string' ? { sceneId: state.completedSceneId } : {}) };
  }
  if (typeof state.sceneId === 'string' && state.sceneId) return { status: 'IN_PROGRESS', sceneId: state.sceneId };
  return null;
}

/** 같은 내용을 두 번 보내지 않으려고 쓰는 키. 장면이나 상태가 바뀌면 달라진다. */
export function readingProgressReportKey(childId: string, storyId: string, input: ReadingProgressInput): string {
  return [childId, storyId, input.status, input.sceneId ?? ''].join('|');
}

/**
 * 이 재생의 진행을 서버에 남길 아이. 남기지 않는 재생이면 null.
 * 보호자가 고른 아이로 집에서 읽는 회차만 남긴다. 반 수업 · 체험 모드 · 선생님 세션 · /demo는 뺀다.
 */
export function readingProgressSyncChildId(input: {
  role?: string | null;
  childId?: string | null;
  lessonId?: string | null;
  tutorStudentId?: string | null;
  kiosk?: boolean;
  demo?: boolean;
}): string | null {
  if (input.role !== 'PARENT' || !input.childId) return null;
  if (input.lessonId || input.tutorStudentId || input.kiosk || input.demo) return null;
  return input.childId;
}
