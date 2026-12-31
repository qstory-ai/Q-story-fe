import { useState, type ReactNode } from 'react';
import { Image, Platform, Pressable, StyleSheet, Text, View, type LayoutChangeEvent, type StyleProp, type ViewStyle } from 'react-native';

import { Icon, webColors as C } from '@/shared/ui';
import { adventureOrdinal, monthDayWeekday, type AdventureDay, type AdventureStep, type AdventureWeek } from '@/entities/winter-order';
import { childGivenName } from '@/shared/lib';

import { adventureCopy, type AdventureAction, type AdventureCopy } from '../model/adventure-copy';

/**
 * 모험대 홈(시안 HOME-08 · 09 · 11). 이용권이 열려 있는 보호자 홈 본문을 이 세 덩어리가 채운다.
 *   - 인사: 오늘 상태에 맞춘 한 줄과 보조 문구
 *   - 큰 카드: 그림(표지 · 편지 봉투 · 금요일 그림) 560×460과 오늘의 모험 설명, 버튼
 *   - 이번 주 모험 카드: 하늘색 바탕에 눈이 내리고 월 · 수 · 금 카드 세 장
 *   - 보호자 안내: 오늘 아이와 해 볼 말과 주간 리포트 공개 시각
 */

const ART = '/guardian/winter/adventure';
const DESIGN_ART_W = 560;
const DESIGN_ART_H = 460;

/** 보호자 대시보드 글자 크기(widgets/parent-dashboard-kit dashText와 같은 값). 같은 층 slice끼리는 가져올 수 없어 옮겨 둔다. */
const T = {
  h3: { fontSize: 32, lineHeight: 42, fontWeight: '800' as const },
  bodyL: { fontSize: 22, lineHeight: 32, fontWeight: '400' as const },
  bodyLBold: { fontSize: 22, lineHeight: 32, fontWeight: '700' as const },
  bodyM: { fontSize: 20, lineHeight: 30, fontWeight: '700' as const },
  bodyMRegular: { fontSize: 20, lineHeight: 30, fontWeight: '400' as const },
  bodyS: { fontSize: 17, lineHeight: 26, fontWeight: '700' as const },
  bodySRegular: { fontSize: 17, lineHeight: 26, fontWeight: '400' as const },
};

function webOnly(style: object): object {
  return Platform.OS === 'web' ? style : {};
}

export type AdventureHomeProps = {
  childName: string;
  week: AdventureWeek;
  storyTitle: string | null;
  storyCover: string | null;
  compact: boolean;
  onStep: (step: AdventureStep) => void;
  onWeek: () => void;
  /** 「모험록 보기」. 없으면 주차 화면으로 간다. */
  onBook?: () => void;
  /** 넓은 화면에서 인사 옆에 둘 알림 종 같은 것. */
  greetingAccessory?: ReactNode;
  /** 오늘의 모험 카드 아래에 끼울 것. 좁은 화면의 최근 읽은 동화 카드가 여기 온다. */
  after?: ReactNode;
};

/** 이 글자는 손글씨체로 나온다(global.css의 [data-hand]). */
const HAND = { hand: 'pdh' };

export function AdventureHome({ childName, week, storyTitle, storyCover, compact, onStep, onWeek, onBook, greetingAccessory, after }: AdventureHomeProps) {
  const copy = adventureCopy(week.focus, childName, week.week, storyTitle);
  const run = (action: AdventureAction) => {
    if (action.kind === 'step') onStep(action.step);
    else if (action.kind === 'book' && onBook) onBook();
    else onWeek();
  };
  return (
    <View style={styles.stack}>
      <View style={styles.greeting}>
        <View style={styles.greetingText}>
          <Text accessibilityRole="header" style={[styles.greetingTitle, compact && styles.greetingTitleCompact]}>{copy.greeting}</Text>
          <Text style={[styles.greetingSub, compact && styles.greetingSubCompact]}>{copy.greetingSub}</Text>
        </View>
        {greetingAccessory}
      </View>
      <FocusCard copy={copy} childName={childName} storyTitle={storyTitle} storyCover={storyCover} compact={compact} onAction={run} />
      {after}
      <WeekCard week={week} storyTitle={storyTitle} compact={compact} onDay={(day) => (day.state === 'locked' ? onWeek() : onStep(day.step))} onTitle={onWeek} />
      <View style={[styles.note, compact && styles.noteCompact]}>
        <View style={styles.noteText}>
          <Text style={styles.noteTitle}>{copy.noteTitle}</Text>
          <Text style={styles.noteBody}>{copy.noteBody}</Text>
        </View>
        <Text style={styles.noteReport}>{`주간 리포트 · ${monthDayWeekday(week.reportOpensOn)} 오전 9시 공개`}</Text>
      </View>
    </View>
  );
}

function FocusCard({ copy, childName, storyTitle, storyCover, compact, onAction }: {
  copy: AdventureCopy;
  childName: string;
  storyTitle: string | null;
  storyCover: string | null;
  compact: boolean;
  onAction: (action: AdventureAction) => void;
}) {
  const main = copy.primary ?? copy.secondary;
  return (
    <View style={[styles.focus, compact && styles.focusCompact]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={copy.locked ? `잠김, ${copy.title}` : copy.title}
        disabled={!main}
        onPress={() => (main ? onAction(main.action) : undefined)}
        style={[styles.art, compact && styles.artCompact]}
      >
        <AdventureArt copy={copy} childName={childName} storyTitle={storyTitle} storyCover={storyCover} />
        {copy.locked ? (
          <View style={styles.artLock} pointerEvents="none">
            <Image source={{ uri: `${ART}/lock-big.svg` }} style={styles.artLockIcon} accessibilityIgnoresInvertColors />
          </View>
        ) : null}
      </Pressable>
      <View style={[styles.focusText, compact && styles.focusTextCompact]}>
        <View style={styles.chip}>
          <Image source={{ uri: `${ART}/sparkle.svg` }} style={styles.chipIcon} />
          <Text style={styles.chipText}>{copy.chip}</Text>
        </View>
        <Text style={[styles.focusTitle, compact && styles.focusTitleCompact]}>{copy.title}</Text>
        <Text style={[styles.focusBody, compact && styles.focusBodyCompact]}>{copy.body}</Text>
        {copy.primary || copy.secondary ? (
          <View style={styles.buttons}>
            {copy.primary ? <PrimaryButton label={copy.primary.label} onPress={() => onAction(copy.primary!.action)} /> : null}
            {copy.secondary ? <SecondaryButton label={copy.secondary.label} onPress={() => onAction(copy.secondary!.action)} /> : null}
          </View>
        ) : null}
      </View>
    </View>
  );
}

/** 큰 카드 그림. 표지는 서버 이미지, 편지 봉투는 시안 560×460 판을 그대로 그리고 칸 너비에 맞춰 줄인다. */
function AdventureArt({ copy, childName, storyTitle, storyCover }: { copy: AdventureCopy; childName: string; storyTitle: string | null; storyCover: string | null }) {
  if (copy.art === 'cover') {
    return storyCover ? (
      <Image source={{ uri: storyCover }} resizeMode="cover" style={styles.artImage} accessibilityLabel={storyTitle ? `${storyTitle} 표지 그림` : '그림책 표지'} />
    ) : (
      <View style={[styles.artImage, styles.artEmpty]}>
        <Icon name="book" size={48} color={C.purple300} />
      </View>
    );
  }
  if (copy.art === 'friday') {
    return <Image source={{ uri: `${ART}/friday-slide.webp` }} resizeMode="cover" style={styles.artImage} accessibilityLabel="상상력 연구소 그림. 여름 바닷가의 동글이" />;
  }
  return <EnvelopeArt childName={childName} />;
}

function EnvelopeArt({ childName }: { childName: string }) {
  const [scale, setScale] = useState(1);
  const name = childGivenName(childName) || '친구';
  const onLayout = (event: LayoutChangeEvent) => {
    const width = event.nativeEvent.layout.width;
    if (width > 0) setScale(width / DESIGN_ART_W);
  };
  return (
    <View style={styles.artImage} onLayout={onLayout} accessibilityLabel={`눈사람 동글이가 ${name} 대원에게 보낸 편지 봉투`}>
      <Image source={{ uri: `${ART}/letter-bg.webp` }} resizeMode="cover" style={[StyleSheet.absoluteFill, styles.letterBg]} />
      <View style={[styles.envelopeBoard, { transform: [{ scale }] }, webOnly({ transformOrigin: 'top left' })]}>
        <View style={styles.envelope}>
          <StripeRow top={0} />
          <StripeRow top={273.75} />
          <Text style={[styles.envLabel, { top: 48.51 }]}>보낸 친구</Text>
          <Text dataSet={HAND} style={[styles.envHand, { top: 69.3, fontSize: 28.877, lineHeight: 43.3 }]}>눈사람 동글이</Text>
          <Text style={[styles.envLabel, { top: 136.3 }]}>받는 사람</Text>
          <Text dataSet={HAND} style={[styles.envHand, { top: 157.09, fontSize: 40.427, lineHeight: 60.6 }]} numberOfLines={1}>{`${name} 대원에게`}</Text>
          <View style={styles.stamp}>
            <View style={styles.stampArt}>
              <Image source={{ uri: `${ART}/stamp-donggeul.webp` }} resizeMode="cover" style={styles.stampImage} />
            </View>
          </View>
        </View>
      </View>
    </View>
  );
}

const STRIPE_LEFTS = Array.from({ length: 14 }, (_, i) => -5.78 + i * 35.81);

function StripeRow({ top }: { top: number }) {
  return (
    <>
      {STRIPE_LEFTS.map((left, i) => (
        <Image key={`${top}-${i}`} source={{ uri: `${ART}/${i % 2 === 0 ? 'stripe-a' : 'stripe-b'}.svg` }} style={[styles.stripe, { top, left }]} />
      ))}
    </>
  );
}

function PrimaryButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.primary, pressed && styles.pressed]}>
      <Text style={styles.primaryText}>{label}</Text>
      <Icon name="next" size={22} color={C.neutral50} strokeWidth={2.4} />
    </Pressable>
  );
}

function SecondaryButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.secondary, pressed && styles.pressed]}>
      <Text style={styles.secondaryText}>{label}</Text>
      <Image source={{ uri: `${ART}/arrow-cta-purple.svg` }} style={styles.secondaryArrow} />
    </Pressable>
  );
}

/** 이번 주 모험 카드. 서재 주차 화면(LIB-13)도 같은 카드를 쓴다. */
export function WeekCard({ week, storyTitle, compact, onDay, onTitle, style }: {
  week: AdventureWeek;
  storyTitle: string | null;
  compact: boolean;
  onDay: (day: AdventureDay) => void;
  onTitle?: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  const title = `${adventureOrdinal(week.week)} 모험${storyTitle ? ` · ${storyTitle}` : ''}`;
  return (
    <View style={[styles.weekCard, compact && styles.weekCardCompact, style]}>
      <SnowLayer />
      <Pressable accessibilityRole={onTitle ? 'link' : undefined} disabled={!onTitle} onPress={onTitle} style={styles.weekTitleRow}>
        <Text style={[styles.weekTitle, compact && styles.weekTitleCompact]}>{title}</Text>
      </Pressable>
      <View style={[styles.days, compact && styles.daysCompact]}>
        {week.days.map((day) => (
          <AdventureDayCard key={day.step} day={day} compact={compact} onPress={() => onDay(day)} />
        ))}
      </View>
    </View>
  );
}

const DAY_CHIP: Record<AdventureDay['state'], { bg: string; color: string }> = {
  done: { bg: C.green100, color: C.green800 },
  today: { bg: C.purple500, color: C.white },
  open: { bg: C.purple50, color: C.purple600 },
  locked: { bg: C.white, color: C.neutral700 },
};

function dayChipLabel(day: AdventureDay): string {
  if (day.state === 'done') return '완료 · 다시 보기';
  if (day.state === 'today') return '오늘의 모험';
  if (day.state === 'open') return '지금 할 수 있어요';
  return `${day.weekday}에 열려요`;
}

/** 요일 카드(시안 컴포넌트 "모험 요일 카드"). 주간 리포트 목록의 준비 중 카드(RPT-20)도 같은 카드를 쓴다. */
export function AdventureDayCard({ day, compact, onPress }: { day: AdventureDay; compact: boolean; onPress: () => void }) {
  const locked = day.state === 'locked';
  const chip = DAY_CHIP[day.state];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${day.weekday} ${day.title}, ${dayChipLabel(day)}`}
      onPress={onPress}
      style={({ pressed }) => [styles.day, locked && styles.dayLocked, day.state === 'today' && styles.dayToday, compact && styles.dayCompact, pressed && styles.pressed]}
    >
      <View style={styles.dayHead}>
        <View style={styles.dayText}>
          <Text style={[styles.dayWeekday, day.state === 'today' && styles.dayWeekdayToday, compact && styles.dayWeekdayCompact]}>{day.weekday}</Text>
          <Text style={[styles.dayTitle, locked && styles.dayTitleLocked, compact && styles.dayTitleCompact]} numberOfLines={1}>{day.title}</Text>
        </View>
        {locked ? <Image source={{ uri: `${ART}/lock-small.svg` }} style={styles.dayLock} /> : null}
      </View>
      <View style={[styles.dayChip, { backgroundColor: chip.bg }]}>
        <Text style={[styles.dayChipText, { color: chip.color }]}>{dayChipLabel(day)}</Text>
      </View>
    </Pressable>
  );
}

function prefersReducedMotion(): boolean {
  if (Platform.OS !== 'web' || typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** 시안 "눈" 레이어. 먼 눈 · 가까운 눈 두 겹이 위에서 아래로 천천히 내려오고 바닥에 쌓인 눈이 있다. */
function SnowLayer() {
  const [still] = useState(prefersReducedMotion);
  const fall = (distance: number, seconds: number) =>
    still
      ? {}
      : webOnly({
          animationKeyframes: [{ from: { transform: [{ translateY: 0 }] }, to: { transform: [{ translateY: distance }] } }],
          animationDuration: `${seconds}s`,
          animationTimingFunction: 'linear',
          animationIterationCount: 'infinite',
        });
  return (
    <View style={styles.snow} pointerEvents="none">
      <Image source={{ uri: `${ART}/snow-far.svg` }} style={[styles.snowFar, fall(432, 24)]} />
      <Image source={{ uri: `${ART}/snow-near-1.svg` }} style={[styles.snowNear, fall(432, 14)]} />
      <Image source={{ uri: `${ART}/snow-near-2.svg` }} style={[styles.snowNear, fall(432, 18)]} />
      <Image source={{ uri: `${ART}/snow-pile.svg` }} style={styles.snowPile} />
    </View>
  );
}

const cardShadow = webOnly({ filter: 'drop-shadow(0px 10px 11px #18456342) drop-shadow(0px 2px 2px #18456324)' });

const styles = StyleSheet.create({
  stack: { gap: 24 },
  greeting: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingVertical: 8 },
  greetingText: { flex: 1, minWidth: 0, gap: 8 },
  greetingTitle: { ...T.h3, color: C.neutral900 },
  greetingTitleCompact: { fontSize: 26, lineHeight: 34 },
  greetingSub: { ...T.bodyMRegular, color: C.neutral600 },
  greetingSubCompact: { ...T.bodySRegular },

  // 큰 카드 - 흰 바탕, 반지름 32, 안쪽 40/44, 그림과 글 사이 48.
  focus: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 48,
    paddingVertical: 40,
    paddingHorizontal: 44,
    borderRadius: 32,
    borderWidth: 1,
    borderColor: C.neutral200,
    backgroundColor: C.white,
  },
  focusCompact: { flexDirection: 'column', alignItems: 'stretch', gap: 20, padding: 20, borderRadius: 24 },
  art: {
    flexGrow: DESIGN_ART_W,
    flexShrink: 1,
    flexBasis: 0,
    minWidth: 0,
    maxWidth: DESIGN_ART_W,
    aspectRatio: DESIGN_ART_W / DESIGN_ART_H,
    borderRadius: 32,
    overflow: 'hidden',
  },
  artCompact: { flexGrow: 0, flexBasis: 'auto', maxWidth: undefined, width: '100%', borderRadius: 24 },
  artImage: { width: '100%', height: '100%', borderRadius: 32, overflow: 'hidden' },
  artEmpty: { backgroundColor: C.purple50, alignItems: 'center', justifyContent: 'center' },
  artLock: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0,0,0,0.3)',
    borderWidth: 1,
    borderColor: C.neutral200,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  artLockIcon: { width: 71.0855, height: 83.4482 },
  letterBg: { width: '100%', height: '100%', ...webOnly({ objectPosition: 'bottom' }) },
  envelopeBoard: { position: 'absolute', left: 0, top: 0, width: DESIGN_ART_W, height: DESIGN_ART_H },
  envelope: {
    position: 'absolute',
    left: 48.99,
    top: 88,
    width: 462.025,
    height: 288.766,
    borderRadius: 20.791,
    backgroundColor: C.yellow50,
    overflow: 'hidden',
    ...webOnly({ boxShadow: '0px 5.775px 13.861px 0px #26212e29', filter: 'drop-shadow(0px 11.387px 14.233px #261a4d38)' }),
  },
  stripe: { position: 'absolute', width: 33.4968, height: 15.0158 },
  envLabel: { position: 'absolute', left: 36.96, fontSize: 15.016, lineHeight: 22.5, fontWeight: '700', color: C.neutral700 },
  // 시안 손글씨체(온글잎 박다현체). global.css의 [data-hand='pdh'] 규칙이 글꼴을 바꾼다.
  envHand: { position: 'absolute', left: 36.96, fontWeight: '400', color: C.neutral900 },
  stamp: {
    position: 'absolute',
    left: 331.5,
    top: 41.58,
    width: 92.405,
    height: 109.731,
    borderWidth: 2.31,
    borderStyle: 'dashed',
    borderColor: C.skyblue300,
    backgroundColor: C.white,
  },
  stampArt: { position: 'absolute', left: 4.62, top: 4.62, width: 73.924, height: 91.25, borderRadius: 4.62, backgroundColor: C.skyblue200, overflow: 'hidden' },
  stampImage: { position: 'absolute', left: -19.31, top: 0, width: 97.025, height: 97.025 },

  focusText: { flexGrow: 536, flexShrink: 1, flexBasis: 0, minWidth: 0, gap: 20, alignItems: 'flex-start' },
  focusTextCompact: { flexGrow: 0, flexBasis: 'auto', gap: 14 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 40,
    paddingHorizontal: 16,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: C.purple200,
    backgroundColor: C.purple50,
  },
  chipIcon: { width: 16, height: 16 },
  chipText: { ...T.bodyS, color: C.purple600 },
  focusTitle: { fontSize: 44, lineHeight: 56, fontWeight: '700', color: C.neutral900 },
  focusTitleCompact: { ...T.h3 },
  focusBody: { ...T.bodyL, color: C.neutral600 },
  focusBodyCompact: { ...T.bodySRegular },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: 16, marginTop: 4 },
  primary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 64,
    paddingHorizontal: 32,
    borderRadius: 999,
    backgroundColor: C.purple500,
  },
  primaryText: { ...T.bodyLBold, color: C.neutral50 },
  secondary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 64,
    paddingHorizontal: 28,
    borderRadius: 999,
    borderWidth: 2,
    borderColor: C.purple200,
    backgroundColor: C.white,
  },
  secondaryText: { ...T.bodyM, color: C.purple600 },
  secondaryArrow: { width: 21.6, height: 18.2769 },
  pressed: { opacity: 0.85 },

  // 이번 주 모험 카드 - 하늘색 세로 그라데이션, 안쪽 40/44, 반지름 32.
  weekCard: {
    paddingVertical: 40,
    paddingHorizontal: 44,
    gap: 8,
    borderRadius: 32,
    borderWidth: 1,
    borderColor: C.neutral200,
    backgroundColor: C.skyblue200,
    overflow: 'hidden',
    ...webOnly({ backgroundImage: `linear-gradient(180deg, ${C.skyblue300} 0%, ${C.skyblue200} 100%)` }),
  },
  weekCardCompact: { padding: 20, borderRadius: 24 },
  snow: { ...StyleSheet.absoluteFill, overflow: 'hidden' },
  snowFar: { position: 'absolute', left: 0, top: -432, width: 1233.5, height: 864 },
  snowNear: { position: 'absolute', left: 0, top: -864, width: 1232, height: 1296 },
  snowPile: { position: 'absolute', left: 0, bottom: -48, width: '100%', height: 110, ...webOnly({ objectFit: 'fill' }) },
  weekTitleRow: { alignSelf: 'flex-start' },
  weekTitle: { fontSize: 28, lineHeight: 42, fontWeight: '800', color: C.neutral900 },
  weekTitleCompact: { fontSize: 22, lineHeight: 32 },
  days: { flexDirection: 'row', gap: 20, paddingTop: 20 },
  daysCompact: { flexDirection: 'column', gap: 12, paddingTop: 12 },
  day: { flex: 1, minWidth: 0, gap: 20, padding: 28, borderRadius: 24, backgroundColor: C.white, borderWidth: 3, borderColor: 'transparent', ...cardShadow },
  dayCompact: { flexGrow: 0, flexBasis: 'auto', gap: 14, padding: 20 },
  dayLocked: { backgroundColor: C.neutral50 },
  dayToday: { borderColor: C.purple500 },
  dayHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  dayText: { flexShrink: 1, minWidth: 0, gap: 4 },
  dayWeekday: { fontSize: 20, lineHeight: 28, fontWeight: '800', color: C.neutral600 },
  dayWeekdayToday: { color: C.purple500 },
  dayWeekdayCompact: { fontSize: 16, lineHeight: 24 },
  dayTitle: { fontSize: 30, lineHeight: 42, fontWeight: '800', color: C.neutral900 },
  dayTitleLocked: { color: C.neutral700 },
  dayTitleCompact: { fontSize: 24, lineHeight: 34 },
  dayLock: { width: 34.96, height: 41.04 },
  dayChip: { alignSelf: 'flex-start', height: 40, paddingHorizontal: 16, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  dayChipText: { fontSize: 18, lineHeight: 25, fontWeight: '800' },

  // 보호자 안내 - 옅은 회색 띠, 반지름 32, 안쪽 32/24.
  note: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 20,
    paddingHorizontal: 32,
    paddingVertical: 24,
    borderRadius: 32,
    borderWidth: 1,
    borderColor: C.neutral200,
    backgroundColor: C.neutral50,
  },
  noteCompact: { paddingHorizontal: 20, paddingVertical: 20, gap: 12, borderRadius: 24 },
  noteText: { flexGrow: 1, flexShrink: 1, flexBasis: 280, minWidth: 0, gap: 4 },
  noteTitle: { ...T.bodyM, color: C.neutral900 },
  noteBody: { ...T.bodySRegular, color: C.neutral600 },
  noteReport: { fontSize: 17, lineHeight: 25.5, fontWeight: '700', color: C.skyblue700 },
});
