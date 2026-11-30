/**
 * 꼬마 기자단 고정 대본(피그마 「수정안」 꼬마 기자단 섹션 1184:2986의 글 그대로).
 * 백엔드가 붙기 전까지 화면이 이 값만 읽는다. 그림 경로는 public/kid 아래 상대 경로다.
 */

const DIR = 'activity-reporter/';

export const reporterArt = {
  requestBackdrop: `${DIR}bg-request.png`,
  roomBackdrop: `${DIR}bg-bedroom.png`,
  doneBackdrop: `${DIR}bg-done.png`,
  storyScene: `${DIR}story-scene.png`,
  newsPhoto: `${DIR}news-photo.png`,
  buddyReporter: `${DIR}qdori-reporter.png`,
  buddyCheer: `${DIR}qdori-cheer.png`,
} as const;

export type ActivityOption = { key: string; title: string; description: string; image: string };

/** 독서 후 02. 지금은 꼬마 기자단만 고를 수 있다. */
export const pickScript = {
  title: '책 읽은 후 활동',
  subtitle: '오늘은 어떤 활동을 해볼까?',
  cta: '꼬마 기자단 시작하기',
  options: [
    { key: 'reporter', title: '꼬마 기자단', description: '두두를 인터뷰하고\n나만의 신문을 만들어요', image: `${DIR}pick-reporter.png` },
    { key: 'writer', title: '오늘은 내가 동화작가', description: '내 생각으로\n새로운 장면을 만들어요', image: `${DIR}pick-writer.png` },
    { key: 'robot', title: '나만의 로봇 만들기', description: '두두 같은 로봇 친구를\n상상해서 만들어요', image: `${DIR}pick-robot.png` },
  ] as ActivityOption[],
} as const;

export type BuddyCardChoice = { label: string; icon: string; tone: 'purple' | 'orange' };
export type BuddyCardScript = { eyebrow: string; text: string; tag?: string; textSize: number; choices: [BuddyCardChoice, BuddyCardChoice] };

/** 독서 후 03. */
export const requestScript: BuddyCardScript = {
  eyebrow: '큐돌이 편집장의 특별 취재 요청!',
  text: '밤사이 신기한 양말 깃발이\n나타났대! 비밀을 취재해 줄래?',
  tag: '특별 취재',
  textSize: 44,
  choices: [
    { label: '좋아, 취재할래!', icon: `${DIR}icon-yes`, tone: 'purple' },
    { label: '한 번 더 들을래', icon: `${DIR}icon-again`, tone: 'orange' },
  ],
};

/** 독서 후 16(덮개). */
export const finishScript: BuddyCardScript = {
  eyebrow: '기자의 생각 한마디',
  text: '취재를 마칠까?',
  textSize: 46,
  choices: [
    { label: '그만할래', icon: `${DIR}icon-ok`, tone: 'purple' },
    { label: '계속할래', icon: `${DIR}icon-keep`, tone: 'orange' },
  ],
};

/** 독서 후 12. */
export const thoughtScript: BuddyCardScript = {
  eyebrow: '기자의 생각 한마디',
  text: '아까 장갑을 기둥에 끼우자고\n했지? 그 생각도 기사에 넣을까?',
  textSize: 46,
  choices: [
    { label: '좋아, 넣을래!', icon: `${DIR}icon-ok`, tone: 'purple' },
    { label: '다시 말할래', icon: `${DIR}icon-redo`, tone: 'orange' },
  ],
};

/** 독서 후 17(덮개). */
export const hintScript = {
  eyebrow: '큐돌이 편집장의 힌트',
  text: '이렇게 물어봐도 좋아!',
  hints: ['그 양말은 누구 거야?', '만들 때 어떤 마음이었어?'],
} as const;

export type PressCardScript = {
  title: string;
  cardTitle: string;
  fields: Array<{ label: string; value: string }>;
  guide?: string;
  cta: string;
};

/** 독서 후 5(발급 전, 회색) → 04(발급 뒤, 보라). 글은 같고 색과 안내 줄만 다르다. */
export const passScript: PressCardScript = {
  title: '꼬마 기자증이 나왔어!',
  cardTitle: '꼬마 기자증',
  fields: [
    { label: '이름', value: '아름 기자' },
    { label: '취재 사건', value: '밤사이 나타난 양말 깃발' },
    { label: '발급', value: '큐스토리 신문사' },
  ],
  guide: '이제 꼬마 기자가 되어 두두를 만나 볼 거야!',
  cta: '취재 떠나기',
};

/** 독서 후 16(자격증, 1205:7458). */
export const licenseScript: PressCardScript = {
  title: '꼬마 기자 자격증이 나왔어!',
  cardTitle: '꼬마 기자 자격증',
  fields: [
    { label: '이름', value: '아름 기자' },
    { label: '첫 기사', value: '신기한 깃발의 비밀' },
    { label: '발급', value: '큐스토리 어린이신문' },
  ],
  guide: '아름 기자의 첫 기사가 자격증에 기록됐어!',
  cta: '자격증 받기',
};

export const PRESS_BRAND = 'Q-STORY PRESS';
export const STAMP_LABEL = '합격';

/** 독서 후 06. crop은 540×380 그림 칸 안에서 이야기 삽화를 놓는 자리(시안 값). */
export type Interviewee = {
  key: string;
  name: string;
  description: string;
  locked: boolean;
  crop: { width: number; height: number; left: number; top: number };
};

export const whoScript = {
  title: '누구를 인터뷰할까?',
  cta: '두두 만나러 가기',
  lockedTag: '곧 만날 수 있어요',
  people: [
    { key: 'dudu', name: '두두', description: '밤새 깃발을 만든 로봇 친구', locked: false, crop: { width: 1851.777, height: 1047.411, left: -1311.73, top: -327.92 } },
    { key: 'dani', name: '단이', description: '곰돌이를 구하고 싶은 친구', locked: true, crop: { width: 1570.909, height: 888.545, left: -188.18, top: -32.95 } },
  ] as Interviewee[],
} as const;

/**
 * 인터뷰 한 차례. question은 아이 예시 질문(말풍선 줄바꿈 포함), answer는 두두의 답, finding은 취재 노트에 적히는 발견.
 * 셋째 질문은 시안에 취재 노트 글만 있고 두두의 답 대사가 없다. 지어내지 않고 answer를 비워 둔다.
 */
export type InterviewTurn = { question: string; answer: string | null; finding: string; highlightNote: boolean };

export const interviewScript = {
  interviewee: '두두',
  liveTag: '인터뷰 중',
  greeting: '안녕, 꼬마 기자님!\n깃발 이야기라면 뭐든 물어봐!',
  listeningLine: '응응, 듣고 있어…',
  micGuide: '눌러서 질문해줘!',
  questionLabel: '아름 기자의 질문',
  askMore: '더 물어보기',
  askMoreIcon: `${DIR}icon-ask`,
  noteButton: '취재 노트',
  helpTag: '도와줘!',
  /** 인터뷰 화면 칸(476×514) 안에서 이야기 삽화를 놓는 자리. */
  screenCrop: { width: 1542.857, height: 872.679, left: -1072.82, top: -268.18 },
  turns: [
    {
      question: '왜 종이 말고 양말로\n깃발을 만들었어?',
      answer: '종이 깃발은 바람에 자꾸 떨어졌거든.\n양말은 기둥에 쏙 끼울 수 있어서\n안 떨어져!',
      finding: '종이는 자꾸 떨어져서, 기둥에 끼울 수 있는 양말을 골랐다',
      highlightNote: false,
    },
    { question: '그 양말은 누구 거야?', answer: '단이가 제일 아끼는\n노란 양말이야!', finding: '단이가 아끼는 노란 양말이다', highlightNote: true },
    { question: '밤새 만들 때 힘들지 않았어?', answer: null, finding: '졸렸지만 단이가 기뻐할 생각에 신났다', highlightNote: false },
  ] as InterviewTurn[],
} as const;

export const noteScript = {
  title: '아름 기자의 취재 노트',
  countSuffix: '개',
  more: { label: '더 취재할래', icon: `${DIR}icon-more` },
  write: { label: '기사 쓰러 갈래', icon: `${DIR}icon-write` },
} as const;

/** 독서 후 13. */
export const writingScript = {
  title: '기사를 만들고 있어!',
  guide: '큐돌이 편집장이 아름 기자의 취재 노트를 신문으로 옮기는 중이야',
  steps: ['취재 노트 정리', '제목 짓기', '신문 꾸미기'],
} as const;

/** 독서 후 14. */
export const paperScript = {
  edition: '어린이 특별판 · 제1호',
  masthead: '큐스토리 어린이신문',
  storyTitle: '나 대신 좀 자 줘!',
  byline: '아름 기자',
  bandLeft: '특별 취재',
  bandRight: '깃발의 비밀',
  headline: '종이 대신 양말?\n신기한 깃발의 비밀!',
  caption: '▲ 동화 속 양말 깃발과 두두의 모습',
  body: '두두는 깃발을 만들면서 어려움을 겪었다고 이야기했다. 종이 깃발이 바람에 자꾸 떨어졌기 때문이다. 두두는 기둥에 끼울 수 있는 양말을 사용해 문제를 해결했다고 말했다.',
  questionLabel: '꼬마 기자가 직접 물어봤어요!',
  question: '“왜 종이 말고 양말로 깃발을 만들었어?”',
  thoughtLabel: '기자의 생각 한마디',
  thought: '“나는 장갑으로 깃발을 만들어 보고 싶어!”',
  read: '신문 읽어줘',
  done: '취재 완료',
  /** 삽화 칸(600×210) 안에서 그림을 놓는 자리. */
  photoCrop: { width: 1067.455, height: 800.727, left: -354.55, top: -195 },
} as const;

/** 독서 후 15. */
export const doneScript = {
  title: '취재 완료!',
  guide: '아름 기자의 신문이 서재에 저장됐어. 엄마 아빠에게도 보여 줄게!',
  cta: '서재로 돌아가기',
} as const;

/** 줄바꿈을 뺀 한 줄 글(지난 질문 말풍선, 취재 노트, 읽기 도구용). */
export const oneLine = (text: string) => text.replace(/\n/g, ' ');
