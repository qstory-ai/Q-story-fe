import { createContext, useContext, type ReactNode } from 'react';
import { Image, Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { Icon, type IconName } from '@/shared/ui';
import { reportPalette as RP, reportType as RT } from '@/widgets/session-report';

import type { RecordStatus } from '../model/report-home';

/**
 * 리포트 탭(PAR-10A~E) 공용 조각 - 흰 카드, 카드 머리, 기록 줄, 상태 칩, 표지 썸네일.
 * 색과 글자 단계는 리포트 상세와 같은 시안 팔레트(reportPalette)를 쓴다.
 */

/**
 * 넓은 화면(시안 1920 프레임)인지. 켜지면 카드·목록·칩·버튼이 시안 크기(제목 26, 본문 17~20)를 쓴다.
 * 꺼져 있으면 예전 크기 그대로라 노트북·태블릿 화면은 바뀌지 않는다.
 */
export const ReportLargeContext = createContext(false);
export const useReportLarge = () => useContext(ReportLargeContext);

export function HomeCard({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const large = useReportLarge();
  return <View style={[styles.card, large && styles.cardLarge, style]}>{children}</View>;
}

/** 카드 머리 - 왼쪽 아이콘 칸이나 번호 칸, 제목, 오른쪽 보조 문구. */
export function CardHeading({ icon, number, title, right }: { icon?: IconName; number?: number; title: string; right?: ReactNode }) {
  const large = useReportLarge();
  return (
    <View style={[styles.heading, large && styles.headingLarge]}>
      <View style={[styles.headingBadge, large && styles.headingBadgeLarge]}>
        {icon ? <Icon name={icon} size={large ? 22 : 18} color={RP.purple500} /> : <Text style={[styles.headingNumber, large && styles.headingNumberLarge]}>{String(number ?? 0).padStart(2, '0')}</Text>}
      </View>
      <Text style={[styles.headingTitle, large && styles.headingTitleLarge]} accessibilityRole="header" numberOfLines={2}>{title}</Text>
      {right ? <View style={styles.headingRight}>{right}</View> : null}
    </View>
  );
}

const STATUS: Record<RecordStatus, { label: string; icon: IconName; color: string; bg: string }> = {
  activity: { label: '독후 활동 완료', icon: 'check', color: RP.green600, bg: RP.green50 },
  completed: { label: '본편 완료', icon: 'book', color: RP.sky600, bg: RP.sky50 },
  exited: { label: '중도 종료', icon: 'clock', color: RP.orange600, bg: RP.orange50 },
};

export function StatusChip({ status, suffix }: { status: RecordStatus; suffix?: string }) {
  const tone = STATUS[status];
  return <Chip icon={tone.icon} label={suffix ? `${tone.label.replace(' 완료', '')} ${suffix}` : tone.label} color={tone.color} bg={tone.bg} />;
}

export function Chip({ icon, label, color, bg }: { icon?: IconName; label: string; color: string; bg: string }) {
  const large = useReportLarge();
  return (
    <View style={[styles.chip, large && styles.chipLarge, { backgroundColor: bg }]}>
      {icon ? <Icon name={icon} size={large ? 16 : 13} color={color} /> : null}
      <Text style={[styles.chipText, large && styles.chipTextLarge, { color }]} numberOfLines={1}>{label}</Text>
    </View>
  );
}

/** 표지 썸네일. 표지가 없으면 옅은 보라 칸만 둔다. */
export function CoverThumb({ uri, width, height, radius = 12 }: { uri: string | null | undefined; width: number; height: number; radius?: number }) {
  return (
    <View style={[styles.cover, { width, height, borderRadius: radius }]}>
      {uri ? <Image source={{ uri }} style={{ width, height }} resizeMode="cover" accessibilityElementsHidden importantForAccessibility="no" /> : null}
    </View>
  );
}

/** 기록 한 줄 - 표지 · 제목 · 날짜 · 칩 · 화살표. 누르면 리포트 상세로. */
export function RecordRow({
  cover,
  title,
  meta,
  chips,
  selected,
  compact,
  accessibilityLabel,
  onPress,
}: {
  cover: string | null | undefined;
  title: string;
  meta: string;
  chips?: ReactNode;
  selected?: boolean;
  compact?: boolean;
  accessibilityLabel: string;
  onPress: () => void;
}) {
  const large = useReportLarge();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        large && styles.rowLarge,
        selected && (large ? styles.rowSelectedLarge : styles.rowSelected),
        pressed && styles.pressed,
      ]}
    >
      <CoverThumb uri={cover} width={large ? 128 : compact ? 72 : 106} height={large ? 72 : compact ? 48 : 60} />
      <View style={styles.rowText}>
        <Text style={[styles.rowTitle, large && styles.rowTitleLarge]} numberOfLines={1}>{title}</Text>
        <Text style={[styles.rowMeta, large && styles.rowMetaLarge]} numberOfLines={1}>{meta}</Text>
      </View>
      {chips ? <View style={[styles.rowChips, compact && styles.rowChipsCompact]}>{chips}</View> : null}
      <Icon name="chevronRight" size={large ? 22 : 18} color={RP.neutral500} />
    </Pressable>
  );
}

/** 회색 안내 줄(ⓘ). */
export function InfoNote({ text, style }: { text: string; style?: StyleProp<ViewStyle> }) {
  const large = useReportLarge();
  return (
    <View style={[styles.info, large && styles.infoLarge, style]}>
      <Icon name="alert" size={large ? 18 : 15} color={RP.neutral500} />
      <Text style={[styles.infoText, large && styles.infoTextLarge]}>{text}</Text>
    </View>
  );
}

export function OutlineButton({ label, icon, onPress }: { label: string; icon?: IconName; onPress: () => void }) {
  const large = useReportLarge();
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.outline, large && styles.buttonLarge, large && styles.outlineLarge, pressed && styles.pressed]}>
      {icon ? <Icon name={icon} size={large ? 20 : 16} color={RP.purple500} /> : null}
      <Text style={[styles.outlineText, large && styles.buttonTextLarge, large && styles.outlineTextLarge]}>{label}</Text>
    </Pressable>
  );
}

export function PrimaryButton({ label, icon, onPress }: { label: string; icon?: IconName; onPress: () => void }) {
  const large = useReportLarge();
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.primary, large && styles.buttonLarge, pressed && styles.pressed]}>
      {icon ? <Icon name={icon} size={large ? 20 : 16} color={RP.white} /> : null}
      <Text style={[styles.primaryText, large && styles.buttonTextLarge]}>{label}</Text>
      {icon ? null : <Icon name="chevronRight" size={large ? 20 : 16} color={RP.white} />}
    </Pressable>
  );
}

export const homeStyles = StyleSheet.create({
  subheading: { ...RT.bodyS, color: RP.neutral900 },
  muted: { ...RT.bodySRegular, fontSize: 15, lineHeight: 22, color: RP.neutral500 },
  // 넓은 화면 카드 머리 오른쪽 보조 문구("5개 · 최신순") - 시안 17/26 굵게.
  mutedLarge: { ...RT.bodyS, color: RP.neutral500 },
  subheadingLarge: { ...RT.bodyM },
});

const styles = StyleSheet.create({
  card: {
    backgroundColor: RP.white,
    borderWidth: 1.5,
    borderColor: RP.neutral200,
    borderRadius: 32,
    padding: 36,
    gap: 24,
  },
  // 시안(1920 프레임) 카드: 위 40, 좌우·아래 44, 간격 28, 테두리 1.
  cardLarge: { borderWidth: 1, paddingTop: 40, paddingHorizontal: 44, paddingBottom: 44, gap: 28 },
  heading: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  headingLarge: { gap: 16 },
  headingBadgeLarge: { width: 43, height: 43, borderRadius: 16 },
  headingNumberLarge: { fontSize: 17, lineHeight: 26 },
  headingTitleLarge: { ...RT.h4, fontWeight: '700' },
  headingBadge: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: RP.purple50,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headingNumber: { ...RT.caption, fontSize: 15, color: RP.purple500 },
  headingTitle: { ...RT.bodyL, fontSize: 24, lineHeight: 34, color: RP.neutral900, flex: 1, minWidth: 0 },
  headingRight: { flexShrink: 0 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  chipText: { ...RT.caption, fontSize: 13, lineHeight: 18, fontWeight: '400' },
  chipLarge: { gap: 6, paddingHorizontal: 14, paddingVertical: 4 },
  chipTextLarge: { fontSize: 15, lineHeight: 24, fontWeight: '700' },
  cover: { backgroundColor: RP.purple50, overflow: 'hidden' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    borderWidth: 1.5,
    borderColor: RP.neutral200,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 12,
    backgroundColor: RP.white,
  },
  rowSelected: { borderColor: RP.purple200, backgroundColor: RP.purple50 },
  // 시안 기록 줄: 왼쪽 16 오른쪽 24 위아래 16, 간격 20, 모서리 20, 표지 128×72.
  rowLarge: { borderWidth: 1, borderRadius: 20, gap: 20, paddingLeft: 16, paddingRight: 24, paddingVertical: 16 },
  rowSelectedLarge: { borderColor: RP.purple500, backgroundColor: RP.purple50 },
  rowTitleLarge: { ...RT.bodyM },
  rowMetaLarge: { fontSize: 15, lineHeight: 24 },
  rowText: { flex: 1, minWidth: 0, gap: 4 },
  rowTitle: { ...RT.bodyS, color: RP.neutral900 },
  rowMeta: { ...RT.caption, fontWeight: '400', color: RP.neutral500 },
  rowChips: { flexDirection: 'row', gap: 8, flexShrink: 0 },
  rowChipsCompact: { flexDirection: 'column', alignItems: 'flex-end', gap: 4 },
  info: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: RP.neutral50,
    borderRadius: 14,
    paddingHorizontal: 20,
    paddingVertical: 14,
  },
  infoText: { ...RT.caption, fontWeight: '400', color: RP.neutral700, flex: 1 },
  infoLarge: { gap: 10, borderRadius: 16, paddingHorizontal: 20, paddingVertical: 16 },
  infoTextLarge: { fontSize: 15, lineHeight: 24 },
  outline: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: RP.purple500,
    backgroundColor: RP.white,
    paddingHorizontal: 24,
  },
  outlineText: { ...RT.bodyS, fontSize: 15, color: RP.purple500 },
  primary: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 999,
    backgroundColor: RP.purple500,
    paddingHorizontal: 28,
  },
  primaryText: { ...RT.bodyS, fontSize: 15, color: RP.white },
  // 시안 버튼: 위아래 14, 좌우 28, 글자 17/26.
  buttonLarge: { minHeight: 54, paddingHorizontal: 28, paddingVertical: 14 },
  buttonTextLarge: { fontSize: 17, lineHeight: 26 },
  outlineTextLarge: { color: RP.purple600 },
  outlineLarge: { borderWidth: 1 },
  pressed: { opacity: 0.85 },
});
