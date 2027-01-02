import type { AdventurePhoto, AdventureStep, AdventureChatTurn } from '@/entities/winter-order';

/**
 * 요일 모험 화면(시안 MON · WED · FRI) 흐름.
 * 화면 하나가 시안 한 장이다. 버튼이 가리키는 다음 화면은 시안의 화살표를 따른다.
 * 마지막 'done'은 완료 화면(MON-17 · WED-13 · FRI-16)이고, 여기 올 때 모험 기록을 서버에 남긴다.
 */

/**
 * 월요일. MON-01 간판 → MON-01A · 01B 큐돌이 첫인사 두 장(2027-01 추가) → MON-02 표지.
 * MON-06(1~3장 읽기) → MON-07(3장 끝 물어보기) → MON-10(4~8장, 처음에 대화 기록 알림) → MON-13(8장 끝 물어보기).
 * mon-14는 9~13장 읽기다. 시안에 따로 그린 장이 없어서 MON-10과 같은 모습으로 읽고 MON-16으로 간다.
 */
export type ReadScreen = 'mon-01' | 'mon-01a' | 'mon-01b' | 'mon-02' | 'mon-05' | 'mon-06' | 'mon-07' | 'mon-10' | 'mon-13' | 'mon-14' | 'mon-16';
export type TalkScreen =
  | 'wed-00'
  | 'wed-01'
  | 'wed-02'
  | 'wed-03'
  | 'wed-04'
  | 'wed-07'
  | 'wed-08'
  | 'wed-10'
  | 'wed-11'
  | 'wed-12';
export type CreateScreen =
  | 'fri-00'
  | 'fri-01'
  | 'fri-01a'
  | 'fri-02'
  | 'fri-02b'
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
  READ: ['mon-01', 'mon-01a', 'mon-01b', 'mon-02', 'mon-05', 'mon-06', 'mon-07', 'mon-10', 'mon-13', 'mon-14', 'mon-16', 'done'],
  TALK: ['wed-00', 'wed-01', 'wed-02', 'wed-03', 'wed-04', 'wed-07', 'wed-08', 'wed-10', 'wed-11', 'wed-12', 'done'],
  CREATE: [
    'fri-00',
    'fri-01',
    'fri-01a',
    'fri-02',
    'fri-02b',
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
 * - 수요일 사진첩(WED-07)에서 사진을 누르면 WED-08(여름휴가는 WED-09 두 컷), 도와줘 → WED-10, 동글이의 부탁 듣기 → WED-11이다.
 *   WED-08 · 09의 사진 더 볼래(more)는 사진첩으로 돌아가고, 보던 사진과 대화는 그대로 둔다.
 * - 금요일 FRI-01 환영 → FRI-01A 동글이의 주문서. 그다음 수요일에 나눈 이야기가 있으면 FRI-02, 없으면 FRI-02B(동글이의 부탁)다.
 *   FRI-02B 내가 말할래는 FRI-03, 같이 생각해 줘는 FRI-07로 간다.
 * - FRI-08 고칠래(FRI-08A)는 아이가 고른 칸 하나만 비우고 그 칸 질문으로 간다. 나머지 칸은 그대로 두고, 다 채우면 FRI-08로 돌아온다.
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
  context: { hasTalkMemory?: boolean; helpSlot?: number; hasSummer?: boolean; hasPhoto?: boolean; designFull?: boolean; editSlot?: number } = {},
): AdventureScreen {
  switch (screen) {
    case 'mon-01':
      return 'mon-01a';
    case 'mon-01a':
      return 'mon-01b';
    case 'mon-01b':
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
      // 사진 고르기(시안 WED-05A). 어떤 사진을 골라도 크게 보는 화면(WED-06)으로 간다.
      if (action === 'help') return 'wed-10';
      return 'wed-08';
    case 'wed-08':
      // 크게 보는 화면(시안 WED-06 ~ 09). 다른 사진은 위쪽 탭에서 바로 바꾼다. 부탁 듣기 → 부탁.
      return action === 'help' ? 'wed-10' : 'wed-11';
    case 'wed-10':
      // WED-04에서 도와줘로 와서 아직 여름 이야기를 안 했으면, 나도 말할래는 그 질문으로 돌아간다.
      if (action === 'talk') return context.hasSummer === false ? 'wed-04' : context.hasPhoto === false ? 'wed-07' : 'wed-08';
      // 사진 더 보기는 본 사진이 있으면 크게 보는 화면으로, 없으면 고르기로 간다.
      return context.hasPhoto ? 'wed-08' : 'wed-07';
    case 'wed-11':
      return 'wed-12';
    case 'wed-12':
      return 'done';

    case 'fri-00':
      return 'fri-01';
    case 'fri-01':
      return 'fri-01a';
    case 'fri-01a':
      return context.hasTalkMemory ? 'fri-02' : 'fri-02b';
    case 'fri-02':
      return action === 'other' ? 'fri-03' : 'fri-05';
    case 'fri-02b':
      return action === 'help' ? 'fri-07' : 'fri-03';
    case 'fri-03':
      // 세 칸을 한 번에 다 말했으면 남은 질문을 건너뛰고 바로 확인(FRI-08)으로 간다.
      if (action === 'help') return 'fri-07';
      return context.designFull ? 'fri-08' : 'fri-05';
    case 'fri-05':
      if (action === 'help') return 'fri-07';
      return context.designFull ? 'fri-08' : 'fri-06';
    case 'fri-06':
      return action === 'help' ? 'fri-07' : 'fri-08';
    case 'fri-07': {
      const slot = Math.min(2, Math.max(0, context.helpSlot ?? 0));
      if (action === 'talk') return DESIGN_SCREENS[slot];
      // 고치던 칸을 그림 카드로 채웠으면 남은 칸은 이미 차 있으니 바로 설계 노트로 돌아간다.
      if (context.editSlot != null) return 'fri-08';
      return slot === 2 ? 'fri-08' : DESIGN_SCREENS[slot + 1];
    }
    case 'fri-08':
      if (action === 'edit') return DESIGN_SCREENS[Math.min(2, Math.max(0, context.editSlot ?? 0))];
      return 'fri-09';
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
      // 이번 모험 마치기는 완료 화면으로 간다. 모험록은 완료 화면에서 따로 연다(FRI-15는 QA 주소로만 남는다).
      return 'done';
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

/** 동글이 사진첩 사진(WED-07). 키는 서버 대화의 photo와 같다. 기획서 4-3에 따라 네 장이다. */
export const ALBUM_PHOTOS: { key: Exclude<AdventurePhoto, 'birthday'>; caption: string }[] = [
  { key: 'icecream', caption: '아이스크림 가게' },
  { key: 'bingsu', caption: '빙수 가게' },
  { key: 'skate', caption: '스케이트장' },
  { key: 'vacation', caption: '여름휴가' },
];

export function photoCaption(key: AdventurePhoto | undefined): string {
  return ALBUM_PHOTOS.find((photo) => photo.key === key)?.caption ?? '아이스크림 가게';
}

/** 사진첩을 처음 열면 큰 사진 자리에 미리 보이는 사진. 아이가 누른 것이 아니라서 선택으로 치지 않는다. */
export const PREVIEW_PHOTO: AdventurePhoto = 'icecream';

/** 사진을 처음 눌렀을 때 동글이가 들려주는 이야기(기획서 4-3). */
export const PHOTO_EPISODES: Record<Exclude<AdventurePhoto, 'birthday'>, string> = {
  icecream: '어떤 손님이 ‘눈사람 하나 주세요!’ 하는 거야.\n나를 데려가겠다는 줄 알았지 뭐야!',
  bingsu: '숟가락이 내 쪽으로 오는 거야!\n‘저는 빙수가 아니라 직원인데요!’ 하고 소리쳤지.',
  skate: '얼음을 쓸다가 꼬마 눈사람을 만들었어.\n친구들이 우르르 모여서 눈 오리도 만들고,\n한여름에 눈이 폴폴 내렸다니까!',
  vacation: '이 얘긴 처음 들려주네. 나도 바다에 갔거든!\n튜브까지 챙겼는데, 트럭 문을 열자마자…',
};

/** 이미 들은 사진으로 돌아왔을 때. 처음부터 다시 말하지 않고 이어서 말한다. */
export const PHOTO_RETURNS: Record<Exclude<AdventurePhoto, 'birthday'>, string> = {
  icecream: '아까 ‘눈사람 하나 주세요!’ 했던 손님 기억나?\n궁금한 게 있으면 더 물어봐!',
  bingsu: '아까 나한테 숟가락을 들이댔던 손님 기억나?\n궁금한 게 있으면 더 물어봐!',
  skate: '아까 같이 만든 눈 오리 기억나?\n궁금한 게 있으면 더 물어봐!',
  vacation: '내 코가 먼저 휴가 갈 뻔한 그날 말이야.\n궁금한 게 있으면 더 물어봐!',
};

/** 사진의 첫 이야기. 이미 들었으면 이어 말하기. */
export function photoLine(photo: AdventurePhoto, told: readonly AdventurePhoto[] = []): string {
  const key = photo === 'birthday' ? PREVIEW_PHOTO : photo;
  const table = told.includes(key) ? PHOTO_RETURNS : PHOTO_EPISODES;
  return table[key as Exclude<AdventurePhoto, 'birthday'>];
}

/** 사진첩에서 사진을 누른 기록을 더한다. 누른 순서를 지키고 같은 사진은 한 번만 남긴다. */
export function withTapped(answers: AdventureAnswers, photo: AdventurePhoto): Partial<AdventureAnswers> {
  const tapped = answers.tapped ?? [];
  return { photo, tapped: tapped.includes(photo) ? tapped : [...tapped, photo] };
}

/** 같이 본 이야기에 더한다. 아이가 누르지 않고 동글이가 먼저 들려준 것도 여기 남는다. */
export function withTold(answers: AdventureAnswers, photo: AdventurePhoto): Partial<AdventureAnswers> {
  const told = answers.told ?? [];
  return { told: told.includes(photo) ? told : [...told, photo] };
}

/** 동글이의 부탁 듣기를 열 수 있는지. 이야기를 하나라도 함께 봤으면 된다(네 장을 다 볼 필요는 없다). */
export function canHearRequest(answers: AdventureAnswers): boolean {
  return (answers.told?.length ?? 0) > 0 || (answers.vacationCuts ?? 0) > 0;
}

/** 부탁 앞에 동글이가 하는 말. 본 사진에 따라 달라진다(기획서 4-5). */
export function requestLead(answers: AdventureAnswers): string {
  const cuts = answers.vacationCuts ?? 0;
  if (cuts >= 2) return '튜브까지 챙겨 갔는데 내 코가 먼저 미끄러졌잖아!';
  if (cuts === 1) return '트럭 문을 여니까 햇볕에 내 코가 주르륵 미끄러졌어.\n그래서 물에도 못 들어갔지.';
  return '일하다가도 재미있는 일이 많았어.\n그런데 햇볕 아래에선 내가 녹을까 봐\n오래 놀 수가 없었어.';
}

export const REQUEST_WISH = '나도 이번에는 일하러 가는 거 말고\n진짜 여름휴가를 가 보고 싶어!';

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
  /** 수요일 사진첩에서 마지막으로 크게 본 사진. 미리 보기 사진도 여기 들어갈 수 있다. */
  photo?: AdventurePhoto;
  /** 아이가 직접 누른 사진(누른 순서). 미리 보기는 들어가지 않는다. */
  tapped?: AdventurePhoto[];
  /** 동글이가 이야기를 들려준 사진. 아이가 말없이 기다려서 동글이가 먼저 들려준 것도 들어간다. */
  told?: AdventurePhoto[];
  /** 여름휴가 컷을 몇 장까지 봤는지(0 · 1 · 2). 두 컷은 선택 하나로 센다. */
  vacationCuts?: number;
  /** 동글이가 "내 부탁 들어 줄래?" 하고 이미 물었는지. 같은 질문을 되풀이하지 않으려고 둔다. 서버에 보내지 않는다. */
  offered?: boolean;
  /** 주문서를 받았는지(WED-12). */
  orderForm?: boolean;
  /** 금요일 작품이 동글이에게 배달됐는지(FRI-10 도착). */
  delivered?: boolean;
  /** FRI-08A에서 고치려고 고른 칸. 그 칸을 다 채우고 FRI-08로 돌아오면 지운다. 서버에 보내지 않는다. */
  editing?: number;
  /** FRI-08A에서 고친 칸(바꿨어! 표시). 서버에 보내지 않는다. */
  edited?: number[];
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
    return compact({
      summer: pick(answers.summer),
      question: pick(answers.question),
      idea: pick(answers.idea),
      photo: answers.photo,
      tapped: answers.tapped?.length ? answers.tapped : undefined,
      told: answers.told?.length ? answers.told : undefined,
      vacationCuts: answers.vacationCuts || undefined,
      orderForm: answers.orderForm || undefined,
      turns,
    });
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
    delivered: answers.delivered || undefined,
    turns,
  });
}

function compact(input: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(Object.entries(input).filter(([, value]) => value !== undefined));
}

export type TalkRecord = { summer?: string; question?: string; idea?: string; photo?: AdventurePhoto; tapped?: AdventurePhoto[]; told?: AdventurePhoto[]; hasRecord?: boolean };

const PHOTO_KEYS: readonly AdventurePhoto[] = ['icecream', 'bingsu', 'skate', 'vacation'];

/** 수요일 기록에서 금요일 큐돌이가 떠올릴 것. */
export function talkRecord(payload: Record<string, unknown> | null | undefined): TalkRecord {
  const text = (key: string) => {
    const value = payload?.[key];
    return typeof value === 'string' && value.trim() ? value.trim() : undefined;
  };
  const photos = (key: string) => {
    const value = payload?.[key];
    const list = Array.isArray(value) ? value.filter((item): item is AdventurePhoto => PHOTO_KEYS.includes(item as AdventurePhoto)) : [];
    return list.length ? list : undefined;
  };
  const photo = PHOTO_KEYS.includes(payload?.photo as AdventurePhoto) ? (payload?.photo as AdventurePhoto) : undefined;
  return compact({
    summer: text('summer'),
    question: text('question'),
    idea: text('idea'),
    photo,
    tapped: photos('tapped'),
    told: photos('told'),
    hasRecord: payload ? true : undefined,
  }) as TalkRecord;
}

/**
 * 금요일 큐돌이가 수요일 사진첩을 떠올리는 첫마디(기획서 5-2).
 * "골랐었지?"는 아이가 직접 누른 사진에만 쓴다. 미리 보기로만 본 아이스크림 가게는 "들려줬지?"로 말한다.
 */
export function recallLine(talk: TalkRecord): string | null {
  const tapped = talk.tapped ?? [];
  if (tapped.length) {
    const photo = talk.photo && tapped.includes(talk.photo) ? talk.photo : tapped[tapped.length - 1];
    return `${photoCaption(photo)} 사진을 골랐었지?`;
  }
  const told = talk.told ?? [];
  if (told.length) return `동글이가 ${photoCaption(told[0])} 이야기를 들려줬지?`;
  return null;
}

/** 수요일 기록이 아예 없을 때 금요일 첫 칸 질문. FRI-02B 카드 문구와 같다. */
export const NO_TALK_PROMPT = '동글이가 여름을 배달해 달라고\n부탁했어. 어떤 선물을\n만들어 주면 좋을까?';

/** 수요일 기록에서 금요일 FRI-02에 보여 줄 이야기. 없으면 null이고 FRI-03부터 시작한다. */
export function talkMemory(payload: Record<string, unknown> | null | undefined): string | null {
  const summer = payload?.summer;
  return typeof summer === 'string' && summer.trim() ? summer.trim() : null;
}

/* -------------------------------------------------------------- 완료 화면 */

export const DONE_COPY: Record<AdventureStep, { title: string; subtitle: string }> = {
  READ: { title: '첫 번째 모험 완료!', subtitle: '그림책을 끝까지 읽고 내 이야기도 들려줬어. 정말 멋져!' },
  TALK: { title: '두 번째 모험 완료!', subtitle: '동글이한테 내 여름을 알려 줬어. 네 이야기는 다음 모험에서 꼭 쓸게!' },
  CREATE: { title: '세 번째 모험 완료!', subtitle: '동글이에게 특별한 여름을 선물했어!' },
};

/** 월요일 책을 동화 플레이어에서 읽으러 간 동안 표시(이야기를 못 불러왔을 때만). 돌아오면 MON-16부터 잇는다. */
export function readingMarkKey(week: number, childId: string | null): string {
  return `qstory.adventure.reading.${week}.${childId ?? 'me'}`;
}
