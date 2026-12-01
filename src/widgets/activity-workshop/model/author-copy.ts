import { copyFiller, mergeCopy, type ActivityContent } from '@/entities/story-activity';

/**
 * 동화 작가 활동(PostReadingWorkshop AUTHOR) 안내 글. DB 활동 문구(AUTHOR)로 바꿀 수 있다.
 * 변수: {name} 아이 이름, {owner} 「민서 작가」 같은 작가 이름, {title} 책 제목, {scene} 고른 장면, {theme} 고른 이야기 종류,
 * {buddy} · {hero} 이야기 변수.
 * 버튼 · 로딩 · 오류 글은 DB를 못 읽을 때도 나와야 해서 화면 코드에 둔다.
 */
export const AUTHOR_COPY = {
  title: '오늘은 내가 동화작가!',
  owner: '{name} 작가',
  ownerGroup: '우리 작가',
  ownerSolo: '꼬마 작가',
  introLabel: '큐돌이의 부탁',
  introText: '「{title}」 다음에는 어떤 일이 생길까? 네 생각으로 새 장면을 만들어 보자!',
  chooseLabel: '어디서 이야기를 이어 볼까?',
  endingLabel: '이야기의 마지막 뒤',
  themeLabel: '어떤 이야기를 만들까?',
  themes: ['새로운 모험', '다른 결말', '새로운 친구', '자유롭게 상상하기'],
  topic: '{scene} 뒤 · {theme}',
  thoughtLabel: '{owner}의 생각',
  notesTitle: '{owner}의 생각 노트',
  generating: '네 생각으로 새 이야기를 만들고 있어…',
  workLabel: '{owner}의 작품',
  doneTitle: '{owner}, 멋진 활동이었어!',
  doneReady: '네 작품이 완성됐어! 결과를 내려받아 간직할 수 있어.',
  doneSaving: '네 작품을 저장하고 있어…',
  doneSaved: '네 작품을 저장했어. 다음에 이 활동에서 다시 볼 수 있어.',
};

type AuthorCopyText = Exclude<keyof typeof AUTHOR_COPY, 'themes' | 'topic' | 'introText'>;
export type AuthorCopy = Record<AuthorCopyText, string> & {
  themes: string[];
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
  const { themes, topic, introText, ...texts } = merged;
  const filled = Object.fromEntries(Object.entries(texts).map(([key, value]) => [key, fill(value, vars)])) as Record<keyof typeof texts, string>;
  return {
    ...filled,
    owner,
    themes: themes.map((theme) => fill(theme, vars)),
    intro: (title: string) => fill(introText, { ...vars, title }),
    topic: (scene: string, theme: string) => fill(topic, { ...vars, scene, theme }),
  };
}
