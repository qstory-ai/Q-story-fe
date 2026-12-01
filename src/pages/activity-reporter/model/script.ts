/**
 * 꼬마 기자단 화면 글(피그마 「수정안」 꼬마 기자단 섹션 1184:2986).
 * 시안의 고정 문구는 그대로 쓰고, 이야기마다 달라지는 부분(책 제목 · 인물 · 아이 이름)만 함수로 채운다.
 * 그림 경로는 public/kid 아래 상대 경로다.
 */

const DIR = 'activity-reporter/';

export const reporterArt = {
  requestBackdrop: `${DIR}bg-request.png`,
  roomBackdrop: `${DIR}bg-bedroom.png`,
  doneBackdrop: `${DIR}bg-done.png`,
  buddyReporter: `${DIR}qdori-reporter.png`,
  buddyCheer: `${DIR}qdori-cheer.png`,
} as const;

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
export function requestScript(title: string): BuddyCardScript {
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
export const finishScript: BuddyCardScript = {
  eyebrow: '기자의 생각 한마디',
  text: '취재를 마칠까?',
  textSize: 46,
  choices: [
    { label: '그만할래', icon: `${DIR}icon-ok`, tone: 'purple' },
    { label: '계속할래', icon: `${DIR}icon-keep`, tone: 'orange' },
  ],
};

/** 독서 후 13. 아이가 말하기 전에는 생각을 묻고, 들은 뒤에는 받아 적은 말을 보여 주며 넣을지 묻는다. */
export const thoughtScript = {
  eyebrow: '기자의 생각 한마디',
  skip: '그냥 넘어갈래',
  ask: (guest: string) => `${withJosa(guest, '을', '를')} 만나 보니 어떤 생각이 들었어?\n기사에 넣을 한마디를 들려줘!`,
  confirm: '그 생각도 기사에 넣을까?\n고쳐 써도 좋아.',
  listening: '응응, 듣고 있어…',
  transcribing: '받아 적는 중이야…',
  placeholder: '내 생각을 적어 줘',
  keep: { label: '좋아, 넣을래!', icon: `${DIR}icon-ok`, tone: 'purple' },
  redo: { label: '다시 말할래', icon: `${DIR}icon-redo`, tone: 'orange' },
} as const;

/** 독서 후 11(덮개). 예시 질문은 서버가 이 세션의 인터뷰를 보고 AI로 만든다. */
export const hintScript = {
  eyebrow: '큐돌이 편집장의 힌트',
  text: '이렇게 물어봐도 좋아!',
  loading: '힌트를 찾고 있어…',
  retry: '힌트 다시 받기',
} as const;

export type PressCardScript = {
  title: string;
  cardTitle: string;
  fields: Array<{ label: string; value: string }>;
  guide?: string;
  cta: string;
};

/** 독서 후 04/5(발급 전 회색 → 발급 뒤 보라). */
export function passScript(owner: string, title: string): PressCardScript {
  return {
    title: '꼬마 기자증이 나왔어!',
    cardTitle: '꼬마 기자증',
    fields: [
      { label: '이름', value: owner },
      { label: '취재 사건', value: `「${title}」 특별 취재` },
      { label: '발급', value: '큐스토리 신문사' },
    ],
    guide: `이제 꼬마 기자가 되어 「${title}」 속 친구를 만나 볼 거야!`,
    cta: '취재 떠나기',
  };
}

/**
 * 독서 후 18(자격증, 1205:7458). 몇 번째 기사인지와 편집장 한마디는 서버가 activity_work 기록과 AI로 정한 값이다.
 */
export function licenseScript(owner: string, paper: { title: string; articleLabel: string; editorComment: string }): PressCardScript {
  return {
    title: '꼬마 기자 자격증이 나왔어!',
    cardTitle: '꼬마 기자 자격증',
    fields: [
      { label: '이름', value: owner },
      { label: paper.articleLabel, value: paper.title },
      { label: '발급', value: '큐스토리 어린이신문' },
    ],
    guide: paper.editorComment || `${owner}의 ${withJosa(paper.articleLabel, '이', '가')} 자격증에 기록됐어!`,
    cta: '자격증 받기',
  };
}

export const PRESS_BRAND = 'Q-STORY PRESS';
export const STAMP_LABEL = '합격';

/** 독서 후 04. */
export const whoScript = {
  title: '누구를 인터뷰할까?',
  cta: (guest: string) => `${guest} 만나러 가기`,
  description: (title: string) => `「${title}」 속 친구`,
} as const;

export const interviewScript = {
  liveTag: '인터뷰 중',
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

export const noteScript = {
  title: (owner: string) => `${owner}의 취재 노트`,
  countSuffix: '개',
  more: { label: '더 취재할래', icon: `${DIR}icon-more` },
  write: { label: '기사 쓰러 갈래', icon: `${DIR}icon-write` },
} as const;

/** 독서 후 14. */
export const writingScript = {
  title: '기사를 만들고 있어!',
  guide: (owner: string) => `큐돌이 편집장이 ${owner}의 취재 노트를 신문으로 옮기는 중이야`,
  steps: ['취재 노트 정리', '제목 짓기', '신문 꾸미기'],
  failed: '신문을 만들지 못했어. 다시 만들어 볼까?',
  retry: '다시 만들기',
  back: '취재 노트 고치기',
} as const;

/**
 * 독서 후 15 · 신문 전체 1223:1032. 제목 · 본문 · 사진 설명 · 소제목 · 실을 인터뷰는 서버 값을 그대로 쓰고
 * 여기에는 신문 틀의 고정 글만 둔다.
 */
export const paperScript = {
  masthead: '큐스토리 어린이신문',
  subtitle: '궁금한 이야기를 직접 물어보고 발견해요!',
  edition: (title: string) => `《${title}》 특별호`,
  band: '1면 · 특별 취재',
  interviewHead: (owner: string, guest: string) => `${owner} 기자가 ${guest}에게 물어봤어요!`,
  answerLabel: (guest: string) => `A. ${guest}`,
  thoughtLabel: '기자의 생각 한마디',
  thoughtBy: (owner: string) => `${owner} 기자`,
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
export const doneScript = {
  title: '취재 완료!',
  guide: (owner: string, status: string) =>
    status === 'saved' ? `${owner}의 신문이 서재에 저장됐어. 엄마 아빠에게도 보여 줄게!`
      : status === 'error' ? '아직 저장하지 못했어. 위의 다시 저장하기를 눌러 줘.'
        : status === 'saving' ? `${owner}의 신문을 저장하고 있어…`
          : `${owner}의 신문이 완성됐어!`,
  cta: '서재로 돌아가기',
} as const;

export const pauseScript = { resume: '이어서 할래', toLibrary: '서재로 갈래' } as const;
export const loadingScript = { context: '이야기를 펼치고 있어…', retry: '다시 불러오기' } as const;

/** 줄바꿈을 뺀 한 줄 글(지난 질문 말풍선, 취재 노트, 읽기 도구용). */
export const oneLine = (text: string) => text.replace(/\s*\n\s*/g, ' ');

/** 신문 날짜(2026년 11월 29일). */
export const paperDate = (date: Date) => `${date.getFullYear()}년 ${date.getMonth() + 1}월 ${date.getDate()}일`;
