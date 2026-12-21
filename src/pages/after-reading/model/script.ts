import { pickCopy, type PickCopy } from '@/entities/story-activity';
import { childGivenName, hasKoreanBatchim } from '@/shared/lib';

/**
 * 독서 후 이동 화면(피그마 「중-후 이동화면」 1196:7045)의 활동 표.
 * 제목과 카드 글은 DB 활동 문구(PICK)에서 오고 기본 문구는 entities/story-activity의 PICK_COPY다.
 * 여기에는 그림 · 색 같은 화면 값과 버튼 글만 둔다.
 */

export type ActivityId = 'reporter' | 'author' | 'robot';

export type Activity = {
  id: ActivityId;
  title: string;
  /** 카드 설명 두 줄. */
  lines: [string, string];
  /** DB 문구 묶음(PICK.cards)의 키. */
  key: 'REPORTER' | 'AUTHOR' | 'ROBOT';
  /** public/kid/after-reading 안의 삽화 파일. */
  illustration: string;
  /** 고른 카드 오른쪽 위에 붙는 체크 배지 파일. */
  badge: string;
  /** 골랐을 때 화면 바탕색(시안 토큰 Green·Pink·Skyblue/100). */
  tint: string;
  /** 골랐을 때 카드 바탕색. */
  cardTint: string;
  /** 골랐을 때 카드 테두리색(같은 계열 /600). */
  accent: string;
};

const DEFAULT_PICK = pickCopy(null);

type ActivityArt = Omit<Activity, 'title' | 'lines'>;
// 공통 kidColor에 없는 계열이라 시안 토큰 값을 여기 적어 둔다.
const ART: ActivityArt[] = [
  {
    id: 'reporter',
    key: 'REPORTER',
    illustration: 'after-reading/activity-reporter.png',
    badge: 'after-reading/badge-reporter.svg',
    tint: '#dcf7e8',
    cardTint: '#dcf7e8',
    accent: '#5fbe8a',
  },
  {
    id: 'author',
    key: 'AUTHOR',
    illustration: 'after-reading/activity-author.png',
    badge: 'after-reading/badge-author.svg',
    tint: '#ffe0e8',
    // 시안에서 동화작가 카드만 화면보다 한 단계 옅은 Pink/50이다.
    cardTint: '#fff2f5',
    accent: '#e34e6e',
  },
  {
    id: 'robot',
    key: 'ROBOT',
    illustration: 'after-reading/activity-robot.png',
    badge: 'after-reading/badge-robot.svg',
    tint: '#ddf1ff',
    cardTint: '#ddf1ff',
    accent: '#4299d8',
  },
];

/** 고르기 화면 문구(DB 또는 기본)를 카드 그림 표에 입힌다. */
export function activitiesFor(copy: PickCopy): Activity[] {
  return ART.map((art) => ({
    ...art,
    // 헨젤과 그레텔은 로봇 대신 집을 짓는다. 글은 PICK 문구가, 그림만 여기서 바꾼다.
    ...(art.id === 'robot' && copy.robotTheme === 'HOUSE' ? { illustration: 'after-reading/activity-house.png' } : {}),
    ...copy.cards[art.key],
  }));
}

export const ACTIVITIES: Activity[] = activitiesFor(DEFAULT_PICK);

/** 시안에서 아무것도 고르지 않은 화면의 버튼이 가리키는 활동. */
export const DEFAULT_ACTIVITY: ActivityId = 'reporter';

/** 버튼 글. DB 문구가 없을 때도 나와야 해서 코드에 둔다. 제목 · 안내는 PICK 문구다. */
export const COPY = {
  ...DEFAULT_PICK,
  startCta: '시작하기',
  stopToday: '오늘은 여기까지',
  resume: '이어 하기',
  toLibrary: '서재로',
  /** 완독 카드 문구(시안 ACT-01). 서버 PICK.doneTitle(「책 읽기 완료!」)은 다른 활동 화면이 계속 쓴다. */
  doneHeading: '책 읽기를 완료했어요.',
  doneSubtitle: '이제 이야기로 더 재미있게 놀아 볼까요?',
  goHome: '홈으로 돌아가기',
};

/**
 * 완독 카드 아래 보조 버튼 글. 평소(서재로 가기)에는 시안 글 「홈으로 돌아가기」를 쓰고,
 * 체험 마치기 · 이름 고르기처럼 나가는 곳이 다르면 그 이름을 그대로 쓴다.
 */
export function doneHomeLabel(exitLabel: string): string {
  return exitLabel === '서재로 가기' ? COPY.goHome : exitLabel;
}

/**
 * 완료 화면에서 큐돌이가 읽어 주는 첫 인사(QA 12-02). 이름을 알면 "지민이가", "하나가"처럼 부른다.
 * 모둠 수업이나 이름을 모르면 이름 없이 말한다.
 */
export function doneVoiceLine(childName: string | null | undefined): string {
  const name = childGivenName(childName);
  const tail = '오늘 책 읽기를 완료했구나! 그럼 재밌는 독후활동을 해볼까?';
  if (!name) return tail;
  const called = hasKoreanBatchim(name) ? `${name}이` : name;
  return `${called}가 ${tail}`;
}

export function activityById(id: ActivityId, list: Activity[] = ACTIVITIES): Activity {
  return list.find((activity) => activity.id === id) ?? list[0];
}
