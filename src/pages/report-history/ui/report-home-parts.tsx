import type { ReactNode } from 'react';
import { Image, Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { Icon, type IconName } from '@/shared/ui';
import { reportPalette as RP, reportType as RT } from '@/widgets/session-report';

import { afterActivitiesFor, recordStatus, type RecordStatus } from '../model/report-home';

/**
 * 리포트 탭(PAR-10A~E) 공용 조각 - 흰 카드, 카드 머리, 기록 줄, 상태 칩, 표지 썸네일.
 * 색과 글자 단계는 리포트 상세와 같은 시안 팔레트(reportPalette)를 쓴다.
 */

export function HomeCard({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

/** 카드 머리 - 왼쪽 아이콘 칸이나 번호 칸, 제목, 오른쪽 보조 문구. */
export function CardHeading({ icon, number, title, right }: { icon?: IconName; number?: number; title: string; right?: ReactNode }) {
  return (
    <View style={styles.heading}>
      <View style={styles.headingBadge}>
        {icon ? <Icon name={icon} size={22} color={RP.purple500} /> : <Text style={styles.headingNumber}>{String(number ?? 0).padStart(2, '0')}</Text>}
      </View>
      <Text style={styles.headingTitle} accessibilityRole="header" numberOfLines={2}>{title}</Text>
      {right ? <View style={styles.headingRight}>{right}</View> : null}
    </View>
  );
}

const STATUS: Record<RecordStatus, { label: string; icon: IconName; color: string; bg: string }> = {
  activity: { label: '독후활동 완료', icon: 'check', color: RP.green600, bg: RP.green50 },
  completed: { label: '다 읽음', icon: 'book', color: RP.sky600, bg: RP.sky50 },
  exited: { label: '중도 종료', icon: 'clock', color: RP.orange600, bg: RP.orange50 },
};

/** 상태 칩. 독후활동은 count를 주면 "독후활동 N개 완료"로 몇 개 했는지까지 보인다. */
export function StatusChip({ status, count }: { status: RecordStatus; count?: number }) {
  const tone = STATUS[status];
  const label = status === 'activity' && count ? `독후활동 ${count}개 완료` : tone.label;
  return <Chip icon={tone.icon} label={label} color={tone.color} bg={tone.bg} />;
}

type ChipRecord = Parameters<typeof recordStatus>[0];
type ChipActivity = Parameters<typeof recordStatus>[1][number];

/**
 * 기록 한 회의 칩. 독후활동을 했으면 몇 개인지, 중간에 멈췄으면 "읽은 데까지 기록"을 함께 붙인다.
 * 중도 종료 회차도 읽은 곳까지는 리포트가 남는다는 뜻이다.
 */
export function RecordStatusChips({ record, activities }: { record: ChipRecord; activities: readonly ChipActivity[] }) {
  const status = recordStatus(record, activities);
  if (status === 'exited') {
    return (
      <>
        <Chip icon="clock" label="읽은 데까지 기록" color={RP.neutral700} bg={RP.neutral50} />
        <StatusChip status="exited" />
      </>
    );
  }
  return <StatusChip status={status} count={status === 'activity' ? afterActivitiesFor(record, activities).length : undefined} />;
}

export function Chip({ icon, label, color, bg }: { icon?: IconName; label: string; color: string; bg: string }) {
  return (
    <View style={[styles.chip, { backgroundColor: bg }]}>
      {icon ? <Icon name={icon} size={16} color={color} /> : null}
      <Text style={[styles.chipText, { color }]} numberOfLines={1}>{label}</Text>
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
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={({ pressed }) => [styles.row, selected && styles.rowSelected, pressed && styles.pressed]}
    >
      <CoverThumb uri={cover} width={compact ? 72 : 128} height={compact ? 48 : 72} />
      <View style={styles.rowText}>
        <Text style={styles.rowTitle} numberOfLines={1}>{title}</Text>
        <Text style={styles.rowMeta} numberOfLines={1}>{meta}</Text>
      </View>
      {chips ? <View style={[styles.rowChips, compact && styles.rowChipsCompact]}>{chips}</View> : null}
      <Icon name="chevronRight" size={22} color={RP.neutral500} />
    </Pressable>
  );
}

/** 회색 안내 줄(ⓘ). */
export function InfoNote({ text, style }: { text: string; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.info, style]}>
      <Icon name="alert" size={15} color={RP.neutral500} />
      <Text style={styles.infoText}>{text}</Text>
    </View>
  );
}

/** 안내 줄에 바로 할 일을 붙인 것. 왼쪽 ⓘ 안내, 오른쪽 보라 버튼. 좁은 화면에서는 버튼이 아래로 내려간다. */
export function ActionNote({ text, action, style }: { text: string; action: { label: string; onPress: () => void }; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.actionNote, style]}>
      <View style={styles.actionNoteText}>
        <Icon name="info" size={20} color={RP.neutral500} />
        <Text style={styles.actionNoteBody}>{text}</Text>
      </View>
      <Pressable accessibilityRole="button" onPress={action.onPress} style={({ pressed }) => [styles.primary, styles.actionNoteButton, pressed && styles.pressed]}>
        <Text style={styles.primaryText}>{action.label}</Text>
      </Pressable>
    </View>
  );
}

export function OutlineButton({ label, icon, onPress }: { label: string; icon?: IconName; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.outline, pressed && styles.pressed]}>
      {icon ? <Icon name={icon} size={16} color={RP.purple500} /> : null}
      <Text style={styles.outlineText}>{label}</Text>
    </Pressable>
  );
}

export function PrimaryButton({ label, icon, onPress }: { label: string; icon?: IconName; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.primary, pressed && styles.pressed]}>
      {icon ? <Icon name={icon} size={20} color={RP.white} /> : null}
      <Text style={styles.primaryText}>{label}</Text>
      {icon ? null : <Icon name="chevronRight" size={20} color={RP.white} />}
    </Pressable>
  );
}

export const homeStyles = StyleSheet.create({
  subheading: { ...RT.bodyM, color: RP.neutral900 },
  muted: { ...RT.bodySRegular, fontSize: 15, lineHeight: 22, color: RP.neutral500 },
});

const styles = StyleSheet.create({
  card: {
    backgroundColor: RP.white,
    borderWidth: 1,
    borderColor: RP.neutral200,
    borderRadius: 32,
    paddingHorizontal: 44,
    paddingTop: 40,
    paddingBottom: 44,
    gap: 28,
  },
  heading: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  headingBadge: {
    width: 43,
    height: 43,
    borderRadius: 16,
    backgroundColor: RP.purple50,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headingNumber: { ...RT.caption, fontSize: 15, color: RP.purple500 },
  headingTitle: { ...RT.h4, fontWeight: '700', color: RP.neutral900, flex: 1, minWidth: 0 },
  headingRight: { flexShrink: 0 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 4,
  },
  chipText: { ...RT.caption },
  cover: { backgroundColor: RP.purple50, overflow: 'hidden' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 20,
    borderWidth: 1,
    borderColor: RP.neutral200,
    borderRadius: 20,
    paddingLeft: 16,
    paddingRight: 24,
    paddingVertical: 16,
    backgroundColor: RP.white,
  },
  rowSelected: { borderColor: RP.purple500, backgroundColor: RP.purple50 },
  rowText: { flex: 1, minWidth: 0, gap: 4 },
  rowTitle: { ...RT.bodyM, color: RP.neutral900 },
  rowMeta: { ...RT.bodySRegular, fontSize: 15, lineHeight: 24, color: RP.neutral500 },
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
  actionNote: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 12,
    backgroundColor: RP.neutral50,
    borderRadius: 16,
    paddingLeft: 24,
    paddingRight: 16,
    paddingVertical: 16,
  },
  actionNoteText: { flexDirection: 'row', alignItems: 'center', gap: 12, flexGrow: 1, flexShrink: 1, flexBasis: 280, minWidth: 0 },
  actionNoteBody: { ...RT.bodySRegular, color: RP.neutral700, flex: 1, minWidth: 0 },
  actionNoteButton: { minHeight: 56, paddingVertical: 0, flexShrink: 0 },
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
  outlineText: { ...RT.bodyS, color: RP.purple600 },
  primary: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 999,
    backgroundColor: RP.purple500,
    paddingHorizontal: 28,
    paddingVertical: 14,
  },
  primaryText: { ...RT.bodyS, color: RP.white },
  pressed: { opacity: 0.85 },
});
