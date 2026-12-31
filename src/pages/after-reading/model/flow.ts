import { COPY, DEFAULT_ACTIVITY, type ActivityId } from './script';

/** done: 책 읽기 완료 화면(01). pick: 활동 고르기 화면(02~05). */
export type AfterReadingStep = 'done' | 'pick';

export type AfterReadingState = {
  step: AfterReadingStep;
  selected: ActivityId | null;
  paused: boolean;
};

export type AfterReadingAction =
  | { type: 'openPicker' }
  | { type: 'select'; id: ActivityId }
  | { type: 'pause' }
  | { type: 'resume' };

export const initialAfterReadingState: AfterReadingState = { step: 'done', selected: null, paused: false };

export function afterReadingReducer(state: AfterReadingState, action: AfterReadingAction): AfterReadingState {
  switch (action.type) {
    case 'pause':
      return state.paused ? state : { ...state, paused: true };
    case 'resume':
      return state.paused ? { ...state, paused: false } : state;
    case 'openPicker':
      // 덮개가 떠 있는 동안에는 뒤 화면이 넘어가지 않게 한다.
      if (state.paused || state.step !== 'done') return state;
      return { ...state, step: 'pick' };
    case 'select':
      if (state.paused || state.step !== 'pick' || state.selected === action.id) return state;
      return { ...state, selected: action.id };
    default:
      return state;
  }
}

/**
 * 이 이야기에 열린 활동 목록. null이면 서버가 정해 주지 않은 것이라 전부 열려 있다.
 * 빈 배열이면 할 수 있는 활동이 없다.
 */
export type AllowedActivities = readonly ActivityId[] | null;

/** 고르기 화면에 보일 카드만 남긴다. 순서는 원래 표 그대로다. */
export function visibleActivities<T extends { id: ActivityId }>(all: readonly T[], allowed: AllowedActivities = null): T[] {
  return allowed ? all.filter((activity) => allowed.includes(activity.id)) : [...all];
}

/**
 * 시작 버튼이 데려갈 활동. 고르지 않았으면 시안 버튼 글대로 꼬마 기자단이다.
 * 꼬마 기자단이 닫힌 이야기면 열린 활동 가운데 첫 번째로 간다. 열린 활동이 없으면 null.
 */
export function activityToStart(state: AfterReadingState, allowed: AllowedActivities = null, done: readonly ActivityId[] = []): ActivityId | null {
  const open: readonly ActivityId[] = allowed ?? ACTIVITY_ORDER;
  if (state.selected && open.includes(state.selected)) return state.selected;
  // 활동 하나를 마치고 돌아왔으면(다른 독후활동 하기) 아직 안 한 활동부터 고른다.
  const fresh = open.filter((id) => !done.includes(id));
  const pool = fresh.length ? fresh : open;
  if (pool.includes(DEFAULT_ACTIVITY)) return DEFAULT_ACTIVITY;
  return pool[0] ?? null;
}

const ACTIVITY_ORDER: readonly ActivityId[] = ['reporter', 'author', 'robot'];

/** 활동을 마치고 [다른 독후활동 하기]로 돌아왔으면 완료 인사를 건너뛰고 바로 고르기 화면을 연다. */
export function returningAfterReadingState(base: AfterReadingState, finished: readonly ActivityId[]): AfterReadingState {
  return finished.length && base.step === 'done' ? { ...base, step: 'pick' } : base;
}

export function ctaLabel(
  state: AfterReadingState,
  allowed: AllowedActivities = null,
  copy: { doneCta: string } = COPY,
  titles: Partial<Record<ActivityId, string>> = {},
  done: readonly ActivityId[] = [],
): string {
  if (state.step === 'done') return copy.doneCta;
  const target = activityToStart(state, allowed, done);
  // 열린 활동이 없으면 버튼은 서재로 돌려보낸다.
  if (!target) return COPY.toLibrary;
  // 웹 시안(TR-02)은 고른 활동 이름을 붙여 '작가 되기 시작하기'로 쓴다.
  // 아무것도 안 골랐을 때 '꼬마 기자단 시작하기'라 헷갈렸으니(QA 12-02) 직접 고른 카드에만 이름을 붙인다.
  const title = state.selected === target ? titles[target] : undefined;
  return title ? `${title} ${COPY.startCta}` : COPY.startCta;
}

export function activityPath(storyId: string, id: ActivityId, search = ''): string {
  return `/stories/${storyId}/activities/${id}${search}`;
}

const ACTIVITY_BY_RESULT: Record<string, ActivityId> = { REPORTER: 'reporter', AUTHOR: 'author', ROBOT: 'robot' };
/** 결과물이 남은 활동(체험 기록의 results). 활동 고르기 카드에 완료 표시를 붙인다(QA 12-22). */
export function completedActivities(results: readonly { activityType: string }[]): ActivityId[] {
  return [...new Set(results.map(result => ACTIVITY_BY_RESULT[result.activityType]).filter((id): id is ActivityId => Boolean(id)))];
}
