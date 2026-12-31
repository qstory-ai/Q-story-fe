import { useEffect, useMemo, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';

import { AppNavShell, Icon, LoadingState, webColors as C } from '@/shared/ui';
import { messageForError } from '@/shared/api';
import { childNickname } from '@/shared/lib';
import { dashboardNavItems, useAuth, useRoleGuard } from '@/entities/auth';
import { useChildren } from '@/entities/child';
import { listStories, STORY_IMAGE_ASSETS_BY_ID, type StoryCatalogEntry } from '@/entities/story';
import { adventureBookPath, adventureStepPath, adventureWeekName, fetchAdventureChild, type AdventureChildProgress } from '@/entities/winter-order';
import { DASHBOARD_CONTENT_MAX, DASHBOARD_CONTENT_PADDING, useDashboardWidth } from '@/widgets/parent-dashboard-kit';

import { bookSpread, bookWeeks, pickBookWeek, type BookSpread } from '../model/adventure-book';

const ART = '/guardian/winter/adventure';
// 시안 LIB-16 책 뒤에 겹친 책장 두 장과 가운데 접힌 그림자 색.
const LEAF_FRONT = '#f6e5ce';
const LEAF_BACK = '#d2bdab';
const LEAF_LINE = '#cebaab';
const CHIP_SKY_TEXT = '#226694';

type Load = { status: 'loading' } | { status: 'ready'; progress: AdventureChildProgress } | { status: 'error'; message: string };

/**
 * 디지털 모험록(시안 LIB-16). 한 주에 두 쪽이 담긴다. 왼쪽은 아이가 만난 그림책, 오른쪽은 금요일에 더한 이야기다.
 * 기록은 아이 한 명 조회(payload 포함)로 읽어서 이용 기간이 끝나도 볼 수 있다.
 * 기록이 없는 주는 자물쇠 알약으로 두고, 금요일 전이면 오른쪽 쪽을 점선으로 비워 둔다.
 */
export function AdventureBookPage() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [search, setSearch] = useSearchParams();
  const { state } = useAuth();
  useRoleGuard(navigate, ['PARENT']);
  const { children, selectedChild } = useChildren();
  const childId = search.get('child') ?? selectedChild?.id ?? null;
  const requested = Number(search.get('week')) || null;
  const { width, onLayout } = useDashboardWidth();
  const compact = width > 0 && width < 760;

  const token = state.status === 'authenticated' ? state.token : null;
  const [attempt, setAttempt] = useState(0);
  // 요청마다 키를 붙여 두고, 키가 안 맞으면 불러오는 중으로 본다(effect 안에서 바로 setState하지 않으려고).
  const loadKey = `${childId ?? ''}:${attempt}`;
  const [loaded, setLoad] = useState<{ key: string; value: Load } | null>(null);
  const load: Load = loaded?.key === loadKey ? loaded.value : { status: 'loading' };
  const [stories, setStories] = useState<StoryCatalogEntry[] | null>(null);

  useEffect(() => {
    if (!token || !childId) return;
    let cancelled = false;
    const key = `${childId}:${attempt}`;
    fetchAdventureChild(token, childId)
      .then((progress) => {
        if (!cancelled) setLoad({ key, value: { status: 'ready', progress } });
      })
      .catch((error: unknown) => {
        if (!cancelled) setLoad({ key, value: { status: 'error', message: messageForError(error, '모험록을 불러오지 못했어요.') } });
      });
    return () => {
      cancelled = true;
    };
  }, [token, childId, attempt]);

  useEffect(() => {
    let cancelled = false;
    listStories()
      .then((list) => {
        if (!cancelled) setStories(list);
      })
      .catch(() => {
        // 표지가 없어도 모험록은 볼 수 있다.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const progress = load.status === 'ready' ? load.progress : null;
  const done = useMemo(() => progress?.done ?? [], [progress]);
  const weeks = useMemo(() => bookWeeks(done), [done]);
  const week = pickBookWeek(requested, weeks);
  const name = (load.status === 'ready' ? load.progress.name : null) ?? children.find((child) => child.id === childId)?.name ?? '아이';
  const spread = useMemo(() => bookSpread(done, week, name), [done, week, name]);

  if (state.status !== 'authenticated') return null;

  const story = spread.storyId ? stories?.find((item) => item.storyId === spread.storyId) ?? null : null;
  const goWeek = (next: number) => setSearch(new URLSearchParams(adventureBookPath(childId, next).split('?')[1]), { replace: true });

  return (
    <AppNavShell tone="warm" items={dashboardNavItems(state.user, navigate, pathname)}>
      <View style={[styles.page, compact && styles.pageCompact]} onLayout={onLayout}>
        <Pressable accessibilityRole="link" onPress={() => navigate('/library?view=works')} style={styles.back}>
          <Image source={{ uri: `${ART}/icon-left.svg` }} style={styles.backIcon} />
          <Text style={styles.backText}>내 작품</Text>
        </Pressable>
        <View style={styles.heading}>
          <Text style={styles.eyebrow}>{`${week}주차 · ${spread.storyTitle ?? adventureWeekName(week)}`}</Text>
          <Text accessibilityRole="header" style={[styles.title, compact && styles.titleCompact]}>{`${childNickname(name) || '아이'}의 그림책 모험록`}</Text>
        </View>

        {!childId ? (
          <Text style={styles.empty}>아이 프로필을 먼저 만들어 주세요.</Text>
        ) : load.status === 'loading' ? (
          <LoadingState label="모험록을 펼치는 중이에요…" />
        ) : load.status === 'error' ? (
          <View style={styles.errorBox}>
            <Text style={styles.empty}>{load.message}</Text>
            <Pressable accessibilityRole="button" onPress={() => setAttempt((n) => n + 1)} style={styles.retry}>
              <Text style={styles.retryText}>다시 불러오기</Text>
            </Pressable>
          </View>
        ) : (
          <>
            <Book spread={spread} story={story} compact={compact} onStart={(step) => navigate(adventureStepPath(week, step, childId))} />
            {spread.reply ? (
              <View style={styles.reply}>
                <Image source={{ uri: `${ART}/stamp-donggeul.webp` }} style={styles.replyAvatar} resizeMode="cover" />
                <View style={styles.replyText}>
                  <Text style={styles.replyLabel}>여름을 선물 받은 동글이의 한마디</Text>
                  <Text style={styles.replyQuote}>{`“${spread.reply}”`}</Text>
                </View>
              </View>
            ) : null}
            <View style={styles.pills} accessibilityRole="tablist">
              {[1, 2, 3, 4].map((n) => {
                const open = weeks.includes(n);
                const current = n === week;
                return (
                  <Pressable
                    key={n}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: current, disabled: !open }}
                    disabled={!open}
                    onPress={() => goWeek(n)}
                    style={[styles.pill, current && styles.pillActive]}
                  >
                    {!open ? <Icon name="lock" size={19} color={C.neutral600} strokeWidth={2.4} /> : null}
                    <Text style={[styles.pillText, current && styles.pillTextActive, !open && styles.pillTextLocked]}>{`${n}주차`}</Text>
                  </Pressable>
                );
              })}
            </View>
          </>
        )}
      </View>
    </AppNavShell>
  );
}

function Book({
  spread,
  story,
  compact,
  onStart,
}: {
  spread: BookSpread;
  story: StoryCatalogEntry | null;
  compact: boolean;
  onStart: (step: 'READ' | 'CREATE') => void;
}) {
  return (
    <View style={[styles.frame, compact && styles.frameCompact]}>
      <View style={[styles.spread, compact && styles.spreadCompact]}>
        <View style={styles.half}>
          {compact ? null : (
            <>
              <View style={[styles.leaf, styles.leafFrontLeft]} />
              <View style={[styles.leaf, styles.leafBack, styles.leafBackLeft]} />
            </>
          )}
        <View style={[styles.paper, styles.paperLeft, compact && styles.paperCompact]}>
          <Chip label="내가 만난 이야기" tone="sky" />
          {spread.left && spread.left.lines.length > 0 ? (
            <>
              <Text style={styles.pageTitle}>{spread.left.title}</Text>
              <Art uri={BOOK_LEFT_ART[spread.week] ?? story?.coverImageUrl ?? spread.left.imageUrl} />
              <Text style={styles.manuscript}>{spread.left.lines.join('\n')}</Text>
              {story?.title ? <Text style={styles.source}>{`《${story.title}》`}</Text> : null}
            </>
          ) : spread.left ? (
            <>
              <Text style={styles.pageTitle}>{story?.title ?? `${spread.week}주차 그림책`}</Text>
              <Art uri={story?.coverImageUrl ?? spread.left.imageUrl} />
              <Text style={[styles.quote, !spread.left.quote && styles.quoteMuted]}>
                {spread.left.quote ? `“${spread.left.quote}”` : '이번 주에 남긴 말은 아직 없어요.'}
              </Text>
            </>
          ) : (
            <EmptyPage body="월요일 그림책을 읽으면 이 쪽이 채워져요." action="그림책 펼쳐 보기" onPress={() => onStart('READ')} />
          )}
          <View style={[styles.mark, { backgroundColor: C.skyblue100 }]} />
        </View>
        </View>
        <View style={styles.half}>
          {compact ? null : (
            <>
              <View style={[styles.leaf, styles.leafFrontRight]} />
              <View style={[styles.leaf, styles.leafBack, styles.leafBackRight]} />
            </>
          )}
        <View style={[styles.paper, styles.paperRight, compact && styles.paperCompact]}>
          <Chip label="내가 더한 이야기" tone="pink" />
          {spread.right ? (
            <>
              <Text style={styles.pageTitle}>{spread.right.title ?? '금요일 작품'}</Text>
              <Art uri={spread.right.imageUrl} />
              <Text style={[styles.quote, !spread.right.quote && styles.quoteMuted]}>
                {spread.right.quote ? `“${spread.right.quote}”` : '작품에 남긴 말은 없어요.'}
              </Text>
            </>
          ) : (
            <EmptyPage body="금요일 모험을 마치면 아이가 만든 여름이 여기에 담겨요." action="상상력 연구소로 가기" onPress={() => onStart('CREATE')} />
          )}
          <View style={[styles.mark, { backgroundColor: C.pink100 }]} />
        </View>
        </View>
      </View>
      {compact ? null : <View pointerEvents="none" style={styles.fold} />}
    </View>
  );
}

// 공통 원고 주차의 대표 삽화. 1주차는 본편 p50(트럭 창밖으로 바다를 보는 동글이).
const BOOK_LEFT_ART: Record<number, string | undefined> = {
  1: STORY_IMAGE_ASSETS_BY_ID.SN?.['p50-beach-drive']?.uri,
};

function Chip({ label, tone }: { label: string; tone: 'sky' | 'pink' }) {
  return (
    <View style={[styles.chip, { backgroundColor: tone === 'sky' ? C.skyblue100 : C.pink100 }]}>
      <Text style={[styles.chipText, { color: tone === 'sky' ? CHIP_SKY_TEXT : C.pink700 }]}>{label}</Text>
    </View>
  );
}

function Art({ uri }: { uri: string | null | undefined }) {
  return uri ? <Image source={{ uri }} style={styles.art} resizeMode="cover" /> : <View style={[styles.art, styles.artEmpty]} />;
}

function EmptyPage({ body, action, onPress }: { body: string; action: string; onPress: () => void }) {
  return (
    <View style={styles.emptyPage}>
      <Text style={styles.emptyText}>{body}</Text>
      <Pressable accessibilityRole="link" onPress={onPress} style={styles.emptyLink}>
        <Text style={styles.emptyLinkText}>{action}</Text>
        <Icon name="next" size={18} color={C.purple600} strokeWidth={2.4} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, width: '100%', maxWidth: DASHBOARD_CONTENT_MAX, alignSelf: 'center', paddingHorizontal: DASHBOARD_CONTENT_PADDING, paddingTop: 48, paddingBottom: 64, gap: 32, alignItems: 'center' },
  pageCompact: { paddingTop: 24, gap: 24 },
  back: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start' },
  backIcon: { width: 20, height: 20 },
  backText: { fontSize: 17, lineHeight: 26, fontWeight: '700', color: C.neutral700 },
  heading: { alignItems: 'center', gap: 4 },
  eyebrow: { fontSize: 17, lineHeight: 26, fontWeight: '700', color: C.purple600 },
  title: { fontSize: 32, lineHeight: 42, fontWeight: '800', color: C.neutral900, textAlign: 'center' },
  titleCompact: { fontSize: 26, lineHeight: 34 },

  // 시안 LIB-16 책: 보라 표지(1460×680) 안에 두 쪽(702×636)이 맞붙고, 쪽마다 뒤로 책장 두 장이 비껴 겹친다.
  frame: { width: '100%', maxWidth: 1460, backgroundColor: C.purple600, borderRadius: 42, paddingTop: 10, paddingHorizontal: 28, paddingBottom: 34, shadowColor: '#361f73', shadowOpacity: 0.19, shadowRadius: 12, shadowOffset: { width: 0, height: 15 } },
  frameCompact: { borderRadius: 28, padding: 10 },
  spread: { flexDirection: 'row' },
  spreadCompact: { flexDirection: 'column', gap: 8 },
  half: { flex: 1, minWidth: 0 },
  leaf: { position: 'absolute', backgroundColor: LEAF_FRONT, borderWidth: 1, borderColor: LEAF_LINE, borderRadius: 30 },
  leafBack: { backgroundColor: LEAF_BACK },
  leafFrontLeft: { left: -5, right: 3, top: 16, bottom: -10 },
  leafBackLeft: { left: -10, right: 8, top: 25, bottom: -19 },
  leafFrontRight: { left: 5, right: -7, top: 16, bottom: -10 },
  leafBackRight: { left: 10, right: -12, top: 25, bottom: -19 },
  fold: {
    position: 'absolute',
    top: 22,
    bottom: 34,
    left: '50%',
    width: 108,
    marginLeft: -54,
    backgroundImage: 'linear-gradient(90deg, rgba(82, 48, 26, 0) 0%, rgba(82, 48, 26, 0.105) 45%, rgba(82, 48, 26, 0.24) 50%, rgba(82, 48, 26, 0.105) 55%, rgba(82, 48, 26, 0) 100%)',
  } as never,
  paper: { flex: 1, backgroundColor: C.ivory, alignItems: 'center', paddingTop: 24, paddingHorizontal: 35, paddingBottom: 28 },
  paperLeft: { borderTopLeftRadius: 32, borderBottomLeftRadius: 32, borderTopRightRadius: 16, borderBottomRightRadius: 16 },
  paperRight: { borderTopRightRadius: 32, borderBottomRightRadius: 32, borderTopLeftRadius: 16, borderBottomLeftRadius: 16 },
  paperCompact: { borderRadius: 20, paddingHorizontal: 18, paddingTop: 20, paddingBottom: 22 },
  chip: { height: 46, borderRadius: 23, paddingHorizontal: 23, justifyContent: 'center' },
  chipText: { fontSize: 26, lineHeight: 39, fontWeight: '700', letterSpacing: -0.26 },
  pageTitle: { marginTop: 7, fontSize: 40, lineHeight: 60, fontWeight: '800', letterSpacing: -0.4, color: C.neutral800, textAlign: 'center' },
  art: { marginTop: 14, width: '100%', aspectRatio: 632 / 346, borderRadius: 20 },
  artEmpty: { backgroundColor: C.neutral100 },
  quote: { marginTop: 6, paddingVertical: 22, paddingHorizontal: 28, fontSize: 32, lineHeight: 48, fontWeight: '800', letterSpacing: -0.32, color: C.neutral800, textAlign: 'center' },
  manuscript: { marginTop: 6, paddingVertical: 18, paddingHorizontal: 24, fontSize: 20, lineHeight: 34, fontWeight: '500', color: C.neutral800, textAlign: 'center' },
  source: { fontSize: 15, lineHeight: 22, color: C.neutral600, textAlign: 'center' },
  quoteMuted: { fontSize: 20, lineHeight: 30, fontWeight: '400', letterSpacing: 0, color: C.neutral600 },
  mark: { marginTop: 7, width: 64, height: 6, borderRadius: 3 },
  emptyPage: {
    flex: 1,
    alignSelf: 'stretch',
    minHeight: 320,
    borderRadius: 16,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: C.neutral300,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    padding: 24,
    marginTop: 14,
  },
  emptyText: { fontSize: 20, lineHeight: 30, color: C.neutral600, textAlign: 'center' },
  emptyLink: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 8 },
  emptyLinkText: { fontSize: 17, lineHeight: 26, fontWeight: '700', color: C.purple600 },

  reply: { flexDirection: 'row', alignItems: 'center', gap: 20, maxWidth: '100%', backgroundColor: C.skyblue50, borderRadius: 32, paddingVertical: 20, paddingLeft: 24, paddingRight: 32 },
  replyAvatar: { width: 72, height: 72, borderRadius: 36 },
  replyText: { gap: 2, flexShrink: 1 },
  replyLabel: { fontSize: 17, lineHeight: 26, fontWeight: '700', color: C.skyblue700 },
  replyQuote: { fontSize: 24, lineHeight: 34, fontWeight: '700', color: C.neutral900 },

  pills: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 24 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 12, paddingHorizontal: 20, borderRadius: 999, backgroundColor: C.neutral100 },
  pillActive: { backgroundColor: C.purple500 },
  pillText: { fontSize: 17, lineHeight: 26, fontWeight: '700', color: C.neutral600 },
  pillTextActive: { color: C.white },
  pillTextLocked: { color: C.neutral600 },

  empty: { fontSize: 20, lineHeight: 30, color: C.neutral600, textAlign: 'center' },
  errorBox: { alignItems: 'center', gap: 12 },
  retry: { height: 52, paddingHorizontal: 24, borderRadius: 999, backgroundColor: C.purple500, justifyContent: 'center' },
  retryText: { fontSize: 17, fontWeight: '700', color: C.white },
});
