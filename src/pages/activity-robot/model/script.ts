import { hasKoreanBatchim } from '@/shared/lib';

/**
 * 로봇 만들기 활동의 고정 대본(피그마 「로봇 만들기」 1193:4490).
 * 질문·응답은 백엔드와 음성 인식이 붙기 전이라 시안의 글을 쓴다. 소개의 호칭은 실제 활동 대상에 맞춘다.
 */

export type ActivityId = 'reporter' | 'author' | 'robot';

export type ActivityCardData = { id: ActivityId; title: string; description: string; image: string };

export const ACTIVITIES: ActivityCardData[] = [
  { id: 'reporter', title: '꼬마 기자단', description: '두두를 인터뷰하고\n나만의 신문을 만들어요', image: 'card-reporter.png' },
  { id: 'author', title: '오늘은 내가 동화작가', description: '내 생각으로\n새로운 장면을 만들어요', image: 'card-writer.png' },
  { id: 'robot', title: '나만의 로봇 만들기', description: '두두 같은 로봇 친구를\n상상해서 만들어요', image: 'card-robot.png' },
];

export type RobotQuestion = {
  /** 큐돌이가 묻는 말 */
  ask: string;
  /** 듣는 중 말풍선에 뜨는 아이 예시 답 */
  spoken: string;
  /** 설계도 단계 이름 */
  stepLabel: string;
  /** 답한 뒤 설계도에 적히는 글. 시안에 없으면 null이고 그 단계는 완료 표시로 바뀌지 않는다. */
  doneLabel: string | null;
  noteQuestion: string;
  noteAnswer: string;
};

export const QUESTIONS: RobotQuestion[] = [
  {
    ask: '네 로봇은 어떻게 생겼으면 좋겠어?\n모양이나 색깔 등 자유롭게 생김새를 묘사해줘!',
    spoken: '동그란 머리에\n무지개 바퀴가 달렸으면 좋겠어!',
    stepLabel: '생김새',
    doneLabel: '생김새 · 무지개 바퀴 로봇',
    noteQuestion: '어떻게 생겼으면 좋겠어?',
    noteAnswer: '동그란 머리에 무지개 바퀴',
  },
  {
    ask: '이제 로봇이 할 일을 정해 볼까?\n이 로봇이 어떤 걸 했으면 좋겠어?',
    // 시안에 2·3번 질문의 듣는 중 화면이 없어 설계 노트에 적힌 답을 쓴다.
    spoken: '밤에 불을 켜 주고 옆을 지켜 줘요',
    stepLabel: '하는 일',
    doneLabel: '하는 일 · 밤에 불 켜 주기',
    noteQuestion: '어떤 일을 했으면 좋겠어?',
    noteAnswer: '밤에 불을 켜 주고 옆을 지켜 줘요',
  },
  {
    ask: '밤에 불을 켜 주는 로봇이구나!\n왜 그런 일을 했으면 좋겠어?',
    spoken: '밤에 혼자 자면 조금 무서우니까',
    stepLabel: '이유',
    doneLabel: null,
    noteQuestion: '왜 그런 걸 했으면 해?',
    noteAnswer: '밤에 혼자 자면 조금 무서우니까',
  },
];

export const COPY = {
  pickTitle: '책 읽은 후 활동',
  pickSubtitle: '오늘은 어떤 활동을 해볼까?',
  start: '시작하기',

  introHeading: '큐돌이의 특별 부탁!',
  introText: (childName: string | null, isGroup = false) => {
    const name = childName?.trim();
    const subject = isGroup ? '친구들도' : name ? `${name}${hasKoreanBatchim(name) ? '이' : ''}도` : '너도';
    return `단이의 옆에 있는 로봇 "두두"처럼 ${subject} 나만의 로봇을 만들어보고 싶지 않아?`;
  },
  labTag: '로봇 연구소',

  designing: '설계 중',
  blueprint: '설계도',
  note: '설계 노트',
  help: '도와줘!',
  micHint: '눌러서 말해줘!',
  listening: '응응, 듣고 있어…',
  thoughtLabel: '아름 박사의 생각',
  // 첫 답 뒤 큐돌이의 맞장구와 덧질문
  replyText: '무지개 바퀴라니, 정말 멋지다!\n팔은 몇 개면 좋을까?',
  speakMore: '더 말할래',
  nextQuestion: '다음 질문',

  reviewChipLabel: '질문 3',
  reviewChipText: '왜 그런 걸 했으면 해?',
  noteTitle: '아름 박사의 로봇 설계 노트',
  noteDone: '설계 완료',
  build: '로봇 만들기',

  buildingTitle: '로봇을 만들고 있어!',
  buildingText: '큐돌이가 아름 박사의 설계 노트로 로봇을 만드는 중이야',

  sheetBrand: 'Q-STORY ROBOT LAB',
  sheetIssue: '나만의 로봇 활동지 · 1호',
  sheetTitle: '나만의 로봇 활동지',
  sheetSubtitle: '내 생각으로 설계한 로봇 친구를 소개해요!',
  sheetQuote: '나 대신 좀 자 줘!',
  sheetDesigner: '설계 · 아름 박사',
  sheetNameBand: '로봇 이름',
  sheetNumberBand: '1호 로봇',
  sheetRobotName: '반짝반짝\n무지개 바퀴 로봇',
  sheetCaption: '▲ 아름 박사가 설계한 로봇 (AI가 그린 그림 자리)',
  sheetIntroLabel: '로봇 소개',
  sheetIntroText:
    '동그란 머리에 무지개 바퀴가 달린 로봇이에요. 밤이 되면 방에 살며시 불을 켜 주고, 아름이가 잠들 때까지 옆을 지켜 줘요.',
  sheetJobLabel: '이런 일을 해요',
  sheetJobQuote: '“밤에 불을 켜 주고 옆을 지켜 줘!”',
  sheetReasonLabel: '이 로봇을 만든 이유',
  sheetReasonQuote: '“밤에 혼자 자면 조금 무서우니까!”',
  sheetRead: '활동지 읽어줘',
  sheetDone: '다 만들었어',

  confirmText: '로봇이 완성됐어!\n바꾸고 싶은 곳이 있어?',
  keep: '이대로 좋아!',
  fix: '말로 고칠래',

  certTitle: '로봇공학자 자격증이 나왔어!',
  certName: '로봇공학자 자격증',
  certStamp: '합격',
  certReceive: '자격증 받기',

  doneTitle: '나만의 로봇 완성!',
  doneText: '아름 박사의 로봇 활동지와 자격증이 서재에 저장됐어. 엄마 아빠에게도 보여 줄게!',
  toLibraryCta: '서재로 돌아가기',

  // 일시정지 덮개(시안에 없음, 공통 지침의 두 버튼)
  resume: '이어 하기',
  toLibrary: '서재로',
} as const;

export const BUILD_PROGRESS: Array<{ label: string; done: boolean }> = [
  { label: '설계 노트 정리', done: true },
  { label: '로봇 그리기', done: true },
  { label: '활동지 꾸미기', done: false },
];

export const CERT_FIELDS: Array<{ label: string; value: string }> = [
  { label: '이름', value: '아름 박사' },
  { label: '만든 로봇', value: '무지개 바퀴 로봇' },
  { label: '발급', value: '큐스토리 로봇 연구소' },
];
