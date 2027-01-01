import type { AdventureStep } from '@/entities/winter-order';

import { DESIGN_SCREENS, FIRST_SCREEN, isScreenOf, type AdventureAnswers, type AdventureScreen } from './flow';
import { READING_CHAPTERS, isReadingScreen } from './reading';

/**
 * 하다 만 모험(이어 하기).
 * 화면이 바뀌거나 아이가 대답할 때마다 지금 자리를 한 덩어리(draft)로 만든다.
 * 같은 기기는 브라우저 저장소(localStorage)에서, 다시 로그인하거나 다른 기기는 서버(BE 204 winter_adventure_draft)에서 읽는다.
 * 두 곳에 다 있으면 나중에 남긴 쪽을 쓴다.
 * - 모험 1(월)은 읽던 장(chapter)의 처음부터 다시 읽는다.
 * - 모험 3(금)은 설계 노트 대답을 그대로 두고, 이미 채운 칸은 건너뛰어 다음 질문부터 잇는다.
 * - 끝까지 마쳐 서버에 기록이 남으면 지운다.
 */

export const DRAFT_VERSION = 1;
/** 이보다 오래된 기록은 잇지 않는다. 한 주 모험이 끝나고도 한 주는 남겨 둔다. */
export const DRAFT_MAX_AGE_MS = 14 * 24 * 60 * 60 * 1000;
/** 기록에 남기는 대화 줄 수. 마친 기록(adventurePayload)과 같다. */
const DRAFT_TURNS = 40;

export type AdventureDraft = {
  v: typeof DRAFT_VERSION;
  screen: AdventureScreen;
  history: AdventureScreen[];
  answers: AdventureAnswers;
  /** 월요일 독서 화면에서 읽던 장(1부터). 독서 화면이 아니면 없다. */
  chapter?: number;
  /** 금요일 설계 노트 칸마다 큐돌이가 물은 말. 앞 칸 대답에 맞춰 바뀐 질문을 그대로 잇는다. */
  designPrompts?: string[];
  /** 남긴 시각(ms). 두 곳 가운데 나중 것을 고를 때 쓴다. */
  savedAt: number;
};

/** 브라우저 저장소 키. 아이 · 주차 · 요일마다 하나다. */
export function draftKey(childId: string, week: number, step: AdventureStep): string {
  return `qstory.adventure.draft.v${DRAFT_VERSION}.${childId}.${week}.${step}`;
}

/** 지금 자리를 기록으로. 첫 화면에서 아무것도 안 했거나 완료 화면이면 남길 게 없어 null이다. */
export function buildDraft(
  step: AdventureStep,
  state: { screen: AdventureScreen; history: AdventureScreen[]; answers: AdventureAnswers; chapter?: number | null; designPrompts?: string[] },
  now: number,
): AdventureDraft | null {
  if (state.screen === 'done') return null;
  const answers = trimAnswers(state.answers);
  if (state.screen === FIRST_SCREEN[step] && !hasAnswers(answers)) return null;
  const draft: AdventureDraft = {
    v: DRAFT_VERSION,
    screen: state.screen,
    history: state.history.filter((screen) => isScreenOf(step, screen) && screen !== 'done').slice(-30),
    answers,
    savedAt: now,
  };
  if (state.chapter && isReadingScreen(state.screen)) draft.chapter = state.chapter;
  if (step === 'CREATE' && state.designPrompts?.length === 3) draft.designPrompts = [...state.designPrompts];
  return draft;
}

/** 저장소나 서버에서 읽은 값을 믿을 수 있는 기록으로. 모양이 다르거나 다른 요일 화면이면 null이다. */
export function parseDraft(step: AdventureStep, raw: unknown): AdventureDraft | null {
  if (!raw || typeof raw !== 'object') return null;
  const value = { ...(raw as Record<string, unknown>) };
  if (value.v !== DRAFT_VERSION) return null;
  // 예전 여름휴가 두 컷 화면(wed-09)은 크게 보는 화면(wed-08)에 합쳐졌다.
  if (step === 'TALK' && value.screen === 'wed-09') value.screen = 'wed-08';
  if (typeof value.screen !== 'string' || !isScreenOf(step, value.screen) || value.screen === 'done') return null;
  if (typeof value.savedAt !== 'number' || !Number.isFinite(value.savedAt)) return null;
  if (!value.answers || typeof value.answers !== 'object' || Array.isArray(value.answers)) return null;
  const history = Array.isArray(value.history)
    ? value.history.filter((screen): screen is AdventureScreen => typeof screen === 'string' && isScreenOf(step, screen) && screen !== 'done')
    : [];
  const draft: AdventureDraft = {
    v: DRAFT_VERSION,
    screen: value.screen,
    history,
    answers: value.answers as AdventureAnswers,
    savedAt: value.savedAt,
  };
  if (typeof value.chapter === 'number' && Number.isInteger(value.chapter) && value.chapter >= 1) draft.chapter = value.chapter;
  if (Array.isArray(value.designPrompts) && value.designPrompts.length === 3 && value.designPrompts.every((text) => typeof text === 'string')) {
    draft.designPrompts = value.designPrompts as string[];
  }
  return draft;
}

/**
 * 이어 할 기록 고르기. 두 곳 가운데 나중에 남긴 것을 쓴다.
 * 너무 오래됐거나, 그 모험을 마친 시각(finishedAt)보다 앞선 기록은 버린다.
 */
export function pickDraft(
  candidates: readonly (AdventureDraft | null | undefined)[],
  { now, finishedAt }: { now: number; finishedAt?: string | null },
): AdventureDraft | null {
  const finished = finishedAt ? Date.parse(finishedAt) : NaN;
  let best: AdventureDraft | null = null;
  for (const draft of candidates) {
    if (!draft) continue;
    if (now - draft.savedAt > DRAFT_MAX_AGE_MS) continue;
    if (Number.isFinite(finished) && draft.savedAt <= finished) continue;
    if (!best || draft.savedAt > best.savedAt) best = draft;
  }
  return best;
}

/**
 * 기록에서 다시 열 화면.
 * - 금요일 작품 만드는 중(FRI-09)과 그 뒤 화면은 그림이 있으면 배달(FRI-10)부터, 없으면 확인(FRI-08)부터 연다.
 *   그림 만들기는 비싸서 화면을 다시 연다고 저절로 다시 그리지 않게 한다.
 * - 설계 노트 질문 화면(FRI-02 · 03 · 05 · 06)은 이미 채운 칸을 건너뛰고 처음 비어 있는 칸 질문으로 간다. 다 찼으면 확인(FRI-08)이다.
 */
export function resumeScreen(step: AdventureStep, draft: AdventureDraft): AdventureScreen {
  const screen = draft.screen;
  if (step !== 'CREATE') return screen;
  const hasImage = !!draft.answers.work?.imageUrl;
  const after = ['fri-09', 'fri-10', 'fri-11', 'fri-12', 'fri-13', 'fri-14', 'fri-14-2', 'fri-15'];
  if (after.includes(screen)) return hasImage ? 'fri-10' : 'fri-08';
  if (screen === 'fri-02' || (DESIGN_SCREENS as readonly string[]).includes(screen)) {
    const design = draft.answers.design ?? [];
    const slot = screen === 'fri-02' ? 0 : (DESIGN_SCREENS as readonly string[]).indexOf(screen);
    if (!design[slot]?.trim()) return screen;
    const empty = [0, 1, 2].findIndex((index) => !design[index]?.trim());
    return empty < 0 ? 'fri-08' : DESIGN_SCREENS[empty];
  }
  return screen;
}

/** 독서 화면에서 이어 읽을 장. 그 화면이 맡은 장 범위 밖이면 null(처음부터)이다. */
export function resumeChapter(screen: AdventureScreen, chapter: number | null | undefined): number | null {
  if (!chapter || !isReadingScreen(screen)) return null;
  const [from, to] = READING_CHAPTERS[screen];
  return chapter > from && chapter <= to ? chapter : null;
}

/** 서버에 보내지 않는 값과 너무 긴 대화를 덜어 낸다. */
function trimAnswers(answers: AdventureAnswers): AdventureAnswers {
  const next: AdventureAnswers = { ...answers };
  if (next.turns && next.turns.length > DRAFT_TURNS) next.turns = next.turns.slice(-DRAFT_TURNS);
  return next;
}

function hasAnswers(answers: AdventureAnswers): boolean {
  return Object.values(answers).some((value) => {
    if (value == null || value === false) return false;
    if (typeof value === 'string') return !!value.trim();
    if (Array.isArray(value)) return value.some((item) => (typeof item === 'string' ? !!item.trim() : item != null));
    return true;
  });
}

/* -------------------------------------------------------------- 브라우저 저장소 */

export function readLocalDraft(step: AdventureStep, key: string): AdventureDraft | null {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? parseDraft(step, JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

export function writeLocalDraft(key: string, draft: AdventureDraft | null) {
  try {
    if (draft) window.localStorage.setItem(key, JSON.stringify(draft));
    else window.localStorage.removeItem(key);
  } catch {
    // 저장소가 꽉 찼거나 막혀 있으면 서버 기록만 쓴다.
  }
}
