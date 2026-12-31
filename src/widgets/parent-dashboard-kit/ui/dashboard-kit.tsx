import { useEffect, useState, type ReactNode } from 'react';
import { Image, Pressable, StyleSheet, Text, View, type LayoutChangeEvent, type StyleProp, type ViewStyle } from 'react-native';

import { Icon, webColors as C, type IconName } from '@/shared/ui';

import { coverCrop } from '../model/cover-crop';

/**
 * 보호자 홈·서재가 함께 쓰는 대시보드 조각. 값은 웹사이트 개편 시안("보호자 홈" 2186:3526, "서재" 2194:947)을 따른다.
 * 흰 카드(1 테두리, 반지름 32, 안쪽 40/44), 카드 머리(43 연보라 아이콘 칸 + 제목), 표지 썸네일, 기록 줄, 칩, 글자 링크.
 * 색은 webColors(Figma primitives)만 쓴다. 리포트 탭 조각(pages/report-history)은 다른 페이지라 가져오지 않고 같은 값을 따른다.
 */

/** 이보다 넓으면 왼쪽 사이드바를 둔다(리포트 탭과 같은 값). */
export const DASHBOARD_SIDEBAR_BREAKPOINT = 1080;
export const DASHBOARD_SIDEBAR_WIDTH = 360;
export const DASHBOARD_SIDEBAR_GAP = 40;
export const DASHBOARD_CONTENT_PADDING = 24;
/** 본문 최대 폭 - 시안 1632(왼쪽 카드 360 + 간격 40 + 본문 1232)에 좌우 여백을 더한 값. 보호자 상단바 안쪽 폭과 같다. */
export const DASHBOARD_CONTENT_MAX = 1632 + DASHBOARD_CONTENT_PADDING * 2;

/** 본문 폭을 재서 사이드바·격자 열 수를 고른다. 첫 측정 전에는 넓은 화면으로 본다. */
export function useDashboardWidth(initial = 1280) {
  const [width, setWidth] = useState(initial);
  const onLayout = (event: LayoutChangeEvent) => setWidth(event.nativeEvent.layout.width - DASHBOARD_CONTENT_PADDING * 2);
  return { width, onLayout };
}

/** 시안 글자 단계(1920 기준 그대로, 대시보드는 webScale로 줄이지 않는다 - 리포트 탭과 같다). */
export const dashText = {
  /** Web/Heading/H1 · 44 Bold - 오늘의 추천 제목. */
  h1: { fontSize: 44, lineHeight: 52, fontWeight: '700' as const },
  /** Web/Heading/H3 · 32 ExtraBold - 인사·추천 작품 제목. */
  h3: { fontSize: 32, lineHeight: 42, fontWeight: '800' as const },
  /** Web/Heading/H3 · 26 Bold - 최근 리포트 같은 작은 카드 제목. */
  h3s: { fontSize: 26, lineHeight: 34, fontWeight: '700' as const },
  h4: { fontSize: 26, lineHeight: 36, fontWeight: '800' as const },
  /** Web/Body/L · 22 - 히어로 설명·버튼·작품 제목. */
  bodyL: { fontSize: 22, lineHeight: 32, fontWeight: '400' as const },
  bodyLBold: { fontSize: 22, lineHeight: 32, fontWeight: '700' as const },
  bodyMRegular: { fontSize: 20, lineHeight: 30, fontWeight: '400' as const },
  title: { fontSize: 24, lineHeight: 34, fontWeight: '700' as const },
  bodyM: { fontSize: 20, lineHeight: 30, fontWeight: '700' as const },
  bodyS: { fontSize: 17, lineHeight: 26, fontWeight: '700' as const },
  bodySRegular: { fontSize: 17, lineHeight: 26, fontWeight: '400' as const },
  sub: { fontSize: 15, lineHeight: 22, fontWeight: '400' as const },
  caption: { fontSize: 14, lineHeight: 20, fontWeight: '400' as const },
};

export function DashCard({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

/**
 * 카드 머리 - 왼쪽 연보라 아이콘 칸, 제목(+보조 문구), 오른쪽 링크.
 * size large = 시안 32 ExtraBold(추천 작품·서재 머리), 기본 = 26 Bold(최근 리포트 등).
 */
export function DashHeading({
  icon,
  title,
  subtitle,
  right,
  size = 'default',
}: {
  icon: IconName;
  title: string;
  subtitle?: string;
  right?: ReactNode;
  size?: 'default' | 'large';
}) {
  return (
    <View style={styles.heading}>
      <View style={styles.headingBadge}>
        <Icon name={icon} size={22} color={C.purple500} />
      </View>
      <View style={styles.headingText}>
        <Text style={[styles.headingTitle, size === 'large' && styles.headingTitleLarge]} accessibilityRole="header" numberOfLines={2}>{title}</Text>
        {subtitle ? <Text style={styles.headingSub}>{subtitle}</Text> : null}
      </View>
      {right ? <View style={styles.headingRight}>{right}</View> : null}
    </View>
  );
}

/** "더 보기 >" 같은 글자 링크. */
export function DashLink({ label, onPress, accessibilityLabel }: { label: string; onPress: () => void; accessibilityLabel?: string }) {
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={accessibilityLabel ?? label}
      onPress={onPress}
      hitSlop={8}
      style={({ pressed }) => [styles.link, pressed && styles.pressed]}
    >
      <Text style={styles.linkText}>{label}</Text>
      <Icon name="chevronRight" size={16} color={C.purple600} />
    </Pressable>
  );
}

/** 칩. large = 시안 "오늘의 추천"(17 Bold, 테두리), 기본 = 기록 줄의 상태 칩(15 Bold). */
export function DashChip({
  icon,
  label,
  color,
  bg,
  border,
  size = 'default',
}: {
  icon?: IconName;
  label: string;
  color: string;
  bg: string;
  border?: string;
  size?: 'default' | 'large';
}) {
  const large = size === 'large';
  return (
    <View style={[styles.chip, large && styles.chipLarge, { backgroundColor: bg }, border ? { borderWidth: 1, borderColor: border } : null]}>
      {icon ? <Icon name={icon} size={large ? 18 : 16} color={color} /> : null}
      <Text style={[styles.chipText, large && styles.chipTextLarge, { color }]} numberOfLines={1}>{label}</Text>
    </View>
  );
}

/**
 * 표지 썸네일. 표지가 없으면 옅은 보라 칸에 책 아이콘만 둔다.
 * focusY를 주면 칸과 그림 크기를 재서 세로 어디를 남길지 정한다(0 위, 0.5 가운데, 1 아래). 재기 전에는 가운데 cover로 그린다.
 */
export function DashCover({
  uri,
  width,
  height,
  radius = 12,
  label,
  focusY,
}: {
  uri: string | null | undefined;
  width: number | `${number}%`;
  height: number | `${number}%`;
  radius?: number;
  label?: string;
  focusY?: number;
}) {
  const positioned = focusY !== undefined && focusY !== 0.5;
  const [box, setBox] = useState<{ width: number; height: number } | null>(null);
  const [natural, setNatural] = useState<{ uri: string; width: number; height: number } | null>(null);
  useEffect(() => {
    if (!positioned || !uri) return undefined;
    let alive = true;
    Image.getSize(
      uri,
      (w, h) => { if (alive) setNatural({ uri, width: w, height: h }); },
      () => undefined,
    );
    return () => { alive = false; };
  }, [positioned, uri]);
  const crop =
    positioned && box && natural && natural.uri === uri ? coverCrop(box, natural, focusY) : null;
  const a11y = label ? { accessibilityLabel: label } : { accessibilityElementsHidden: true, importantForAccessibility: 'no' as const };
  return (
    <View
      style={[styles.cover, { width, height, borderRadius: radius }]}
      onLayout={positioned ? (event: LayoutChangeEvent) => setBox(event.nativeEvent.layout) : undefined}
    >
      {uri ? (
        <Image
          source={{ uri }}
          style={crop ? { position: 'absolute', ...crop } : styles.fill}
          resizeMode={crop ? 'stretch' : 'cover'}
          {...a11y}
        />
      ) : (
        <Icon name="book" size={typeof height === 'number' ? Math.min(28, Math.round(height / 3)) : 28} color={C.purple300} />
      )}
    </View>
  );
}

/** 기록 한 줄 - 표지 · 제목 · 날짜 · 칩 · 화살표. */
export function DashRow({
  cover,
  title,
  meta,
  chips,
  accessibilityLabel,
  highlighted = false,
  compact = false,
  onPress,
}: {
  cover: string | null | undefined;
  title: string;
  meta: string;
  chips?: ReactNode;
  accessibilityLabel?: string;
  /** 시안의 강조 줄(연보라 바탕 + 보라 테두리). 홈은 가장 최근 기록 한 줄에 쓴다. */
  highlighted?: boolean;
  /** 좁은 화면 - 표지를 줄이고 배지를 제목 아래 줄로 내린다(옆에 두면 제목이 한두 글자로 줄어든다). */
  compact?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      onPress={onPress}
      style={({ pressed }) => [styles.row, compact && styles.rowCompact, highlighted && styles.rowHighlighted, pressed && styles.pressed]}
    >
      <DashCover uri={cover} width={compact ? 96 : 128} height={compact ? 56 : 72} radius={12} />
      <View style={styles.rowText}>
        <Text style={[styles.rowTitle, compact && styles.rowTitleCompact]} numberOfLines={1}>{title}</Text>
        <Text style={styles.rowMeta} numberOfLines={1}>{meta}</Text>
        {chips && compact ? <View style={styles.rowChips}>{chips}</View> : null}
      </View>
      {chips && !compact ? <View style={styles.rowChipsSide}>{chips}</View> : null}
      <Icon name="chevronRight" size={22} color={C.neutral500} />
    </Pressable>
  );
}

/** 회색 안내 칸 - 빈 상태·짧은 안내. */
export function DashNote({ title, body, children }: { title: string; body?: string; children?: ReactNode }) {
  return (
    <View style={styles.note}>
      <Text style={styles.noteTitle}>{title}</Text>
      {body ? <Text style={styles.noteBody}>{body}</Text> : null}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: C.white,
    borderWidth: 1,
    borderColor: C.neutral200,
    borderRadius: 32,
    paddingHorizontal: 44,
    paddingVertical: 40,
    gap: 28,
  },
  heading: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  headingBadge: { width: 43, height: 43, borderRadius: 16, backgroundColor: C.purple50, alignItems: 'center', justifyContent: 'center' },
  headingText: { flex: 1, minWidth: 0, gap: 4 },
  headingTitle: { ...dashText.h3s, color: C.neutral900 },
  headingTitleLarge: { ...dashText.h3 },
  headingSub: { ...dashText.bodySRegular, color: C.neutral500 },
  headingRight: { flexShrink: 0 },
  link: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 32 },
  linkText: { ...dashText.bodyS, color: C.purple600 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 4 },
  chipLarge: { paddingLeft: 14, paddingRight: 16, paddingVertical: 6 },
  chipText: { fontSize: 15, lineHeight: 24, fontWeight: '700', letterSpacing: -0.15 },
  chipTextLarge: { fontSize: 17, lineHeight: 26, letterSpacing: 0 },
  cover: { backgroundColor: C.purple50, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  fill: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 20,
    borderWidth: 1,
    borderColor: C.neutral200,
    borderRadius: 20,
    paddingLeft: 16,
    paddingRight: 24,
    paddingVertical: 16,
    backgroundColor: C.white,
  },
  rowCompact: { gap: 14, paddingLeft: 12, paddingRight: 14, paddingVertical: 12 },
  rowHighlighted: { backgroundColor: C.purple50, borderColor: C.purple500 },
  rowText: { flex: 1, minWidth: 0, gap: 4 },
  rowTitle: { ...dashText.bodyM, color: C.neutral900 },
  rowTitleCompact: { ...dashText.bodyS },
  rowMeta: { fontSize: 15, lineHeight: 24, fontWeight: '400', color: C.neutral500 },
  rowChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  rowChipsSide: { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 0 },
  note: { backgroundColor: C.neutral50, borderRadius: 20, paddingHorizontal: 24, paddingVertical: 28, gap: 6, alignItems: 'center' },
  noteTitle: { ...dashText.bodyS, color: C.neutral900, textAlign: 'center' },
  noteBody: { ...dashText.sub, color: C.neutral700, textAlign: 'center' },
  pressed: { opacity: 0.85 },
});
