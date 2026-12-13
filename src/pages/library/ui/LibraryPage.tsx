import { useEffect, useMemo, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useLocation, useNavigate } from 'react-router-dom';

import { AppNavShell, ErrorState, Icon, LoadingState, WebPillButton, kidAsset, webColors as C } from '@/shared/ui';
import { messageForError } from '@/shared/api';
import { dashboardNavItems, useAuth, useRoleGuard, type AuthState } from '@/entities/auth';
import { listStories, unlockStateFor, type StoryCatalogEntry } from '@/entities/story';
import { startFromLibraryCard, storyPlayPath } from '@/features/story-library';
import { ChildPickerModal } from '@/features/child-selector';
import { primeResponseAudio } from '@/shared/lib';
import { useChildren, type Child } from '@/entities/child';
import { completedOnly, listStoryCompletions, type StoryCompletionSummary } from '@/entities/story-completion';
import { loadLocalStoryProgress, progressForSelectedChild, type LocalStoryProgress } from '@/entities/analytics';
import { mergeReadingShelves, useChildReadingProgress } from '@/entities/reading-progress';
import { listCredentials, type IssuedCredential } from '@/entities/credential';
import { CredentialMiniCard } from '@/widgets/credential';
import { DASHBOARD_CONTENT_MAX, DASHBOARD_CONTENT_PADDING, DashCard, DashCover, DashHeading, DashNote, dashText, useDashboardWidth } from '@/widgets/parent-dashboard-kit';

import { applyQuery, bylineFor, pickForTab, sortStories, type LibrarySort, type LibraryTab } from '../model/library-list';

type CatalogLoad = { status: 'loading' } | { status: 'ready'; stories: StoryCatalogEntry[] } | { status: 'error'; message: string };
type CredentialsLoad = { status: 'loading' } | { status: 'ready'; credentials: IssuedCredential[] } | { status: 'error' };
type CompletionsLoad = { status: 'loading' } | { status: 'ready'; completions: StoryCompletionSummary[] } | { status: 'error' };

const TABS: ReadonlyArray<{ value: LibraryTab; label: string }> = [
  { value: 'all', label: '전체' },
  { value: 'in-progress', label: '읽는 중' },
  { value: 'read', label: '읽기 완료' },
];

const SORTS: ReadonlyArray<{ value: LibrarySort; label: string; icon: string }> = [
  { value: 'popular', label: '인기순', icon: 'popular' },
  { value: 'latest', label: '최신순', icon: 'latest' },
];

/**
 * 정렬 토글. 리포트 탭 구분 버튼(PAR-10A)과 같은 알약 모양이다.
 * 고른 쪽은 보라 채움과 흰 글자, 나머지는 투명 바탕에 회색 글자. 아이콘도 색이 다른 그림을 바꿔 끼운다.
 */
function SortToggle({ value, onChange }: { value: LibrarySort; onChange: (next: LibrarySort) => void }) {
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel="정렬" style={styles.segment}>
      {SORTS.map((entry) => {
        const selected = entry.value === value;
        return (
          <Pressable
            key={entry.value}
            accessibilityRole="radio"
            accessibilityLabel={entry.label}
            accessibilityState={{ checked: selected }}
            onPress={() => onChange(entry.value)}
            style={[styles.segmentItem, selected && styles.segmentItemActive]}
          >
            <Image source={{ uri: kidAsset(`library/sort-${entry.icon}-${selected ? 'on' : 'off'}.svg`) }} style={styles.sortIcon} />
            <Text style={[styles.segmentLabel, selected && styles.segmentLabelActive]}>{entry.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/**
 * 서재. 보호자 대시보드(리포트 탭 PAR-10A)와 같은 모양으로 옮겼다. 왼쪽 내비(AppNavShell) 옆에 흰 카드 셋 - 제목·검색, 자격증, 탭·정렬·책 격자.
 * 예전 하단 내비(홈·서재·마이)는 AppNavShell 내비가 같은 길을 맡는다.
 * 탭마다 자료가 다르다.
 *   - 전체: listStories() 카탈로그
 *   - 읽는 중: 이 기기의 LocalStoryProgress 하나에 고른 아이의 서버 진행을 더한 것
 *   - 읽기 완료: listStoryCompletions() 를 storyId로 묶어 카탈로그와 맞춘 것에 서버 진행의 완독을 더한 것
 * 서버 진행을 못 받으면 예전처럼 기기 기록과 완주 기록만 쓴다.
 * 목록은 정렬 토글(인기순·최신순)을 따른다. 서버가 정렬 값을 아직 안 주어서 지금은 둘 다 가나다순과 같다.
 */
export function LibraryPage() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { state } = useAuth();
  const { width, onLayout } = useDashboardWidth();
  const { selectedChild, children: myChildren } = useChildren();

  const [catalog, setCatalog] = useState<CatalogLoad>({ status: 'loading' });
  const [completions, setCompletions] = useState<CompletionsLoad>({ status: 'loading' });
  const progress = useMemo(
    () => progressForSelectedChild(loadLocalStoryProgress(), myChildren.map((child) => child.id), selectedChild?.id),
    [myChildren, selectedChild?.id],
  );
  const [pickerStoryId, setPickerStoryId] = useState<string | null>(null);
  const [tab, setTab] = useState<LibraryTab>('all');
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<LibrarySort>('popular');
  const [catalogReload, setCatalogReload] = useState(0);

  useRoleGuard(navigate, ['PARENT']);
  const token = state.status === 'authenticated' ? state.token : null;

  useEffect(() => {
    if (!token) return;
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
  }, [catalogReload, token]);

  const selectedChildId = selectedChild?.id ?? null;
  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    // 고른 아이가 있으면 그 아이 완주만 본다. 리포트 화면과 같은 규칙이다.
    const filters = selectedChildId ? { childId: selectedChildId } : undefined;
    listStoryCompletions(token, filters)
      .then((list) => {
        if (!cancelled) setCompletions({ status: 'ready', completions: list });
      })
      .catch(() => {
        // 읽기 완료 탭이 잠깐 비어 보이는 편이 흰 화면보다 낫다.
        if (!cancelled) setCompletions({ status: 'error' });
      });
    return () => {
      cancelled = true;
    };
  }, [token, selectedChildId]);

  const allStories = useMemo(() => (catalog.status === 'ready' ? catalog.stories : []), [catalog]);
  // 고른 아이의 서버 진행. 실패하거나 아이가 없으면 null이라 아래 합치기가 기기 기록만 쓴다.
  const serverProgress = useChildReadingProgress(token, selectedChildId);
  const { readStoryIds, inProgressStoryIds } = useMemo(
    () =>
      mergeReadingShelves({
        server: serverProgress,
        localInProgressStoryId: progress?.storyId ?? null,
        localReadStoryIds: completions.status === 'ready' ? completedOnly(completions.completions).map((c) => c.storyId) : [],
      }),
    [serverProgress, progress, completions],
  );

  const visible = useMemo(
    () => sortStories(applyQuery(pickForTab({ tab, allStories, readStoryIds, inProgressStoryIds }), query), sort),
    [tab, allStories, readStoryIds, inProgressStoryIds, query, sort],
  );

  if (state.status !== 'authenticated') return null;

  const compact = width < 640;
  const searching = query.trim().length > 0;
  const emptyCaption = searching
    ? '검색에 맞는 이야기가 없어요.'
    : tab === 'in-progress'
      ? '읽는 중인 이야기가 없어요.'
      : tab === 'read'
        ? '아직 끝까지 읽은 이야기가 없어요.'
        : '이야기가 없어요.';
  // 카드 안쪽 여백(좌우 44, 좁으면 20)과 테두리(1 x 2)를 뺀 폭.
  const gridInner = width - (compact ? 40 : 88) - 2;
  // 시안 책 카드는 268 폭이다. 그 폭 근처로 열 수를 고르고 남는 폭을 고루 나눈다.
  const columns = Math.max(2, Math.floor((gridInner + GRID_GAP) / (BOOK_CARD_TARGET + GRID_GAP)));
  const cardWidth = Math.floor((gridInner - GRID_GAP * (columns - 1)) / columns);

  return (
    <AppNavShell tone="warm" items={dashboardNavItems(state.user, navigate, pathname)}>
      <View style={styles.content} onLayout={onLayout}>
        <DashCard style={[styles.headCard, compact && styles.cardCompact]}>
          <View style={styles.headText}>
            <Text accessibilityRole="header" style={styles.title}>
              서재
            </Text>
            <Text style={styles.subtitle}>아이와 함께 읽을 이야기를 골라 보세요.</Text>
          </View>
          <View style={[styles.search, compact && styles.searchCompact]}>
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="단이와 두두의 모험을 함께 따라가봐요."
              placeholderTextColor={C.neutral400}
              accessibilityLabel="이야기 검색"
              style={styles.searchInput}
            />
            <Icon name="search" size={24} color={C.neutral500} />
          </View>
        </DashCard>

        {selectedChildId ? (
          <CredentialShelf key={selectedChildId} childId={selectedChildId} childName={selectedChild?.name ?? null} compact={compact} />
        ) : null}

        <DashCard style={compact && styles.cardCompact}>
          <View style={styles.toolbar}>
            <View accessibilityRole="tablist" style={styles.segment}>
              {TABS.map((entry) => {
                const selected = entry.value === tab;
                return (
                  <Pressable
                    key={entry.value}
                    accessibilityRole="tab"
                    accessibilityLabel={entry.label}
                    accessibilityState={{ selected }}
                    onPress={() => setTab(entry.value)}
                    style={[styles.segmentItem, selected && styles.segmentItemActive]}
                  >
                    <Text style={[styles.segmentLabel, selected && styles.segmentLabelActive]}>{entry.label}</Text>
                  </Pressable>
                );
              })}
            </View>
            <SortToggle value={sort} onChange={setSort} />
          </View>

          {catalog.status === 'loading' ? (
            <LoadingState label="이야기를 불러오는 중이에요…" />
          ) : catalog.status === 'error' ? (
            <ErrorState message={catalog.message} onRetry={() => setCatalogReload((n) => n + 1)} />
          ) : visible.length === 0 ? (
            <DashNote title={emptyCaption}>
              {searching ? (
                <WebPillButton label="검색 지우기" variant="secondary" onPress={() => setQuery('')} style={styles.emptyAction} />
              ) : tab !== 'all' ? (
                <WebPillButton label="전체 이야기 보기" variant="secondary" onPress={() => setTab('all')} style={styles.emptyAction} />
              ) : null}
            </DashNote>
          ) : (
            <View style={styles.grid}>
              {visible.map((story) => (
                <BookCard
                  key={story.storyId}
                  story={story}
                  width={cardWidth}
                  auth={state}
                  myChildren={myChildren}
                  progress={progress}
                  onNavigate={navigate}
                  onPickChild={setPickerStoryId}
                />
              ))}
            </View>
          )}
        </DashCard>
      </View>

      <ChildPickerModal
        visible={pickerStoryId !== null}
        subtitle="누구의 이야기를 이어서 읽을까요?"
        onClose={() => setPickerStoryId(null)}
        onSelected={(child) => {
          const storyId = pickerStoryId;
          setPickerStoryId(null);
          if (storyId) navigate(storyPlayPath(storyId, { childId: child.id, resume: progress?.storyId === storyId && progress.childId === child.id }));
        }}
      />
    </AppNavShell>
  );
}

const GRID_GAP = 24;
const BOOK_CARD_TARGET = 268;

/**
 * 고른 아이의 자격증 모음. 활동을 마치면 서버가 발급해 둔 카드를 최근 순으로 가로로 늘어놓는다.
 * 못 불러와도 책 목록은 그대로 보이게 이 칸만 안내 글로 바꾼다.
 */
function CredentialShelf({ childId, childName, compact }: { childId: string; childName: string | null; compact: boolean }) {
  const [load, setLoad] = useState<CredentialsLoad>({ status: 'loading' });
  const [reload, setReload] = useState(0);

  useEffect(() => {
    // 아이가 바뀌면 key로 새로 그려서 loading부터 시작한다. 다시 시도는 누를 때 loading으로 바꾼다.
    const controller = new AbortController();
    listCredentials({ childId }, controller.signal)
      .then((credentials) => setLoad({ status: 'ready', credentials }))
      .catch(() => {
        if (!controller.signal.aborted) setLoad({ status: 'error' });
      });
    return () => controller.abort();
  }, [childId, reload]);

  const caption = (text: string) => <Text style={styles.caption}>{text}</Text>;

  return (
    <DashCard style={[styles.shelfCard, compact && styles.cardCompact]}>
      <DashHeading
        icon="sparkles"
        title={childName ? `${childName}의 자격증` : '내 자격증'}
        right={load.status === 'ready' && load.credentials.length > 0 ? caption(`${load.credentials.length}개`) : undefined}
      />
      {load.status === 'loading' ? (
        caption('자격증을 불러오는 중이에요…')
      ) : load.status === 'error' ? (
        <Pressable accessibilityRole="button" onPress={() => {
            setLoad({ status: 'loading' });
            setReload((n) => n + 1);
          }}>
          {caption('자격증을 불러오지 못했어요. 눌러서 다시 시도해 주세요.')}
        </Pressable>
      ) : load.credentials.length === 0 ? (
        caption('아직 받은 자격증이 없어요. 독서 후 활동을 마치면 여기에 모여요.')
      ) : (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 16, paddingBottom: 8 }}>
          {load.credentials.map((credential, index) => (
            <CredentialMiniCard key={credential.id ?? `${credential.job}-${index}`} credential={credential} />
          ))}
        </ScrollView>
      )}
    </DashCard>
  );
}

/** 책 카드. 흰 카드 안에 세로 표지(시안 236:322)와 제목, 저자(없으면 갈래). 폭은 격자 열 수에 맞춘다. */
function BookCard({
  story,
  width,
  auth,
  myChildren,
  progress,
  onNavigate,
  onPickChild,
}: {
  story: StoryCatalogEntry;
  width: number;
  auth: AuthState;
  myChildren: readonly Child[];
  progress: LocalStoryProgress | null;
  onNavigate: (path: string) => void;
  onPickChild: (storyId: string) => void;
}) {
  const locked = unlockStateFor(story, auth) === 'locked';
  // 저자 자리. 서버가 저자를 주기 전까지는 갈래가 들어간다.
  const byline = bylineFor(story);
  const coverWidth = width - 32;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={locked ? `${story.title}, 이용권으로 잠금 해제` : story.title}
      onPress={() => {
        // 읽는 중 카드는 상세를 거치지 않고 바로 이어 읽는다. 누르는 순간 소리를 먼저 준비한다(iOS).
        primeResponseAudio();
        const decision = startFromLibraryCard({ story, auth, children: myChildren, progress });
        if (decision.kind === 'navigate') onNavigate(decision.path);
        else onPickChild(story.storyId);
      }}
      style={({ pressed }) => [styles.card, { width }, pressed && styles.pressed]}
    >
      <View>
        <DashCover uri={story.coverImageUrl} width={coverWidth} height={Math.round((coverWidth * 322) / 236)} radius={24} label={`${story.title} 표지 그림`} />
        {locked ? (
          <View style={styles.lock}>
            <Icon name="lock" size={16} color={C.white} />
          </View>
        ) : null}
      </View>
      <View style={styles.cardText}>
        <Text numberOfLines={1} style={styles.cardTitle}>
          {story.title}
        </Text>
        {byline ? (
          <Text numberOfLines={1} style={styles.cardByline}>
            {byline}
          </Text>
        ) : null}
        {auth.status === 'authenticated' && auth.user.role === 'PARENT' && story.homeExperienceAvailable ? (
          <Text style={styles.cardHome}>수업 동화 · 집에서도 무료</Text>
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: {
    flex: 1,
    width: '100%',
    maxWidth: DASHBOARD_CONTENT_MAX,
    alignSelf: 'center',
    paddingHorizontal: DASHBOARD_CONTENT_PADDING,
    paddingTop: 48,
    paddingBottom: 64,
    gap: 24,
  },
  cardCompact: { paddingHorizontal: 20, paddingVertical: 20, gap: 18, borderRadius: 24 },
  headCard: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 24 },
  headText: { gap: 4, flexShrink: 1 },
  title: { ...dashText.h3, color: C.neutral900 },
  subtitle: { ...dashText.bodySRegular, color: C.neutral700 },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    width: 640,
    maxWidth: '100%',
    minHeight: 64,
    gap: 12,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: C.neutral200,
    backgroundColor: C.purple50,
    paddingLeft: 28,
    paddingRight: 24,
  },
  searchCompact: { width: '100%' },
  searchInput: { flex: 1, minWidth: 0, height: 60, ...dashText.bodyMRegular, color: C.neutral900, outlineStyle: 'none' } as never,
  shelfCard: { gap: 24 },
  caption: { fontSize: 18, lineHeight: 28, fontWeight: '400', color: C.neutral500 },
  toolbar: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  segment: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, padding: 6, borderRadius: 999, backgroundColor: C.neutral100 },
  segmentItem: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 54, borderRadius: 999, paddingHorizontal: 24, paddingVertical: 12 },
  segmentItemActive: { backgroundColor: C.purple500 },
  segmentLabel: { ...dashText.bodyM, color: C.neutral700 },
  segmentLabelActive: { color: C.neutral50 },
  sortIcon: { width: 18, height: 18 },
  emptyAction: { marginTop: 10 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: GRID_GAP },
  card: { gap: 16, paddingTop: 16, paddingHorizontal: 16, paddingBottom: 20, borderRadius: 32, borderWidth: 1, borderColor: C.neutral200, backgroundColor: C.white },
  cardText: { gap: 4, paddingHorizontal: 4 },
  cardTitle: { ...dashText.bodyM, color: C.neutral900 },
  cardByline: { ...dashText.sub, color: C.neutral500 },
  cardHome: { ...dashText.sub, fontWeight: '700', color: C.purple500 },
  lock: {
    position: 'absolute',
    top: 10,
    right: 10,
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(39,34,45,0.55)',
  },
  pressed: { opacity: 0.9, transform: [{ scale: 0.98 }] },
});
