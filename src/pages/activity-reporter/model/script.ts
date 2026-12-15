/**
 * 꼬마 기자단 화면 글(피그마 「수정안」 꼬마 기자단 섹션 1184:2986).
 * 시안의 고정 문구는 그대로 쓰고, 이야기마다 달라지는 부분(책 제목 · 인물 · 아이 이름)만 함수로 채운다.
 * 그림 경로는 public/kid 아래 상대 경로다.
 */

import { renderCredential, type CredentialContent, type IssuedCredential } from '@/entities/credential';
import { copyFiller, mergeCopy, type ActivityContent } from '@/entities/story-activity';

const DIR = 'activity-reporter/';

export const reporterArt = {
  requestBackdrop: `${DIR}bg-request.png`,
  /** 인터뷰 · 생각 한마디 바탕(2차 수정안 1333:3102 거실 그림, 시안에서 5 흐림). */
  roomBackdrop: `${DIR}bg-living.png`,
  doneBackdrop: `${DIR}bg-done.png`,
  buddyReporter: `${DIR}qdori-reporter.png`,
  buddyCheer: `${DIR}qdori-cheer.png`,
} as const;

/**
 * 인터뷰 대상 그림. 캐릭터 시트(헨젤과 그레텔 style-01 · 나 대신 자 줘 인물) 정면 상반신을 잘라 둔 것이다.
 * 할머니와 마녀는 같은 사람이라 같은 그림을 쓴다. 표에 없는 인물(나 대신 자 줘의 아빠)은 책 표지를 쓴다.
 */
const GUEST_ART: Record<string, string> = {
  'HG-SPK-FATHER': 'hg-father',
  'HG-SPK-STEPMOTHER': 'hg-stepmother',
  'HG-SPK-HANSEL': 'hg-hansel',
  'HG-SPK-GRETEL': 'hg-gretel',
  'HG-SPK-OLD_WOMAN': 'hg-witch',
  'HG-SPK-WITCH': 'hg-witch',
  'SLEEP-SPK-DANI': 'sleep-dani',
  'SLEEP-SPK-DUDU': 'sleep-dudu',
};

/**
 * 피그마 그림이 있는 인물(2차 수정안 꼬마 기자단 23 · 24). 피그마에서 내보낸 그림을 그대로 쓴다.
 * card는 고르기 카드 그림(540×380), screen은 인터뷰 화면 칸(476×514, 흰 테두리 안쪽)이다.
 * 그림은 디자인 산출물이라 서버에 두지 않고 speakerId로 찾는다.
 * 단이 인터뷰 화면은 시안에 없어 같은 장면 원본에서 얼굴이 가운데 오게 잘랐다.
 * 헨젤·그레텔은 「꼬마 기자단 03 · 헨젤/그레텔 고르기」(12/14 교체) 카드 그림이고, 인터뷰 화면도 같은 원본에서 가운데를 잘랐다.
 * 아버지·마녀는 「02 · 취재 주제 고르기」 카드 그림이고, 인터뷰 화면은 같은 원본에서 인물 쪽을 잘랐다(12/15).
 */
export type GuestPortrait = { card: string; screen: string };

const GUEST_PORTRAIT: Record<string, GuestPortrait> = {
  'SLEEP-SPK-DUDU': { card: `${DIR}guests/sleep-dudu-card.png`, screen: `${DIR}guests/sleep-dudu-screen.png` },
  'SLEEP-SPK-DANI': { card: `${DIR}guests/sleep-dani-card.png`, screen: `${DIR}guests/sleep-dani-screen.png` },
  'HG-SPK-HANSEL': { card: `${DIR}guests/hg-hansel-card.png`, screen: `${DIR}guests/hg-hansel-screen.png` },
  'HG-SPK-GRETEL': { card: `${DIR}guests/hg-gretel-card.png`, screen: `${DIR}guests/hg-gretel-screen.png` },
  'HG-SPK-FATHER': { card: `${DIR}topics/hg-father.png`, screen: `${DIR}guests/hg-father-screen.png` },
  'HG-SPK-WITCH': { card: `${DIR}topics/hg-witch.png`, screen: `${DIR}guests/hg-witch-screen.png` },
};

/**
 * 기획이 정한 취재거리 카드 그림(피그마 02 · 취재 주제 고르기 1896:3045, 464×260). 서버 카드의 key로 찾는다.
 * 서버가 카드 삽화 주소(imageUrl)를 주면 그쪽이 먼저다.
 */
const TOPIC_ART: Record<string, string> = {
  'hg-father': `${DIR}topics/hg-father.png`,
  'hg-witch': `${DIR}topics/hg-witch.png`,
  'hg-siblings': `${DIR}topics/hg-siblings.png`,
};

export function topicArt(key: string | undefined): string | null {
  return key ? TOPIC_ART[key] ?? null : null;
}

/** 피그마 인물 그림. 없으면 null이고 화면은 상반신 그림(guestArt)이나 책 표지를 쓴다. */
export function guestPortrait(speakerId: string): GuestPortrait | null {
  return GUEST_PORTRAIT[speakerId] ?? null;
}

/**
 * 인물 한 줄 소개의 예비 값. 서버(BE 117)가 cast의 intro를 activity-context로 주고, 예전 서버에서만 이 표를 쓴다.
 * 표에도 없으면 「책 제목」 속 친구 같은 기본 소개다.
 */
const GUEST_INTRO: Record<string, string> = {
  'SLEEP-SPK-DUDU': '밤새 깃발을 만든 로봇 친구',
  'SLEEP-SPK-DANI': '곰돌이를 구하고 싶은 친구',
  'HG-SPK-HANSEL': '돌과 빵으로 길을 표시한 오빠',
  'HG-SPK-GRETEL': '두 열쇠로 오빠를 구한 동생',
  'HG-SPK-FATHER': '등불을 들고 남매를 찾아다닌 아버지',
  'HG-SPK-WITCH': '과자집에 살던 마녀',
};

export function guestIntro(person: { id: string; intro?: string | null }, fallback: string): string {
  return person.intro?.trim() || GUEST_INTRO[person.id] || fallback;
}

/** 인물 그림 경로(public/kid 기준). 없으면 null이고 화면은 책 표지로 대신한다. */
export function guestArt(speakerId: string): string | null {
  const name = GUEST_ART[speakerId];
  return name ? `${DIR}guests/${name}.webp` : null;
}

export type BuddyCardChoice = { label: string; icon: string; tone: 'purple' | 'orange' };
export type BuddyCardScript = { eyebrow: string; text: string; tag?: string; textSize: number; choices: [BuddyCardChoice, BuddyCardChoice] };

/** 받침이 있으면 첫째, 없으면 둘째 조사를 붙인다(두두가 · 단이가 · 곰돌이가 · 헨젤이). */
export function withJosa(word: string, batchim: string, plain: string) {
  const last = word.trim().at(-1) ?? '';
  const code = last.charCodeAt(0) - 0xac00;
  if (code < 0 || code > 11171) return `${word}${plain}`;
  return `${word}${code % 28 ? batchim : plain}`;
}

/** 독서 후 03. */
function requestBase(title: string): BuddyCardScript {
  return {
    eyebrow: '큐돌이 편집장의 특별 취재 요청!',
    text: `「${title}」 속 친구들을\n직접 만나 취재해 줄래?`,
    tag: '특별 취재',
    textSize: 44,
    choices: [
      { label: '좋아, 취재할래!', icon: `${DIR}icon-yes`, tone: 'purple' },
      { label: '한 번 더 들을래', icon: `${DIR}icon-again`, tone: 'orange' },
    ],
  };
}

/** 독서 후 10(덮개). */
const finishBase: BuddyCardScript = {
  eyebrow: '기자의 생각 한마디',
  text: '취재를 마칠까?',
  textSize: 46,
  choices: [
    { label: '그만할래', icon: `${DIR}icon-ok`, tone: 'purple' },
    { label: '계속할래', icon: `${DIR}icon-keep`, tone: 'orange' },
  ],
};

/** 독서 후 13. 아이가 말하기 전에는 생각을 묻고, 들은 뒤에는 받아 적은 말을 보여 주며 넣을지 묻는다. */
const thoughtBase = {
  eyebrow: '기자의 생각 한마디',
  skip: '그냥 넘어갈래',
  ask: (guest: string) => `${withJosa(guest, '을', '를')} 만나 보니 어떤 생각이 들었어?\n기사에 넣을 한마디를 들려줘!`,
  confirm: '그 생각도 기사에 넣을까?\n고쳐 써도 좋아.',
  /** 2차 수정안 32. 큐돌이가 되짚은 말 아래에 붙는 물음. */
  recapAsk: '그 생각도 기사에 넣을까?',
  recapping: '네 생각을 정리하고 있어…',
  listening: '응응, 듣고 있어…',
  transcribing: '받아 적는 중이야…',
  placeholder: '내 생각을 적어 줘',
  keep: { label: '좋아, 넣을래!', icon: `${DIR}icon-ok`, tone: 'purple' },
  redo: { label: '다시 말할래', icon: `${DIR}icon-redo`, tone: 'orange' },
  /** 시안에 없는 버튼. 옆 버튼과 같은 흰 버튼에 뜻이 맞는 아이콘을 붙였다. */
  type: { label: '글로 쓰기', icon: `${DIR}icon-write` },
  skipIcon: `${DIR}icon-skip`,
  rewrite: { label: '고쳐 쓰기', icon: `${DIR}icon-write` },
} as const;

/** 독서 후 11(덮개). 예시 질문은 서버가 이 세션의 인터뷰를 보고 AI로 만든다. */
const hintBase = {
  eyebrow: '큐돌이 편집장의 힌트',
  text: '이렇게 물어봐도 좋아!',
  loading: '힌트를 찾고 있어…',
  retry: { label: '힌트 다시 받기', icon: `${DIR}icon-retry` },
} as const;

/** 기자증 · 자격증 화면 글. 서버 템플릿(BE 110)과 같은 모양이고, 아래 함수들은 서버 값이 없을 때 쓰는 기본 문구다. */
export type PressCardScript = CredentialContent;

/**
 * 독서 후 04/5(발급 전 회색 → 발급 뒤 보라). 인터뷰를 마친 뒤에 발급한다.
 * 인물을 직접 만나 취재해 본 아이에게 주는 증표라 취재한 인물 이름을 함께 적는다.
 */
export function passScript(owner: string, title: string, guest: string, child = ''): PressCardScript {
  const kid = child.trim();
  return {
    screenTitle: '꼬마 기자증이 나왔어!',
    cardTitle: '꼬마 기자증',
    brand: PRESS_BRAND,
    theme: 'pass',
    icon: `${DIR}icon-newspaper`,
    stamp: null,
    photo: 'camera',
    fields: [
      { label: '이름', value: owner },
      { label: '취재 사건', value: `「${title}」 ${guest} 인터뷰` },
      { label: '발급', value: '큐스토리 신문사' },
    ],
    // 아이 이름을 알면 불러 준다(QA 12-02). 이름이 없으면 예전 문구 그대로다.
    guide: `${withJosa(guest, '을', '를')} 멋지게 인터뷰했어! 이제 ${kid ? `${withJosa(kid, '이는', '는')} ` : ''}진짜 꼬마 기자야.`,
    cta: '기사 쓰러 가기',
  };
}

/**
 * 기자증. activity-context 템플릿이 있으면 그 글로 채우고, 없으면 기본 문구다.
 * child는 아이의 실제 이름이다(모르면 빈 값). 템플릿의 {child:이는/는}이 비면 그 자리는 빠진다.
 */
export function passCard(template: CredentialContent | null, owner: string, title: string, guest: string, child = ''): PressCardScript {
  return template ? renderCredential(template, { owner, title, guest, child }) : passScript(owner, title, guest, child);
}

/**
 * 기자증 사진 찍기. 처음 찍은 사진으로 바로 발급하고, 바꾸고 싶으면 다시 찍기만 있다.
 * 카메라를 못 쓰면(권한 거부 · 카메라 없음) 사진 없이 발급한다.
 */
export const photoScript = {
  starting: '카메라를 켜고 있어…',
  live: '얼굴이 네모 안에 쏙 들어오게 해 줘!',
  failed: '카메라를 쓸 수 없어서 사진 없이 만들게.',
  shoot: '찰칵! 사진 찍기',
  noPhoto: '사진 없이 받기',
  keepOld: '찍은 사진 그대로 쓰기',
  retake: { label: '다시 찍기', icon: `${DIR}icon-camera` },
  photoLabel: (owner: string) => `${owner} 기자 사진`,
} as const;

/**
 * 독서 후 18(자격증, 1205:7458). 몇 번째 기사인지와 편집장 한마디는 서버가 activity_work 기록과 AI로 정한 값이다.
 */
export function licenseScript(owner: string, paper: { title: string; articleLabel: string; editorComment: string }): PressCardScript {
  return {
    screenTitle: '꼬마 기자 자격증이 나왔어!',
    cardTitle: '꼬마 기자 자격증',
    brand: PRESS_BRAND,
    theme: 'license',
    icon: `${DIR}icon-newspaper-cert`,
    stamp: STAMP_LABEL,
    photo: 'camera',
    fields: [
      { label: '이름', value: owner },
      { label: paper.articleLabel, value: paper.title },
      { label: '발급', value: '큐스토리 어린이신문' },
    ],
    guide: paper.editorComment || `${owner}의 ${withJosa(paper.articleLabel, '이', '가')} 자격증에 기록됐어!`,
    cta: '자격증 받기',
  };
}

/** 자격증. 서버가 신문을 만들며 발급한 카드(work.credential)가 있으면 그대로, 없으면(예전 서버 · 서재 다시 보기) 기본 문구다. */
export function licenseCard(issued: IssuedCredential | undefined, owner: string, paper: { title: string; articleLabel: string; editorComment: string }): PressCardScript {
  return issued?.kind === 'LICENSE' ? issued.rendered : licenseScript(owner, paper);
}

export const PRESS_BRAND = 'Q-STORY PRESS';
export const STAMP_LABEL = '합격';

const interviewBase = {
  liveTag: '인터뷰 중',
  /**
   * 인물의 첫 인사(2차 수정안 24). 물어볼 거리를 먼저 주지 않고, 막히면 도와줘(힌트)에서 예시 질문을 받는다.
   * 시안의 「깃발 이야기라면」은 이야기마다 다른 말이라 기본 문구에서는 뺐다. DB 문구로 바꿀 수 있다.
   */
  greeting: (_guest: string, reporter: string) => `안녕, ${reporter}님!\n궁금한 건 뭐든 물어봐!`,
  /** 고른 취재거리로 여는 첫 인사(QA 12-03). 카드에 기획 문구가 없을 때 쓴다. */
  topicGreeting: (angle: string, reporter: string) => `안녕, ${reporter}님! 「${angle}」 이야기를 물어보러 왔구나.\n궁금한 건 뭐든 물어봐!`,
  listeningLine: '응응, 듣고 있어…',
  waitingLine: '음… 생각하고 있어…',
  transcribingLine: '받아 적는 중이야…',
  send: '질문 보내기',
  resend: '다시 보내기',
  speakAgain: '다시 말하기',
  typeInstead: '글로 쓰기',
  typePlaceholder: '궁금한 걸 적어 줘',
  micGuide: '눌러서 질문해줘!',
  questionLabel: (owner: string) => `${owner}의 질문`,
  askMore: '더 물어보기',
  askMoreIcon: `${DIR}icon-ask`,
  noteButton: '취재 노트',
  helpTag: '도와줘!',
} as const;

const noteBase = {
  title: (owner: string) => `${owner}의 취재 노트`,
  countSuffix: '개',
  more: { label: '더 취재할래', icon: `${DIR}icon-more` },
  write: { label: '기사 쓰러 갈래', icon: `${DIR}icon-write` },
} as const;

/** 독서 후 14. */
const writingBase = {
  title: '기사를 만들고 있어!',
  guide: (owner: string) => `큐돌이 편집장이 ${owner}의 취재 노트를 신문으로 옮기는 중이야`,
  steps: ['취재 노트 정리', '제목 짓기', '신문 꾸미기'],
  failed: '신문을 만들지 못했어. 다시 만들어 볼까?',
  retry: { label: '다시 만들기', icon: `${DIR}icon-retry` },
  back: { label: '취재 노트 고치기', icon: `${DIR}icon-note` },
} as const;

/**
 * 독서 후 15 · 신문 전체 1223:1032. 제목 · 본문 · 사진 설명 · 소제목 · 실을 인터뷰는 서버 값을 그대로 쓰고
 * 여기에는 신문 틀의 고정 글만 둔다.
 */
const paperBase = {
  masthead: '큐스토리 어린이신문',
  subtitle: '궁금한 이야기를 직접 물어보고 발견해요!',
  edition: (title: string) => `《${title}》 특별호`,
  band: '1면 · 특별 취재',
  interviewHead: (owner: string, guest: string) => `${owner} 기자가 ${guest}에게 물어봤어요!`,
  answerLabel: (guest: string) => `A. ${guest}`,
  thoughtLabel: '기자의 생각 한마디',
  /** 2차 수정안 신문 전체(1333:3620)처럼 이름 앞에 줄표를 붙인다. */
  thoughtBy: (owner: string) => `— ${owner} 기자`,
  creditsLabel: '이 신문을 만든 사람들',
  credits: { reporter: '취재 기자', interview: '인터뷰', editor: '편집장', editorName: '큐돌이' },
  footer: '내가 직접 질문하고 완성한 신문',
  footerBrand: 'Q-STORY',
  read: '신문 읽어줘',
  stopReading: '읽기 멈추기',
  next: '자격증 받기',
  toLibrary: '서재로',
} as const;

/** 독서 후 16. 저장 상태에 따라 안내 줄만 바뀐다. */
const doneBase = {
  title: '취재 완료!',
  guide: (owner: string, status: string) =>
    status === 'saved' ? `${owner}의 신문이 서재에 저장됐어. 엄마 아빠에게도 보여 줄게!`
      : status === 'error' ? '아직 저장하지 못했어. 위의 다시 저장하기를 눌러 줘.'
        : status === 'saving' ? `${owner}의 신문을 저장하고 있어…`
          : `${owner}의 신문이 완성됐어!`,
  cta: '서재로 돌아가기',
} as const;

export const pauseScript = {
  resume: { label: '이어서 할래', icon: `${DIR}icon-play` },
  toLibrary: { label: '서재로 갈래', icon: `${DIR}icon-library` },
} as const;
export const loadingScript = {
  context: '이야기를 펼치고 있어…', photo: '기자증 사진을 꺼내고 있어…', retry: { label: '다시 불러오기', icon: `${DIR}icon-retry` },
} as const;

/** 줄바꿈을 뺀 한 줄 글(지난 질문 말풍선, 취재 노트, 읽기 도구용). */
export const oneLine = (text: string) => text.replace(/\s*\n\s*/g, ' ');

/** 신문 날짜(2026년 11월 29일). */
export const paperDate = (date: Date) => `${date.getFullYear()}년 ${date.getMonth() + 1}월 ${date.getDate()}일`;

/**
 * DB 활동 문구(REPORTER)로 바꿀 수 있는 글. 버튼 · 로딩 · 오류 글은 위 기본 묶음에만 둔다.
 * 변수: {title} 책 제목, {guest} 인터뷰한 인물, {reporter} 기자 이름(아이 이름), {buddy} · {hero} 이야기 변수.
 */
export const REPORTER_COPY = {
  requestEyebrow: '큐돌이 편집장의 특별 취재 요청!',
  requestText: '「{title}」 속 친구들을\n직접 만나 취재해 줄래?',
  requestTag: '특별 취재',
  finishEyebrow: '기자의 생각 한마디',
  finishText: '취재를 마칠까?',
  thoughtEyebrow: '기자의 생각 한마디',
  thoughtAsk: '{guest:을/를} 만나 보니 어떤 생각이 들었어?\n기사에 넣을 한마디를 들려줘!',
  thoughtConfirm: '그 생각도 기사에 넣을까?\n고쳐 써도 좋아.',
  thoughtRecapAsk: '그 생각도 기사에 넣을까?',
  hintEyebrow: '큐돌이 편집장의 힌트',
  hintText: '이렇게 물어봐도 좋아!',
  whoTitle: '누구를 인터뷰할까?',
  whoCta: '{guest} 만나러 가기',
  whoDescription: '「{title}」 속 친구',
  /** 취재거리 고르기(2차 수정안 23-2). 인물 고르기와 취재 방향 고르기를 합친 화면이다. */
  topicTitle: '어떤 이야기를 취재할까?',
  topicSubtitle: '궁금한 이야기를 고르면, 그 이야기를 아는 친구를 만나러 가!',
  topicTag: '{guest} 인터뷰',
  topicCta: '{guest} 인터뷰하러 가기',
  greeting: '안녕, {reporter}님!\n궁금한 건 뭐든 물어봐!',
  topicGreeting: '안녕, {reporter}님! 「{angle}」 이야기를 물어보러 왔구나.\n궁금한 건 뭐든 물어봐!',
  questionLabel: '{reporter}의 질문',
  noteTitle: '{reporter}의 취재 노트',
  writingTitle: '기사를 만들고 있어!',
  writingGuide: '큐돌이 편집장이 {reporter}의 취재 노트를 신문으로 옮기는 중이야',
  writingSteps: ['취재 노트 정리', '제목 짓기', '신문 꾸미기'],
  paperMasthead: '큐스토리 어린이신문',
  paperSubtitle: '궁금한 이야기를 직접 물어보고 발견해요!',
  paperEdition: '《{title}》 특별호',
  paperBand: '1면 · 특별 취재',
  paperInterviewHead: '{reporter} 기자가 {guest}에게 물어봤어요!',
  paperThoughtLabel: '기자의 생각 한마디',
  paperFooter: '내가 직접 질문하고 완성한 신문',
  doneTitle: '취재 완료!',
  doneReady: '{reporter}의 신문이 완성됐어!',
  doneSaving: '{reporter}의 신문을 저장하고 있어…',
  doneSaved: '{reporter}의 신문이 서재에 저장됐어. 엄마 아빠에게도 보여 줄게!',
};

/** 기본 묶음에 서버 문구를 얹은 화면 글. 서버 값이 없거나 모양이 다르면 기본 문구 그대로다. */
export function reporterScripts(content: ActivityContent | null | undefined) {
  const m = mergeCopy(REPORTER_COPY, content?.REPORTER);
  const fill = copyFiller(content);
  return {
    requestScript: (title: string): BuddyCardScript => ({
      ...requestBase(title), eyebrow: fill(m.requestEyebrow, { title }), text: fill(m.requestText, { title }), tag: fill(m.requestTag, { title }),
    }),
    finishScript: { ...finishBase, eyebrow: fill(m.finishEyebrow), text: fill(m.finishText) } satisfies BuddyCardScript,
    thoughtScript: {
      ...thoughtBase, eyebrow: fill(m.thoughtEyebrow), confirm: fill(m.thoughtConfirm), recapAsk: fill(m.thoughtRecapAsk),
      ask: (guest: string) => fill(m.thoughtAsk, { guest }),
    },
    hintScript: { ...hintBase, eyebrow: fill(m.hintEyebrow), text: fill(m.hintText) },
    whoScript: {
      title: fill(m.whoTitle),
      cta: (guest: string) => fill(m.whoCta, { guest }),
      description: (title: string) => fill(m.whoDescription, { title }),
    },
    topicScript: {
      title: fill(m.topicTitle),
      subtitle: fill(m.topicSubtitle),
      tag: (guest: string) => fill(m.topicTag, { guest }),
      cta: (guest: string) => fill(m.topicCta, { guest }),
      /** 고르기 전 버튼 글. */
      pick: '취재할 이야기를 골라 줘',
      loading: '책 속에서 취재거리를 찾고 있어…',
      /** 서버에서 카드를 끝내 받지 못했을 때. 기본 카드로 바꾸지 않고 다시 받게 한다(QA 12-15). */
      failed: '취재거리를 아직 못 찾았어. 다시 찾아볼까?',
      retry: { label: '다시 찾아보기', icon: `${DIR}icon-retry` },
      /** 서버가 답했지만 쓸 카드가 없을 때 화면이 인물로 만드는 기본 카드. */
      fallbackTitle: (guest: string) => `${guest}의 이야기`,
    },
    interviewScript: {
      ...interviewBase,
      greeting: (guest: string, reporter: string) => fill(m.greeting, { guest, reporter }),
      topicGreeting: (angle: string, reporter: string) => fill(m.topicGreeting, { angle, reporter }),
      questionLabel: (reporter: string) => fill(m.questionLabel, { reporter }),
    },
    noteScript: { ...noteBase, title: (reporter: string) => fill(m.noteTitle, { reporter }) },
    writingScript: {
      ...writingBase, title: fill(m.writingTitle), steps: m.writingSteps.map((step) => fill(step)),
      guide: (reporter: string) => fill(m.writingGuide, { reporter }),
    },
    paperScript: {
      ...paperBase,
      masthead: fill(m.paperMasthead), subtitle: fill(m.paperSubtitle), band: fill(m.paperBand),
      thoughtLabel: fill(m.paperThoughtLabel), footer: fill(m.paperFooter),
      edition: (title: string) => fill(m.paperEdition, { title }),
      interviewHead: (reporter: string, guest: string) => fill(m.paperInterviewHead, { reporter, guest }),
    },
    doneScript: {
      ...doneBase,
      title: fill(m.doneTitle),
      guide: (reporter: string, status: string) =>
        status === 'error' ? doneBase.guide(reporter, status)
          : fill(status === 'saved' ? m.doneSaved : status === 'saving' ? m.doneSaving : m.doneReady, { reporter }),
    },
  };
}

export type ReporterScripts = ReturnType<typeof reporterScripts>;
export const DEFAULT_REPORTER_SCRIPTS = reporterScripts(null);
export const {
  requestScript, finishScript, thoughtScript, hintScript, whoScript, topicScript, interviewScript, noteScript, writingScript, paperScript, doneScript,
} = DEFAULT_REPORTER_SCRIPTS;
