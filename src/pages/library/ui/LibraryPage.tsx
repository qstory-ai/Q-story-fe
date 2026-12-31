import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useLocation, useNavigate } from 'react-router-dom';

import { AppNavShell, ErrorState, Icon, LoadingState, WebPillButton, kidWebColor, webColors as C } from '@/shared/ui';
import { messageForError } from '@/shared/api';
import { dashboardNavItems, useAuth, useRoleGuard } from '@/entities/auth';
import { ADVENTURE_LOCK_CAPTION, afterReadingKinds, fetchStoryChapters, listStories, opensOnLabel, orderedChapters, unlockStateFor, type StoryCatalogEntry, type StoryChapter } from '@/entities/story';
import { ADVENTURE_GUIDE_PATH, startFromLibraryCard, storyPlayPath } from '@/features/story-library';
import { ChildPickerModal } from '@/features/child-selector';
import { primeResponseAudio } from '@/shared/lib';
import { ChildAvatar, useChildren, type Child } from '@/entities/child';
import { completedOnly, listStoryCompletions, type StoryCompletionSummary } from '@/entities/story-completion';
import { loadLocalStoryProgress, progressForSelectedChild } from '@/entities/analytics';
import { chapterPosition, mergeReadingShelves, readingProgressFor, useChildReadingProgress } from '@/entities/reading-progress';
import { listStoryActivities, type StoryActivityRecord } from '@/entities/story-activity';
import { listCredentials, parseIssuedCredential, type IssuedCredential } from '@/entities/credential';
import { downloadActivityWork } from '@/features/activity-work';
import { toReadingActivity } from '@/widgets/session-report';
import { DASHBOARD_CONTENT_MAX, DASHBOARD_CONTENT_PADDING, DashCard, DashCover, dashText, useDashboardWidth } from '@/widgets/parent-dashboard-kit';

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
import { againPathFor, collectWorks, libraryPathFor, libraryViewFrom, printableWork, type LibraryView } from '../model/my-works';
import { LibraryViewSwitch, MyWorksEmpty, MyWorksList, WorkDetail, type MyWork } from './my-works';
import { AdventureBookShelf, AdventureShelf, useAdventureLibrary } from './adventure-shelf';

type CatalogLoad = { status: 'loading' } | { status: 'ready'; stories: StoryCatalogEntry[] } | { status: 'error'; message: string };
type CompletionsLoad = { status: 'loading' } | { status: 'ready'; completions: StoryCompletionSummary[] } | { status: 'error' };

const TABS: ReadonlyArray<{ value: LibraryTab; label: string }> = [
  { value: 'all', label: '전체' },
  { value: 'in-progress', label: '읽는 중' },
  { value: 'read', label: '읽기 완료' },
];

/**
 * 서재(피그마 12-21 개편 LIB-00 ~ LIB-05). 흰 카드 둘이다. 제목 · 아이 칩 · 검색 · 「책장 | 내 작품」 전환, 상태 탭 · 책 목록.
 * 상태 탭에는 칸마다 책 수가 붙고, 책은 한 줄에 둘씩 가로 카드(표지 · 칩 · 제목 · 소개 · 버튼)로 놓인다.
 * 상태 탭 이름은 겨울 시안(LIB-12)대로 「읽기 완료」다. 책 카드 칩은 예전처럼 「다 읽음」이다.
 * 목록이 비면 카드에는 탭만 두고 그 아래 가운데에 안내 글을 쓴다.
 * 정렬 토글은 시안에서 빠졌다. 목록은 인기순(읽기 시작한 아이 수)으로 둔다.
 * 「내 작품」(LIB-06 ~ LIB-11)은 주소 ?view=works 로 열고 my-works.tsx가 그린다. 예전 자격증 칸은 작품마다 붙는 자격증으로 옮겨 갔다.
 * 탭마다 자료가 다르다.
 *   - 전체: listStories() 카탈로그
 *   - 읽는 중: 이 기기의 LocalStoryProgress 하나에 고른 아이의 서버 진행을 더한 것
 *   - 다 읽음: listStoryCompletions() 를 storyId로 묶어 카탈로그와 맞춘 것에 서버 진행의 완독을 더한 것
 * 서버 진행을 못 받으면 예전처럼 기기 기록과 완주 기록만 쓴다.
 */
export function LibraryPage() {
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const { view, workId } = libraryViewFrom(search);
  const goView = (next: LibraryView, nextWorkId?: string | null) => navigate(libraryPathFor(next, nextWorkId));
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
  // 내 작품 쪽 번호. 아이를 바꾸면 1쪽부터 본다.
  const [worksPage, setWorksPage] = useState<{ childId: string | null; page: number }>({ childId: null, page: 0 });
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

  // 고른 아이의 활동 기록. 책 카드 「독후활동 N개 완료」와 내 작품이 함께 쓴다(리포트 화면과 같은 자료).
  // 못 받으면 칩만 빠지고 내 작품은 안내 글을 보인다.
  const [activitiesReload, setActivitiesReload] = useState(0);
  const [activities, setActivities] = useState<{ childId: string; records: StoryActivityRecord[] | null } | null>(null);
  useEffect(() => {
    if (!token || !selectedChildId) return;
    let cancelled = false;
    listStoryActivities(token, selectedChildId)
      .then((records) => {
        if (!cancelled) setActivities({ childId: selectedChildId, records });
      })
      .catch(() => {
        if (!cancelled) setActivities({ childId: selectedChildId, records: null });
      });
    return () => {
      cancelled = true;
    };
  }, [token, selectedChildId, activitiesReload]);
  const childActivities = activities && activities.childId === selectedChildId ? activities : null;
  const finishedActivities = useMemo(
    () => (childActivities?.records ? finishedActivityCounts(childActivities.records) : null),
    [childActivities],
  );

  // 작품 자격증 목록. 기록에 카드가 같이 실리지 않은 옛 작품은 작품 id로 여기서 찾는다. 못 받으면 비운다.
  const [credentials, setCredentials] = useState<{ childId: string; list: IssuedCredential[] } | null>(null);
  useEffect(() => {
    if (view !== 'works' || !selectedChildId) return;
    const controller = new AbortController();
    listCredentials({ childId: selectedChildId }, controller.signal)
      .then((list) => setCredentials({ childId: selectedChildId, list }))
      .catch(() => {
        if (!controller.signal.aborted) setCredentials({ childId: selectedChildId, list: [] });
      });
    return () => controller.abort();
  }, [view, selectedChildId]);

  const works = useMemo<MyWork[] | null>(() => {
    if (!childActivities?.records) return null;
    const bookTitles = new Map(allStories.map((story) => [story.storyId, story.title]));
    return collectWorks({
      records: childActivities.records,
      toActivity: (record) => toReadingActivity({ id: record.id, activityType: record.activityType, createdAt: record.createdAt, payload: record.payload }),
      bookTitles,
      embeddedCredential: (record) => parseIssuedCredential((record.payload.work as Record<string, unknown> | undefined)?.credential),
      credentials: credentials?.childId === selectedChildId ? credentials.list : [],
    });
  }, [childActivities, allStories, credentials, selectedChildId]);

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

  // 그림책 모험대 이용권이 있으면 책장 위에 4주 카드(LIB-12), 내 작품 위에 모험록(LIB-14)을 붙인다.
  const adventure = useAdventureLibrary(token, selectedChildId);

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
    // 이용권 없는 계정의 모험대 이야기는 잠금 칩만 달고 모험대 안내로 보낸다. 공통 공개일 칩을 달면 그날 열리는 줄 안다.
    if (story.adventureLocked) {
      return { chips: [{ label: ADVENTURE_LOCK_CAPTION, tone: 'sky' }], locked: true, onOpen: () => navigate(ADVENTURE_GUIDE_PATH), actions: [] };
    }
    // 공개일 전인 책은 날짜 칩만 달고 상세로 보낸다. 상세가 「M월 d일에 열려요」를 보여 준다.
    const opensOn = opensOnLabel(story);
    if (opensOn) {
      const toDetail = () => navigate(`/stories/${storyId}`);
      return { chips: [{ label: opensOn, tone: 'sky' }], locked: true, onOpen: toDetail, actions: [] };
    }
    const locked = unlockStateFor(story, auth) === 'locked';
    const stage = locked ? 'new' : bookCardStage(storyId, { readStoryIds, inProgressStoryIds });
    const chips = bookCardChips(stage, finishedActivities?.get(storyId) ?? 0, tab);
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

  const childName = selectedChild?.name ?? null;
  const owner = childName ?? '꼬마';
  const retryActivities = () => {
    setActivities(null);
    setActivitiesReload((n) => n + 1);
  };
  const activitiesError = childActivities !== null && childActivities.records === null;
  const worksLoading = selectedChildId !== null && childActivities === null;

  const openedWork = workId && works ? works.find((work) => work.id === workId) ?? null : null;
  const detail = view === 'works' && workId ? (
    worksLoading || (childActivities?.records && catalog.status === 'loading') ? (
      <LoadingState label="작품을 불러오는 중이에요…" />
    ) : activitiesError ? (
      <ErrorState message="작품을 불러오지 못했어요. 네트워크 상태를 확인해 주세요." onRetry={retryActivities} />
    ) : openedWork ? (
      <WorkDetail
        key={openedWork.id}
        work={openedWork}
        owner={owner}
        width={width}
        onBack={() => goView('works')}
        onDownload={() => downloadActivityWork(printableWork(openedWork), owner)}
        onPrint={() => downloadActivityWork(printableWork(openedWork), owner)}
        onAgain={() => navigate(againPathFor(openedWork.storyId, openedWork.kind, selectedChildId))}
      />
    ) : (
      <View style={styles.empty}>
        <Text style={styles.emptyText}>작품을 찾지 못했어요</Text>
        <WebPillButton label="내 작품으로 돌아가기" variant="secondary" onPress={() => goView('works')} />
      </View>
    )
  ) : null;

  const worksBody = worksLoading ? (
    <LoadingState label="작품을 불러오는 중이에요…" />
  ) : activitiesError ? (
    <ErrorState message="작품을 불러오지 못했어요. 네트워크 상태를 확인해 주세요." onRetry={retryActivities} />
  ) : works && works.length > 0 ? (
    <MyWorksList
      works={works}
      childName={childName}
      width={width}
      compact={compact}
      page={worksPage.childId === selectedChildId ? worksPage.page : 0}
      onPageChange={(page) => setWorksPage({ childId: selectedChildId, page })}
      onOpen={(work) => goView('works', work.id)}
    />
  ) : (
    <MyWorksEmpty compact={compact} onPickStory={() => goView('shelf')} />
  );

  const shelfBody = (
    <>
      {adventure ? (
        <AdventureShelf library={adventure} stories={allStories} childId={selectedChildId} width={width} compact={compact} navigate={navigate} />
      ) : null}
      <DashCard style={[adventure && styles.shelfCardWinter, compact && styles.cardCompact]}>
        {adventure ? (
          <Text accessibilityRole="header" style={styles.shelfHeading}>
            내 책장
          </Text>
        ) : null}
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
    </>
  );

  return (
    <AppNavShell tone="warm" items={dashboardNavItems(state.user, navigate, pathname)}>
      <View style={styles.content} onLayout={onLayout}>
        {detail ?? (
          <>
            <DashCard style={[styles.headCard, compact && styles.cardCompact]}>
              <View style={styles.headText}>
                <Text accessibilityRole="header" style={styles.title}>
                  서재
                </Text>
                <Text style={styles.subtitle}>
                  {view === 'works'
                    ? adventure
                      ? '아이가 만든 작품과 모험록을 모아 둔 곳이에요.'
                      : '아이가 만든 신문, 동화, 로봇을 모아 둔 곳이에요.'
                    : '아이와 함께 읽을 이야기를 골라 보세요.'}
                </Text>
              </View>
              <View style={[styles.headTools, compact && styles.headToolsCompact]}>
                {myChildren.length > 0 ? (
                  <View accessibilityRole="radiogroup" accessibilityLabel="아이 고르기" style={styles.childChips}>
                    {myChildren.map((child) => (
                      <ChildChip key={child.id} child={child} selected={child.id === selectedChildId} onPress={() => selectChild(child.id)} />
                    ))}
                  </View>
                ) : null}
                {view === 'shelf' ? (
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
                ) : null}
                <LibraryViewSwitch view={view} onChange={(next) => goView(next)} />
              </View>
            </DashCard>

            {view === 'works' ? (
              <>
                {adventure ? (
                  <AdventureBookShelf library={adventure} stories={allStories} childId={selectedChildId} childName={childName} width={width} compact={compact} navigate={navigate} />
                ) : null}
                {worksBody}
              </>
            ) : (
              shelfBody
            )}
          </>
        )}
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
                <View key={chip.label} style={[styles.chip, narrow && styles.chipNarrow, { backgroundColor: CHIP_TONES[chip.tone].backgroundColor }]}>
                  <Text style={[styles.chipText, narrow && styles.chipTextNarrow, { color: CHIP_TONES[chip.tone].color }]}>{chip.label}</Text>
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
  // 시안 LIB-12 머리말: 제목 · 아이 칩 · 검색 · 전환 탭 사이 40, 제목과 소개 사이 8, 소개는 20 Regular.
  headCard: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 40 },
  headText: { gap: 8, flexShrink: 1 },
  headTools: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 40 },
  headToolsCompact: { width: '100%', gap: 16 },
  childChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  childChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 6,
    paddingLeft: 6,
    paddingRight: 20,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: C.neutral200,
    backgroundColor: C.white,
  },
  childChipActive: { borderWidth: 3, borderColor: C.purple500, backgroundColor: C.purple50 },
  childName: { ...dashText.bodyM, color: C.neutral700 },
  childNameActive: { color: kidWebColor.purple600 },
  title: { ...dashText.h3, color: C.neutral900 },
  subtitle: { ...dashText.bodyMRegular, color: C.neutral700 },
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
  // 시안 LIB-12 책장 카드: 「내 책장」 · 상태 탭 · 책 목록 사이 32.
  shelfCardWinter: { gap: 32 },
  shelfHeading: { fontSize: 26, lineHeight: 36, fontWeight: '800', color: C.neutral900 },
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
  cardText: { flex: 1, minWidth: 0, alignItems: 'flex-start', gap: 14 },
  cardCopy: { gap: 14, alignSelf: 'stretch' },
  // 시안 LIB-01 칩: 좌우 14 · 위아래 5, 글 17 굵게. 칩 · 제목 · 소개 · 버튼 사이는 모두 14다(LIB-01 ~ 03).
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  // 칩은 글 칸보다 넓어지지 않는다. 좁은 카드(폰)에서는 "모험대 이용권으로 열려요"처럼 긴 칩이 카드 밖으로 나가지 않게 글을 줄이고 넘치면 줄을 바꾼다.
  chip: { maxWidth: '100%', paddingHorizontal: 14, paddingVertical: 5, borderRadius: 999 },
  chipNarrow: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
  chipText: { flexShrink: 1, fontSize: 17, lineHeight: 26, fontWeight: '700' },
  chipTextNarrow: { fontSize: 14, lineHeight: 20 },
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
