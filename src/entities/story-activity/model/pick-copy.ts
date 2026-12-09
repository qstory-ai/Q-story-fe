import { copyFiller, mergeCopy, robotThemeOf, type ActivityContent, type RobotTheme } from './activity-copy';

/** 독서 후 활동 고르기 화면(PICK) 기본 문구. 독후 화면과 로봇 활동의 고르기 화면이 같이 쓴다. */
export const PICK_COPY = {
  doneTitle: '책 읽기 완료!',
  doneCta: '독후활동 하러 가기',
  pickTitle: '책 읽은 후 활동',
  pickSubtitle: '오늘은 어떤 활동을 해볼까?',
  reporterCta: '꼬마 기자단 시작하기',
  cards: {
    REPORTER: { title: '꼬마 기자단', lines: ['{buddy:을/를} 인터뷰하고', '나만의 신문을 만들어요'] },
    AUTHOR: { title: '오늘은 내가 동화작가', lines: ['내 생각으로', '새로운 장면을 만들어요'] },
    ROBOT: { title: '나만의 로봇 만들기', lines: ['{buddy} 같은 로봇 친구를', '상상해서 만들어요'] },
  },
};

export type PickCard = { title: string; lines: [string, string] };
export type PickCopy = Omit<typeof PICK_COPY, 'cards'> & {
  cards: Record<'REPORTER' | 'AUTHOR' | 'ROBOT', PickCard>;
  /** ROBOT 카드 삽화를 고른다. 헨젤과 그레텔은 집(HOUSE) 카드다. */
  robotTheme: RobotTheme;
};

/** 서버 문구를 얹고 이야기 변수(로봇 친구 이름 등)까지 채운 고르기 화면 문구. */
export function pickCopy(content: ActivityContent | null | undefined): PickCopy {
  const merged = mergeCopy(PICK_COPY, content?.PICK);
  const fill = copyFiller(content);
  const card = (value: { title: string; lines: string[] }): PickCard => ({
    title: fill(value.title),
    lines: [fill(value.lines[0]), fill(value.lines[1])],
  });
  return {
    doneTitle: fill(merged.doneTitle),
    doneCta: fill(merged.doneCta),
    pickTitle: fill(merged.pickTitle),
    pickSubtitle: fill(merged.pickSubtitle),
    reporterCta: fill(merged.reporterCta),
    cards: { REPORTER: card(merged.cards.REPORTER), AUTHOR: card(merged.cards.AUTHOR), ROBOT: card(merged.cards.ROBOT) },
    robotTheme: robotThemeOf(content),
  };
}
