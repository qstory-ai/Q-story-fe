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
export function activityToStart(state: AfterReadingState, allowed: AllowedActivities = null): ActivityId | null {
  if (!allowed) return state.selected ?? DEFAULT_ACTIVITY;
  if (state.selected && allowed.includes(state.selected)) return state.selected;
  if (allowed.includes(DEFAULT_ACTIVITY)) return DEFAULT_ACTIVITY;
  return allowed[0] ?? null;
}

export function ctaLabel(
  state: AfterReadingState,
  allowed: AllowedActivities = null,
  copy: { doneCta: string } = COPY,
): string {
  if (state.step === 'done') return copy.doneCta;
  const target = activityToStart(state, allowed);
  // 열린 활동이 없으면 버튼은 서재로 돌려보낸다.
  if (!target) return COPY.toLibrary;
  // 어떤 활동이든 '시작하기'로 맞춘다. 아무것도 안 골랐을 때만 '꼬마 기자단 시작하기'라 헷갈렸다(QA 12-02).
  return COPY.startCta;
}

export function activityPath(storyId: string, id: ActivityId, search = ''): string {
  return `/stories/${storyId}/activities/${id}${search}`;
}
