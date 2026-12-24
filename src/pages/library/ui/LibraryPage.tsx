import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useLocation, useNavigate } from 'react-router-dom';

import { AppNavShell, ErrorState, Icon, LoadingState, WebPillButton, kidWebColor, webColors as C } from '@/shared/ui';
import { messageForError } from '@/shared/api';
import { dashboardNavItems, useAuth, useRoleGuard } from '@/entities/auth';
import { afterReadingKinds, fetchStoryChapters, listStories, opensOnLabel, orderedChapters, unlockStateFor, type StoryCatalogEntry, type StoryChapter } from '@/entities/story';
import { startFromLibraryCard, storyPlayPath } from '@/features/story-library';
import { ChildPickerModal } from '@/features/child-selector';
import { primeResponseAudio } from '@/shared/lib';
import { ChildAvatar, useChildren, type Child } from '@/entities/child';
import { completedOnly, listStoryCompletions, type StoryCompletionSummary } from '@/entities/story-completion';
import { loadLocalStoryProgress, progressForSelectedChild } from '@/entities/analytics';
import { chapterPosition, mergeReadingShelves, readingProgressFor, useChildReadingProgress } from '@/entities/reading-progress';
import { listStoryActivities } from '@/entities/story-activity';
import { listCredentials, type IssuedCredential } from '@/entities/credential';
import { CredentialMiniCard } from '@/widgets/credential';
import { DASHBOARD_CONTENT_MAX, DASHBOARD_CONTENT_PADDING, DashCard, DashCover, DashHeading, dashText, useDashboardWidth } from '@/widgets/parent-dashboard-kit';

import {
  afterReadingPathFor,
  applyQuery,
  bookCardChips,
  bookCardStage,
  emptyShelfCaption,
  finishedActivityCounts,
  pickForTab,
  resumeCtaLabel,
  sortStories,
  tabCounts,
  type BookCardChip,
  type LibraryTab,
} from '../model/library-list';

type CatalogLoad = { status: 'loading' } | { status: 'ready'; stories: StoryCatalogEntry[] } | { status: 'error'; message: string };
type CredentialsLoad = { status: 'loading' } | { status: 'ready'; credentials: IssuedCredential[] } | { status: 'error' };
type CompletionsLoad = { status: 'loading' } | { status: 'ready'; completions: StoryCompletionSummary[] } | { status: 'error' };

const TABS: ReadonlyArray<{ value: LibraryTab; label: string }> = [
  { value: 'all', label: '전체' },
  { value: 'in-progress', label: '읽는 중' },
  { value: 'read', label: '다 읽음' },
];

/**
 * 서재(피그마 12-21 개편 LIB-00 · LIB-01 · LIB-04 · LIB-05). 흰 카드 셋이다. 제목 · 아이 칩 · 검색, 자격증, 상태 탭 · 책 목록.
 * 상태 탭에는 칸마다 책 수가 붙고, 책은 한 줄에 둘씩 가로 카드(표지 · 칩 · 제목 · 소개 · 버튼)로 놓인다.
 * 시안의 「읽기 완료」는 서재 안에서 「다 읽음」으로 맞췄다.
 * 목록이 비면 카드에는 탭만 두고 그 아래 가운데에 안내 글을 쓴다.
 * 정렬 토글은 시안에서 빠졌다. 목록은 인기순(읽기 시작한 아이 수)으로 둔다.
 * 시안의 「책장 | 내 작품」 전환은 내 작품 화면이 아직 없어서 넣지 않았다. 그때까지 자격증 칸을 남겨 둔다.
 * 탭마다 자료가 다르다.
 *   - 전체: listStories() 카탈로그
 *   - 읽는 중: 이 기기의 LocalStoryProgress 하나에 고른 아이의 서버 진행을 더한 것
 *   - 다 읽음: listStoryCompletions() 를 storyId로 묶어 카탈로그와 맞춘 것에 서버 진행의 완독을 더한 것
 * 서버 진행을 못 받으면 예전처럼 기기 기록과 완주 기록만 쓴다.
 */
export function LibraryPage() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { state } = useAuth();
  const { width, onLayout } = useDashboardWidth();
  const { selectedChild, children: myChildren, selectChild } = useChildren();

  const [catalog, setCatalog] = useState<CatalogLoad>({ status: 'loading' });
  const [completions, setCompletions] = useState<CompletionsLoad>({ status: 'loading' });
  const progress = useMemo(
    () => progressForSelectedChild(loadLocalStoryProgress(), myChildren.map((child) => child.id), selectedChild?.id),
    [myChildren, selectedChild?.id],
  );
  const [pickerStoryId, setPickerStoryId] = useState<string | null>(null);
  const [tab, setTab] = useState<LibraryTab>('all');
  const [query, setQuery] = useState('');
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
        // 다 읽음 탭이 잠깐 비어 보이는 편이 흰 화면보다 낫다.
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

  // 고른 아이가 마친 독후활동(LIB-01 「독후활동 N개 완료」). 못 받으면 칩만 빠진다.
  const [activityCounts, setActivityCounts] = useState<{ childId: string; counts: Map<string, number> } | null>(null);
  useEffect(() => {
    if (!token || !selectedChildId) return;
    let cancelled = false;
    listStoryActivities(token, selectedChildId)
      .then((records) => {
        if (!cancelled) setActivityCounts({ childId: selectedChildId, counts: finishedActivityCounts(records) });
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [token, selectedChildId]);
  const finishedActivities = activityCounts && activityCounts.childId === selectedChildId ? activityCounts.counts : null;

  // 읽는 중인 책은 「N장부터 이어 읽기」를 쓰려고 가벼운 장 목록만 받는다. 못 받으면 「이어 읽기」로 둔다.
  const [chapters, setChapters] = useState<Record<string, StoryChapter[] | null>>({});
  useEffect(() => {
    const missing = [...inProgressStoryIds].filter((storyId) => !(storyId in chapters));
    if (missing.length === 0) return;
    let cancelled = false;
    Promise.all(
      missing.map((storyId) =>
        fetchStoryChapters(storyId)
          .then((list) => [storyId, orderedChapters(list)] as const)
          .catch(() => [storyId, null] as const),
      ),
    ).then((entries) => {
      if (!cancelled) setChapters((prev) => ({ ...prev, ...Object.fromEntries(entries) }));
    });
    return () => {
      cancelled = true;
    };
  }, [inProgressStoryIds, chapters]);

  const visible = useMemo(
    () => sortStories(applyQuery(pickForTab({ tab, allStories, readStoryIds, inProgressStoryIds }), query), 'popular'),
    [tab, allStories, readStoryIds, inProgressStoryIds, query],
  );
  const counts = useMemo(
    () => tabCounts({ allStories, readStoryIds, inProgressStoryIds, query }),
    [allStories, readStoryIds, inProgressStoryIds, query],
  );

  if (state.status !== 'authenticated') return null;
  const auth = state;

  // 기록할 아이. 서재에서 고른 아이가 먼저다. 칩·진행도 이 아이 기준이다.
  const playChildId = selectedChildId ?? myChildren[0]?.id ?? null;
  // 이 기기에 남은 진행이 있는 책은 그 진행을 남긴 아이로 바로 이어 읽는다(아이가 애매하면 고르게 한다).
  const startFromCard = (story: StoryCatalogEntry) => {
    primeResponseAudio();
    const decision = startFromLibraryCard({ story, auth, children: myChildren, progress });
    if (decision.kind === 'navigate') navigate(decision.path);
    else setPickerStoryId(story.storyId);
  };
  const play = (path: string) => {
    // 누르는 순간 소리를 먼저 준비한다(iOS).
    primeResponseAudio();
    navigate(path);
  };
  const bookCardProps = (story: StoryCatalogEntry): Pick<BookCardProps, 'chips' | 'actions' | 'locked' | 'onOpen'> => {
    const storyId = story.storyId;
    // 공개일 전인 책은 날짜 칩만 달고 상세로 보낸다. 상세가 「M월 d일에 열려요」를 보여 준다.
    const opensOn = opensOnLabel(story);
    if (opensOn) {
      const toDetail = () => navigate(`/stories/${storyId}`);
      return { chips: [{ label: opensOn, tone: 'sky' }], locked: true, onOpen: toDetail, actions: [] };
    }
    const locked = unlockStateFor(story, auth) === 'locked';
    const stage = locked ? 'new' : bookCardStage(storyId, { readStoryIds, inProgressStoryIds });
    const chips = bookCardChips(stage, finishedActivities?.get(storyId) ?? 0);
    const onOpen = () => startFromCard(story);
    const restart = { label: stage === 'read' ? '다시 읽기' : '처음부터', onPress: () => play(storyPlayPath(storyId, { childId: playChildId, restart: true, from: 'library' })) };
    if (stage === 'reading') {
      const local = progress?.storyId === storyId && 'sceneId' in progress.state ? String(progress.state.sceneId) : null;
      const position = chapterPosition(readingProgressFor(serverProgress, storyId), local);
      const sceneId = position && position !== 'complete' ? position : null;
      const resume = () => {
        if (progress?.storyId === storyId) startFromCard(story);
        else play(storyPlayPath(storyId, { childId: playChildId, sceneId, resume: true, from: 'library' }));
      };
      return {
        chips,
        locked,
        onOpen,
        actions: [
          { label: resumeCtaLabel(chapters[storyId], sceneId), kind: 'primary', onPress: resume },
          { ...restart, kind: 'text' },
        ],
      };
    }
    if (stage === 'read') {
      // 독후활동이 없는 이야기(빈 목록)는 다시 읽기만 남긴다.
      const hasAfterReading = afterReadingKinds(story)?.length !== 0;
      return {
        chips,
        locked,
        onOpen,
        actions: hasAfterReading
          ? [
              { label: '독후활동 하기', kind: 'outline', onPress: () => navigate(afterReadingPathFor(storyId, playChildId)) },
              { ...restart, kind: 'text' },
            ]
          : [{ ...restart, kind: 'primary' }],
      };
    }
    return { chips, locked, onOpen, actions: [{ label: '시작하기', kind: 'primary', onPress: onOpen }] };
  };

  const compact = width < 640;
  const searching = query.trim().length > 0;
  const emptyCaption = emptyShelfCaption(tab, searching);
  // 시안은 한 줄에 카드 둘(사이 20)이다. 좁으면 한 줄에 하나로 내린다.
  const columns = width >= 900 ? 2 : 1;
  const gridInner = width - (compact ? 40 : 88) - 2;
  const cardWidth = Math.floor((gridInner - GRID_GAP * (columns - 1)) / columns);
  const listEmpty = catalog.status === 'ready' && visible.length === 0;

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
          <View style={[styles.headTools, compact && styles.headToolsCompact]}>
            {myChildren.length > 0 ? (
              <View accessibilityRole="radiogroup" accessibilityLabel="아이 고르기" style={styles.childChips}>
                {myChildren.map((child) => (
                  <ChildChip key={child.id} child={child} selected={child.id === selectedChildId} onPress={() => selectChild(child.id)} />
                ))}
              </View>
            ) : null}
            <View style={[styles.search, compact && styles.searchCompact]}>
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder="검색"
                placeholderTextColor={C.neutral400}
                accessibilityLabel="이야기 검색"
                style={styles.searchInput}
              />
              <Icon name="search" size={24} color={C.neutral500} />
            </View>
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
                    accessibilityLabel={`${entry.label} ${counts[entry.value]}권`}
                    accessibilityState={{ selected }}
                    onPress={() => setTab(entry.value)}
                    style={[styles.segmentItem, selected && styles.segmentItemActive]}
                  >
                    <Text style={[styles.segmentLabel, selected && styles.segmentLabelActive]}>{entry.label}</Text>
                    <Text style={[styles.segmentCount, selected && styles.segmentLabelActive]}>{counts[entry.value]}</Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          {catalog.status === 'loading' ? (
            <LoadingState label="이야기를 불러오는 중이에요…" />
          ) : catalog.status === 'error' ? (
            <ErrorState message={catalog.message} onRetry={() => setCatalogReload((n) => n + 1)} />
          ) : listEmpty ? null : (
            <View style={styles.grid}>
              {visible.map((story) => (
                <BookCard
                  key={story.storyId}
                  story={story}
                  width={cardWidth}
                  {...bookCardProps(story)}
                />
              ))}
            </View>
          )}
        </DashCard>

        {/* 빈 목록 안내는 카드 밖 가운데에 둔다(시안 LIB-04 · LIB-05). 검색 중일 때만 되돌릴 버튼을 붙인다. */}
        {listEmpty ? (
          <View style={styles.empty}>
            <Text style={styles.emptyText}>{emptyCaption}</Text>
            {searching ? <WebPillButton label="검색 지우기" variant="secondary" onPress={() => setQuery('')} /> : null}
          </View>
        ) : null}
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

const GRID_GAP = 20;

/** 머리 카드의 아이 칩(시안 LIB-00). 고른 아이는 연보라 바탕에 보라 테두리 3, 이름은 보라 굵게. */
function ChildChip({ child, selected, onPress }: { child: Child; selected: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={child.name}
      accessibilityState={{ checked: selected }}
      onPress={onPress}
      style={({ pressed }) => [styles.childChip, selected && styles.childChipActive, pressed && styles.pressed]}
    >
      <ChildAvatar avatarKey={child.avatarKey} size="chip" />
      <Text numberOfLines={1} style={[styles.childName, selected && styles.childNameActive]}>
        {child.name}
      </Text>
    </Pressable>
  );
}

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
    // 꼬마 기자단은 자격증 하나로 통일했다(QA 12-14). 예전에 받은 기자증(PASS)은 서재에 보이지 않게 뺀다.
    listCredentials({ childId }, controller.signal)
      .then((credentials) => setLoad({ status: 'ready', credentials: credentials.filter((credential) => credential.kind !== 'PASS') }))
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

type BookCardAction = { label: string; kind: 'primary' | 'text' | 'outline'; onPress: () => void };
type BookCardProps = {
  story: StoryCatalogEntry;
  width: number;
  locked: boolean;
  chips: BookCardChip[];
  actions: BookCardAction[];
  /** 표지와 글을 누르면 가는 곳. 읽는 중이면 바로 이어 읽고, 아니면 책 상세(잠겼으면 이용권)다. */
  onOpen: () => void;
};

const CHIP_TONES: Record<BookCardChip['tone'], { backgroundColor: string; color: string }> = {
  orange: { backgroundColor: '#fff5ef', color: kidWebColor.orange600 },
  sky: { backgroundColor: '#f1f9ff', color: '#4299d8' },
  green: { backgroundColor: '#f1fcf6', color: '#5fbe8a' },
};

/**
 * 책 카드(시안 LIB-00 · LIB-01). 왼쪽에 표지 176×240, 오른쪽에 칩 · 제목 · 소개 · 버튼이 놓인 가로 카드다.
 * 읽는 중이면 [N장부터 이어 읽기][처음부터], 다 읽었으면 [독후활동 하기][다시 읽기], 처음이면 [시작하기]다.
 * 버튼이 여럿이라 카드 전체를 하나의 버튼으로 두지 않고 표지와 글만 누를 수 있게 한다.
 */
function BookCard({ story, width, locked, chips, actions, onOpen }: BookCardProps) {
  const narrow = width < 420;
  const coverWidth = narrow ? 120 : 176;
  return (
    <View style={[styles.card, { width, gap: narrow ? 16 : 28 }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={locked ? `${story.title}, 이용권으로 잠금 해제` : `${story.title} 열기`}
        onPress={onOpen}
        style={({ pressed }) => pressed && styles.pressed}
      >
        <DashCover uri={story.coverImageUrl} width={coverWidth} height={Math.round((coverWidth * 240) / 176)} radius={16} label={`${story.title} 표지 그림`} />
        {locked ? (
          <View style={styles.lock}>
            <Icon name="lock" size={16} color={C.white} />
          </View>
        ) : null}
      </Pressable>
      <View style={styles.cardText}>
        <Pressable accessibilityElementsHidden importantForAccessibility="no" onPress={onOpen} style={styles.cardCopy}>
          {chips.length > 0 ? (
            <View style={styles.chips}>
              {chips.map((chip) => (
                <View key={chip.label} style={[styles.chip, { backgroundColor: CHIP_TONES[chip.tone].backgroundColor }]}>
                  <Text style={[styles.chipText, { color: CHIP_TONES[chip.tone].color }]}>{chip.label}</Text>
                </View>
              ))}
            </View>
          ) : null}
          <Text numberOfLines={2} style={styles.cardTitle}>
            {story.title}
          </Text>
          {story.description ? (
            <Text numberOfLines={2} style={styles.cardDescription}>
              {story.description}
            </Text>
          ) : null}
        </Pressable>
        <View style={styles.cardActions}>
          {actions.map((action) => (
            <Pressable
              key={action.label}
              accessibilityRole="button"
              accessibilityLabel={`${story.title}, ${action.label}`}
              onPress={action.onPress}
              style={({ pressed }) => [
                styles.cardCta,
                action.kind === 'text' && styles.cardCtaPlain,
                action.kind === 'outline' && styles.cardCtaOutline,
                pressed && styles.pressed,
              ]}
            >
              <Text
                style={[
                  styles.cardCtaText,
                  action.kind === 'text' && styles.cardCtaPlainText,
                  action.kind === 'outline' && styles.cardCtaOutlineText,
                ]}
              >
                {action.label}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>
    </View>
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
  headTools: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 24 },
  headToolsCompact: { width: '100%' },
  childChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  childChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 54,
    paddingLeft: 4,
    paddingRight: 16,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: C.neutral200,
    backgroundColor: C.white,
  },
  childChipActive: { borderWidth: 3, borderColor: C.purple500, backgroundColor: C.purple50, paddingLeft: 2, paddingRight: 14 },
  childName: { ...dashText.bodyMRegular, color: C.neutral700 },
  childNameActive: { fontWeight: '700', color: kidWebColor.purple600 },
  title: { ...dashText.h3, color: C.neutral900 },
  subtitle: { ...dashText.bodySRegular, color: C.neutral700 },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    width: 320,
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
  segmentItem: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 54, borderRadius: 999, paddingHorizontal: 24, paddingVertical: 12 },
  segmentItemActive: { backgroundColor: C.purple500 },
  segmentLabel: { ...dashText.bodyM, color: C.neutral700 },
  segmentCount: { ...dashText.bodyMRegular, color: C.neutral700 },
  segmentLabelActive: { color: C.neutral50 },
  empty: { alignItems: 'center', gap: 20, paddingVertical: 120 },
  emptyText: { ...dashText.h4, color: kidWebColor.neutral600, textAlign: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: GRID_GAP },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 24,
    paddingLeft: 24,
    paddingRight: 28,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: C.neutral200,
    backgroundColor: C.white,
  },
  cardText: { flex: 1, minWidth: 0, alignItems: 'flex-start', gap: 20 },
  cardCopy: { gap: 8, alignSelf: 'stretch' },
  // 시안 LIB-01 칩: 좌우 14 · 위아래 5, 글 17 굵게.
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 6 },
  chip: { paddingHorizontal: 14, paddingVertical: 5, borderRadius: 999 },
  chipText: { fontSize: 17, lineHeight: 26, fontWeight: '700' },
  cardTitle: { ...dashText.h3s, color: C.neutral900 },
  cardDescription: { ...dashText.bodySRegular, color: kidWebColor.neutral600 },
  cardActions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  cardCta: { minHeight: 56, justifyContent: 'center', paddingHorizontal: 28, borderRadius: 999, backgroundColor: C.purple500 },
  cardCtaPlain: { paddingHorizontal: 16, backgroundColor: 'transparent' },
  cardCtaOutline: { borderWidth: 2, borderColor: '#d5c5f5', backgroundColor: C.white },
  cardCtaText: { ...dashText.bodyS, color: C.neutral50 },
  cardCtaPlainText: { color: kidWebColor.neutral600 },
  cardCtaOutlineText: { color: kidWebColor.purple600 },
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
