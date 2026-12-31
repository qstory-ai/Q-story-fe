import type { AdventurePhoto, AdventureStep, AdventureChatTurn } from '@/entities/winter-order';

/**
 * 요일 모험 화면(시안 MON · WED · FRI) 흐름.
 * 화면 하나가 시안 한 장이다. 버튼이 가리키는 다음 화면은 시안의 화살표를 따른다.
 * 마지막 'done'은 완료 화면(MON-17 · WED-13 · FRI-16)이고, 여기 올 때 모험 기록을 서버에 남긴다.
 */

/**
 * 월요일. MON-06(1~3장 읽기) → MON-07(3장 끝 물어보기) → MON-10(4~8장, 처음에 대화 기록 알림) → MON-13(8장 끝 물어보기).
 * mon-14는 9~13장 읽기다. 시안에 따로 그린 장이 없어서 MON-10과 같은 모습으로 읽고 MON-16으로 간다.
 */
export type ReadScreen = 'mon-01' | 'mon-02' | 'mon-05' | 'mon-06' | 'mon-07' | 'mon-10' | 'mon-13' | 'mon-14' | 'mon-16';
export type TalkScreen =
  | 'wed-00'
  | 'wed-01'
  | 'wed-02'
  | 'wed-03'
  | 'wed-04'
  | 'wed-07'
  | 'wed-08'
  | 'wed-09'
  | 'wed-10'
  | 'wed-11'
  | 'wed-12';
export type CreateScreen =
  | 'fri-00'
  | 'fri-01'
  | 'fri-02'
  | 'fri-03'
  | 'fri-05'
  | 'fri-06'
  | 'fri-07'
  | 'fri-08'
  | 'fri-09'
  | 'fri-10'
  | 'fri-11'
  | 'fri-12'
  | 'fri-13'
  | 'fri-14'
  | 'fri-14-2'
  | 'fri-15';
export type AdventureScreen = ReadScreen | TalkScreen | CreateScreen | 'done';

export const FIRST_SCREEN: Record<AdventureStep, AdventureScreen> = {
  READ: 'mon-01',
  TALK: 'wed-00',
  CREATE: 'fri-00',
};

/** 주소의 :step(read · talk · create)을 모험 단계로. 모르는 값이면 null. */
export function parseAdventureStep(value: string | undefined): AdventureStep | null {
  switch ((value ?? '').toLowerCase()) {
    case 'read':
      return 'READ';
    case 'talk':
      return 'TALK';
    case 'create':
      return 'CREATE';
    default:
      return null;
  }
}

/** 주소의 :week. 1~4주차만 받는다. */
export function parseAdventureWeek(value: string | undefined): number | null {
  const week = Number(value);
  return Number.isInteger(week) && week >= 1 && week <= 4 ? week : null;
}

const SCREENS: Record<AdventureStep, readonly AdventureScreen[]> = {
  READ: ['mon-01', 'mon-02', 'mon-05', 'mon-06', 'mon-07', 'mon-10', 'mon-13', 'mon-14', 'mon-16', 'done'],
  TALK: ['wed-00', 'wed-01', 'wed-02', 'wed-03', 'wed-04', 'wed-07', 'wed-08', 'wed-09', 'wed-10', 'wed-11', 'wed-12', 'done'],
  CREATE: [
    'fri-00',
    'fri-01',
    'fri-02',
    'fri-03',
    'fri-05',
    'fri-06',
    'fri-07',
    'fri-08',
    'fri-09',
    'fri-10',
    'fri-11',
    'fri-12',
    'fri-13',
    'fri-14',
    'fri-14-2',
    'fri-15',
    'done',
  ],
};

/** 이 단계에 속한 화면인지. QA가 ?screen=으로 가운데 화면을 바로 열 때 쓴다. */
export function isScreenOf(step: AdventureStep, screen: string | null | undefined): screen is AdventureScreen {
  return !!screen && SCREENS[step].includes(screen as AdventureScreen);
}

/**
 * 버튼마다 가는 곳. 시안의 화살표를 옮겨 적었다.
 * - 수요일 사진첩(WED-07)은 말하기 → WED-08, 도와줘 → WED-10이고 WED-10의 사진 더 보기는 WED-07로 돌아간다.
 * - 금요일 FRI-02는 수요일에 나눈 이야기가 있을 때만 보인다. 없으면 FRI-01 다음이 바로 FRI-03이다.
 * - 금요일 설계 노트는 FRI-03(①) · FRI-05(②) · FRI-06(③)에서 한 칸씩 채운다. 한 화면이 시안의 묻기 · 듣는 중(FRI-04) · 맞장구 모습을 차례로 보인다.
 *   FRI-02 좋아, 이걸로!는 ① 칸을 채우고 FRI-05로 간다. FRI-07 도와줘는 비어 있던 칸을 채우고 그 칸 다음으로 간다.
 */
export type AdventureAction =
  | 'next'
  | 'help'
  | 'talk'
  | 'photos'
  | 'more'
  | 'other'
  | 'edit'
  | 'back';

/** 설계 노트 칸마다 묻는 화면. */
export const DESIGN_SCREENS = ['fri-03', 'fri-05', 'fri-06'] as const;

export function nextScreen(
  screen: AdventureScreen,
  action: AdventureAction = 'next',
  context: { hasTalkMemory?: boolean; helpSlot?: number; hasSummer?: boolean } = {},
): AdventureScreen {
  switch (screen) {
    case 'mon-01':
      return 'mon-02';
    case 'mon-02':
      return 'mon-05';
    case 'mon-05':
      return 'mon-06';
    case 'mon-06':
      return 'mon-07';
    case 'mon-07':
      return 'mon-10';
    case 'mon-10':
      return 'mon-13';
    case 'mon-13':
      return 'mon-14';
    case 'mon-14':
      return 'mon-16';
    case 'mon-16':
      return 'done';

    case 'wed-00':
      return 'wed-01';
    case 'wed-01':
      return 'wed-02';
    case 'wed-02':
      return 'wed-03';
    case 'wed-03':
      return 'wed-04';
    case 'wed-04':
      return action === 'help' ? 'wed-10' : 'wed-07';
    case 'wed-07':
      if (action === 'help') return 'wed-10';
      return action === 'talk' ? 'wed-08' : 'wed-11';
    case 'wed-08':
      if (action === 'help') return 'wed-10';
      return action === 'more' ? 'wed-07' : 'wed-09';
    case 'wed-09':
      if (action === 'help') return 'wed-10';
      return action === 'more' ? 'wed-07' : 'wed-11';
    case 'wed-10':
      // WED-04에서 도와줘로 와서 아직 여름 이야기를 안 했으면, 나도 말할래는 그 질문으로 돌아간다.
      if (action === 'talk') return context.hasSummer === false ? 'wed-04' : 'wed-08';
      return 'wed-07';
    case 'wed-11':
      return 'wed-12';
    case 'wed-12':
      return 'done';

    case 'fri-00':
      return 'fri-01';
    case 'fri-01':
      return context.hasTalkMemory ? 'fri-02' : 'fri-03';
    case 'fri-02':
      return action === 'other' ? 'fri-03' : 'fri-05';
    case 'fri-03':
      return action === 'help' ? 'fri-07' : 'fri-05';
    case 'fri-05':
      return action === 'help' ? 'fri-07' : 'fri-06';
    case 'fri-06':
      return action === 'help' ? 'fri-07' : 'fri-08';
    case 'fri-07': {
      const slot = Math.min(2, Math.max(0, context.helpSlot ?? 0));
      if (action === 'talk') return DESIGN_SCREENS[slot];
      return slot === 2 ? 'fri-08' : DESIGN_SCREENS[slot + 1];
    }
    case 'fri-08':
      return action === 'edit' ? 'fri-03' : 'fri-09';
    case 'fri-09':
      return 'fri-10';
    case 'fri-10':
      return 'fri-11';
    case 'fri-11':
      return 'fri-12';
    case 'fri-12':
      return 'fri-13';
    case 'fri-13':
      return 'fri-14';
    case 'fri-14':
      return 'fri-14-2';
    case 'fri-14-2':
      return 'fri-15';
    case 'fri-15':
      return 'done';

    case 'done':
      return 'done';
  }
}

/**
 * 저절로 넘어가는 화면(FRI-10 트럭 · FRI-11 문 열림 · FRI-12 작품 속 이야기)과 머무는 시간(ms).
 * FRI-09 만드는 중은 그림이 다 그려지거나 기다림이 끝나야 넘어가서 여기 없다(AdventureStepPage).
 */
export const AUTO_ADVANCE_MS: Partial<Record<AdventureScreen, number>> = {
  'fri-10': 2600,
  'fri-11': 2600,
  'fri-12': 3200,
};

/* -------------------------------------------------------------- 아이 대답 */

/** 금요일 설계 노트의 세 질문(FRI-03 ①, FRI-05 ②, FRI-06 ③). */
export const DESIGN_QUESTIONS = ['무엇을 하고 놀까?', '어떻게 놀 수 있을까?', '어떤 재미가 있을까?'] as const;

/** 큐돌이가 칸마다 처음 묻는 말. ②③은 앞 칸 대답에 맞춘 질문(nextQuestion)이 오면 그걸 쓴다. */
export const DESIGN_PROMPTS = [
  '동글이에게 여름에 제일\n재미있는 걸 하나 선물한다면?',
  '동글이가 녹지 않고\n어떻게 놀 수 있을까?',
  '거기서 동글이한테\n어떤 재미있는 일이 생길까?',
] as const;

/** 동글이 사진첩 사진(WED-07). 키는 서버 대화의 photo와 같다. */
export const ALBUM_PHOTOS: { key: AdventurePhoto; caption: string }[] = [
  { key: 'birthday', caption: '여름이 생일날' },
  { key: 'icecream', caption: '아이스크림 가게' },
  { key: 'bingsu', caption: '빙수 가게' },
  { key: 'skate', caption: '스케이트장' },
  { key: 'vacation', caption: '여름휴가' },
];

export function photoCaption(key: AdventurePhoto | undefined): string {
  return ALBUM_PHOTOS.find((photo) => photo.key === key)?.caption ?? '여름이 생일날';
}

/** 금요일 작품. 큐돌이 정리 글(FRI-08)과 그림 · 동글이 이야기(FRI-09 뒤). */
export type AdventureWork = {
  title?: string;
  summary?: string | null;
  story?: string | null;
  reaction?: string | null;
  aftertale?: string | null;
  imageUrl?: string | null;
};

export type AdventureAnswers = {
  /** 월요일 표지 질문 대답(MON-02). */
  cover?: string;
  /** 수요일 동글이에게 알려 준 여름(WED-04). */
  summer?: string;
  /** 수요일에 동글이에게 물어본 말(WED-08). */
  question?: string;
  /** 금요일 설계 노트 세 칸(FRI-03 · 05 · 06). */
  design?: string[];
  /** 수요일에 아이가 동글이를 위해 스스로 낸 방법. 금요일 리포트에 쓴다. */
  idea?: string;
  /** 수요일에 고른 사진첩 사진. */
  photo?: AdventurePhoto;
  /** 금요일 FRI-07에서 그림 카드로 고른 칸. */
  picked?: string[];
  /** 그날 오간 말. 리포트가 아이 말을 그대로 옮길 때 쓴다. */
  turns?: AdventureChatTurn[];
  /** 금요일 작품. */
  work?: AdventureWork;
};

/** 설계 노트 칸. 빈 칸은 빈 글자다. */
export function designNote(answers: AdventureAnswers): string[] {
  return DESIGN_QUESTIONS.map((_, index) => answers.design?.[index]?.trim() ?? '');
}

/** 설계 노트에서 몇 칸이 아이 대답으로 찼는지(FRI 여름 설계도 패널의 체크). */
export function designFilled(answers: AdventureAnswers): number {
  return (answers.design ?? []).filter((value) => value?.trim()).length;
}

/** 금요일 작품 이름. 큐돌이가 지은 이름이 있으면 그걸, 없으면 "수영장"이 "동글이의 수영장"이 된다. */
export function workTitle(answers: AdventureAnswers): string {
  const named = answers.work?.title?.trim();
  if (named) return named;
  const first = answers.design?.[0]?.trim();
  return first ? `동글이의 ${first}` : '동글이의 여름';
}

/** 서버에 남길 모험 기록. 빈 칸은 빼고 보낸다. */
export function adventurePayload(step: AdventureStep, answers: AdventureAnswers): Record<string, unknown> {
  const pick = (value: string | undefined) => (value?.trim() ? value.trim() : undefined);
  const turns = answers.turns?.length ? answers.turns.slice(-40) : undefined;
  if (step === 'READ') return compact({ cover: pick(answers.cover), turns });
  if (step === 'TALK') {
    return compact({ summer: pick(answers.summer), question: pick(answers.question), idea: pick(answers.idea), photo: answers.photo, turns });
  }
  const design = (answers.design ?? []).map((value) => value?.trim() ?? '');
  const work = answers.work ?? {};
  return compact({
    design: design.some(Boolean) ? design : undefined,
    title: workTitle(answers),
    summary: pick(work.summary ?? undefined),
    story: pick(work.story ?? undefined),
    reaction: pick(work.reaction ?? undefined),
    aftertale: pick(work.aftertale ?? undefined),
    imageUrl: pick(work.imageUrl ?? undefined),
    picked: answers.picked?.length ? answers.picked : undefined,
    turns,
  });
}

function compact(input: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(Object.entries(input).filter(([, value]) => value !== undefined));
}

/** 수요일 기록에서 금요일 큐돌이가 떠올릴 것. */
export function talkRecord(payload: Record<string, unknown> | null | undefined): { summer?: string; question?: string; idea?: string } {
  const text = (key: string) => {
    const value = payload?.[key];
    return typeof value === 'string' && value.trim() ? value.trim() : undefined;
  };
  return compact({ summer: text('summer'), question: text('question'), idea: text('idea') }) as { summer?: string; question?: string; idea?: string };
}

/** 수요일 기록에서 금요일 FRI-02에 보여 줄 이야기. 없으면 null이고 FRI-03부터 시작한다. */
export function talkMemory(payload: Record<string, unknown> | null | undefined): string | null {
  const summer = payload?.summer;
  return typeof summer === 'string' && summer.trim() ? summer.trim() : null;
}

/* -------------------------------------------------------------- 완료 화면 */

export const DONE_COPY: Record<AdventureStep, { title: string; subtitle: string }> = {
  READ: { title: '월요일 모험 완료!', subtitle: '그림책을 끝까지 읽고 내 이야기도 들려줬어. 정말 멋져!' },
  TALK: { title: '수요일 모험 완료!', subtitle: '동글이한테 내 여름을 알려 줬어. 네 이야기는 금요일에 꼭 쓸게!' },
  CREATE: { title: '첫 번째 모험 완료!', subtitle: '동글이에게 여름을 배달해 준 모험대원' },
};

/** 월요일 책을 동화 플레이어에서 읽으러 간 동안 표시(이야기를 못 불러왔을 때만). 돌아오면 MON-16부터 잇는다. */
export function readingMarkKey(week: number, childId: string | null): string {
  return `qstory.adventure.reading.${week}.${childId ?? 'me'}`;
}
