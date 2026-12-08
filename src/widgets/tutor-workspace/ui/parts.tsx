import type { ReactNode } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type AccessibilityRole,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { Icon, semanticColors, useWebScale, webColors, type IconName } from '@/shared/ui';

/**
 * 선생님 작업 공간(홈 · 수업 · 반 · 서재) 공용 조각.
 * 보호자 리포트 탭(시안 PAR-10A)과 같은 결을 따른다. 옅은 바탕 위 흰 둥근 카드, 보라 아이콘 칸이 붙은 카드 머리,
 * 옅은 테두리 줄, 알약 버튼과 상태 칩. 색은 shared/ui 의 webColors 와 semanticColors 만 쓰고,
 * 글자 크기는 useWebScale 의 webText 단계를 그대로 쓴다(1920 시안 기준, 좁은 화면에서 줄어든다).
 */

const L = semanticColors.light;

/** 이 폭보다 좁으면 카드 안쪽 여백과 머리 글자를 한 단계 줄인다(태블릿 세로·휴대폰). */
const COMPACT_WIDTH = 720;

export function useWorkspaceCompact() {
  const { width } = useWindowDimensions();
  return width < COMPACT_WIDTH;
}

/** 본문 틀 - 가운데 정렬, 최대 폭, 위아래 여백. AppNavShell 안에 넣는다. */
export function WorkspacePage({ children, maxWidth = 1440 }: { children: ReactNode; maxWidth?: number }) {
  const compact = useWorkspaceCompact();
  return <View style={[styles.page, { maxWidth }, compact && styles.pageCompact]}>{children}</View>;
}

/** 흰 카드 - 1.5px Neutral 200 테두리, 반지름 32. */
export function WorkspaceCard({ children, style, tone = 'white' }: { children: ReactNode; style?: StyleProp<ViewStyle>; tone?: 'white' | 'brand' }) {
  const compact = useWorkspaceCompact();
  return <View style={[styles.card, compact && styles.cardCompact, tone === 'brand' && styles.cardBrand, style]}>{children}</View>;
}

/** 화면 머리 카드 - 작은 머리말 · 제목 · 설명, 오른쪽에 버튼이나 알림. 좁으면 아래로 내린다. */
export function WorkspaceHeader({
  eyebrow,
  title,
  subtitle,
  right,
  children,
}: {
  eyebrow?: string;
  title: string;
  subtitle?: string | null;
  right?: ReactNode;
  children?: ReactNode;
}) {
  const { width, text } = useWebScale();
  const stack = width < 1080;
  return (
    <WorkspaceCard style={styles.header}>
      <View style={[styles.headerRow, stack && styles.headerStack]}>
        <View style={styles.headerText}>
          {eyebrow ? <Text style={[text.bodySBold, styles.eyebrow]}>{eyebrow}</Text> : null}
          <Text style={[text.h2, styles.title]} accessibilityRole="header">
            {title}
          </Text>
          {subtitle ? <Text style={[text.bodyS, styles.subtitle]}>{subtitle}</Text> : null}
        </View>
        {right ? <View style={[styles.headerRight, stack && styles.headerRightStack]}>{right}</View> : null}
      </View>
      {children}
    </WorkspaceCard>
  );
}

/** 카드 머리 - 왼쪽 보라 아이콘 칸, 제목, 오른쪽 보조. */
export function CardHeading({ icon, title, subtitle, right }: { icon: IconName; title: string; subtitle?: string; right?: ReactNode }) {
  const { text } = useWebScale();
  return (
    <View style={styles.heading}>
      <IconBadge icon={icon} />
      <View style={styles.headingText}>
        <Text style={[text.title, styles.headingTitle]} accessibilityRole="header" numberOfLines={2}>
          {title}
        </Text>
        {subtitle ? <Text style={[text.caption, styles.headingSubtitle]}>{subtitle}</Text> : null}
      </View>
      {right ? <View style={styles.headingRight}>{right}</View> : null}
    </View>
  );
}

export function IconBadge({ icon, size = 36 }: { icon: IconName; size?: number }) {
  return (
    <View style={[styles.badge, { width: size, height: size, borderRadius: Math.round(size / 3) }]}>
      <Icon name={icon} size={Math.round(size / 2)} color={webColors.purple500} />
    </View>
  );
}

/** "전체 보기 →" 같은 카드 머리 오른쪽 글자 링크. */
export function HeadingLink({ label, onPress, accessibilityLabel }: { label: string; onPress: () => void; accessibilityLabel?: string }) {
  const { text } = useWebScale();
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={accessibilityLabel ?? label}
      hitSlop={8}
      onPress={onPress}
      style={({ pressed }) => [styles.headingLink, pressed && styles.pressed]}
    >
      <Text style={[text.bodySBold, styles.headingLinkText]}>{label}</Text>
      <Icon name="chevronRight" size={14} color={webColors.purple600} />
    </Pressable>
  );
}

export type ChipTone = 'brand' | 'success' | 'info' | 'warning' | 'neutral';

const CHIP: Record<ChipTone, { color: string; bg: string }> = {
  brand: { color: L.text.interactive.selected, bg: webColors.purple50 },
  success: { color: L.text.success, bg: L.bg.successSubtle },
  info: { color: L.text.secondary, bg: webColors.skyblue100 },
  warning: { color: L.text.warning, bg: webColors.orange100 },
  neutral: { color: L.text.secondary, bg: webColors.neutral100 },
};

/** 상태 칩 - 알약 모양, 옅은 바탕에 진한 글자. */
export function Chip({ label, tone = 'neutral', icon }: { label: string; tone?: ChipTone; icon?: IconName }) {
  const t = CHIP[tone];
  const { text } = useWebScale();
  return (
    <View style={[styles.chip, { backgroundColor: t.bg }]}>
      {icon ? <Icon name={icon} size={13} color={t.color} /> : null}
      <Text style={[text.caption, styles.chipText, { color: t.color }]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

/** 줄 왼쪽 날짜 칸 - "12월 8일 / 오후 4:00". */
export function DateLead({ day, time }: { day: string; time?: string | null }) {
  const { text } = useWebScale();
  return (
    <View style={styles.dateLead}>
      <Text style={[text.bodySBold, styles.dateDay]} numberOfLines={1}>
        {day}
      </Text>
      {time ? <Text style={[text.caption, styles.dateTime]}>{time}</Text> : null}
    </View>
  );
}

/** 줄 왼쪽 표지 썸네일. 표지가 없으면 옅은 보라 칸에 책 아이콘. */
export function CoverLead({ uri, width = 96, height = 60 }: { uri: string | null | undefined; width?: number; height?: number }) {
  return (
    <View style={[styles.cover, { width, height }]}>
      {uri ? (
        <Image source={{ uri }} style={{ width, height }} resizeMode="cover" accessibilityElementsHidden importantForAccessibility="no" />
      ) : (
        <Icon name="book" size={20} color={webColors.purple300} />
      )}
    </View>
  );
}

/**
 * 목록 한 줄 - 왼쪽(아이콘·날짜·표지) · 제목 · 보조 · 칩 · 화살표. 누르면 onPress.
 * trailingAction 은 줄 Pressable 과 형제로 둔다. 웹에서 Pressable 을 겹치면 클릭이 둘 다에 간다.
 */
export function WorkspaceRow({
  lead,
  icon,
  title,
  meta,
  body,
  chips,
  onPress,
  accessibilityLabel,
  accessibilityRole = 'button',
  trailingAction,
  selected = false,
}: {
  lead?: ReactNode;
  icon?: IconName;
  title: string;
  meta?: string | null;
  body?: string | null;
  chips?: ReactNode;
  onPress?: () => void;
  accessibilityLabel?: string;
  accessibilityRole?: AccessibilityRole;
  trailingAction?: ReactNode;
  selected?: boolean;
}) {
  const compact = useWorkspaceCompact();
  const { text } = useWebScale();
  const content = (
    <>
      {lead ?? (icon ? <IconBadge icon={icon} size={44} /> : null)}
      <View style={styles.rowText}>
        <Text style={[text.bodySBold, styles.rowTitle]} numberOfLines={2}>
          {title}
        </Text>
        {meta ? (
          <Text style={[text.caption, styles.rowMeta]} numberOfLines={2}>
            {meta}
          </Text>
        ) : null}
        {body ? (
          <Text style={[text.caption, styles.rowBody]} numberOfLines={2}>
            {body}
          </Text>
        ) : null}
        {chips && compact ? <View style={styles.rowChipsInline}>{chips}</View> : null}
      </View>
      {chips && !compact ? <View style={styles.rowChips}>{chips}</View> : null}
      {onPress ? <Icon name="chevronRight" size={18} color={webColors.neutral500} /> : null}
    </>
  );
  return (
    <View style={[styles.row, selected && styles.rowSelected]}>
      {onPress ? (
        <Pressable
          accessibilityRole={accessibilityRole}
          accessibilityLabel={accessibilityLabel}
          onPress={onPress}
          style={({ pressed }) => [styles.rowAction, pressed && styles.pressed]}
        >
          {content}
        </Pressable>
      ) : (
        <View style={styles.rowAction} accessible={Boolean(accessibilityLabel)} accessibilityLabel={accessibilityLabel}>
          {content}
        </View>
      )}
      {trailingAction ? <View style={styles.rowTrailing}>{trailingAction}</View> : null}
    </View>
  );
}

/** 줄 끝 동그란 아이콘 버튼(편집 등). */
export function RowIconButton({ icon, accessibilityLabel, onPress }: { icon: IconName; accessibilityLabel: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [styles.iconButton, (pressed || hovered) && styles.iconButtonActive]}
    >
      <Icon name={icon} size={16} color={webColors.purple600} />
    </Pressable>
  );
}

export type WorkspaceButtonVariant = 'primary' | 'outline' | 'soft' | 'danger';

/** 알약 버튼 - primary(보라 채움) · outline(흰 바탕 보라 테두리) · soft(옅은 보라) · danger(글자만 빨강). 높이 48. */
export function WorkspaceButton({
  label,
  onPress,
  variant = 'primary',
  icon,
  arrow = false,
  disabled = false,
  loading = false,
  accessibilityLabel,
  size = 'md',
  grow = false,
}: {
  label: string;
  onPress: () => void;
  variant?: WorkspaceButtonVariant;
  icon?: IconName;
  arrow?: boolean;
  disabled?: boolean;
  loading?: boolean;
  accessibilityLabel?: string;
  /** lg: 화면 주 버튼(높이 60). */
  size?: 'md' | 'lg';
  grow?: boolean;
}) {
  const inactive = disabled || loading;
  const { text } = useWebScale();
  const color =
    variant === 'primary' ? webColors.white : variant === 'danger' ? L.text.error : L.text.interactive.selected;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: inactive, busy: loading }}
      aria-disabled={inactive}
      disabled={inactive}
      onPress={onPress}
      style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
        styles.button,
        size === 'lg' && styles.buttonLg,
        grow && styles.buttonGrow,
        styles[`button_${variant}`],
        (pressed || hovered) && !inactive && styles[`button_${variant}_active`],
        inactive && styles.buttonDisabled,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={color} />
      ) : (
        <>
          {icon ? <Icon name={icon} size={size === 'lg' ? 20 : 16} color={color} /> : null}
          <Text style={[size === 'lg' ? text.bodyMBold : text.bodySBold, styles.buttonText, size === 'lg' && styles.buttonTextLg, { color }]}>{label}</Text>
          {arrow ? <Icon name="chevronRight" size={size === 'lg' ? 20 : 16} color={color} /> : null}
        </>
      )}
    </Pressable>
  );
}

/** 알약 묶음 탭(옅은 회색 바탕 위 고른 칸만 보라). */
export function SegmentTabs<T extends string>({
  options,
  value,
  onChange,
  accessibilityLabel,
}: {
  options: readonly { value: T; label: string; icon?: IconName; count?: number }[];
  value: T;
  onChange: (value: T) => void;
  accessibilityLabel?: string;
}) {
  const { text } = useWebScale();
  return (
    <View style={styles.segment} accessibilityRole="tablist" accessibilityLabel={accessibilityLabel}>
      {options.map((option) => {
        const active = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="tab"
            aria-selected={active}
            accessibilityState={{ selected: active }}
            onPress={() => onChange(option.value)}
            style={({ pressed }) => [styles.segmentItem, active && styles.segmentActive, pressed && styles.pressed]}
          >
            {option.icon ? <Icon name={option.icon} size={16} color={active ? webColors.white : L.text.secondary} /> : null}
            <Text style={[text.bodyS, styles.segmentLabel, active && styles.segmentLabelActive]}>{option.label}</Text>
            {option.count !== undefined ? (
              <Text style={[text.caption, styles.segmentCount, active && styles.segmentLabelActive]}>{option.count}</Text>
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}

/** 빈 칸 - 아이콘 · 제목 · 설명 · 버튼. 카드 안에 넣는다. */
export function EmptyBlock({
  icon = 'sparkles',
  title,
  body,
  cta,
}: {
  icon?: IconName;
  title: string;
  body?: string;
  cta?: { label: string; onPress: () => void; icon?: IconName };
}) {
  const { text } = useWebScale();
  return (
    <View style={styles.empty}>
      <IconBadge icon={icon} size={56} />
      <Text style={[text.title, styles.emptyTitle]} accessibilityRole="header">
        {title}
      </Text>
      {body ? <Text style={[text.bodyS, styles.emptyBody]}>{body}</Text> : null}
      {cta ? <WorkspaceButton label={cta.label} icon={cta.icon} onPress={cta.onPress} /> : null}
    </View>
  );
}

/** 회색 안내 줄. */
export function InfoNote({ text, style }: { text: string; style?: StyleProp<ViewStyle> }) {
  const { text: t } = useWebScale();
  return (
    <View style={[styles.info, style]}>
      <Icon name="alert" size={15} color={L.icon.secondary} />
      <Text style={[t.caption, styles.infoText]}>{text}</Text>
    </View>
  );
}

/** 이름표 한 칸 - 왼쪽 작은 이름, 오른쪽 값. 수업 정보처럼 짧은 정보를 줄로 늘어놓을 때. */
export function MetaLine({ label, value }: { label: string; value: string }) {
  const { text } = useWebScale();
  return (
    <View style={styles.metaLine}>
      <Text style={[text.bodyS, styles.metaLabel]}>{label}</Text>
      <Text style={[text.bodySBold, styles.metaValue]}>{value}</Text>
    </View>
  );
}

/** 페이지 본문 글자 - webText 단계에 작업 공간 색을 입힌 것. */
export function useWorkspaceText() {
  const { text } = useWebScale();
  return {
    display: [text.h4, { color: L.text.primary }],
    body: [text.bodyS, { color: L.text.secondary }],
    muted: [text.caption, { color: L.text.tertiary }],
    strong: [text.bodySBold, { color: L.text.primary }],
  } as const;
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    width: '100%',
    alignSelf: 'center',
    paddingHorizontal: 24,
    paddingTop: 24,
    paddingBottom: 48,
    gap: 20,
  },
  pageCompact: { paddingHorizontal: 16, paddingTop: 16, gap: 16 },
  card: {
    backgroundColor: webColors.white,
    borderWidth: 1.5,
    borderColor: webColors.neutral200,
    borderRadius: 32,
    padding: 36,
    gap: 24,
  },
  cardCompact: { padding: 20, borderRadius: 24, gap: 18 },
  cardBrand: { backgroundColor: webColors.purple50, borderColor: webColors.purple200 },
  header: { paddingVertical: 32 },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 24 },
  headerStack: { flexDirection: 'column', alignItems: 'flex-start', gap: 18 },
  headerText: { flex: 1, minWidth: 0, gap: 8, alignSelf: 'stretch' },
  headerRight: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12, flexShrink: 0 },
  headerRightStack: { alignSelf: 'stretch' },
  eyebrow: { fontWeight: '700', color: webColors.purple600 },
  title: { fontWeight: '800', color: L.text.primary },
  subtitle: { color: L.text.secondary },
  heading: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  headingText: { flex: 1, minWidth: 0, gap: 2 },
  headingTitle: { fontWeight: '800', color: L.text.primary },
  headingSubtitle: { color: L.text.tertiary },
  headingRight: { flexShrink: 0 },
  headingLink: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 44 },
  headingLinkText: { fontWeight: '700', color: webColors.purple600 },
  badge: { backgroundColor: webColors.purple50, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 5, alignSelf: 'flex-start' },
  chipText: { fontWeight: '700' },
  dateLead: {
    width: 92,
    gap: 2,
    paddingRight: 12,
    borderRightWidth: 1.5,
    borderRightColor: webColors.neutral200,
    flexShrink: 0,
  },
  dateDay: { fontWeight: '800', color: webColors.purple600 },
  dateTime: { color: L.text.tertiary },
  cover: { borderRadius: 12, backgroundColor: webColors.purple50, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: webColors.neutral200,
    borderRadius: 20,
    backgroundColor: webColors.white,
  },
  rowSelected: { borderColor: webColors.purple200, backgroundColor: webColors.purple50 },
  rowAction: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 16, paddingHorizontal: 16, paddingVertical: 14, minHeight: 72 },
  rowText: { flex: 1, minWidth: 0, gap: 4 },
  rowTitle: { fontWeight: '700', color: L.text.primary },
  rowMeta: { color: L.text.tertiary },
  rowBody: { color: L.text.secondary },
  rowChips: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: 8, flexShrink: 1, maxWidth: '45%' },
  rowChipsInline: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 },
  rowTrailing: { paddingRight: 12 },
  iconButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: webColors.neutral200,
    backgroundColor: webColors.white,
  },
  iconButtonActive: { backgroundColor: webColors.purple50, borderColor: webColors.purple200 },
  button: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: 'transparent',
    paddingHorizontal: 24,
  },
  buttonLg: { minHeight: 60, paddingHorizontal: 36 },
  buttonGrow: { flexGrow: 1 },
  button_primary: { backgroundColor: webColors.purple500, borderColor: webColors.purple500 },
  button_primary_active: { backgroundColor: webColors.purple600, borderColor: webColors.purple600 },
  button_outline: { backgroundColor: webColors.white, borderColor: webColors.purple500 },
  button_outline_active: { backgroundColor: webColors.purple50 },
  button_soft: { backgroundColor: webColors.purple50, borderColor: webColors.neutral200 },
  button_soft_active: { backgroundColor: webColors.purple100 },
  button_danger: { backgroundColor: 'transparent' },
  button_danger_active: { backgroundColor: L.bg.errorSubtle },
  buttonDisabled: { opacity: 0.45 },
  buttonText: { fontWeight: '700', textAlign: 'center' },
  buttonTextLg: { fontWeight: '800' },
  segment: { flexDirection: 'row', flexWrap: 'wrap', alignSelf: 'flex-start', backgroundColor: webColors.neutral100, borderRadius: 28, padding: 5, gap: 4 },
  segmentItem: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, borderRadius: 999, paddingHorizontal: 18 },
  segmentActive: { backgroundColor: webColors.purple500 },
  segmentLabel: { color: L.text.secondary },
  segmentCount: { color: L.text.tertiary },
  segmentLabelActive: { color: webColors.white, fontWeight: '700' },
  empty: { alignItems: 'center', gap: 12, paddingVertical: 28, paddingHorizontal: 12 },
  emptyTitle: { fontWeight: '800', color: L.text.primary, textAlign: 'center' },
  emptyBody: { color: L.text.secondary, textAlign: 'center', maxWidth: 520, marginBottom: 4 },
  info: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: webColors.neutral50, borderRadius: 14, paddingHorizontal: 18, paddingVertical: 12 },
  infoText: { color: L.text.secondary, flex: 1 },
  metaLine: { flexDirection: 'row', justifyContent: 'space-between', gap: 16, paddingVertical: 12, borderTopWidth: 1.5, borderTopColor: webColors.neutral100 },
  metaLabel: { color: L.text.tertiary },
  metaValue: { fontWeight: '700', color: L.text.primary, textAlign: 'right', flexShrink: 1 },
  pressed: { opacity: 0.85 },
});
