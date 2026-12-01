/**
 * 독서 후 이동 화면(피그마 「중-후 이동화면」 1196:7045)의 고정 글과 활동 표.
 * 글은 시안에 적힌 그대로다.
 */

export type ActivityId = 'reporter' | 'author' | 'robot';

export type Activity = {
  id: ActivityId;
  title: string;
  /** 카드 설명 두 줄. */
  lines: [string, string];
  /** public/kid/after-reading 안의 삽화 파일. */
  illustration: string;
  /** 고른 카드 오른쪽 위에 붙는 체크 배지 파일. */
  badge: string;
  /** 골랐을 때 화면과 카드 바탕색(시안 토큰 Pink·Green·Skyblue/100). */
  tint: string;
  /** 골랐을 때 카드 테두리색(같은 계열 /600). */
  accent: string;
};

// 공통 kidColor에 없는 계열이라 시안 토큰 값을 여기 적어 둔다.
export const ACTIVITIES: Activity[] = [
  {
    id: 'reporter',
    title: '꼬마 기자단',
    lines: ['두두를 인터뷰하고', '나만의 신문을 만들어요'],
    illustration: 'after-reading/activity-reporter.png',
    badge: 'after-reading/badge-reporter.svg',
    tint: '#ffe0e8',
    accent: '#e34e6e',
  },
  {
    id: 'author',
    title: '오늘은 내가 동화작가',
    lines: ['내 생각으로', '새로운 장면을 만들어요'],
    illustration: 'after-reading/activity-author.png',
    badge: 'after-reading/badge-author.svg',
    tint: '#dcf7e8',
    accent: '#5fbe8a',
  },
  {
    id: 'robot',
    title: '나만의 로봇 만들기',
    lines: ['두두 같은 로봇 친구를', '상상해서 만들어요'],
    illustration: 'after-reading/activity-robot.png',
    badge: 'after-reading/badge-robot.svg',
    tint: '#ddf1ff',
    accent: '#4299d8',
  },
];

/** 시안에서 아무것도 고르지 않은 화면의 버튼이 가리키는 활동. */
export const DEFAULT_ACTIVITY: ActivityId = 'reporter';

export const COPY = {
  doneTitle: '책 읽기 완료!',
  doneCta: '독후활동 하러 가기',
  pickTitle: '책 읽은 후 활동',
  pickSubtitle: '오늘은 어떤 활동을 해볼까?',
  reporterCta: '꼬마 기자단 시작하기',
  startCta: '시작하기',
  resume: '이어 하기',
  toLibrary: '서재로',
} as const;

export function activityById(id: ActivityId): Activity {
  return ACTIVITIES.find((activity) => activity.id === id) ?? ACTIVITIES[0];
}
