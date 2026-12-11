import { MAIN_SITE_URL } from '@/shared/config';

type FlowState = {
  scope: string;
  playerPath: string;
  preReadingComplete: boolean;
};

type ReadingNavigation = { to: string; state: Record<string, unknown> & { readingFlow: FlowState } };

function navigationState(state: unknown): Record<string, unknown> {
  return state && typeof state === 'object' && !Array.isArray(state) ? state as Record<string, unknown> : {};
}

/** A completion belongs to one book and participant, never to the next kiosk child. */
export function readingScope(storyId: string, search: string): string {
  const params = new URLSearchParams(search);
  return JSON.stringify([storyId, ...['childId', 'tutorStudentId', 'kiosk', 'lessonId', 'setting', 'rec'].map(key => params.get(key))]);
}

function flowFor(storyId: string, search: string, state: unknown): Partial<FlowState> | null {
  const flow = navigationState(navigationState(state).readingFlow);
  return flow.scope === readingScope(storyId, search) ? flow : null;
}

/**
 * 독서 전 활동을 거쳐야 하는 입장인지. 이어 읽기(resume=1)와 2장 이후를 고른 시작(scene=)은 바로 그 장으로 간다.
 * 책 상세는 첫 장을 고르면 scene을 싣지 않는다(pickedSceneId). 그래서 scene이 있으면 중간 장부터 읽는 것이다.
 */
export function needsPreReading(storyId: string, search: string, state: unknown): boolean {
  const params = new URLSearchParams(search);
  if (params.get('resume') === '1' || params.get('scene')) return false;
  return flowFor(storyId, search, state)?.preReadingComplete !== true;
}

export function readingPlayerPath(storyId: string, search: string, state: unknown): string {
  const standardPath = `/stories/${encodeURIComponent(storyId)}/play`;
  const candidate = flowFor(storyId, search, state)?.playerPath;
  // Only the same book or the demo player may be a return destination.
  return `${candidate === '/demo' || candidate === standardPath ? candidate : standardPath}${search}`;
}

export function beforeReadingNavigation(storyId: string, pathname: string, search: string, state: unknown): ReadingNavigation {
  return {
    to: `/stories/${encodeURIComponent(storyId)}/before${search}`,
    state: { ...navigationState(state), readingFlow: { scope: readingScope(storyId, search), playerPath: pathname, preReadingComplete: false } },
  };
}

export function completedPreReadingNavigation(storyId: string, search: string, state: unknown): ReadingNavigation {
  const to = readingPlayerPath(storyId, search, state);
  return {
    to,
    state: { ...navigationState(state), readingFlow: { scope: readingScope(storyId, search), playerPath: to.split('?')[0], preReadingComplete: true } },
  };
}

/**
 * 로그인하지 않은 체험이 독서 후 활동을 마치고 돌아갈 곳. 다 읽은 플레이어로 돌아가 보호자 리포트를 바로 연다.
 * 리포트 끝에는 1분 후기와 가입·로그인 안내가 있다. 장 선택과 회차 id는 넘기지 않는다.
 */
export function trialReportPath(storyId: string, search: string): string {
  const params = new URLSearchParams(search);
  for (const key of ['readingSessionId', 'scene', 'resume', 'report']) params.delete(key);
  params.set('resume', '1');
  params.set('report', '1');
  return `/stories/${encodeURIComponent(storyId)}/play?${params}`;
}

/**
 * 로그인하지 않은 체험이 독후 활동을 마치면 먼저 가는 마무리 화면(시안 TR-04·TR-05·TR-07).
 * 여기서 "부모님께 보여드리기"를 누르면 보호자 코드를 확인한 뒤 trialReportPath로 간다.
 */
export function trialFinishPath(storyId: string, search: string): string {
  return `/stories/${encodeURIComponent(storyId)}/finish${search}`;
}

/**
 * 활동 화면의 나가기. 체험 모드(kiosk)는 다음 아이 흐름으로 간다. 로그인하지 않은 체험은 독서 후 활동을 마치면
 * 마무리 화면(trialFinishPath)을 거쳐 보호자 리포트로 간다(trial). 그 밖에는 서재(fallback)로 간다.
 */
export function activityExit(
  search: string,
  fallback: string,
  beforeReading = false,
  trial?: { storyId: string | undefined; anonymous: boolean },
) {
  const params = new URLSearchParams(search);
  const classId = params.get('kiosk');
  const studentId = params.get('tutorStudentId');
  if (classId && studentId) {
    const kiosk = `/tutor/classes/${encodeURIComponent(classId)}/kiosk`;
    return beforeReading
      ? { path: kiosk, label: '이름 고르기로' }
      : { path: `${kiosk}/done/${encodeURIComponent(studentId)}`, label: '체험 마치기' };
  }
  if (!beforeReading && trial?.anonymous && trial.storyId) {
    return { path: trialFinishPath(trial.storyId, search), label: '체험 마치기' };
  }
  return { path: fallback, label: '서재로 가기' };
}

export type HomeExit = { path: string; label: string; externalUrl?: string };

/**
 * 홈 버튼이 가는 곳. 독서 전·독후 활동 화면의 홈은 하나뿐이고, 누르면 "이어 하기 / 여기" 덮개를 띄운다.
 * 비로그인 무료 체험은 독서 중 나가기와 같게 메인 홈페이지(qstory.ai.kr)로 간다(QA 12-02).
 * 체험 반(kiosk)과 회원은 activityExit와 같은 곳이다. 활동을 다 끝낸 뒤의 "체험 마치기"는 여기가 아니라 activityExit를 쓴다.
 */
export function homeExit(
  search: string,
  fallback: string,
  beforeReading = false,
  trial?: { storyId: string | undefined; anonymous: boolean },
): HomeExit {
  const params = new URLSearchParams(search);
  const kiosk = params.get('kiosk') && params.get('tutorStudentId');
  if (!kiosk && trial?.anonymous) return { path: '/', label: '홈페이지로', externalUrl: MAIN_SITE_URL };
  return activityExit(search, fallback, beforeReading, trial);
}
