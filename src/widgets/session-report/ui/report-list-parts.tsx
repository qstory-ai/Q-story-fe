import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';

import { Icon, storybookTheme, type IconName } from '@/shared/ui';

import { RP, RT } from './report-palette';

/**
 * 선생님 리포트 목록 조각 - 수업 리포트(/tutor/reports), 수업 상세·학생 상세의 리포트 칸이 같은 모양을 쓴다.
 * 리포트 문서(PAR-11B)와 같은 팔레트로 흰 둥근 카드, 보라 아이콘 줄, 알약 칩을 그린다.
 */

const NARROW = 640;

/** 화면 맨 위 머리 카드 - 보라 칩, 큰 제목, 회색 설명. */
export function ReportListHead({ chip, title, subtitle }: { chip?: string; title: string; subtitle?: string | null }) {
  const { width } = useWindowDimensions();
  const narrow = width < NARROW;
  return (
    <View style={[styles.head, narrow && styles.cardNarrow]}>
      {chip ? (
        <View style={styles.headChip}>
          <Text style={styles.headChipText}>{chip}</Text>
        </View>
      ) : null}
      <Text style={[styles.headTitle, narrow && styles.headTitleNarrow]} accessibilityRole="header">{title}</Text>
      {subtitle ? <Text style={styles.headSubtitle}>{subtitle}</Text> : null}
    </View>
  );
}

/** 흰 카드 - 제목 줄(아이콘 칸 · 제목 · 보조 문구 · 오른쪽 칩)과 그 아래 줄들. */
export function ReportListCard({
  title,
  subtitle,
  icon = 'report',
  right,
  children,
}: {
  title: string;
  subtitle?: string | null;
  icon?: IconName;
  right?: ReactNode;
  children: ReactNode;
}) {
  const { width } = useWindowDimensions();
  const narrow = width < NARROW;
  return (
    <View style={[styles.card, narrow && styles.cardNarrow]}>
      <View style={[styles.cardHead, narrow && styles.cardHeadNarrow]}>
        <View style={styles.cardHeadMain}>
          <View style={styles.cardBadge}>
            <Icon name={icon} size={18} color={RP.purple500} />
          </View>
          <View style={styles.cardHeadText}>
            <Text style={styles.cardTitle} accessibilityRole="header" numberOfLines={2}>{title}</Text>
            {subtitle ? <Text style={styles.cardSubtitle}>{subtitle}</Text> : null}
          </View>
        </View>
        {right ? <View style={styles.cardRight}>{right}</View> : null}
      </View>
      <View style={styles.list}>{children}</View>
    </View>
  );
}

export type ReportChipTone = 'purple' | 'neutral' | 'orange' | 'green';

const CHIP: Record<ReportChipTone, { bg: string; color: string }> = {
  purple: { bg: RP.purple50, color: RP.purple500 },
  neutral: { bg: RP.neutral100, color: RP.neutral700 },
  orange: { bg: RP.orange50, color: RP.orange600 },
  green: { bg: RP.green50, color: RP.neutral700 },
};

export function ReportListChip({ label, tone = 'neutral', icon }: { label: string; tone?: ReportChipTone; icon?: IconName }) {
  const t = CHIP[tone];
  return (
    <View style={[styles.chip, { backgroundColor: t.bg }]}>
      {icon ? <Icon name={icon} size={13} color={tone === 'green' ? RP.green600 : t.color} /> : null}
      <Text style={[styles.chipText, { color: t.color }]} numberOfLines={1}>{label}</Text>
    </View>
  );
}

/** 리포트 한 줄 - 보라 아이콘 · 제목 · 보조 줄 · 칩 · 화살표. 역할(button/link)은 부르는 화면이 원래 쓰던 것을 넘긴다. */
export function ReportListRow({
  title,
  meta,
  extra,
  chips,
  role,
  accessibilityLabel,
  onPress,
}: {
  title: string;
  meta?: string | null;
  extra?: ReactNode;
  chips?: ReactNode;
  role: 'button' | 'link';
  accessibilityLabel?: string;
  onPress: () => void;
}) {
  const { width } = useWindowDimensions();
  const narrow = width < NARROW;
  return (
    <Pressable
      accessibilityRole={role}
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
        styles.row,
        narrow && styles.rowNarrow,
        hovered && styles.rowHover,
        pressed && styles.pressed,
      ]}
    >
      <View style={styles.rowIcon}>
        <Icon name="report" size={18} color={RP.purple500} />
      </View>
      <View style={styles.rowText}>
        <Text style={styles.rowTitle} numberOfLines={1}>{title}</Text>
        {meta ? <Text style={styles.rowMeta} numberOfLines={2}>{meta}</Text> : null}
        {extra}
        {narrow && chips ? <View style={styles.rowChips}>{chips}</View> : null}
      </View>
      {!narrow && chips ? <View style={styles.rowChips}>{chips}</View> : null}
      <Icon name="chevronRight" size={18} color={RP.neutral500} />
    </Pressable>
  );
}

/** 카드 안 안내 줄(불러오는 중 · 빈 목록 · 오류). */
export function ReportListNote({ text, tone = 'muted' }: { text: string; tone?: 'muted' | 'error' }) {
  return (
    <View style={styles.note}>
      <Text style={[styles.noteText, tone === 'error' && styles.noteError]}>{text}</Text>
    </View>
  );
}

/** 줄 아래 작은 보조 글(활동 이름 등). */
export function ReportListExtra({ text }: { text: string }) {
  return <Text style={styles.rowExtra}>{text}</Text>;
}

const styles = StyleSheet.create({
  head: {
    backgroundColor: RP.white,
    borderWidth: 2,
    borderColor: RP.neutral100,
    borderRadius: 32,
    paddingHorizontal: 44,
    paddingVertical: 36,
    gap: 8,
    alignItems: 'flex-start',
  },
  headChip: { backgroundColor: RP.purple500, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 5, marginBottom: 4 },
  headChipText: { ...RT.caption, color: RP.white },
  headTitle: { ...RT.h3, color: RP.neutral900 },
  headTitleNarrow: { fontSize: 26, lineHeight: 36 },
  headSubtitle: { ...RT.bodySRegular, fontSize: 16, lineHeight: 24, color: RP.neutral500 },
  card: {
    backgroundColor: RP.white,
    borderWidth: 2,
    borderColor: RP.neutral100,
    borderRadius: 32,
    padding: 32,
    gap: 20,
  },
  cardNarrow: { padding: 20, borderRadius: 24 },
  cardHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 16 },
  cardHeadNarrow: { flexDirection: 'column', alignItems: 'flex-start' },
  cardHeadMain: { flexDirection: 'row', alignItems: 'center', gap: 14, flexShrink: 1, minWidth: 0 },
  cardBadge: { width: 40, height: 40, borderRadius: 14, backgroundColor: RP.purple50, alignItems: 'center', justifyContent: 'center' },
  cardHeadText: { flexShrink: 1, minWidth: 0, gap: 2 },
  cardTitle: { ...RT.bodyL, color: RP.neutral900 },
  cardSubtitle: { ...RT.caption, fontWeight: '400', color: RP.neutral500 },
  cardRight: { flexShrink: 0 },
  list: { gap: 10 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 5, alignSelf: 'flex-start' },
  chipText: { ...RT.caption, fontSize: 13, lineHeight: 18 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    borderWidth: 1.5,
    borderColor: RP.neutral200,
    borderRadius: 20,
    paddingHorizontal: 18,
    paddingVertical: 14,
    backgroundColor: RP.white,
  },
  rowNarrow: { gap: 12, paddingHorizontal: 14 },
  rowHover: { borderColor: RP.purple200, backgroundColor: RP.purple50 },
  pressed: { opacity: 0.85 },
  rowIcon: { width: 44, height: 44, borderRadius: 14, backgroundColor: RP.purple50, alignItems: 'center', justifyContent: 'center' },
  rowText: { flex: 1, minWidth: 0, gap: 3 },
  rowTitle: { ...RT.bodyS, color: RP.neutral900 },
  rowMeta: { ...RT.caption, fontWeight: '400', lineHeight: 20, color: RP.neutral500 },
  rowExtra: { ...RT.caption, fontSize: 13, lineHeight: 18, color: RP.purple500 },
  rowChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, flexShrink: 0 },
  note: { backgroundColor: RP.neutral50, borderRadius: 16, paddingHorizontal: 20, paddingVertical: 14 },
  noteText: { ...RT.bodySRegular, fontSize: 15, lineHeight: 22, color: RP.neutral500 },
  noteError: { color: storybookTheme.color.error },
});
