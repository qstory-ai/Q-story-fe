import type { AuthorStep } from './flow';

/** 시안(1193:3795)에 적힌 글 그대로다. 백엔드가 붙기 전까지 고정 대본으로 쓴다. */

export const DEFAULT_CHILD_NAME = '아름';

export const COPY = {
  start: '시작하기',
  resume: '이어 하기',
  toLibrary: '서재로',

  pickActivityTitle: '책 읽은 후 활동',
  pickActivitySubtitle: '오늘은 어떤 활동을 해볼까?',

  introEyebrow: '큐돌이의 특별 부탁!',
  introTag: '새 이야기',
  introText: '두두와 단이의 다음 이야기,\n네가 작가가 되어 이어 줄래?',

  pickSpotTitle: '어디에 새 장면을 만들까?',
  pickSpotSubtitle: '이야기 지도에서 반짝이는 자리에 네 장면이 들어가!',

  recallEyebrow: '책 읽을 때 한 생각',
  recallText: '8장에서 장갑 깃발을 생각했지?\n그걸로 새 장면을 만들어 볼까?',
  recallYes: '좋아, 이걸로!',
  recallRetry: '다시 말할래',

  pickIslandTitle: '어떤 섬으로 떠나 볼까?',
  pickIslandSubtitle: '두두와 단이의 다음 모험, 어떤 섬이 좋을지 골라 봐!',
  speakFreely: '내 마음대로 말할래',

  micHint: '눌러서 말해줘!',
  listening: '응응, 듣고 있어…',
  sayMore: '더 말할래',
  sayDone: '다 말했어',
  notes: '이야기 노트',
  help: '도와줘!',

  toastTitle: '이야기 노트에 적었어!',
  toastLine: '쿠키 배를 타고 초콜릿 강을 건넌다',
  noteChipScene: '장면 2',
  noteChipTitle: '과자 섬 모험',

  generatingTitle: '새 장면을 그리고 있어!',

  madeTitle: '새 장면이 생겼어!',
  madeSubtitle: '반짝이는 장면을 눌러서 내가 만든 동화를 봐!',
  madeCta: '새 장면 보러 가기',

  viewChip: '새로운 장면',
  viewLike: '마음에 들어!',
  viewFix: '고칠래',
  viewCaption: '“단이와 두두는 쿠키 배를 타고 초콜릿 강을 건넜어요.”',

  doneTitle: '나만의 동화 완성!',
  doneCta: '서재로 돌아가기',
} as const;

/** 아이 이름이 들어가는 글. */
export const thoughtLabel = (name: string) => `${name} 작가의 생각`;
export const notesTitle = (name: string) => `${name} 작가의 이야기 노트`;
export const notesCount = (count: number) => `장면 ${count}개`;
export const generatingCaption = (name: string) => `큐돌이가 ${name} 작가의 이야기 노트로 새 장면을 그리는 중이야`;
export const doneCaption = (name: string) => `${name} 작가가 만든 새 장면 2개가 서재에 저장됐어. 엄마 아빠에게도 보여 줄게!`;

export type PickOption = {
  id: string;
  title: string;
  lines: readonly [string, string];
  /** public/kid/activity-author 안의 그림. 장면 썸네일처럼 데이터로 오는 그림은 비운다. */
  art?: string;
  selected: boolean;
};

/** 01. 이 활동으로 들어온 화면이라 동화작가가 골라져 있다. */
export const ACTIVITY_OPTIONS: readonly PickOption[] = [
  { id: 'reporter', title: '꼬마 기자단', lines: ['두두를 인터뷰하고', '나만의 신문을 만들어요'], art: 'activity-reporter.png', selected: false },
  { id: 'author', title: '오늘은 내가 동화작가', lines: ['내 생각으로', '새로운 장면을 만들어요'], art: 'activity-author.png', selected: true },
  { id: 'robot', title: '나만의 로봇 만들기', lines: ['두두 같은 로봇 친구를', '상상해서 만들어요'], art: 'activity-robot.png', selected: false },
];

/** 03. */
export const SPOT_OPTIONS: readonly PickOption[] = [
  { id: 'flag', title: '내가 만든 깃발', lines: ['8장 뒤에 들어갈', '나만의 깃발 이야기'], art: 'icon-flag.svg', selected: true },
  { id: 'island', title: '새로운 섬 모험', lines: ['마지막 장 뒤에 이어질', '다음 모험 이야기'], art: 'icon-island.svg', selected: false },
];

/** 06. 대본이 있는 섬은 과자 섬뿐이다. */
export const ISLAND_OPTIONS: readonly PickOption[] = [
  { id: 'cookie', title: '과자 섬', lines: ['달콤한 과자로', '만들어진 섬'], art: 'icon-cookie.svg', selected: true },
  { id: 'dino', title: '공룡 섬', lines: ['아기 공룡들이', '뛰어노는 섬'], art: 'icon-dino.svg', selected: false },
  { id: 'star', title: '별빛 섬', lines: ['밤마다 별이', '내려오는 섬'], art: 'icon-star.svg', selected: false },
];

/** 11. 썸네일은 만들어진 장면 그림이라 화면이 props로 받는다. */
export const MADE_OPTIONS: readonly (PickOption & { scene: 1 | 2 })[] = [
  { id: 'scene1', scene: 1, title: '장갑 깃발', lines: ['노란 장갑으로 만든', '튼튼한 새 깃발'], selected: true },
  { id: 'scene2', scene: 2, title: '과자 섬 모험', lines: ['쿠키 배를 타고', '초콜릿 강을 건너요'], selected: false },
];

/** 09 이야기 노트에 적히는 장면. 앞에서부터 noteCount개만 보인다. */
export const NOTES: readonly { head: string; line: string }[] = [
  { head: '장면 1 · 장갑을 기둥 위에 끼우자!', line: '노란 장갑을 단이와 함께 끼운다' },
  { head: '장면 2 · 쿠키 배로 초콜릿 강 건너기', line: '강에서 마시멜로 물고기를 만난다' },
];

/** 10. 시안에 그려진 진행 상태 그대로다. */
export const GENERATING_STEPS: readonly { label: string; done: boolean }[] = [
  { label: '이야기 정리', done: true },
  { label: '그림 그리기', done: true },
  { label: '목소리 넣기', done: false },
];

export type WorkStep = Extract<AuthorStep, 'scene1Ask' | 'scene1Listen' | 'scene2Listen' | 'scene2Followup' | 'scene2More' | 'fixAsk' | 'fixListen'>;

export type WorkScreen = {
  /** 상단 가운데 칩. */
  chip: string;
  /** 미리보기 왼쪽 위 태그. */
  status: string;
  scene: 1 | 2;
  sceneTag: string;
  /** 큐돌이 말. 듣는 중에는 작은 말풍선으로 나온다. */
  buddy: string;
  /** 앞서 아이가 한 말(08 오른쪽 말풍선). */
  past?: string;
  /** 지금 받아 적는 아이 말(07 생각 말풍선). */
  thought?: string;
  bottom: 'mic' | 'listening' | 'followup';
};

const WRITING = '● 이야기 쓰는 중';
const FIXING = '● 고치는 중';

export const WORK_SCREENS: Record<WorkStep, WorkScreen> = {
  scene1Ask: {
    chip: '장면 1',
    status: WRITING,
    scene: 1,
    sceneTag: '장면 1',
    buddy: '장갑 깃발, 정말 멋진 생각이야!\n장갑은 무슨 색이면 좋을까?',
    bottom: 'mic',
  },
  // 시안에 장면 1의 아이 말이 없어 생각 말풍선 없이 듣는 중만 보여 준다.
  scene1Listen: { chip: '장면 1', status: WRITING, scene: 1, sceneTag: '장면 1', buddy: COPY.listening, bottom: 'listening' },
  scene2Listen: {
    chip: '장면 2',
    status: WRITING,
    scene: 2,
    sceneTag: '장면 2',
    buddy: COPY.listening,
    thought: '쿠키 배를 타고\n초콜릿 강을 건너고 싶어!',
    bottom: 'listening',
  },
  scene2Followup: {
    chip: '장면 2',
    status: WRITING,
    scene: 2,
    sceneTag: '장면 2',
    past: '쿠키 배를 타고 초콜릿 강을 건너고 싶어!',
    buddy: '와, 맛있는 모험이다!\n강을 건너다가 무슨 일이 생기면 좋을까?',
    bottom: 'followup',
  },
  scene2More: { chip: '장면 2', status: WRITING, scene: 2, sceneTag: '장면 2', buddy: COPY.listening, bottom: 'listening' },
  fixAsk: {
    chip: '고치는 중',
    status: FIXING,
    scene: 2,
    sceneTag: '장면 2',
    buddy: '어디를 바꾸고 싶어?\n말해 주면 큐돌이가 다시 그려 줄게!',
    bottom: 'mic',
  },
  fixListen: { chip: '고치는 중', status: FIXING, scene: 2, sceneTag: '장면 2', buddy: COPY.listening, bottom: 'listening' },
};
