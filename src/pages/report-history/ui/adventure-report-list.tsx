import { useState } from 'react';
import { Image, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { ErrorState, Icon, LoadingState, kidAsset } from '@/shared/ui';
import { winterPassRecord, type AdventureStep, type WinterPassRecord } from '@/entities/winter-order';
import { reportPalette as RP, reportType as RT, webOnly } from '@/widgets/session-report';
import { AdventureDayCard } from '@/widgets/winter-adventure-home';

import {
  completeLine,
  doneChipLabel,
  featuredStory,
  preparingLine,
  reportOpensLabel,
  weekRangeLabel,
  weekRowLabel,
  type AdventureListWeek,
} from '../model/adventure-reports';
import type { AdventureReportsLoad } from '../model/use-adventure-reports';

/**
 * 리포트 목록 · 그림책 모험대 보기(시안 RPT-19 · 20 · 21 · 25 · 26).
 * 맨 위 카드 한 장(열린 리포트 · 준비 중 · 기록 없음 · 모험록 완성), 지난 리포트, 앞으로 열릴 리포트 순서다.
 */

const ART = '/guardian/winter/adventure';
const QDORI = kidAsset('activity-author/qdori-celebrate.png');

export type AdventureListActions = {
  openReport: (week: number) => void;
  openStep: (week: number, step: AdventureStep) => void;
  openBook: () => void;
  retry: () => void;
};

export function AdventureReportList({ load, nickname, storyTitle, storyCover, wide, actions }: {
  load: AdventureReportsLoad;
  nickname: string;
  storyTitle: (storyId: string | null) => string | null;
  storyCover: (storyId: string | null) => string | null;
  wide: boolean;
  actions: AdventureListActions;
}) {
  if (load.status === 'loading') return <LoadingState label="모험 기록을 불러오는 중이에요…" />;
  if (load.status === 'error') return <ErrorState message="모험 기록을 불러오지 못했어요. 잠시 후 다시 시도해 주세요." onRetry={actions.retry} />;
  const { list, done, highlight } = load;
  const top = list.top;
  return (
    <>
      {top?.kind === 'featured' ? (
        <FeaturedCard
          wide={wide}
          week={top.week}
          fresh={top.fresh}
          story={featuredStory(done, top.week.week, nickname, highlight)}
          cover={storyCover(top.week.storyId)}
          onOpen={() => actions.openReport(top.week.week)}
        />
      ) : null}
      {top?.kind === 'complete' ? (
        <CompleteCard
          wide={wide}
          range={weekRangeLabel(top.firstMondayOn, top.lastSundayOn)}
          weeks={top.weeks}
          nickname={nickname}
          line={completeLine(nickname, winterPassRecord(done, null).books, winterPassRecord(done, null).works)}
          imageUrl={lastCreateImage(done) ?? storyCover(list.past[list.past.length - 1]?.storyId ?? null)}
          onOpen={actions.openBook}
        />
      ) : null}
      {top?.kind === 'preparing' ? (
        <PreparingCard
          wide={wide}
          nickname={nickname}
          week={top.week.week}
          line={preparingLine(top.week.week, top.week.reportOpensOn)}
          days={top.week.days}
          showCreateNote={top.week.days.some((day) => day.step === 'CREATE' && day.state !== 'done')}
          onDay={(step) => actions.openStep(top.week.week, step)}
        />
      ) : null}
      {top?.kind === 'empty' ? <EmptyCard week={top.week} onStart={() => actions.openStep(top.week, 'READ')} /> : null}

      {list.past.length > 0 ? (
        <ListCard title="지난 리포트" wide={wide}>
          {list.past.map((week) => (
            <WeekRow
              key={week.week}
              wide={wide}
              badge={<Text style={styles.rowNumber}>{week.week}</Text>}
              label={weekRowLabel(week.week, storyTitle(week.storyId))}
              meta={weekRangeLabel(week.mondayOn, week.reportOpensOn)}
              onPress={() => actions.openReport(week.week)}
            />
          ))}
        </ListCard>
      ) : null}
      {list.upcoming.length > 0 ? (
        <ListCard title="앞으로 열릴 리포트" wide={wide}>
          {list.upcoming.map((week) => (
            <WeekRow
              key={week.week}
              wide={wide}
              badge={<Image source={{ uri: `${ART}/report-lock.svg` }} style={styles.rowLock} accessibilityElementsHidden importantForAccessibility="no" />}
              label={weekRowLabel(week.week)}
              meta={reportOpensLabel(week.reportOpensOn)}
            />
          ))}
        </ListCard>
      ) : null}
      {/* 같은 요일 모험을 다시 하면 서버가 그 요일 기록을 새 것으로 덮어쓴다(지명 님 2027-01-02 회의). */}
      {top?.kind === 'featured' || top?.kind === 'preparing' || top?.kind === 'complete' || list.past.length > 0 ? (
        <Text style={styles.latestNote}>가장 최근 완료한 활동 기준으로 작성된 리포트예요. 같은 모험을 다시 하면 새 기록으로 바뀌어요.</Text>
      ) : null}
    </>
  );
}

function lastCreateImage(done: Extract<AdventureReportsLoad, { status: 'ready' }>['done']): string | null {
  const rows = done.filter((item) => item.step === 'CREATE').sort((a, b) => b.week - a.week);
  for (const row of rows) {
    const url = row.payload && typeof row.payload.imageUrl === 'string' ? row.payload.imageUrl : null;
    if (url) return url;
  }
  return null;
}

/* ------------------------------------------------------------ 사이드바 · 모험 기록 */

export function AdventureRecordCard({ nickname, startedLine, record }: { nickname: string; startedLine: string; record: WinterPassRecord }) {
  return (
    <View style={styles.recordCard}>
      <Text style={styles.recordTitle}>{`${nickname}의 모험 기록`}</Text>
      <Text style={styles.recordBody}>{startedLine}</Text>
      <View style={styles.recordStats}>
        <RecordStat value={`${record.adventures}회`} label="모험" color={RP.purple600} />
        <RecordStat value={`${record.books}권`} label="그림책" color={RP.sky600} />
        <RecordStat value={`${record.works}개`} label="작품" color={RP.green600} />
      </View>
    </View>
  );
}

function RecordStat({ value, label, color }: { value: string; label: string; color: string }) {
  return (
    <View style={styles.recordStat}>
      <Text style={[styles.recordValue, { color }]}>{value}</Text>
      <Text style={styles.recordLabel}>{label}</Text>
    </View>
  );
}

/* ------------------------------------------------------------ 맨 위 카드 */

function CtaButton({ label, icon, center, onPress }: { label: string; icon?: 'book'; center?: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.cta, center && styles.ctaCenter, pressed && styles.pressed]}>
      {icon ? <Icon name={icon} size={16} color={RP.neutral50} /> : null}
      <Text style={styles.ctaText}>{label}</Text>
      {icon ? null : <Image source={{ uri: `${ART}/arrow-cta.svg` }} style={styles.ctaArrow} accessibilityElementsHidden importantForAccessibility="no" />}
    </Pressable>
  );
}

function CardArt({ uri, wide }: { uri: string | null; wide: boolean }) {
  return (
    <View style={[styles.art, wide ? styles.artWide : styles.artNarrow]}>
      {uri ? <Image source={{ uri }} style={StyleSheet.absoluteFill} resizeMode="cover" accessibilityElementsHidden importantForAccessibility="no" /> : null}
    </View>
  );
}

function FeaturedCard({ wide, week, fresh, story, cover, onOpen }: {
  wide: boolean;
  week: AdventureListWeek;
  fresh: boolean;
  story: ReturnType<typeof featuredStory>;
  cover: string | null;
  onOpen: () => void;
}) {
  return (
    <View style={[styles.featured, !wide && styles.featuredNarrow]}>
      <CardArt uri={story.imageUrl ?? cover} wide={wide} />
      <View style={styles.featuredBody}>
        <View style={styles.featuredText}>
          <View style={styles.weekLine}>
            <Text style={styles.weekLabel}>{`${week.week}주차`}</Text>
            {fresh ? (
              <View style={styles.newChip}>
                <Text style={styles.newChipText}>새 리포트</Text>
              </View>
            ) : null}
          </View>
          {story.quote ? <Text style={styles.quote}>{`“${story.quote}”`}</Text> : <Text style={styles.quote}>{`${week.week}주차 리포트가 열렸어요`}</Text>}
          {story.line ? <Text style={styles.featuredLine}>{story.line}</Text> : null}
        </View>
        {story.doneSteps.length > 0 ? (
          <View style={styles.doneChips}>
            {story.doneSteps.map((step) => (
              <View key={step} style={styles.doneChip}>
                <Text style={styles.doneChipText}>{doneChipLabel(step)}</Text>
              </View>
            ))}
          </View>
        ) : null}
        <View style={styles.ctaRow}>
          <CtaButton label="리포트 열어 보기" onPress={onOpen} />
        </View>
      </View>
    </View>
  );
}

function CompleteCard({ wide, range, weeks, nickname, line, imageUrl, onOpen }: {
  wide: boolean;
  range: string;
  weeks: number;
  nickname: string;
  line: string;
  imageUrl: string | null;
  onOpen: () => void;
}) {
  return (
    <View style={[styles.featured, !wide && styles.featuredNarrow]}>
      <CardArt uri={imageUrl} wide={wide} />
      <View style={styles.featuredBody}>
        <View style={styles.featuredText}>
          <View style={styles.weekLine}>
            <Text style={styles.weekLabel}>{range}</Text>
            <View style={styles.newChip}>
              <Text style={styles.newChipText}>{`${weeks}주 완료`}</Text>
            </View>
          </View>
          <Text style={styles.quote}>{`${nickname}의 모험록이\n완성됐어요`}</Text>
          <Text style={styles.featuredLine}>{line}</Text>
        </View>
        <View style={styles.ctaRow}>
          <CtaButton label="모험록 펼쳐 보기" onPress={onOpen} />
        </View>
      </View>
    </View>
  );
}

type DayCardDay = Parameters<typeof AdventureDayCard>[0]['day'];

/** 시안 "눈" 레이어 자리(1232 폭 기준). 점 8 · 6과 도는 결정 두 개. */
const DOTS: { left: number; top: number; size: 6 | 8 }[] = [
  { left: 418.88, top: 41.6, size: 8 },
  { left: 554.4, top: 91.52, size: 6 },
  { left: 640.64, top: 29.12, size: 8 },
  { left: 837.76, top: 37.44, size: 6 },
  { left: 973.28, top: 99.84, size: 8 },
  { left: 1145.76, top: 49.92, size: 8 },
  { left: 18.48, top: 208, size: 8 },
  { left: 1213.52, top: 249.6, size: 8 },
  { left: 24.64, top: 353.6, size: 6 },
];
const CRYSTALS = [
  { left: 739.2, top: 41.6 },
  { left: 1084.16, top: 33.28 },
];

/** 카드 폭이 시안(1232)과 달라도 같은 비율 자리에 놓는다. */
const snowLeft = (left: number) => `${((left / 1232) * 100).toFixed(2)}%` as `${number}%`;

function prefersReducedMotion(): boolean {
  if (Platform.OS !== 'web' || typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function PreparingSnow() {
  const [still] = useState(prefersReducedMotion);
  // 시안 모션: 결정이 2초에 한 바퀴(0 → -360도) 일정한 속도로 계속 돈다.
  const spin = still
    ? {}
    : webOnly({
        animationKeyframes: [{ from: { transform: [{ rotate: '0deg' }] }, to: { transform: [{ rotate: '-360deg' }] } }],
        animationDuration: '2s',
        animationTimingFunction: 'linear',
        animationIterationCount: 'infinite',
      });
  return (
    <View style={styles.snow} pointerEvents="none">
      {DOTS.map((dot) => (
        <Image key={`${dot.left}-${dot.top}`} source={{ uri: `${ART}/report-dot-${dot.size}.svg` }} style={{ position: 'absolute', left: snowLeft(dot.left), top: dot.top, width: dot.size, height: dot.size }} />
      ))}
      {CRYSTALS.map((crystal) => (
        <Image key={crystal.left} source={{ uri: `${ART}/report-crystal.svg` }} style={[{ position: 'absolute', left: snowLeft(crystal.left), top: crystal.top, width: 34, height: 34 }, spin]} />
      ))}
    </View>
  );
}

function PreparingCard({ wide, nickname, week, line, days, showCreateNote, onDay }: {
  wide: boolean;
  nickname: string;
  week: number;
  line: string;
  days: DayCardDay[];
  showCreateNote: boolean;
  onDay: (step: AdventureStep) => void;
}) {
  return (
    <View style={[styles.preparing, !wide && styles.preparingNarrow]}>
      <PreparingSnow />
      <View style={styles.preparingText}>
        <Text style={styles.preparingWeek}>{`${week}주차`}</Text>
        <Text style={styles.preparingTitle}>{`${nickname}의 한 주를 모으고 있어요`}</Text>
        <Text style={styles.preparingLine}>{line}</Text>
      </View>
      <View style={[styles.preparingDays, !wide && styles.preparingDaysNarrow]}>
        {days.map((day) => (
          <AdventureDayCard key={day.step} day={day} compact={!wide} onPress={() => { if (day.state !== 'locked') onDay(day.step); }} />
        ))}
      </View>
      {showCreateNote ? (
        <View style={styles.preparingNote}>
          <Text style={styles.preparingNoteText}>금요일 모험까지 마치면 아이가 만든 작품도 리포트에 담겨요.</Text>
        </View>
      ) : null}
    </View>
  );
}

function EmptyCard({ week, onStart }: { week: number; onStart: () => void }) {
  return (
    <View style={styles.empty}>
      <Image source={{ uri: QDORI }} style={styles.emptyArt} resizeMode="contain" accessibilityElementsHidden importantForAccessibility="no" />
      <Text style={styles.emptyTitle} accessibilityRole="header">이번 주에는 아직 떠난 모험이 없어요</Text>
      <Text style={styles.emptyBody}>{`모험을 시작하면 ${week}주차 리포트가 만들어져요.`}</Text>
      <View style={styles.emptyGap} />
      <CtaButton label="월요일 모험부터 시작하기" icon="book" center onPress={onStart} />
    </View>
  );
}

/* ------------------------------------------------------------ 목록 */

function ListCard({ title, wide, children }: { title: string; wide: boolean; children: React.ReactNode }) {
  return (
    <View style={[styles.listCard, !wide && styles.listCardNarrow]}>
      <Text style={styles.listTitle} accessibilityRole="header">{title}</Text>
      <View style={styles.list}>{children}</View>
    </View>
  );
}

function WeekRow({ badge, label, meta, wide, onPress }: { badge: React.ReactNode; label: string; meta: string; wide: boolean; onPress?: () => void }) {
  // 좁은 화면은 날짜를 제목 아래로 내린다. 한 줄에 두면 제목이 한 글자씩 꺾인다.
  const body = (
    <>
      <View style={styles.rowBadge}>{badge}</View>
      {wide ? (
        <>
          <Text style={styles.rowLabel}>{label}</Text>
          <Text style={styles.rowMeta}>{meta}</Text>
        </>
      ) : (
        <View style={styles.rowStack}>
          <Text style={styles.rowLabel}>{label}</Text>
          <Text style={styles.rowMeta}>{meta}</Text>
        </View>
      )}
    </>
  );
  if (!onPress) return <View style={styles.row}>{body}</View>;
  return (
    <Pressable accessibilityRole="link" accessibilityLabel={`${label} 리포트 열기`} onPress={onPress} style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      {body}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pressed: { opacity: 0.85 },

  recordCard: { backgroundColor: RP.purple50, borderRadius: 32, paddingHorizontal: 24, paddingTop: 28, paddingBottom: 24, gap: 16 },
  recordTitle: { ...RT.bodyM, color: RP.neutral900 },
  recordBody: { ...RT.bodySRegular, color: RP.neutral600 },
  recordStats: { flexDirection: 'row', gap: 8 },
  recordStat: { flex: 1, minWidth: 0, backgroundColor: RP.white, borderRadius: 24, paddingVertical: 14, paddingHorizontal: 8, alignItems: 'center', gap: 2 },
  recordValue: { fontSize: 24, lineHeight: 34, fontWeight: '700' },
  recordLabel: { ...RT.caption, color: RP.neutral500 },

  cta: { height: 56, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 999, backgroundColor: RP.purple500, paddingHorizontal: 28, alignSelf: 'flex-start' },
  ctaCenter: { alignSelf: 'center' },
  ctaText: { ...RT.bodyS, color: RP.neutral50 },
  ctaArrow: { width: 21.6, height: 18.277 },
  ctaRow: { flexDirection: 'row' },

  art: { borderRadius: 24, overflow: 'hidden', backgroundColor: RP.purple50 },
  artWide: { width: 460, height: 380 },
  artNarrow: { width: '100%', aspectRatio: 460 / 380 },

  featured: { flexDirection: 'row', alignItems: 'center', gap: 44, backgroundColor: RP.white, borderWidth: 3, borderColor: RP.purple500, borderRadius: 32, paddingLeft: 36, paddingRight: 44, paddingVertical: 36, overflow: 'hidden' },
  featuredNarrow: { flexDirection: 'column', alignItems: 'stretch', gap: 28, padding: 24 },
  featuredBody: { flex: 1, minWidth: 0, gap: 28 },
  featuredText: { gap: 10 },
  weekLine: { flexDirection: 'row', alignItems: 'center', gap: 12, flexWrap: 'wrap' },
  weekLabel: { ...RT.bodyS, color: RP.purple600 },
  newChip: { height: 28, paddingHorizontal: 14, borderRadius: 999, backgroundColor: RP.purple500, alignItems: 'center', justifyContent: 'center' },
  newChipText: { ...RT.caption, color: RP.white },
  quote: { fontSize: 32, lineHeight: 42, fontWeight: '800', color: RP.neutral900 },
  featuredLine: { fontSize: 20, lineHeight: 30, fontWeight: '400', color: RP.neutral700 },
  doneChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  doneChip: { height: 36, paddingHorizontal: 14, borderRadius: 999, backgroundColor: RP.green50, alignItems: 'center', justifyContent: 'center' },
  doneChipText: { ...RT.bodyS, color: RP.green600 },

  preparing: {
    borderRadius: 32,
    paddingTop: 40,
    paddingHorizontal: 44,
    paddingBottom: 48,
    gap: 28,
    overflow: 'hidden',
    backgroundColor: RP.sky300,
    ...webOnly({ backgroundImage: `linear-gradient(180deg, ${RP.sky300} 0%, ${RP.sky200} 100%)` }),
  },
  preparingNarrow: { paddingHorizontal: 24, paddingTop: 28, paddingBottom: 28, gap: 20 },
  snow: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, overflow: 'hidden' },
  preparingText: { gap: 6 },
  preparingWeek: { ...RT.bodyS, color: RP.sky800 },
  preparingTitle: { fontSize: 32, lineHeight: 42, fontWeight: '800', color: RP.neutral900 },
  preparingLine: { fontSize: 20, lineHeight: 30, fontWeight: '400', color: RP.neutral800 },
  preparingDays: { flexDirection: 'row', gap: 20 },
  preparingDaysNarrow: { flexDirection: 'column', gap: 12 },
  preparingNote: { backgroundColor: RP.white, borderRadius: 24, paddingHorizontal: 28, paddingVertical: 20 },
  preparingNoteText: { ...RT.bodyM, color: RP.neutral900 },

  empty: { backgroundColor: RP.white, borderRadius: 32, paddingTop: 72, paddingBottom: 80, paddingHorizontal: 44, gap: 20, alignItems: 'center' },
  emptyArt: { width: 220, height: 220 },
  emptyTitle: { fontSize: 26, lineHeight: 34, fontWeight: '700', color: RP.neutral900, textAlign: 'center' },
  emptyBody: { ...RT.bodySRegular, color: RP.neutral700, textAlign: 'center' },
  emptyGap: { height: 8, width: 1 },

  latestNote: { ...RT.bodySRegular, color: RP.neutral700, textAlign: 'center', paddingHorizontal: 20 },
  listCard: { backgroundColor: RP.white, borderRadius: 32, paddingTop: 40, paddingHorizontal: 44, paddingBottom: 44, gap: 20 },
  listCardNarrow: { paddingHorizontal: 20, paddingTop: 28, paddingBottom: 28 },
  listTitle: { fontSize: 26, lineHeight: 34, fontWeight: '700', color: RP.neutral900 },
  list: { gap: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 20, backgroundColor: RP.neutral50, borderRadius: 24, paddingLeft: 24, paddingRight: 28, paddingVertical: 20 },
  rowBadge: { width: 48, height: 48, borderRadius: 16, backgroundColor: RP.white, alignItems: 'center', justifyContent: 'center' },
  rowNumber: { ...RT.bodyS, color: RP.purple600 },
  rowLock: { width: 20, height: 24 },
  rowLabel: { ...RT.bodyM, color: RP.neutral700, flex: 1, minWidth: 0 },
  rowMeta: { ...RT.bodySRegular, color: RP.neutral700 },
  rowStack: { flex: 1, minWidth: 0, gap: 2 },
});
