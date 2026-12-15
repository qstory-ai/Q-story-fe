import type { CredentialContent, IssuedCredential } from '@/entities/credential';

import { copyFiller, mergeCopy, pickCopy, robotThemeOf, type ActivityContent, type PickCopy, type RobotTheme } from '@/entities/story-activity';

/** 로봇 만들기의 안내 문구. 답과 응답은 실제 대화로 채운다. */

export type ActivityId = 'reporter' | 'author' | 'robot';

export type ActivityCardData = { id: ActivityId; title: string; description: string; image: string };

/** 고르기 화면 카드 그림. 제목과 설명은 PICK 문구(DB)에서 온다. */
const CARD_IMAGES: { id: ActivityId; key: 'REPORTER' | 'AUTHOR' | 'ROBOT'; image: string }[] = [
  { id: 'reporter', key: 'REPORTER', image: 'card-reporter.png' },
  { id: 'author', key: 'AUTHOR', image: 'card-writer.png' },
  { id: 'robot', key: 'ROBOT', image: 'card-robot.png' },
];
export const pickActivities = (copy: PickCopy): ActivityCardData[] => CARD_IMAGES.map(({ id, key, image }) => ({
  id, image: id === 'robot' ? robotArt(copy.robotTheme).card : image, title: copy.cards[key].title, description: copy.cards[key].lines.join('\n'),
}));
export const ACTIVITIES = pickActivities(pickCopy(null));

/** 테마마다 다른 그림. 집 짓기(HOUSE)는 안전모를 쓴 건축가 큐돌이와 블록 집 카드다. */
export function robotArt(theme: RobotTheme) {
  return theme === 'HOUSE'
    ? { buddy: 'qdori-builder.png', card: 'card-house.png' }
    : { buddy: 'qdori-scholar.png', card: 'card-robot.png' };
}

/** 질문 주제(topic)는 서버 질문 생성이 알아보는 값이라 코드에 둔다. 글은 ROBOT 문구에서 바꿀 수 있다. */
export const QUESTIONS = [
  { topic: 'APPEARANCE', ask: '네 로봇은 어떻게 생겼으면 좋겠어?\n모양이나 색깔을 자유롭게 이야기해 줘!', stepLabel: '생김새', noteQuestion: '어떻게 생겼으면 좋겠어?' },
  { topic: 'JOB', ask: '이제 로봇이 할 일을 정해 볼까?\n이 로봇이 어떤 일을 했으면 좋겠어?', stepLabel: '하는 일', noteQuestion: '어떤 일을 했으면 좋겠어?' },
  { topic: 'REASON', ask: '왜 로봇이 그런 일을 했으면 좋겠어?', stepLabel: '이유', noteQuestion: '왜 그런 걸 했으면 해?' },
] as const;
export type RobotQuestion = { topic: (typeof QUESTIONS)[number]['topic']; ask: string; stepLabel: string; noteQuestion: string };

/**
 * DB 활동 문구(ROBOT)로 바꿀 수 있는 글. {buddy} · {hero}는 이야기 변수,
 * {designer}는 「민서 박사」 같은 설계자 이름, {subject}는 소개 글의 「민서도」, {name}은 아이 이름이다.
 */
export const ROBOT_COPY = {
  introHeading: '큐돌이의 특별 부탁!',
  introText: '{hero}의 옆에 있는 로봇 "{buddy}"처럼 {subject} 나만의 로봇을 만들어보고 싶지 않아?',
  introSubjectNamed: '{name:이/}도',
  introSubjectGroup: '친구들도',
  introSubjectSolo: '너도',
  labTag: '로봇 연구소',
  designerNamed: '{name} 박사',
  designerGroup: '우리',
  designerSolo: '나',
  robotName: '{designer}의 로봇',
  thoughtLabel: '{designer}의 생각',
  reviewChipText: '네 생각을 확인해 줘!',
  noteTitle: '{designer}의 로봇 설계 노트',
  sheetBrand: 'Q-STORY ROBOT LAB',
  sheetIssue: '나만의 로봇 활동지 · 1호',
  sheetTitle: '나만의 로봇 활동지',
  sheetSubtitle: '내 생각으로 설계한 로봇 친구를 소개해요!',
  sheetQuote: '{buddy} 같은 로봇 친구',
  sheetDesigner: '설계 · {designer}',
  sheetNameBand: '로봇 이름',
  sheetNumberBand: '1호 로봇',
  sheetCaption: '로봇 예시 그림 · 내가 상상한 모습은 설계 노트에 담았어요',
  sheetIntroLabel: '내가 상상한 생김새',
  sheetJobLabel: '이런 일을 해요',
  sheetReasonLabel: '이 로봇을 만든 이유',
  confirmText: '로봇이 완성됐어!\n바꾸고 싶은 곳이 있어?',
  doneTitle: '나만의 로봇 완성!',
  doneText: '{designer}의 로봇 활동지와 자격증이 서재에 저장됐어. 엄마 아빠에게도 보여 줄게!',
  generatingTitle: '로봇을 만들고 있어!',
  generatingText: '큐돌이가 {designer}의 설계 노트로 로봇을 만드는 중이야',
  madeTitle: '완성된 로봇을 확인해요',
  // 09 만드는 중 화면의 세 단계. 설계 노트 정리는 글을 받는 동안, 로봇 그리기와 활동지 꾸미기는 그림 작업 단계(stage)에 맞춘다.
  generatingSteps: ['설계 노트 정리', '로봇 그리기', '활동지 꾸미기'],
  // 도와줘 큐돌이 힌트 카드
  helpTitle: '큐돌이의 힌트',
  helpText: '이렇게 말해 봐도 좋아!',
  // 08 설계 노트에서 더 말할래를 누르면 큐돌이가 건네는 말
  moreTalkPrompt: '좋아! 설계 노트에 더 보태고 싶은 생각을 들려줘.',
  // 설계 노트 · 활동지 버튼과 활동지 그림 칸. 집 짓기는 「집 짓기」 「MY DREAM HOUSE」처럼 바꾼다.
  build: '로봇 만들기',
  sheetDone: '다 했어!',
  blueprintBrand: 'ROBOT BLUEPRINT',
  imageSlot: 'AI가 그린 로봇 그림 자리',
  reasonRow: '만든 이유',
  imageLabel: '내 생각으로 만든 로봇',
  // 질문을 기다릴 때와 글로 적을 때 큐돌이 말풍선
  askLoading: '네 로봇을 함께 상상할 이야깃거리를 찾고 있어…',
  typeGuide: '네 로봇에 대한 생각을 적어 줘.',
  stamp: 'Q-LAB\n승인',
  // 서버 자격증 카드가 없을 때 쓰는 기본 자격증 글. 보통은 credential_template이 정한다.
  certScreenTitle: '로봇공학자 자격증이 나왔어!',
  certCardTitle: '로봇공학자 자격증',
  certBrand: 'Q-STORY ROBOT LAB',
  certWorkLabel: '만든 로봇',
  certIssuer: '큐스토리 로봇 연구소',
  questions: QUESTIONS.map(({ ask, stepLabel, noteQuestion }) => ({ ask, stepLabel, noteQuestion })),
};

export type RobotCopy = Record<Exclude<keyof typeof ROBOT_COPY, 'questions' | 'generatingSteps'>, string> & {
  designer: string;
  theme: RobotTheme;
  generatingSteps: string[];
  questions: RobotQuestion[];
};

/** 서버 문구를 얹고 이야기 변수와 아이 이름까지 채운 로봇 활동 문구. */
export function robotCopy(content: ActivityContent | null | undefined, who: { childName?: string | null; isGroup?: boolean } = {}): RobotCopy {
  const merged = mergeCopy(ROBOT_COPY, content?.ROBOT);
  const fill = copyFiller(content);
  const name = who.childName?.trim() ?? '';
  const pickWho = (named: string, group: string, solo: string) => (who.isGroup ? fill(group) : name ? fill(named, { name }) : fill(solo));
  const designer = pickWho(merged.designerNamed, merged.designerGroup, merged.designerSolo);
  const subject = pickWho(merged.introSubjectNamed, merged.introSubjectGroup, merged.introSubjectSolo);
  const vars = { name, designer, subject };
  const { questions, generatingSteps, ...texts } = merged;
  const filled = Object.fromEntries(Object.entries(texts).map(([key, value]) => [key, fill(value, vars)])) as Record<keyof typeof texts, string>;
  return {
    ...filled,
    designer,
    theme: robotThemeOf(content),
    generatingSteps: generatingSteps.map(step => fill(step, vars)),
    questions: QUESTIONS.map((question, index) => ({
      topic: question.topic,
      ask: fill(questions[index].ask, vars),
      stepLabel: fill(questions[index].stepLabel, vars),
      noteQuestion: fill(questions[index].noteQuestion, vars),
    })),
  };
}

export const DEFAULT_ROBOT_COPY = robotCopy(null);

export function robotDesigner(childName: string | null, isGroup = false) {
  return robotCopy(null, { childName, isGroup }).designer;
}
export const robotName = (designer: string) => `${designer}의 로봇`;
export const certificateFields = (designer: string, name = robotName(designer), copy: RobotCopy = DEFAULT_ROBOT_COPY) => [
  { label: '이름', value: designer },
  { label: copy.certWorkLabel, value: name },
  { label: '발급', value: copy.certIssuer },
];
/**
 * 로봇공학자 자격증. 서버가 발급한 카드(work.credential)가 있으면 그대로 그린다.
 * 자격증 글은 credential_template이 맡는다. 아래 기본 문구는 서버 카드가 없을 때(예전 서버 · 발급 실패)만 쓴다.
 */
export function robotCredential(issued: IssuedCredential | undefined, designer: string, name = robotName(designer), copy: RobotCopy = DEFAULT_ROBOT_COPY): CredentialContent {
  if (issued?.kind === 'LICENSE') return issued.rendered;
  return {
    screenTitle: copy.certScreenTitle, cardTitle: copy.certCardTitle, brand: copy.certBrand, theme: 'license',
    icon: 'activity-robot/icon-robot', stamp: '합격', photo: 'none',
    fields: certificateFields(designer, name, copy), guide: '', cta: '자격증 받기',
  };
}

/** 버튼 같은 공통 UI 글. DB를 못 읽을 때도 나와야 해서 코드에만 둔다. */
export const COPY = {
  start: '시작하기',
  designing: '설계 중',
  blueprint: '설계도',
  note: '설계 노트',
  help: '도와줘!',
  micHint: '눌러서 말해줘!',
  /** 질문 화면 마이크 아래 버튼(시안 TR-A03). 설계 노트 확인으로 간다. */
  showResult: '결과물 보기',
  listening: '응응, 듣고 있어…',
  speakMore: '더 말할래',
  nextQuestion: '다음 질문',
  reviewChipLabel: '설계 노트',
  noteDone: '설계 완료',
  // 만드는 중 화면 문구 뒤에 붙는 말. 집 테마처럼 서버가 문구를 바꿔도 기다려 달라는 말은 빠지지 않게 따로 둔다(QA 12-12).
  generatingWait: '조금만 기다려 줘!',
  designerRow: '설계자',
  dateRow: '날짜',
  keep: '이대로 좋아!',
  fix: '말로 고칠래',
  toLibraryCta: '서재로 돌아가기',
  // 일시정지 덮개(시안에 없음, 공통 지침의 두 버튼)
  resume: '이어 하기',
  toLibrary: '서재로',
} as const;
