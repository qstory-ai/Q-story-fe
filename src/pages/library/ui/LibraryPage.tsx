import { useEffect, useMemo, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useNavigate } from 'react-router-dom';

import {
  ErrorState,
  KidBottomNav,
  KidChoiceButton,
  KidScope,
  LoadingState,
  kidAsset,
  kidColor,
  semanticColors,
  useKidScale,
  type KidNavKey,
} from '@/shared/ui';
import { messageForError } from '@/shared/api';
import { useAuth, useRoleGuard, type AuthState } from '@/entities/auth';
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

import { applyQuery, bylineFor, pickForTab, sortStories, type LibrarySort, type LibraryTab } from '../model/library-list';

type CatalogLoad = { status: 'loading' } | { status: 'ready'; stories: StoryCatalogEntry[] } | { status: 'error'; message: string };
type CredentialsLoad = { status: 'loading' } | { status: 'ready'; credentials: IssuedCredential[] } | { status: 'error' };
type CompletionsLoad = { status: 'loading' } | { status: 'ready'; completions: StoryCompletionSummary[] } | { status: 'error' };

const TABS: ReadonlyArray<{ value: LibraryTab; label: string }> = [
  { value: 'all', label: '전체' },
  { value: 'in-progress', label: '읽는 중' },
  { value: 'read', label: '읽기 완료' },
];

const NAV_PATH: Record<KidNavKey, string> = { home: '/parent', library: '/library', my: '/mypage' };

const SORTS: ReadonlyArray<{ value: LibrarySort; label: string; icon: string }> = [
  { value: 'popular', label: '인기순', icon: 'popular' },
  { value: 'latest', label: '최신순', icon: 'latest' },
];

/**
 * 정렬 토글(피그마 2차 수정안 sort/정렬 토글 1333:2623). 높이 56 · 세그먼트 48.
 * 고른 쪽은 보라 채움과 흰 글자, 나머지는 투명 바탕에 Neutral 600 글자다. 아이콘도 색이 다른 그림을 바꿔 끼운다.
 */
function SortToggle({ value, onChange }: { value: LibrarySort; onChange: (next: LibrarySort) => void }) {
  const { k, border } = useKidScale();
  const t = (px: number) => Math.max(13, k(px));
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel="정렬" style={[styles.sortToggle, { borderRadius: k(28), borderWidth: border(3), padding: k(4), gap: k(4) }]}>
      {SORTS.map((entry) => {
        const selected = entry.value === value;
        return (
          <Pressable
            key={entry.value}
            accessibilityRole="radio"
            accessibilityLabel={entry.label}
            accessibilityState={{ checked: selected }}
            onPress={() => onChange(entry.value)}
            style={[
              styles.sortSegment,
              {
                minHeight: Math.max(40, k(48)),
                borderRadius: k(24),
                paddingLeft: k(20),
                paddingRight: k(24),
                gap: k(8),
                backgroundColor: selected ? kidColor.purple500 : 'transparent',
              },
            ]}
          >
            <Image
              source={{ uri: kidAsset(`library/sort-${entry.icon}-${selected ? 'on' : 'off'}.svg`) }}
              style={{ width: Math.max(16, k(24)), height: Math.max(16, k(24)) }}
            />
            <Text style={{ fontSize: t(22), lineHeight: t(28), fontWeight: '700', color: selected ? kidColor.white : semanticColors.light.text.tertiary }}>
              {entry.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/**
 * 서재(피그마 「수정안」 서재 01 1188:1755, 2차 수정안 정렬 토글 1333:4682 · 1333:4735). 흰 바탕에 제목 · 검색 · 밑줄 탭 세 개 · 책 카드 · 하단 내비.
 * 탭마다 자료가 다르다.
 *   - 전체: listStories() 카탈로그
 *   - 읽는 중: 이 기기의 LocalStoryProgress 하나에 고른 아이의 서버 진행을 더한 것
 *   - 읽기 완료: listStoryCompletions() 를 storyId로 묶어 카탈로그와 맞춘 것에 서버 진행의 완독을 더한 것
 * 서버 진행을 못 받으면 예전처럼 기기 기록과 완주 기록만 쓴다.
 * 목록은 정렬 토글(인기순·최신순)을 따른다. 서버가 정렬 값을 아직 안 주어서 지금은 둘 다 가나다순과 같다. 치수는 1920×1080 시안 값을 useKidScale로 줄인다.
 */
export function LibraryPage() {
  const navigate = useNavigate();
  const { state } = useAuth();
  const { k, border } = useKidScale();
  // 작은 화면에서 글자가 읽을 수 없게 줄지 않도록 바닥을 둔다.
  const t = (px: number) => Math.max(13, k(px));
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

  const side = k(90);
  const searching = query.trim().length > 0;
  const emptyCaption = searching
    ? '검색에 맞는 이야기가 없어요.'
    : tab === 'in-progress'
      ? '읽는 중인 이야기가 없어요.'
      : tab === 'read'
        ? '아직 끝까지 읽은 이야기가 없어요.'
        : '이야기가 없어요.';

  return (
    <KidScope style={styles.root}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={{ paddingHorizontal: side, paddingTop: k(85), paddingBottom: k(80) + k(136) + k(40) }}
        keyboardShouldPersistTaps="handled"
      >
        <View style={[styles.headRow, { gap: k(24), rowGap: k(16) }]}>
          <Text accessibilityRole="header" style={[styles.title, { fontSize: t(40), lineHeight: t(40) * 1.7 }]}>
            서재
          </Text>
          <View
            style={[
              styles.search,
              { width: k(593), minWidth: 200, height: Math.max(40, k(70)), borderWidth: border(2), paddingLeft: k(32), paddingRight: k(20), gap: k(12) },
            ]}
          >
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="단이와 두두의 모험을 함께 따라가봐요."
              placeholderTextColor={kidColor.neutral400}
              accessibilityLabel="이야기 검색"
              style={[styles.searchInput, { fontSize: t(20) } as never]}
            />
            <Image source={{ uri: kidAsset('search.svg') }} style={{ width: k(47.84) * 0.7, height: k(44.52) * 0.7 }} resizeMode="contain" />
          </View>
        </View>

        {selectedChildId ? <CredentialShelf key={selectedChildId} childId={selectedChildId} childName={selectedChild?.name ?? null} /> : null}

        <View accessibilityRole="tablist" style={[styles.tabs, { marginTop: k(52) }]}>
          {TABS.map((entry) => {
            const selected = entry.value === tab;
            return (
              <Pressable
                key={entry.value}
                accessibilityRole="tab"
                accessibilityLabel={entry.label}
                accessibilityState={{ selected }}
                onPress={() => setTab(entry.value)}
                style={[
                  styles.tab,
                  {
                    minHeight: Math.max(44, k(58)),
                    borderBottomWidth: selected ? border(3) : border(2),
                    borderBottomColor: selected ? kidColor.purple500 : kidColor.neutral200,
                  },
                ]}
              >
                <Text
                  style={{
                    fontSize: t(20),
                    lineHeight: t(20) * 1.7,
                    fontWeight: selected ? '800' : '400',
                    color: selected ? kidColor.neutral900 : kidColor.neutral500,
                  }}
                >
                  {entry.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <View style={[styles.sortRow, { marginTop: k(25), marginBottom: k(24) }]}>
          <SortToggle value={sort} onChange={setSort} />
        </View>

        {catalog.status === 'loading' ? (
          <LoadingState label="이야기를 불러오는 중이에요…" />
        ) : catalog.status === 'error' ? (
          <ErrorState message={catalog.message} onRetry={() => setCatalogReload((n) => n + 1)} />
        ) : visible.length === 0 ? (
          <View style={[styles.empty, { gap: k(28), paddingVertical: k(80) }]}>
            <Text style={{ fontSize: t(25), lineHeight: t(25) * 1.5, fontWeight: '700', color: kidColor.neutral700, textAlign: 'center' }}>
              {emptyCaption}
            </Text>
            {searching ? (
              <KidChoiceButton label="검색 지우기" tone="white" onPress={() => setQuery('')} />
            ) : tab !== 'all' ? (
              <KidChoiceButton label="전체 이야기 보기" tone="white" onPress={() => setTab('all')} />
            ) : null}
          </View>
        ) : (
          <View style={[styles.grid, { columnGap: k(82.5), rowGap: k(40) }]}>
            {visible.map((story) => (
              <BookCard
                key={story.storyId}
                story={story}
                auth={state}
                myChildren={myChildren}
                progress={progress}
                onNavigate={navigate}
                onPickChild={setPickerStoryId}
              />
            ))}
          </View>
        )}
      </ScrollView>

      <View style={[styles.navLayer, { bottom: k(80) }]} pointerEvents="box-none">
        <KidBottomNav
          active="library"
          onSelect={(key) => {
            if (key !== 'library') navigate(NAV_PATH[key]);
          }}
        />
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
    </KidScope>
  );
}

/**
 * 고른 아이의 자격증 모음. 활동을 마치면 서버가 발급해 둔 카드를 최근 순으로 가로로 늘어놓는다.
 * 못 불러와도 책 목록은 그대로 보이게 이 칸만 안내 글로 바꾼다.
 */
function CredentialShelf({ childId, childName }: { childId: string; childName: string | null }) {
  const { k } = useKidScale();
  const t = (px: number) => Math.max(13, k(px));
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

  const caption = (text: string) => (
    <Text style={{ fontSize: t(18), lineHeight: t(18) * 1.6, color: kidColor.neutral500 }}>{text}</Text>
  );

  return (
    <View style={{ marginTop: k(52), gap: k(16) }}>
      <View style={styles.shelfHead}>
        <Text accessibilityRole="header" style={{ fontSize: t(28), lineHeight: t(28) * 1.5, fontWeight: '700', color: kidColor.neutral900 }}>
          {childName ? `${childName}의 자격증` : '내 자격증'}
        </Text>
        {load.status === 'ready' && load.credentials.length > 0 ? caption(`${load.credentials.length}개`) : null}
      </View>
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
    </View>
  );
}

/** 책 카드(282×440, 테두리 2, radius 12). 표지 210×288 아래에 제목과 저자(없으면 갈래). */
function BookCard({
  story,
  auth,
  myChildren,
  progress,
  onNavigate,
  onPickChild,
}: {
  story: StoryCatalogEntry;
  auth: AuthState;
  myChildren: readonly Child[];
  progress: LocalStoryProgress | null;
  onNavigate: (path: string) => void;
  onPickChild: (storyId: string) => void;
}) {
  const { k, border } = useKidScale();
  const t = (px: number) => Math.max(13, k(px));
  const locked = unlockStateFor(story, auth) === 'locked';
  const lockSize = k(38.3);
  // 저자 자리. 서버가 저자를 주기 전까지는 갈래가 들어간다.
  const byline = bylineFor(story);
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
      style={({ pressed }) => [
        styles.card,
        { width: k(282), minHeight: k(440), borderWidth: border(2), borderRadius: k(12), paddingTop: k(43), paddingHorizontal: k(36), paddingBottom: k(20), gap: k(18) },
        pressed && styles.pressed,
      ]}
    >
      <View style={[styles.cover, { width: k(210), height: k(288), borderRadius: k(30.855) }]}>
        {story.coverImageUrl ? (
          <Image source={{ uri: story.coverImageUrl }} resizeMode="cover" style={styles.fill} accessibilityLabel={`${story.title} 표지 그림`} />
        ) : null}
        {locked ? (
          <View style={{ position: 'absolute', right: k(10), top: k(10), width: lockSize, height: lockSize }}>
            <Image source={{ uri: kidAsset('library/chapter-lock-ring.svg') }} style={styles.fill} />
            <Image
              source={{ uri: kidAsset('library/lock.png') }}
              style={{ position: 'absolute', left: k(6.02), top: k(5.87), width: k(26.266), height: k(26.266) }}
            />
          </View>
        ) : null}
      </View>
      <View style={{ gap: k(5), alignSelf: 'stretch' }}>
        <Text numberOfLines={1} style={{ fontSize: t(25), lineHeight: t(25) * 1.2, fontWeight: '700', color: kidColor.neutral900 }}>
          {story.title}
        </Text>
        {byline ? (
          <Text numberOfLines={1} style={{ fontSize: t(20), lineHeight: t(20) * 1.2, fontWeight: '400', color: kidColor.neutral700 }}>
            {byline}
          </Text>
        ) : null}
        {auth.status === 'authenticated' && auth.user.role === 'PARENT' && story.homeExperienceAvailable ? (
          <Text style={{ fontSize: t(16), lineHeight: t(16) * 1.5, fontWeight: '700', color: kidColor.purple500 }}>수업 동화 · 집에서도 무료</Text>
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: kidColor.white },
  scroll: { flex: 1 },
  fill: { width: '100%', height: '100%' },
  headRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontWeight: '700', color: kidColor.neutral900 },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 1,
    borderRadius: 999,
    borderColor: kidColor.neutral200,
    backgroundColor: kidColor.white,
  },
  searchInput: { flex: 1, minWidth: 0, height: '100%', fontWeight: '400', color: kidColor.neutral900, outlineStyle: 'none' } as never,
  tabs: { flexDirection: 'row' },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  sortRow: { flexDirection: 'row', justifyContent: 'flex-end' },
  sortToggle: { flexDirection: 'row', alignItems: 'flex-start', backgroundColor: kidColor.white, borderColor: kidColor.neutral200 },
  sortSegment: { flexDirection: 'row', alignItems: 'center', overflow: 'hidden' },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  card: { alignItems: 'center', backgroundColor: kidColor.white, borderColor: kidColor.neutral200 },
  cover: { overflow: 'hidden', backgroundColor: '#f3f0f7' },
  pressed: { opacity: 0.9, transform: [{ scale: 0.98 }] },
  empty: { alignItems: 'center' },
  shelfHead: { flexDirection: 'row', alignItems: 'baseline', gap: 12 },
  navLayer: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
});
