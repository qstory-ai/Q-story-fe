import { useEffect, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';

import { childNickname } from '@/shared/lib';
import { Icon, webColors as C } from '@/shared/ui';
import type { StoryCatalogEntry } from '@/entities/story';
import {
  ADVENTURE_DAY,
  adventureBookPath,
  adventureStepPath,
  adventureWeek,
  adventureWeekName,
  adventureWeekPath,
  currentAdventureWeek,
  fetchAdventureChild,
  fetchMyWinterOrder,
  monthDay,
  readAdventureRecord,
  winterPassRange,
  type AdventureDoneStep,
  type AdventureWeek,
  type WinterSchedule,
} from '@/entities/winter-order';

/**
 * 서재 안 그림책 모험대 칸.
 * - 책장(LIB-12): 하늘색 카드에 4주 카드. 이번 주는 보라 테두리에 요일 칩과 바로 가기, 안 열린 주는 자물쇠와 여는 날.
 * - 내 작품(LIB-14): 「{부르는 이름}의 그림책 모험록 N / 4」(이아름 → 아름이). 한 주를 마칠 때마다 두 쪽이 담긴다.
 * 이용권이 없거나 일정이 없으면 두 칸 모두 그리지 않는다. 기록은 아이 한 명 조회라 이용 기간이 끝나도 남는다.
 * 이용 기간이 끝나면(passOpen false) 서버가 일정을 그대로 주므로 칸은 그리되, 모험 하기 · 이어 하기 버튼 대신 모험록 보기만 둔다.
 */

const ART = '/guardian/winter/adventure';
const LILAC = '#ece6f6';

export type AdventureLibrary = { schedule: WinterSchedule; rangeLabel: string | null; done: AdventureDoneStep[]; passOpen: boolean };

export function useAdventureLibrary(token: string | null, childId: string | null): AdventureLibrary | null {
  const [value, setValue] = useState<{ childId: string; data: AdventureLibrary | null } | null>(null);
  useEffect(() => {
    if (!token || !childId) return;
    let cancelled = false;
    fetchMyWinterOrder(token)
      .then(async (mine) => {
        const schedule = mine.schedule;
        if (!mine.order || !schedule?.weeks?.length) return null;
        const child = await fetchAdventureChild(token, childId).catch(() => null);
        const order = mine.order;
        return {
          schedule,
          rangeLabel: order.accessStartsOn && order.accessEndsOn ? winterPassRange(order.accessStartsOn, order.accessEndsOn) : null,
          done: child?.done ?? [],
          passOpen: mine.passOpen,
        };
      })
      .then((data) => {
        if (!cancelled) setValue({ childId, data });
      })
      .catch(() => {
        if (!cancelled) setValue({ childId, data: null });
      });
    return () => {
      cancelled = true;
    };
  }, [token, childId]);
  return value?.childId === childId ? value.data : null;
}

function weeksOf(library: AdventureLibrary): AdventureWeek[] {
  return [1, 2, 3, 4].flatMap((n) => {
    const week = adventureWeek(library.schedule, library.done, n);
    return week ? [week] : [];
  });
}

function weekOpen(week: AdventureWeek): boolean {
  return week.days.some((day) => day.state !== 'locked');
}

function mondayOf(week: AdventureWeek): string {
  return week.days.find((day) => day.step === 'READ')?.opensOn ?? week.reportOpensOn;
}

/* ------------------------------------------------------------ LIB-12 */

export function AdventureShelf({
  library,
  stories,
  childId,
  width,
  compact,
  navigate,
}: {
  library: AdventureLibrary;
  stories: readonly StoryCatalogEntry[];
  childId: string | null;
  width: number;
  compact: boolean;
  navigate: (to: string) => void;
}) {
  const weeks = weeksOf(library);
  const current = currentAdventureWeek(library.schedule);
  const columns = width >= 1100 ? 4 : width >= 640 ? 2 : 1;
  return (
    <View style={[styles.sky, compact && styles.skyCompact]}>
      {compact ? null : (
        <Image source={{ uri: `${ART}/flake.svg` }} style={[styles.flake, { right: 110, top: 34 }]} accessibilityElementsHidden importantForAccessibility="no" />
      )}
      <View style={[styles.dot, { left: '34%', top: 46 }]} />
      <View style={[styles.dot, { left: '56%', top: 26 }]} />
      <View style={[styles.dot, { right: 26, top: 280 }]} />
      <View style={styles.skyHead}>
        <Text accessibilityRole="header" style={styles.skyTitle}>
          겨울방학 그림책 모험대 1기
        </Text>
        {library.rangeLabel ? (
          <View style={styles.rangeChip}>
            <Text style={styles.rangeText}>{library.rangeLabel}</Text>
          </View>
        ) : null}
      </View>
      <View style={styles.weekGrid}>
        {weeks.map((week) => {
          const story = week.storyId ? stories.find((item) => item.storyId === week.storyId) ?? null : null;
          return (
            <View key={week.week} style={{ width: `${100 / columns}%`, padding: 10 }}>
              {weekOpen(week) ? (
                <OpenWeek week={week} story={story} current={week.week === current} childId={childId} ended={!library.passOpen} navigate={navigate} />
              ) : (
                <LockedWeek week={week} short={columns === 1} />
              )}
            </View>
          );
        })}
      </View>
    </View>
  );
}

function OpenWeek({
  week,
  story,
  current,
  childId,
  ended,
  navigate,
}: {
  week: AdventureWeek;
  story: StoryCatalogEntry | null;
  current: boolean;
  childId: string | null;
  ended: boolean;
  navigate: (to: string) => void;
}) {
  // 이용 기간이 끝나면 주 화면(새 활동)은 막혀 있으니 카드와 버튼 모두 모험록으로 보낸다.
  const focus = week.focus;
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`${week.week}주차 ${adventureWeekName(week.week)}`}
      onPress={() => navigate(ended ? adventureBookPath(childId, week.week) : adventureWeekPath(week.week))}
      style={[styles.weekCard, current && styles.weekCardCurrent]}
    >
      {story?.coverImageUrl ? (
        <Image source={{ uri: story.coverImageUrl }} style={styles.weekCover} resizeMode="cover" />
      ) : (
        <View style={[styles.weekCover, styles.weekCoverEmpty]} />
      )}
      <View style={styles.weekText}>
        <Text style={styles.weekEyebrow}>{`${week.week}주차 · ${adventureWeekName(week.week)}`}</Text>
        <Text numberOfLines={1} style={styles.weekTitle}>
          {story?.title ?? `${week.week}주차 그림책`}
        </Text>
      </View>
      <View style={styles.dayChips}>
        {week.days.map((day) => (
          <View key={day.step} style={styles.dayChipRow}>
            {day.state === 'done' ? (
              <View style={[styles.dayDot, styles.dayDotDone]}>
                <Icon name="check" size={16} color={C.green600} strokeWidth={2.6} />
              </View>
            ) : day.state === 'today' ? (
              <View style={[styles.dayDot, styles.dayDotToday]}>
                <Text style={styles.dayDotTodayText}>오늘</Text>
              </View>
            ) : day.state === 'open' ? (
              <View style={[styles.dayDot, styles.dayDotOpen]} />
            ) : (
              <View style={[styles.dayDot, styles.dayDotLocked]}>
                <Text style={styles.dayDotLockedText}>{`${Number(day.opensOn.slice(8))}일`}</Text>
              </View>
            )}
            <Text style={[styles.dayShort, day.state === 'today' && styles.dayShortToday]}>{ADVENTURE_DAY[day.step].short}</Text>
          </View>
        ))}
      </View>
      {!ended && focus.kind === 'today' ? (
        <Pressable accessibilityRole="button" onPress={() => navigate(adventureStepPath(week.week, focus.step, childId))} style={({ pressed }) => [styles.weekCta, pressed && styles.pressed]}>
          <Text style={styles.weekCtaText}>{`${ADVENTURE_DAY[focus.step].weekday} 모험 하기`}</Text>
          <Icon name="next" size={20} color={C.white} strokeWidth={2.4} />
        </Pressable>
      ) : !ended && focus.kind === 'waiting' ? (
        <View style={[styles.weekCta, styles.weekCtaWait]}>
          <Text style={styles.weekCtaWaitText}>{`${monthDay(focus.opensOn)}에 열려요`}</Text>
        </View>
      ) : (
        <Pressable accessibilityRole="button" onPress={() => navigate(adventureBookPath(childId, week.week))} style={({ pressed }) => [styles.weekCta, styles.weekCtaOutline, pressed && styles.pressed]}>
          <Text style={styles.weekCtaOutlineText}>모험록 보기</Text>
        </Pressable>
      )}
    </Pressable>
  );
}

function LockedWeek({ week, short }: { week: AdventureWeek; short: boolean }) {
  // 한 줄에 하나씩 쌓이는 좁은 화면에서는 자물쇠 칸을 낮춰 스크롤을 줄인다.
  return (
    <View style={[styles.weekCard, styles.weekCardLocked]}>
      <View style={[styles.weekCover, styles.lockedArt, short && styles.lockedArtShort]}>
        {/* 시안 자물쇠 41.7×50, 선 굵기 약 6. 아이콘 24칸에서 자물쇠는 세로 20칸이라 60으로 그린다. */}
        <Icon name="lock" size={60} color={C.neutral300} strokeWidth={2.5} />
      </View>
      <View style={styles.weekText}>
        <Text style={styles.weekEyebrow}>{`${week.week}주차 · ${adventureWeekName(week.week)}`}</Text>
        <Text style={styles.weekLockedText}>{`${monthDay(mondayOf(week))} 월요일에 열려요`}</Text>
      </View>
    </View>
  );
}

/* ------------------------------------------------------------ LIB-14 */

export function AdventureBookShelf({
  library,
  stories,
  childId,
  childName,
  width,
  compact,
  navigate,
}: {
  library: AdventureLibrary;
  stories: readonly StoryCatalogEntry[];
  childId: string | null;
  childName: string | null;
  width: number;
  compact: boolean;
  navigate: (to: string) => void;
}) {
  const weeks = weeksOf(library);
  const current = currentAdventureWeek(library.schedule);
  const filled = weeks.filter((week) => week.days.some((day) => day.step === 'CREATE' && day.state === 'done')).length;
  const columns = width >= 1100 ? 4 : width >= 640 ? 2 : 1;
  return (
    <View style={[styles.bookCard, compact && styles.bookCardCompact]}>
      <View style={styles.bookHead}>
        <View style={styles.bookTitleRow}>
          <Text accessibilityRole="header" style={styles.bookTitle}>{`${childNickname(childName) || '아이'}의 그림책 모험록`}</Text>
          <Text style={styles.bookCount}>{`${filled} / 4`}</Text>
        </View>
        <Text style={styles.bookSub}>한 주 모험을 마칠 때마다 두 쪽씩 담겨요.</Text>
      </View>
      <View style={styles.weekGridTight}>
        {weeks.map((week) => {
          const story = week.storyId ? stories.find((item) => item.storyId === week.storyId) ?? null : null;
          return (
            <View key={week.week} style={{ width: `${100 / columns}%`, padding: 10 }}>
              <SpreadTile week={week} story={story} current={week.week === current} done={library.done} childId={childId} ended={!library.passOpen} navigate={navigate} />
            </View>
          );
        })}
      </View>
    </View>
  );
}

function SpreadTile({
  week,
  story,
  current,
  done,
  childId,
  ended,
  navigate,
}: {
  week: AdventureWeek;
  story: StoryCatalogEntry | null;
  current: boolean;
  done: readonly AdventureDoneStep[];
  childId: string | null;
  ended: boolean;
  navigate: (to: string) => void;
}) {
  const open = weekOpen(week);
  const create = done.find((item) => item.week === week.week && item.step === 'CREATE');
  const work = create ? readAdventureRecord(create.payload) : null;
  const read = week.days.find((day) => day.step === 'READ')?.state === 'done';
  const next = week.days.find((day) => day.state === 'today' || day.state === 'open');
  const eyebrow = `${week.week}주차 · ${adventureWeekName(week.week)}`;
  if (!open) {
    return (
      <View style={styles.tile}>
        <View style={[styles.spreadBox, styles.spreadLocked]}>
          <View style={[styles.leaf, styles.leafLocked]} />
          <View style={[styles.leaf, styles.leafLocked]} />
          <View style={styles.spreadLock}>
            {/* 시안 자물쇠 30×36. 아이콘 24칸에서 자물쇠는 세로 20칸이라 43으로 그린다. */}
            <Icon name="lock" size={43} color={C.neutral400} strokeWidth={2.2} />
          </View>
        </View>
        <View style={styles.tileText}>
          <Text style={[styles.tileEyebrow, styles.tileEyebrowMuted]}>{eyebrow}</Text>
          <Text style={styles.tileLocked}>{`${monthDay(mondayOf(week))}에 시작해요`}</Text>
        </View>
      </View>
    );
  }
  const title = work ? work.title ?? '금요일 작품' : read ? '동글이를 만났어요' : '모험을 기다리고 있어요';
  return (
    <View style={styles.tile}>
      <Pressable
        accessibilityRole="link"
        accessibilityLabel={`${eyebrow} 모험록`}
        onPress={() => navigate(adventureBookPath(childId, week.week))}
        style={[styles.spreadBox, current ? styles.spreadCurrent : styles.spreadOpen]}
      >
        <View style={[styles.leaf, styles.leafPaper]}>
          {story?.coverImageUrl ? <Image source={{ uri: story.coverImageUrl }} style={styles.leafImage} resizeMode="cover" /> : null}
        </View>
        <View style={[styles.leaf, styles.leafPaper]}>
          {work?.imageUrl ? <Image source={{ uri: work.imageUrl }} style={styles.leafImage} resizeMode="cover" /> : <View style={styles.leafDashed} />}
        </View>
      </Pressable>
      <View style={styles.tileText}>
        <Text style={styles.tileEyebrow}>{eyebrow}</Text>
        <Text numberOfLines={1} style={styles.tileTitle}>
          {title}
        </Text>
      </View>
      {next && !work && !ended ? (
        <Pressable accessibilityRole="button" onPress={() => navigate(adventureStepPath(week.week, next.step, childId))} style={({ pressed }) => [styles.tileButton, pressed && styles.pressed]}>
          <Text style={styles.tileButtonText}>{`${next.weekday} 모험 이어 하기`}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}


const styles = StyleSheet.create({
  pressed: { opacity: 0.88 },

  // LIB-12 하늘색 카드 - 위에서 아래로 옅어진다(하늘 300 → 200). 안쪽 위 40 · 좌우 44 · 아래 48, 제목과 카드 사이 28.
  sky: {
    borderRadius: 32,
    paddingTop: 40,
    paddingHorizontal: 44,
    paddingBottom: 48,
    gap: 28,
    overflow: 'hidden',
    backgroundColor: C.skyblue200,
    backgroundImage: `linear-gradient(180deg, ${C.skyblue300} 0%, ${C.skyblue200} 100%)`,
  } as never,
  skyCompact: { borderRadius: 24, paddingTop: 24, paddingHorizontal: 12, paddingBottom: 16 },
  flake: { position: 'absolute', width: 30, height: 30 },
  dot: { position: 'absolute', width: 7, height: 7, borderRadius: 4, backgroundColor: C.white, opacity: 0.9 },
  skyHead: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 14 },
  skyTitle: { fontSize: 26, lineHeight: 36, fontWeight: '800', color: C.neutral900 },
  rangeChip: { height: 28, justifyContent: 'center', backgroundColor: C.white, borderRadius: 999, paddingHorizontal: 14 },
  rangeText: { fontSize: 14, lineHeight: 20, fontWeight: '700', color: C.neutral700 },
  // 카드 칸마다 안쪽 10을 둬서 카드 사이가 20이 된다. 바깥 -10으로 하늘색 카드 안쪽 여백을 그대로 둔다.
  weekGrid: { flexDirection: 'row', flexWrap: 'wrap', margin: -10, alignItems: 'stretch' },

  // 시안 안쪽 위 20 · 좌우 20 · 아래 24. 이번 주 보라 테두리 3은 안쪽에 그려지므로 그만큼 안쪽 여백에서 뺀다.
  weekCard: { flex: 1, backgroundColor: C.white, borderRadius: 24, paddingTop: 17, paddingHorizontal: 17, paddingBottom: 21, gap: 16, borderWidth: 3, borderColor: C.white },
  weekCardCurrent: { borderColor: C.purple500 },
  weekCardLocked: { backgroundColor: C.neutral50, borderColor: C.neutral50 },
  weekCover: { width: '100%', aspectRatio: 330 / 220, borderRadius: 16 },
  weekCoverEmpty: { backgroundColor: C.skyblue100 },
  lockedArt: { aspectRatio: 330 / 356, backgroundColor: C.neutral100, alignItems: 'center', justifyContent: 'center' },
  lockedArtShort: { aspectRatio: 330 / 120 },
  weekText: { gap: 4 },
  weekEyebrow: { fontSize: 17, lineHeight: 26, fontWeight: '700', color: C.skyblue700 },
  weekTitle: { fontSize: 22, lineHeight: 32, fontWeight: '700', color: C.neutral900 },
  weekLockedText: { fontSize: 20, lineHeight: 30, fontWeight: '700', color: C.neutral600 },
  dayChips: { flexDirection: 'row', gap: 20, alignItems: 'center' },
  dayChipRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dayDot: { minWidth: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  dayDotDone: { backgroundColor: C.green100 },
  dayDotToday: { backgroundColor: C.purple500 },
  dayDotTodayText: { fontSize: 14, lineHeight: 20, fontWeight: '700', color: C.white },
  dayDotOpen: { borderWidth: 2, borderColor: C.purple200, backgroundColor: C.white },
  dayDotLocked: { backgroundColor: C.neutral100 },
  dayDotLockedText: { fontSize: 14, lineHeight: 20, fontWeight: '700', color: C.neutral600 },
  dayShort: { fontSize: 17, lineHeight: 26, fontWeight: '700', color: C.neutral700 },
  dayShortToday: { color: C.purple600 },
  weekCta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, height: 56, borderRadius: 999, backgroundColor: C.purple500 },
  weekCtaText: { fontSize: 17, lineHeight: 26, fontWeight: '700', color: C.white },
  weekCtaWait: { backgroundColor: C.neutral100 },
  weekCtaWaitText: { fontSize: 17, lineHeight: 26, fontWeight: '700', color: C.neutral600 },
  weekCtaOutline: { backgroundColor: C.white, borderWidth: 2, borderColor: C.purple200 },
  weekCtaOutlineText: { fontSize: 17, lineHeight: 26, fontWeight: '700', color: C.purple600 },

  // LIB-14 모험록 카드 - 흰 카드, 안쪽 44, 펼친 책 네 장. 제목과 책 사이 28, 책 사이 20.
  bookCard: { backgroundColor: C.white, borderRadius: 32, borderWidth: 1, borderColor: C.neutral200, paddingTop: 40, paddingHorizontal: 44, paddingBottom: 44, gap: 28 },
  bookCardCompact: { borderRadius: 24, paddingTop: 24, paddingHorizontal: 18, paddingBottom: 24 },
  bookHead: { gap: 4 },
  bookTitleRow: { flexDirection: 'row', alignItems: 'baseline', gap: 10 },
  bookTitle: { fontSize: 26, lineHeight: 36, fontWeight: '800', color: C.neutral900 },
  bookCount: { fontSize: 20, lineHeight: 30, fontWeight: '400', color: C.neutral600 },
  bookSub: { fontSize: 17, lineHeight: 26, fontWeight: '400', color: C.neutral600 },
  weekGridTight: { flexDirection: 'row', flexWrap: 'wrap', margin: -10 },
  // 펼친 두 쪽 · 글 · 버튼 사이 14. 두 쪽은 안쪽 위 8 · 좌우 8 · 아래 10, 쪽 사이 3, 쪽 안쪽 12.
  tile: { gap: 14, alignItems: 'flex-start' },
  tileText: { alignSelf: 'stretch', gap: 4, paddingHorizontal: 4 },
  spreadBox: { alignSelf: 'stretch', flexDirection: 'row', gap: 3, paddingTop: 8, paddingHorizontal: 8, paddingBottom: 10, borderRadius: 16, aspectRatio: 370 / 210 },
  spreadCurrent: { backgroundColor: C.purple600 },
  spreadOpen: { backgroundColor: LILAC },
  spreadLocked: { backgroundColor: C.neutral200 },
  leaf: { flex: 1, borderRadius: 10, overflow: 'hidden' },
  leafPaper: { backgroundColor: C.ivory },
  leafLocked: { backgroundColor: C.neutral50 },
  leafImage: { ...StyleSheet.absoluteFill, margin: 12, borderRadius: 8 } as never,
  leafDashed: { flex: 1, margin: 12, borderRadius: 8, borderWidth: 2, borderStyle: 'dashed', borderColor: C.purple300 },
  spreadLock: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' } as never,
  tileEyebrow: { fontSize: 17, lineHeight: 26, fontWeight: '700', color: C.purple600 },
  tileEyebrowMuted: { color: C.neutral600 },
  tileTitle: { fontSize: 20, lineHeight: 30, fontWeight: '700', color: C.neutral900 },
  tileLocked: { fontSize: 20, lineHeight: 30, fontWeight: '700', color: C.neutral600 },
  tileButton: { height: 56, paddingHorizontal: 28, borderRadius: 999, borderWidth: 2, borderColor: C.purple200, backgroundColor: C.white, justifyContent: 'center' },
  tileButtonText: { fontSize: 17, lineHeight: 26, fontWeight: '700', color: C.purple600 },
});
