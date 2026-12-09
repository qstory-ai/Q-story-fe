import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import { useNavigate, useLocation } from 'react-router-dom';

import { AppNavShell, ErrorState, FILTER_CHIP_ROW_GAP, FilterChip, LoadingState, PillTabs, SearchField, type PillTabOption, StoryCard } from '@/shared/ui';
import { messageForError } from '@/shared/api';
import { dashboardNavItems, useAuth, useRoleGuard, type AuthState } from '@/entities/auth';
import { listStories, unlockStateFor, type StoryCatalogEntry } from '@/entities/story';
import { storyDestination } from '@/features/story-library';
import { useBookmarks } from '@/entities/bookmark';
import { completedOnly, listStoryCompletions, type StoryCompletionSummary } from '@/entities/story-completion';
import { EmptyBlock, WorkspaceCard, WorkspaceHeader, WorkspacePage } from '@/widgets/tutor-workspace';

type Tab = 'all' | 'saved' | 'recent';
type CatalogLoad = { status: 'loading' } | { status: 'ready'; stories: StoryCatalogEntry[] } | { status: 'error'; message: string };
type CompletionsLoad = { status: 'loading' } | { status: 'ready'; completions: StoryCompletionSummary[] } | { status: 'error' };

const TABS: ReadonlyArray<PillTabOption<Tab>> = [
  { value: 'all', label: '전체 작품' },
  { value: 'saved', label: '저장한 작품' },
  { value: 'recent', label: '최근 본 작품' },
];

/**
 * IA 선생님용 "[2] 서재" 화면. 부모 LibraryPage와 구조는 같지만 서브탭이 세 개다:
 *   - 전체: 카탈로그 전체
 *   - 저장한 작품: useBookmarks() (부모와 같은 저장소를 공유하지만 계정 단위라 결과는 다름)
 *   - 최근 본 작품: IA 팀 논의 결과 "수업에 사용한 기록 기준" - story-completion을 dedupe해 사용.
 *     열람 기준으로 하면 세션마다 서버 요청이 필요해 편의성 대비 비용이 커서 이 방식.
 */
export function TutorLibraryPage() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { state } = useAuth();
  // 칸 수는 창이 아니라 카드 안쪽 폭으로 정한다 - 왼쪽 내비게이션이 있어도 표지가 너무 좁아지지 않게.
  const [gridWidth, setGridWidth] = useState(0);
  const columns = gridWidth >= 1200 ? 4 : gridWidth >= 760 ? 3 : gridWidth >= 440 ? 2 : 1;
  const bookmarks = useBookmarks();

  const [catalog, setCatalog] = useState<CatalogLoad>({ status: 'loading' });
  const [completions, setCompletions] = useState<CompletionsLoad>({ status: 'loading' });
  const [tab, setTab] = useState<Tab>('all');
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<string | null>(null);
  const [catalogReload, setCatalogReload] = useState(0);

  useRoleGuard(navigate, ['TUTOR']);

  useEffect(() => {
    let cancelled = false;
    listStories()
      .then((stories) => {
        if (!cancelled) setCatalog({ status: 'ready', stories });
      })
      .catch((failure: unknown) => {
        if (cancelled) return;
        setCatalog({
          status: 'error',
          message: messageForError(failure, '이야기 목록을 불러오지 못했어요. 네트워크 상태를 확인해 주세요.'),
        });
      });
    return () => {
      cancelled = true;
    };
  }, [catalogReload]);

  const token = state.status === 'authenticated' ? state.token : null;

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    listStoryCompletions(token)
      .then((list) => {
        if (!cancelled) setCompletions({ status: 'ready', completions: list });
      })
      .catch(() => {
        if (!cancelled) setCompletions({ status: 'error' });
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  // 빈 배열 참조를 안정적으로 유지해 아래 useMemo들이 매 렌더 다시 계산되지 않게 한다.
  const allStories = useMemo(
    () => (catalog.status === 'ready' ? catalog.stories : []),
    [catalog],
  );
  const availableCategories = useMemo(() => uniqueCategories(allStories), [allStories]);
  const storyById = useMemo(() => Object.fromEntries(allStories.map((s) => [s.storyId, s])), [allStories]);

  const bookmarkedIds = useMemo(() => new Set(bookmarks.bookmarks.map((b) => b.storyId)), [bookmarks.bookmarks]);
  const recentIds = useMemo(() => {
    if (completions.status !== 'ready') return [] as string[];
    // 완료 기록을 최신순으로 정렬해 dedupe하되 첫 등장 순서를 유지 - "가장 최근에 본" 순서.
    const seen = new Set<string>();
    const ordered: string[] = [];
    for (const completion of completedOnly(completions.completions).sort((a, b) => (b.completedAt > a.completedAt ? 1 : -1))) {
      if (seen.has(completion.storyId)) continue;
      seen.add(completion.storyId);
      ordered.push(completion.storyId);
    }
    return ordered;
  }, [completions]);

  const filtered = useMemo(
    () => applyFilters(pickForTab({ tab, allStories, bookmarkedIds, recentIds, storyById }), query, category),
    [tab, allStories, bookmarkedIds, recentIds, storyById, query, category],
  );

  // 탭 라벨 옆 개수 뱃지용 - 각 탭의 "필터 이전" 총 개수. 검색/카테고리 필터는 뱃지 카운트에
  // 반영하지 않는다: 뱃지는 "이 탭에 총 얼마나 있는가"를 알려 주는 지표이지 현재 필터 결과가 아님.
  const tabCounts = useMemo<Record<Tab, number>>(() => ({
    all: allStories.length,
    saved: pickForTab({ tab: 'saved', allStories, bookmarkedIds, recentIds, storyById }).length,
    recent: pickForTab({ tab: 'recent', allStories, bookmarkedIds, recentIds, storyById }).length,
  }), [allStories, bookmarkedIds, recentIds, storyById]);

  const clearFilters = () => { setQuery(''); setCategory(null); };
  const goToAll = () => setTab('all');

  if (state.status !== 'authenticated') return null;

  return (
    <AppNavShell tone="warm" items={dashboardNavItems(state.user, navigate, pathname)} onBack={() => navigate('/tutor')}>
      <WorkspacePage>
        <WorkspaceHeader eyebrow="선생님 · 서재" title="서재" subtitle="다음 수업에 쓸 이야기를 미리 살펴보고 저장해 두세요.">
          <SearchField
            value={query}
            onChangeText={setQuery}
            placeholder="이야기 제목이나 설명을 검색해요"
            accessibilityLabel="이야기 검색"
          />
        </WorkspaceHeader>

        <WorkspaceCard>
          <View style={styles.controls}>
            <PillTabs
              accessibilityLabel="서재 보기"
              value={tab}
              onChange={setTab}
              options={TABS.map((entry) => ({ ...entry, count: tabCounts[entry.value] }))}
              // 탭을 바꾸면 목록을 다시 그리므로 화살표는 포커스만, Enter/Space로 선택.
              activation="manual"
            />

            {availableCategories.length > 0 ? (
              <View style={styles.categoryRow}>
                <FilterChip label="전체" selected={category === null} onPress={() => setCategory(null)} />
                {availableCategories.map((cat) => (
                  <FilterChip
                    key={cat}
                    label={cat}
                    selected={category === cat}
                    onPress={() => setCategory(cat === category ? null : cat)}
                  />
                ))}
              </View>
            ) : null}
          </View>

          <View onLayout={(event: LayoutChangeEvent) => setGridWidth(Math.round(event.nativeEvent.layout.width))}>
            {catalog.status === 'loading' ? (
              <LoadingState label="이야기를 불러오는 중이에요…" />
            ) : catalog.status === 'error' ? (
              <ErrorState message={catalog.message} onRetry={() => setCatalogReload((n) => n + 1)} />
            ) : filtered.length === 0 ? (
              <EmptyForTab
                tab={tab}
                query={query}
                category={category}
                onClearFilters={clearFilters}
                onGoToAll={goToAll}
              />
            ) : (
              <View style={styles.grid}>
                {filtered.map((story) => (
                  <View key={story.storyId} style={[styles.cardSlot, { width: `${100 / columns}%` }]}>
                    <StoryCardWithLink
                      story={story}
                      auth={state}
                      navigate={navigate}
                      onUnbookmark={tab === 'saved' ? () => bookmarks.toggle(story.storyId) : undefined}
                    />
                  </View>
                ))}
              </View>
            )}
          </View>
        </WorkspaceCard>
      </WorkspacePage>
    </AppNavShell>
  );
}

/* -------------------------------------------------------------- inner UI */

function StoryCardWithLink({
  story,
  auth,
  navigate,
  onUnbookmark,
}: {
  story: StoryCatalogEntry;
  auth: AuthState;
  navigate: (path: string) => void;
  onUnbookmark?: () => void;
}) {
  const locked = unlockStateFor(story, auth) === 'locked';
  return (
    <StoryCard
      title={story.title}
      coverImageUrl={story.coverImageUrl}
      description={story.description}
      category={story.category}
      locked={locked}
      lockedCaption={locked ? '이용권으로 잠금 해제' : undefined}
      onRemove={onUnbookmark}
      removeLabel={onUnbookmark ? `${story.title} 저장 해제` : undefined}
      // 베타 스토리도 /demo가 아니라 상세로 보낸다(로그인 상태) - /demo는 수업을 모르므로 반 선택
      // (StoryDetailPage의 ClassLessonStartModal)을 거쳐 반 수업을 만들어야 완주 기록이 반에 남는다.
      onPress={() => navigate(storyDestination(story, auth))}
    />
  );
}

function EmptyForTab({
  tab,
  query,
  category,
  onClearFilters,
  onGoToAll,
}: {
  tab: Tab;
  query: string;
  category: string | null;
  onClearFilters: () => void;
  onGoToAll: () => void;
}) {
  const filtered = query.trim().length > 0 || category !== null;
  const caption =
    filtered ? '검색·필터에 맞는 이야기가 없어요.' :
    tab === 'saved' ? '저장한 이야기가 없어요. 마음에 드는 작품 상세에서 “저장하기”를 눌러 담아 보세요.' :
    tab === 'recent' ? '최근에 사용한 이야기가 없어요. 학생과 함께 이야기를 진행하면 여기에 쌓여요.' :
    '이야기가 없어요.';
  // LibraryPage와 동일 정책: 필터 걸린 상태는 "필터 해제", 필터 없는 서브탭은 "전체 이야기 보기".
  const showClearFilters = filtered;
  const showGoToAll = !filtered && tab !== 'all';
  return (
    <EmptyBlock
      icon={filtered ? 'search' : tab === 'saved' ? 'book' : tab === 'recent' ? 'clock' : 'book'}
      title={caption}
      cta={
        showClearFilters
          ? { label: '필터 해제', onPress: onClearFilters }
          : showGoToAll
            ? { label: '전체 이야기 보기', onPress: onGoToAll }
            : undefined
      }
    />
  );
}

/* -------------------------------------------------------------- helpers */

function uniqueCategories(stories: StoryCatalogEntry[]): string[] {
  const set = new Set<string>();
  for (const story of stories) if (story.category) set.add(story.category);
  return Array.from(set).sort();
}

function pickForTab({
  tab,
  allStories,
  bookmarkedIds,
  recentIds,
  storyById,
}: {
  tab: Tab;
  allStories: StoryCatalogEntry[];
  bookmarkedIds: Set<string>;
  recentIds: string[];
  storyById: Record<string, StoryCatalogEntry>;
}): StoryCatalogEntry[] {
  switch (tab) {
    case 'saved':
      return Array.from(bookmarkedIds)
        .map((id) => storyById[id])
        .filter((story): story is StoryCatalogEntry => Boolean(story));
    case 'recent':
      return recentIds
        .map((id) => storyById[id])
        .filter((story): story is StoryCatalogEntry => Boolean(story));
    case 'all':
    default:
      return allStories;
  }
}

function applyFilters(
  stories: StoryCatalogEntry[],
  query: string,
  category: string | null,
): StoryCatalogEntry[] {
  const normalized = query.trim().toLowerCase();
  return stories.filter((story) => {
    if (category && story.category !== category) return false;
    if (!normalized) return true;
    const hay = `${story.title} ${story.description ?? ''} ${story.category ?? ''}`.toLowerCase();
    return hay.includes(normalized);
  });
}

const styles = StyleSheet.create({
  controls: { gap: 16 },
  categoryRow: { flexDirection: 'row', gap: 8, rowGap: FILTER_CHIP_ROW_GAP, flexWrap: 'wrap' }, // 칩이 여러 줄로 감길 때 터치 영역(44)이 겹치지 않게
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -8 },
  cardSlot: { padding: 8 },
});
