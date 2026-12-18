import { copyFiller, mergeCopy, type ActivityContent } from '@/entities/story-activity';

/**
 * 동화 작가 활동(pages/activity-author) 안내 글. DB 활동 문구(AUTHOR)로 바꿀 수 있다.
 * 변수: {name} 아이 이름, {owner} 「민서 작가」 같은 작가 이름, {title} 책 제목, {scene} 고른 장면, {theme} 고른 이야기 종류,
 * {buddy} · {hero} 이야기 변수.
 * 시안(2차 수정안 1333:4788)은 한 책(깃발 · 섬 모험)의 예시 글이라, 책마다 다른 말은 DB 문구로 덮고 여기에는 어느 책에도 맞는 글을 둔다.
 * 버튼 · 로딩 · 오류 글은 DB를 못 읽을 때도 나와야 해서 화면 코드에 둔다.
 */
export const AUTHOR_COPY = {
  title: '오늘은 내가 동화작가!',
  owner: '{name} 작가',
  ownerGroup: '우리 작가',
  ownerSolo: '꼬마 작가',
  introLabel: '큐돌이의 특별 부탁!',
  introText: '「{title}」의 다음 이야기,\n네가 작가가 되어 이어 줄래?',
  overviewTitle: '오늘은 두 장면을 만들 거야!',
  overviewText: '첫 장면은 가볍게, 새 모험은 마음껏 상상해 보자!',
  sceneOneTitle: '내가 이은 장면',
  sceneOneText: '책 읽을 때 한 생각으로\n가볍게 만들어요',
  sceneTwoTitle: '새로운 모험',
  sceneTwoText: '다음 모험을\n마음껏 상상해요',
  recapLabel: '책 읽을 때 한 생각',
  /**
   * 읽기 기록이 없을 때 장면 1 첫 질문. 비어 있으면 서버 계획 질문을 쓴다.
   * 게스트로 시작하면 "이야기가 끝난 다음 날" 기본 질문이 나와서 장면 1(깃발) 대신 섬 이야기로 흘렀다(QA 12-02).
   */
  sceneOneQuestion: '',
  /**
   * 책이 정해 둔 장면 1(원작 장면 id). 있으면 AI가 고른 장면 대신 이 회차에 바꾼 이야기를 붙인다.
   * HG는 기획서대로 2장(빵 조각)을 바꾸는 활동이라 HG-F02다(BE 165).
   */
  sceneOneId: '',
  /** 장면 1이 정해진 책에서 시작 계획을 못 받았을 때 첫 말. */
  sceneOneRecap: '',
  /** 장면 1 대화 주제. 비어 있으면 "{scene} 뒤 · 이어지는 이야기"다. */
  sceneOneTopic: '',
  /** 있으면 모험 고르기를 건너뛰고 이 질문으로 장면 2를 시작한다(HG 마녀 뒷이야기). 이야기 종류 이름은 sceneTwoTitle이다. */
  sceneTwoQuestion: '',
  /** 장면 2 대화 주제. sceneTwoQuestion과 함께 쓴다. */
  sceneTwoTopic: '',
  retellQuestion: '좋아, 다시 말해 줘!\n그다음에 어떤 일이 생기면 좋을까?',
  sceneDoneText: '첫 번째 장면이 준비됐어!\n이제 어떤 모험을 떠나 볼까?',
  chooseLabel: '어디서 이야기를 이어 볼까?',
  endingLabel: '이야기의 마지막 뒤',
  themeLabel: '어떤 모험을 떠나 볼까?',
  themeText: '다음 모험, 어떤 이야기가 좋을지 골라 봐!',
  /** 모험 고르기 화면으로 넘어가는 버튼. */
  themeCta: '모험 고르러 가기',
  /** "내 마음대로 말할래"를 누르면 쓰는 이야기 종류. */
  freeTheme: '자유롭게 상상하기',
  topic: '{scene} 뒤 · {theme}',
  thoughtLabel: '{owner}의 생각',
  notesTitle: '{owner}의 이야기 노트',
  /**
   * 25-1 재료 모으기(피그마 1496:1752). 시안의 "나만의 깃발 · 떠날 섬 · 섬에서 할 일"은 책마다 다르니 DB로 바꾼다.
   * 기본값은 어느 책에나 맞는 말이다.
   */
  ingredientsTitle: '내 이야기 재료가 다 모였어!',
  ingredientOne: '내가 이은 장면',
  ingredientTwo: '떠날 모험',
  ingredientThree: '모험에서 할 일',
  ingredientQuote: '내가 한 말',
  ingredientsLine: '{owner}의 이야기 재료를 모두 모았구나!',
  ingredientsAsk: '이 재료로 네 동화를 만들어 볼까?',
  ingredientsCta: '내 동화 만들기',
  ingredientsChange: '바꿀래',
  generating: '큐돌이가 {owner}의 이야기 노트로 새 장면을 그리는 중이야',
  scenesTitle: '새 장면이 생겼어!',
  scenesText: '반짝이는 장면을 눌러서 내가 만든 동화를 봐!',
  fixPrompt: '어디를 바꾸고 싶어?\n말해 주면 큐돌이가 다시 그려 줄게!',
  workLabel: '{owner}의 작품',
  doneTitle: '나만의 동화 완성!',
  doneReady: '{owner}의 동화가 완성됐어! 결과를 내려받아 간직할 수 있어.',
  doneSaving: '{owner}의 동화를 서재에 저장하고 있어…',
  doneSaved: '{owner}가 만든 새 장면이 서재에 저장됐어. 엄마 아빠에게도 보여 줄게!',
};

/** 모험 고르기 카드 아이콘. public/kid/activity-author/icon-<이름>.svg 파일이 있어야 한다. */
export const AUTHOR_THEME_ICONS = ['cookie', 'dino', 'star', 'island', 'flag', 'heart'] as const;
export type AuthorThemeIcon = (typeof AUTHOR_THEME_ICONS)[number];
export type AuthorThemeCard = { title: string; note: string; icon: AuthorThemeIcon };

/** DB에 themeCards가 없거나 모양이 틀리면 쓰는 카드. 시안처럼 3장이다. */
export const AUTHOR_THEME_CARDS: AuthorThemeCard[] = [
  { title: '새로운 모험', note: '처음 가 보는 곳으로\n떠나는 이야기', icon: 'island' },
  { title: '다른 결말', note: '이야기의 끝을\n새로 짓는 이야기', icon: 'star' },
  { title: '새로운 친구', note: '새 친구를\n만나는 이야기', icon: 'heart' },
];
const MAX_THEME_CARDS = 6;
/** 아이콘 이름이 틀린 카드는 순서대로 이 아이콘을 쓴다. */
const FALLBACK_ICONS: AuthorThemeIcon[] = ['cookie', 'dino', 'star', 'island'];

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
const text = (value: unknown) => (typeof value === 'string' ? value.trim() : '');

/**
 * 책마다 다른 모험 카드 목록(AUTHOR.themeCards). 카드 수는 책마다 다르다(1~6장).
 * 제목이 없거나 겹치는 카드는 버린다. 남는 카드가 없으면 기본 카드를 쓴다.
 */
export function parseThemeCards(value: unknown): AuthorThemeCard[] {
  if (!Array.isArray(value)) return AUTHOR_THEME_CARDS;
  const seen = new Set<string>();
  const cards: AuthorThemeCard[] = [];
  for (const item of value) {
    if (!isRecord(item)) continue;
    const title = text(item.title);
    if (!title || seen.has(title)) continue;
    seen.add(title);
    const icon = AUTHOR_THEME_ICONS.find((name) => name === text(item.icon)) ?? FALLBACK_ICONS[cards.length % FALLBACK_ICONS.length];
    cards.push({ title, note: text(item.note), icon });
    if (cards.length === MAX_THEME_CARDS) break;
  }
  return cards.length ? cards : AUTHOR_THEME_CARDS;
}

type AuthorCopyText = Exclude<keyof typeof AUTHOR_COPY, 'topic' | 'introText'>;
export type AuthorCopy = Record<AuthorCopyText, string> & {
  themeCards: AuthorThemeCard[];
  /** themeCards의 제목. 고른 모험 이름으로 쓴다. */
  themes: string[];
  themeNotes: string[];
  intro: (title: string) => string;
  topic: (scene: string, theme: string) => string;
};

/** 서버 문구를 얹고 아이 이름과 이야기 변수까지 채운 동화 작가 문구. */
export function authorCopy(content: ActivityContent | null | undefined, who: { name?: string | null; isGroup?: boolean } = {}): AuthorCopy {
  const merged = mergeCopy(AUTHOR_COPY, content?.AUTHOR);
  const fill = copyFiller(content);
  const name = who.name?.trim() ?? '';
  const owner = name ? fill(merged.owner, { name }) : fill(who.isGroup ? merged.ownerGroup : merged.ownerSolo);
  const vars = { name, owner };
  const { topic, introText, ...texts } = merged;
  const author = isRecord(content?.AUTHOR) ? content.AUTHOR : {};
  const themeCards = parseThemeCards(author.themeCards).map((card) => ({ ...card, title: fill(card.title, vars), note: fill(card.note, vars) }));
  const filled = Object.fromEntries(Object.entries(texts).map(([key, value]) => [key, fill(value, vars)])) as Record<keyof typeof texts, string>;
  return {
    ...filled,
    owner,
    themeCards,
    themes: themeCards.map((card) => card.title),
    themeNotes: themeCards.map((card) => card.note),
    intro: (title: string) => fill(introText, { ...vars, title }),
    topic: (scene: string, theme: string) => fill(topic, { ...vars, scene, theme }),
  };
}
