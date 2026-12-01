import type { CredentialContent, IssuedCredential } from '@/entities/credential';

import { hasKoreanBatchim } from '@/shared/lib';

/** 로봇 만들기의 안내 문구. 답과 응답은 실제 대화로 채운다. */

export type ActivityId = 'reporter' | 'author' | 'robot';

export type ActivityCardData = { id: ActivityId; title: string; description: string; image: string };

export const ACTIVITIES: ActivityCardData[] = [
  { id: 'reporter', title: '꼬마 기자단', description: '두두를 인터뷰하고\n나만의 신문을 만들어요', image: 'card-reporter.png' },
  { id: 'author', title: '오늘은 내가 동화작가', description: '내 생각으로\n새로운 장면을 만들어요', image: 'card-writer.png' },
  { id: 'robot', title: '나만의 로봇 만들기', description: '두두 같은 로봇 친구를\n상상해서 만들어요', image: 'card-robot.png' },
];

export const QUESTIONS = [
  { topic: 'APPEARANCE', ask: '네 로봇은 어떻게 생겼으면 좋겠어?\n모양이나 색깔을 자유롭게 이야기해 줘!', stepLabel: '생김새', noteQuestion: '어떻게 생겼으면 좋겠어?' },
  { topic: 'JOB', ask: '이제 로봇이 할 일을 정해 볼까?\n이 로봇이 어떤 일을 했으면 좋겠어?', stepLabel: '하는 일', noteQuestion: '어떤 일을 했으면 좋겠어?' },
  { topic: 'REASON', ask: '왜 로봇이 그런 일을 했으면 좋겠어?', stepLabel: '이유', noteQuestion: '왜 그런 일을 했으면 해?' },
] as const;
export function robotDesigner(childName: string | null, isGroup = false) {
  return isGroup ? '우리' : childName?.trim() ? `${childName.trim()} 박사` : '나';
}
export const robotName = (designer: string) => `${designer}의 로봇`;
export const certificateFields = (designer: string) => [
  { label: '이름', value: designer },
  { label: '만든 로봇', value: robotName(designer) },
  { label: '발급', value: '큐스토리 로봇 연구소' },
];
/** 로봇공학자 자격증. 서버가 발급한 카드(work.credential)가 있으면 그대로, 없으면(예전 서버 · 발급 실패) 기본 문구다. */
export function robotCredential(issued: IssuedCredential | undefined, designer: string): CredentialContent {
  if (issued?.kind === 'LICENSE') return issued.rendered;
  return {
    screenTitle: COPY.certTitle, cardTitle: COPY.certName, brand: COPY.sheetBrand, theme: 'license',
    icon: 'activity-robot/icon-robot', stamp: COPY.certStamp, photo: 'none',
    fields: certificateFields(designer), guide: '', cta: COPY.certReceive,
  };
}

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
  thoughtLabel: (designer: string) => `${designer}의 생각`,
  speakMore: '더 말할래',
  nextQuestion: '다음 질문',

  reviewChipLabel: '설계 노트',
  reviewChipText: '네 생각을 확인해 줘!',
  noteTitle: (designer: string) => `${designer}의 로봇 설계 노트`,
  noteDone: '설계 완료',
  build: '로봇 만들기',

  sheetBrand: 'Q-STORY ROBOT LAB',
  sheetIssue: '나만의 로봇 활동지 · 1호',
  sheetTitle: '나만의 로봇 활동지',
  sheetSubtitle: '내 생각으로 설계한 로봇 친구를 소개해요!',
  sheetQuote: '나 대신 좀 자 줘!',
  sheetDesigner: (designer: string) => `설계 · ${designer}`,
  sheetNameBand: '로봇 이름',
  sheetNumberBand: '1호 로봇',
  sheetCaption: '로봇 예시 그림 · 내가 상상한 모습은 설계 노트에 담았어요',
  sheetIntroLabel: '내가 상상한 생김새',
  sheetJobLabel: '이런 일을 해요',
  sheetReasonLabel: '이 로봇을 만든 이유',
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
  doneText: (designer: string) => `${designer}의 로봇 활동지와 자격증이 완성됐어!`,
  toLibraryCta: '서재로 돌아가기',

  // 일시정지 덮개(시안에 없음, 공통 지침의 두 버튼)
  resume: '이어 하기',
  toLibrary: '서재로',
} as const;
