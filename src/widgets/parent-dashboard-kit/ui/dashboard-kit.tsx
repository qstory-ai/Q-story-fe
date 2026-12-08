import { useState, type ReactNode } from 'react';
import { Image, Pressable, StyleSheet, Text, View, type LayoutChangeEvent, type StyleProp, type ViewStyle } from 'react-native';

import { Icon, webColors as C, type IconName } from '@/shared/ui';

/**
 * 보호자 홈·서재가 함께 쓰는 대시보드 조각. 리포트 탭(PAR-10A)과 같은 모양이다.
 * 흰 카드(1.5 테두리, 반지름 32), 카드 머리(연보라 아이콘 칸 + 제목), 표지 썸네일, 기록 줄, 칩, 글자 링크.
 * 색은 webColors(Figma primitives)만 쓴다. 리포트 탭 조각(pages/report-history)은 다른 페이지라 가져오지 않고 같은 값을 따른다.
 */

/** 이보다 넓으면 왼쪽 사이드바를 둔다(리포트 탭과 같은 값). */
export const DASHBOARD_SIDEBAR_BREAKPOINT = 1080;
export const DASHBOARD_SIDEBAR_WIDTH = 300;
export const DASHBOARD_SIDEBAR_GAP = 34;
export const DASHBOARD_CONTENT_PADDING = 24;

/** 본문 폭을 재서 사이드바·격자 열 수를 고른다. 첫 측정 전에는 넓은 화면으로 본다. */
export function useDashboardWidth(initial = 1280) {
  const [width, setWidth] = useState(initial);
  const onLayout = (event: LayoutChangeEvent) => setWidth(event.nativeEvent.layout.width - DASHBOARD_CONTENT_PADDING * 2);
  return { width, onLayout };
}

/** 시안 글자 단계(1920 기준 그대로, 대시보드는 webScale로 줄이지 않는다 - 리포트 탭과 같다). */
export const dashText = {
  h4: { fontSize: 26, lineHeight: 36, fontWeight: '800' as const },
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

/** 카드 머리 - 왼쪽 연보라 아이콘 칸, 제목(+보조 문구), 오른쪽 링크. */
export function DashHeading({ icon, title, subtitle, right }: { icon: IconName; title: string; subtitle?: string; right?: ReactNode }) {
  return (
    <View style={styles.heading}>
      <View style={styles.headingBadge}>
        <Icon name={icon} size={18} color={C.purple500} />
      </View>
      <View style={styles.headingText}>
        <Text style={styles.headingTitle} accessibilityRole="header" numberOfLines={2}>{title}</Text>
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
      <Icon name="chevronRight" size={16} color={C.purple500} />
    </Pressable>
  );
}

export function DashChip({ icon, label, color, bg }: { icon?: IconName; label: string; color: string; bg: string }) {
  return (
    <View style={[styles.chip, { backgroundColor: bg }]}>
      {icon ? <Icon name={icon} size={13} color={color} /> : null}
      <Text style={[styles.chipText, { color }]} numberOfLines={1}>{label}</Text>
    </View>
  );
}

/** 표지 썸네일. 표지가 없으면 옅은 보라 칸에 책 아이콘만 둔다. */
export function DashCover({ uri, width, height, radius = 12, label }: { uri: string | null | undefined; width: number | `${number}%`; height: number; radius?: number; label?: string }) {
  return (
    <View style={[styles.cover, { width, height, borderRadius: radius }]}>
      {uri ? (
        <Image
          source={{ uri }}
          style={styles.fill}
          resizeMode="cover"
          {...(label ? { accessibilityLabel: label } : { accessibilityElementsHidden: true, importantForAccessibility: 'no' as const })}
        />
      ) : (
        <Icon name="book" size={Math.min(28, Math.round(height / 3))} color={C.purple300} />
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
  onPress,
}: {
  cover: string | null | undefined;
  title: string;
  meta: string;
  chips?: ReactNode;
  accessibilityLabel?: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <DashCover uri={cover} width={96} height={56} />
      <View style={styles.rowText}>
        <Text style={styles.rowTitle} numberOfLines={1}>{title}</Text>
        <Text style={styles.rowMeta} numberOfLines={1}>{meta}</Text>
        {/* 배지는 제목 아래 줄에 둔다. 옆에 두면 좁은 화면에서 제목이 한두 글자로 줄어든다. */}
        {chips ? <View style={styles.rowChips}>{chips}</View> : null}
      </View>
      <Icon name="chevronRight" size={18} color={C.neutral500} />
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
    borderWidth: 1.5,
    borderColor: C.neutral200,
    borderRadius: 32,
    padding: 36,
    gap: 24,
  },
  heading: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  headingBadge: { width: 36, height: 36, borderRadius: 12, backgroundColor: C.purple50, alignItems: 'center', justifyContent: 'center' },
  headingText: { flex: 1, minWidth: 0, gap: 2 },
  headingTitle: { ...dashText.title, color: C.neutral900 },
  headingSub: { ...dashText.sub, color: C.neutral500 },
  headingRight: { flexShrink: 0 },
  link: { flexDirection: 'row', alignItems: 'center', gap: 2, minHeight: 32 },
  linkText: { ...dashText.caption, fontSize: 15, fontWeight: '700', color: C.purple500 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 5 },
  chipText: { ...dashText.caption, fontSize: 13, lineHeight: 18 },
  cover: { backgroundColor: C.purple50, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  fill: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    borderWidth: 1.5,
    borderColor: C.neutral200,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 12,
    backgroundColor: C.white,
  },
  rowText: { flex: 1, minWidth: 0, gap: 4 },
  rowTitle: { ...dashText.bodyS, color: C.neutral900 },
  rowMeta: { ...dashText.caption, color: C.neutral500 },
  rowChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  note: { backgroundColor: C.neutral50, borderRadius: 20, paddingHorizontal: 24, paddingVertical: 28, gap: 6, alignItems: 'center' },
  noteTitle: { ...dashText.bodyS, color: C.neutral900, textAlign: 'center' },
  noteBody: { ...dashText.sub, color: C.neutral700, textAlign: 'center' },
  pressed: { opacity: 0.85 },
});
