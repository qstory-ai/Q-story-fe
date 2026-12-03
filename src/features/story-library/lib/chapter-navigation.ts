/** 플레이어에서 책 상세의 챕터 탭을 열었다가 같은 읽기로 돌아오기 위한 정보. */
export type ChapterNavigation = {
  storyId: string;
  position: string | null;
  sessionId: string;
  playerPath: string;
  playerState: unknown;
  discardedQuestionsByScene?: Record<string, number>;
};

export function storyChaptersPath(storyId: string, search: string): string {
  const params = new URLSearchParams(search);
  params.set('tab', 'chapters');
  return `/stories/${encodeURIComponent(storyId)}?${params}`;
}

export function chapterNavigationFor(state: unknown, storyId: string | undefined): ChapterNavigation | null {
  const navigation = (state as { chapterNavigation?: ChapterNavigation } | null)?.chapterNavigation;
  if (!navigation || !storyId || navigation.storyId !== storyId || typeof navigation.playerPath !== 'string') return null;
  const pathname = navigation.playerPath.split('?')[0];
  // 다른 책이나 앱 밖의 주소를 재생 목적지로 사용하지 않는다.
  if (pathname !== `/stories/${encodeURIComponent(storyId)}/play` && pathname !== '/demo') return null;
  return navigation;
}

/** 처음 들어오는 시작 흐름과 달리, 플레이어에서 돌아온 경우에는 같은 읽기를 이어 간다. */
export function chapterPlaybackPath(navigation: ChapterNavigation, sceneId: string | null): string {
  const [pathname, search] = navigation.playerPath.split('?');
  const params = new URLSearchParams(search);
  params.delete('tab');
  params.set('resume', '1');
  // 첫 장도 명시해야 이전에 선택한 장으로 돌아가지 않는다.
  if (sceneId) params.set('scene', sceneId);
  else params.delete('scene');
  return `${pathname}?${params}`;
}

/** 메뉴 직전 history 항목도 이어 읽기로 표시해 화면/브라우저 뒤로 가기를 같은 경로로 처리한다. */
export function chapterReturnNavigation(navigation: ChapterNavigation, sceneId: string | null = null): {
  to: string;
  state: Record<string, unknown> & { chapterReturnSessionId: string };
} {
  const previous = navigation.playerState;
  return {
    to: chapterPlaybackPath(navigation, sceneId),
    state: {
      ...(previous && typeof previous === 'object' && !Array.isArray(previous) ? previous : {}),
      chapterReturnSessionId: navigation.sessionId,
    },
  };
}
