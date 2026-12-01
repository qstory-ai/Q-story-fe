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
  retellQuestion: '좋아, 다시 말해 줘!\n그다음에 어떤 일이 생기면 좋을까?',
  sceneDoneText: '첫 번째 장면이 준비됐어!\n이제 어떤 모험을 떠나 볼까?',
  chooseLabel: '어디서 이야기를 이어 볼까?',
  endingLabel: '이야기의 마지막 뒤',
  themeLabel: '어떤 모험을 떠나 볼까?',
  themeText: '다음 모험, 어떤 이야기가 좋을지 골라 봐!',
  themes: ['새로운 모험', '다른 결말', '새로운 친구', '자유롭게 상상하기'],
  /** themes와 같은 순서의 카드 설명. */
  themeNotes: ['처음 가 보는 곳으로\n떠나는 이야기', '이야기의 끝을\n새로 짓는 이야기', '새 친구를\n만나는 이야기', '내 마음대로\n지어 보는 이야기'],
  /** "내 마음대로 말할래"를 누르면 쓰는 이야기 종류. */
  freeTheme: '자유롭게 상상하기',
  topic: '{scene} 뒤 · {theme}',
  thoughtLabel: '{owner}의 생각',
  notesTitle: '{owner}의 이야기 노트',
  generating: '큐돌이가 {owner}의 이야기 노트로 새 장면을 그리는 중이야',
  scenesTitle: '새 장면이 생겼어!',
  scenesText: '반짝이는 장면을 눌러서 내가 만든 동화를 봐!',
  fixPrompt: '어디를 바꾸고 싶어? 말해 주면 큐돌이가 다시 그려 줄게!',
  workLabel: '{owner}의 작품',
  doneTitle: '나만의 동화 완성!',
  doneReady: '{owner}의 동화가 완성됐어! 결과를 내려받아 간직할 수 있어.',
  doneSaving: '{owner}의 동화를 서재에 저장하고 있어…',
  doneSaved: '{owner}가 만든 새 장면이 서재에 저장됐어. 엄마 아빠에게도 보여 줄게!',
};

type AuthorCopyText = Exclude<keyof typeof AUTHOR_COPY, 'themes' | 'themeNotes' | 'topic' | 'introText'>;
export type AuthorCopy = Record<AuthorCopyText, string> & {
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
  const { themes, themeNotes, topic, introText, ...texts } = merged;
  const filled = Object.fromEntries(Object.entries(texts).map(([key, value]) => [key, fill(value, vars)])) as Record<keyof typeof texts, string>;
  return {
    ...filled,
    owner,
    themes: themes.map((theme) => fill(theme, vars)),
    themeNotes: themeNotes.map((note) => fill(note, vars)),
    intro: (title: string) => fill(introText, { ...vars, title }),
    topic: (scene: string, theme: string) => fill(topic, { ...vars, scene, theme }),
  };
}
