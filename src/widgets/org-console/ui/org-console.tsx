import { useState, type ReactNode } from 'react';
import { ActivityIndicator, type LayoutChangeEvent, Pressable, StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';

import { Icon, semanticColors, useWebScale, webColors, webText, type IconName } from '@/shared/ui';

/**
 * 기관 관리자 화면(선생님·반·학생·학기 마무리·리포트·이용권)이 함께 쓰는 새 스타일 조각.
 * 전용 시안이 없어 개편된 보호자 리포트(PAR-10D)·반 연동(CLS-05)·기관 등록(ORG-S1)과 같은 시각 언어로 맞췄다:
 * 옅은 바탕 위 흰 둥근 카드(옅은 테두리), 번호 칸 카드 머리, 테두리 줄, 알약 버튼·칩, 옅은 보라 안내 상자.
 * 색은 webColors, 글자는 webText(1920 기준을 화면 폭에 맞춰 줄임)를 쓴다.
 */

const L = semanticColors.light;

/** 화면 폭에 맞춘 글자·여백. 1024 화면에서 캡션이 너무 작아지지 않게 아래 한계를 둔다. */
export function useOrgScale() {
  const { width, s, phone, narrow } = useWebScale();
  const base = webText(s);
  const floor = (style: TextStyle, min: number): TextStyle => {
    const size = style.fontSize ?? min;
    if (size >= min) return style;
    return { ...style, fontSize: min, lineHeight: Math.round(min * 1.5) };
  };
  const text = {
    ...base,
    h4: phone ? { ...base.h4, fontSize: 22, lineHeight: 30 } : base.h4,
    bodyS: floor(base.bodyS, 15),
    bodySBold: floor(base.bodySBold, 15),
    caption: floor(base.caption, 13),
  };
  return {
    width,
    s,
    phone,
    narrow,
    text,
    cardPad: phone ? 20 : narrow ? 28 : 36,
    cardRadius: phone ? 24 : 32,
  };
}

/** 본문 칸 - 가운데 정렬, 최대 1680(넓은 화면 흰 상단바 안쪽 폭과 같아 로고·뒤로 줄과 왼쪽 끝이 맞는다), 폰에서는 16 여백. */
export function OrgPage({ children, maxWidth = 1680 }: { children: ReactNode; maxWidth?: number }) {
  const { phone } = useOrgScale();
  return <View style={[styles.page, { maxWidth, paddingHorizontal: phone ? 16 : 24 }]}>{children}</View>;
}

/** 흰 카드 - 1.5 Neutral 200 테두리, 반지름 32. tone="brand"는 옅은 보라 바탕(요약·안내 묶음). */
export function OrgCard({ children, style, tone = 'white' }: { children: ReactNode; style?: StyleProp<ViewStyle>; tone?: 'white' | 'brand' }) {
  const { cardPad, cardRadius } = useOrgScale();
  return (
    <View style={[styles.card, { padding: cardPad, borderRadius: cardRadius }, tone === 'brand' && styles.cardBrand, style]}>
      {children}
    </View>
  );
}

/** 화면 머리 카드 - 작은 머리말(보라), 제목, 설명, 오른쪽 보조 영역(좁으면 아래로). */
export function OrgHeader({
  eyebrow,
  title,
  subtitle,
  right,
}: {
  eyebrow?: string | null;
  title: string;
  subtitle?: string | null;
  right?: ReactNode;
}) {
  // 뒤로가기는 AppNavShell 윗줄이 맡는다 - 머리 카드에 같은 버튼을 또 두지 않는다.
  const { text, narrow } = useOrgScale();
  return (
    <OrgCard style={styles.header}>
      <View style={[styles.headerRow, narrow && styles.headerStack]}>
        <View style={styles.headerText}>
          {eyebrow ? <Text style={[text.caption, styles.eyebrow]}>{eyebrow}</Text> : null}
          <Text style={[text.h4, styles.title]} accessibilityRole="header">{title}</Text>
          {subtitle ? <Text style={[text.bodyS, styles.subtitle]}>{subtitle}</Text> : null}
        </View>
        {right ? <View style={[styles.headerRight, narrow && styles.headerRightStack]}>{right}</View> : null}
      </View>
    </OrgCard>
  );
}

/** 카드 머리 - 왼쪽 번호 칸(01)이나 아이콘 칸, 제목, 오른쪽 보조. */
export function OrgCardHeading({
  number,
  icon,
  title,
  description,
  right,
}: {
  number?: number;
  icon?: IconName;
  title: string;
  description?: string | null;
  right?: ReactNode;
}) {
  const { text } = useOrgScale();
  return (
    <View style={styles.headingWrap}>
      <View style={styles.heading}>
        {number !== undefined || icon ? (
          <View style={styles.headingBadge}>
            {icon ? (
              <Icon name={icon} size={18} color={webColors.purple500} />
            ) : (
              <Text style={styles.headingNumber}>{String(number ?? 0).padStart(2, '0')}</Text>
            )}
          </View>
        ) : null}
        <Text style={[text.title, styles.headingTitle]} accessibilityRole="header" numberOfLines={2}>{title}</Text>
        {right ? <View style={styles.headingRight}>{right}</View> : null}
      </View>
      {description ? <Text style={[text.caption, styles.muted]}>{description}</Text> : null}
    </View>
  );
}

/**
 * 테두리 줄 - 왼쪽 아이콘(또는 직접 넣은 머리), 제목·보조 문구, 오른쪽 칩·버튼. onPress가 있으면 눌러서 열리고 화살표가 붙는다.
 * children은 줄 아래에 붙는 내용(선택 칩·고르기 칸 등).
 */
export function OrgRow({
  icon,
  leading,
  title,
  meta,
  trailing,
  onPress,
  accessibilityLabel,
  accessibilityRole = 'link',
  selected = false,
  actions,
  children,
}: {
  icon?: IconName;
  leading?: ReactNode;
  title: string;
  meta?: string | null;
  trailing?: ReactNode;
  onPress?: () => void;
  accessibilityLabel?: string;
  accessibilityRole?: 'link' | 'button';
  selected?: boolean;
  /** 줄 오른쪽 버튼(링크 밖). */
  actions?: ReactNode;
  children?: ReactNode;
}) {
  const { text, phone } = useOrgScale();
  const head = (
    <>
      {leading ?? (icon ? (
        <View style={styles.rowIcon}>
          <Icon name={icon} size={17} color={webColors.purple500} />
        </View>
      ) : null)}
      <View style={styles.rowText}>
        <Text style={[text.bodySBold, styles.rowTitle]} numberOfLines={2}>{title}</Text>
        {meta ? <Text style={[text.caption, styles.muted]}>{meta}</Text> : null}
      </View>
      {trailing ? <View style={[styles.rowTrailing, phone && styles.rowTrailingPhone]}>{trailing}</View> : null}
      {onPress ? <Icon name="chevronRight" size={18} color={webColors.neutral500} /> : null}
    </>
  );
  const rowStyle = [styles.row, selected && styles.rowSelected];
  const actionBox = actions ? <View style={[styles.rowActions, phone && styles.rowActionsPhone]}>{actions}</View> : null;
  if (onPress) {
    // 줄 전체가 링크이고, 해제·수락 같은 버튼(actions)은 링크 밖 옆자리에 둔다 - 버튼 안에 버튼이 겹치지 않게.
    return (
      <View style={rowStyle}>
        <View style={[styles.rowLine, phone && styles.rowLinePhone]}>
          <Pressable
            accessibilityRole={accessibilityRole}
            accessibilityLabel={accessibilityLabel}
            onPress={onPress}
            style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [styles.rowHead, phone && styles.rowHeadPhone, styles.flex, (pressed || hovered) && styles.rowHover]}
          >
            {head}
          </Pressable>
          {actionBox}
        </View>
        {children}
      </View>
    );
  }
  return (
    <View style={rowStyle} accessibilityLabel={accessibilityLabel}>
      <View style={[styles.rowLine, phone && styles.rowLinePhone]}>
        <View style={[styles.rowHead, phone && styles.rowHeadPhone, styles.flex]}>{head}</View>
        {actionBox}
      </View>
      {children}
    </View>
  );
}

/** 줄 목록 - 사이 12. */
export function OrgList({ children }: { children: ReactNode }) {
  return <View style={styles.list}>{children}</View>;
}

export type OrgChipTone = 'brand' | 'success' | 'neutral' | 'warning' | 'error';

const CHIP: Record<OrgChipTone, { color: string; bg: string }> = {
  brand: { color: webColors.purple600, bg: webColors.purple50 },
  success: { color: L.text.success, bg: L.bg.successSubtle },
  neutral: { color: webColors.neutral700, bg: webColors.neutral100 },
  warning: { color: webColors.orange700, bg: webColors.orange100 },
  error: { color: L.text.error, bg: L.bg.errorSubtle },
};

/** 상태 칩 - 알약 모양, 옅은 바탕. */
export function OrgChip({ label, tone = 'brand', icon }: { label: string; tone?: OrgChipTone; icon?: IconName }) {
  const c = CHIP[tone];
  return (
    <View style={[styles.chip, { backgroundColor: c.bg }]}>
      {icon ? <Icon name={icon} size={13} color={c.color} /> : null}
      <Text style={[styles.chipText, { color: c.color }]} numberOfLines={1}>{label}</Text>
    </View>
  );
}

/** 작은 알약 버튼 - 줄 안의 수락·해제 같은 동작. primary(보라 채움)·secondary(보라 테두리)·danger(빨강 테두리). */
export function OrgSmallButton({
  label,
  onPress,
  variant = 'secondary',
  disabled = false,
  loading = false,
  accessibilityLabel,
}: {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'danger';
  disabled?: boolean;
  loading?: boolean;
  accessibilityLabel?: string;
}) {
  const inactive = disabled || loading;
  const color = variant === 'primary' ? webColors.white : variant === 'danger' ? L.text.error : webColors.purple600;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: inactive, busy: loading }}
      disabled={inactive}
      onPress={onPress}
      style={({ pressed }) => [
        styles.small,
        variant === 'primary' && styles.smallPrimary,
        variant === 'secondary' && styles.smallSecondary,
        variant === 'danger' && styles.smallDanger,
        pressed && styles.pressed,
        inactive && styles.disabled,
      ]}
    >
      {loading ? <ActivityIndicator size="small" color={color} /> : <Text style={[styles.smallText, { color }]}>{label}</Text>}
    </Pressable>
  );
}

/** 옅은 보라 안내 상자(ORG-S1 "운영자 권한 확인" 상자) - 제목과 본문. */
export function OrgNoticeBox({ title, children, style }: { title?: string; children?: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { text } = useOrgScale();
  return (
    <View style={[styles.notice, style]}>
      {title ? <Text style={[text.bodySBold, styles.noticeTitle]}>{title}</Text> : null}
      {typeof children === 'string' ? <Text style={[text.caption, styles.body]}>{children}</Text> : children}
    </View>
  );
}

/** 회색 안내 줄(ⓘ). */
export function OrgInfoNote({ text: label }: { text: string }) {
  const { text } = useOrgScale();
  return (
    <View style={styles.info}>
      <Icon name="alert" size={15} color={webColors.neutral500} />
      <Text style={[text.caption, styles.body, styles.flex]}>{label}</Text>
    </View>
  );
}

/** 빈 목록 문구. */
export function OrgEmpty({ text: label }: { text: string }) {
  const { text } = useOrgScale();
  return (
    <View style={styles.empty}>
      <Text style={[text.bodyS, styles.muted]}>{label}</Text>
    </View>
  );
}

/** 본문 글(카드 안 설명). muted면 회색 캡션. */
export function OrgText({ children, muted = false, bold = false, style }: { children: ReactNode; muted?: boolean; bold?: boolean; style?: StyleProp<TextStyle> }) {
  const { text } = useOrgScale();
  return (
    <Text style={[muted ? text.caption : bold ? text.bodySBold : text.bodyS, muted ? styles.muted : bold ? styles.rowTitle : styles.body, style]}>
      {children}
    </Text>
  );
}

/** 숫자 칸 - 옅은 보라 요약 카드 안의 흰 칸(값·이름). */
export function OrgStat({ label, value, color = webColors.purple500 }: { label: string; value: string; color?: string }) {
  const { text } = useOrgScale();
  return (
    <View style={styles.stat}>
      <Text style={[text.h4, { color }]}>{value}</Text>
      <Text style={[text.caption, styles.muted]}>{label}</Text>
    </View>
  );
}

/** 숫자 칸 묶음 - 넓으면 한 줄, 좁으면 감긴다. */
export function OrgStatGrid({ children }: { children: ReactNode }) {
  return <View style={styles.statGrid}>{children}</View>;
}

/** 버튼 줄 - 감기는 가로 줄. */
export function OrgActions({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.actions, style]}>{children}</View>;
}

/**
 * 두 단 - 왼쪽 본문, 오른쪽 보조 단(초대·안내 등). 폭은 창이 아니라 놓인 자리를 재서 정한다(왼쪽 내비게이션 안이라).
 * 1100보다 좁으면 보조 단을 본문 위(sideFirst) 또는 아래로 쌓는다.
 */
export function OrgColumns({ main, side, sideWidth = 440, sideFirst = false }: { main: ReactNode; side: ReactNode; sideWidth?: number; sideFirst?: boolean }) {
  const [width, setWidth] = useState(0);
  const wide = width >= 1100;
  const onLayout = (event: LayoutChangeEvent) => {
    const next = Math.round(event.nativeEvent.layout.width);
    if (next > 0 && next !== width) setWidth(next);
  };
  return (
    <View onLayout={onLayout} style={[styles.columns, wide && styles.columnsWide]}>
      {!wide && sideFirst ? <View style={styles.column}>{side}</View> : null}
      <View style={[styles.column, wide && styles.mainWide]}>{main}</View>
      {wide ? <View style={[styles.column, { width: sideWidth }]}>{side}</View> : !sideFirst ? <View style={styles.column}>{side}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  columns: { gap: 20 },
  columnsWide: { flexDirection: 'row', alignItems: 'flex-start' },
  column: { gap: 20, minWidth: 0 },
  mainWide: { flex: 1 },
  page: {
    flex: 1,
    width: '100%',
    alignSelf: 'center',
    paddingTop: 24,
    paddingBottom: 48,
    gap: 20,
  },
  card: {
    backgroundColor: webColors.white,
    borderWidth: 1.5,
    borderColor: webColors.neutral200,
    gap: 24,
  },
  cardBrand: { backgroundColor: webColors.purple50, borderColor: webColors.purple100 },
  header: { paddingVertical: 32 },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 24 },
  headerStack: { flexDirection: 'column', alignItems: 'flex-start', gap: 16 },
  headerText: { flex: 1, minWidth: 0, gap: 8, alignSelf: 'stretch' },
  headerRight: { flexShrink: 0 },
  headerRightStack: { alignSelf: 'stretch' },
  eyebrow: { color: webColors.purple500, fontWeight: '700' },
  title: { color: webColors.neutral900, fontWeight: '700' },
  subtitle: { color: webColors.neutral700 },
  headingWrap: { gap: 8 },
  heading: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  headingBadge: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: webColors.purple50,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  headingNumber: { fontSize: 15, lineHeight: 20, fontWeight: '700', color: webColors.purple500 },
  headingTitle: { color: webColors.neutral900, flex: 1, minWidth: 0 },
  headingRight: { flexShrink: 0 },
  list: { gap: 12 },
  row: {
    borderWidth: 1.5,
    borderColor: webColors.neutral200,
    borderRadius: 16,
    backgroundColor: webColors.white,
    overflow: 'hidden',
  },
  rowSelected: { borderColor: webColors.purple200, backgroundColor: webColors.purple50 },
  rowHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    minHeight: 64,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  rowHeadPhone: { flexWrap: 'wrap', paddingHorizontal: 14 },
  rowLine: { flexDirection: 'row', alignItems: 'center' },
  rowLinePhone: { flexDirection: 'column', alignItems: 'stretch' },
  rowActions: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingRight: 16, paddingLeft: 4 },
  rowActionsPhone: { paddingHorizontal: 14, paddingBottom: 12, justifyContent: 'flex-end' },
  rowHover: { backgroundColor: webColors.neutral50 },
  rowIcon: {
    width: 40,
    height: 40,
    borderRadius: 9999,
    backgroundColor: webColors.purple50,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  rowText: { flex: 1, minWidth: 120, gap: 2 },
  rowTitle: { color: webColors.neutral900 },
  rowTrailing: { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 0, flexWrap: 'wrap', justifyContent: 'flex-end' },
  rowTrailingPhone: { flexShrink: 1 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: 9999,
    paddingHorizontal: 12,
    paddingVertical: 5,
    alignSelf: 'flex-start',
  },
  chipText: { fontSize: 13, lineHeight: 18, fontWeight: '700' },
  small: {
    minHeight: 40,
    minWidth: 64,
    paddingHorizontal: 18,
    borderRadius: 9999,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  smallPrimary: { backgroundColor: webColors.purple500, borderColor: webColors.purple500 },
  smallSecondary: { backgroundColor: webColors.white, borderColor: webColors.purple300 },
  smallDanger: { backgroundColor: webColors.white, borderColor: L.border.errorSubtle },
  smallText: { fontSize: 15, lineHeight: 20, fontWeight: '700' },
  pressed: { opacity: 0.85 },
  disabled: { opacity: 0.45 },
  notice: {
    backgroundColor: webColors.purple50,
    borderWidth: 1.5,
    borderColor: webColors.purple100,
    borderRadius: 16,
    paddingHorizontal: 20,
    paddingVertical: 18,
    gap: 6,
  },
  noticeTitle: { color: webColors.purple600 },
  body: { color: webColors.neutral700 },
  muted: { color: webColors.neutral500 },
  flex: { flex: 1 },
  info: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: webColors.white,
    borderWidth: 1.5,
    borderColor: webColors.neutral200,
    borderRadius: 16,
    paddingHorizontal: 20,
    paddingVertical: 14,
  },
  empty: {
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: webColors.neutral200,
    borderRadius: 16,
    paddingHorizontal: 20,
    paddingVertical: 20,
  },
  stat: {
    flexGrow: 1,
    flexBasis: 140,
    backgroundColor: webColors.white,
    borderRadius: 16,
    paddingVertical: 16,
    paddingHorizontal: 12,
    alignItems: 'center',
    gap: 4,
  },
  statGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, alignItems: 'center' },
});
