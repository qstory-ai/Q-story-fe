import type { ReactNode } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View, type StyleProp, type ViewStyle } from 'react-native';

import { borderWidth, radius, semanticColors, space, textStyles, webColors as W } from '@/shared/ui';

const L = semanticColors.light;
/** 이 너비보다 좁으면(노트북·태블릿) 제목과 여백을 한 단계 줄인다. */
const COMPACT_WIDTH = 1280;

export function useClassLinkCompact() {
  const { width } = useWindowDimensions();
  return width < COMPACT_WIDTH;
}

/**
 * 반 연동 화면 틀 - 옅은 보라 바탕, 보라 원형 뒤로 버튼, 큰 제목과 부제. 시안(12 · 선생님–보호자 반 연동)의 웹 프레임을
 * 따른다. 내용은 가로 100%에 maxWidth만 둬서 1024 화면에서도 가로 스크롤이 생기지 않는다.
 */
export function ClassLinkStage({
  title,
  subtitle,
  onBack,
  maxWidth = 1440,
  cardTop = 252,
  children,
  footer,
}: {
  title: string;
  subtitle?: string | null;
  onBack?: () => void;
  maxWidth?: number;
  /** 넓은 화면에서 카드가 시작하는 y(시안 1920×1080 기준). 시안은 252와 276 두 가지를 쓴다. */
  cardTop?: number;
  children?: ReactNode;
  footer?: ReactNode;
}) {
  const compact = useClassLinkCompact();
  if (compact) {
    return (
      <ScrollView style={styles.scroll} contentContainerStyle={[styles.content, styles.contentCompact]} keyboardShouldPersistTaps="handled">
        <View style={[styles.column, { maxWidth }]}>
          <View style={[styles.header, styles.headerCompact]}>
            {onBack ? <BackButton onBack={onBack} size={space[72]} /> : null}
            <View style={styles.titles}>
              <Text accessibilityRole="header" style={[styles.title, textStyles.desktop.heading1]}>
                {title}
              </Text>
              {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
            </View>
          </View>
          {children}
          {footer ? <View style={styles.footer}>{footer}</View> : null}
        </View>
      </ScrollView>
    );
  }
  // 넓은 화면은 시안 프레임 그대로 - 뒤로 버튼은 화면 (72,72), 제목은 y 84, 카드는 cardTop, 버튼 줄은 화면 아래에 붙는다.
  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.contentWide} keyboardShouldPersistTaps="handled">
      <View style={[styles.headerWide, { minHeight: cardTop - WIDE_TOP }]}>
        {onBack ? <BackButton onBack={onBack} size={79.2} /> : null}
        <View style={styles.titlesWide}>
          <Text accessibilityRole="header" style={styles.titleWide}>
            {title}
          </Text>
          {subtitle ? <Text style={styles.subtitleWide}>{subtitle}</Text> : null}
        </View>
      </View>
      <View style={[styles.columnWide, { maxWidth }]}>{children}</View>
      {footer ? <View style={[styles.footer, styles.footerWide]}>{footer}</View> : null}
    </ScrollView>
  );
}

const WIDE_TOP = 72;

function BackButton({ onBack, size }: { onBack: () => void; size: number }) {
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel="뒤로가기"
      hitSlop={8}
      onPress={onBack}
      style={({ pressed }) => [styles.back, { width: size, height: size }, pressed && styles.backPressed]}
    >
      <Image source={{ uri: '/class-link/icon-back.svg' }} style={styles.backIcon} accessibilityIgnoresInvertColors />
    </Pressable>
  );
}

/** 흰 카드 - 2px 보라 테두리. */
export function ClassLinkCard({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const compact = useClassLinkCompact();
  return <View style={[styles.card, compact ? styles.cardCompact : styles.cardWide, style]}>{children}</View>;
}

/** 카드 안 작은 제목. */
export function ClassLinkCardTitle({ children }: { children: ReactNode }) {
  return (
    <Text accessibilityRole="header" style={styles.cardTitle}>
      {children}
    </Text>
  );
}

/** 알약 버튼 - primary(보라 채움) · secondary(흰 바탕 보라 테두리) · quiet(테두리 없이 회색). */
export function ClassLinkButton({
  label,
  onPress,
  variant = 'primary',
  disabled = false,
  loading = false,
  accessibilityLabel,
  grow = false,
}: {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'quiet';
  disabled?: boolean;
  loading?: boolean;
  accessibilityLabel?: string;
  grow?: boolean;
}) {
  const compact = useClassLinkCompact();
  const inactive = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: inactive, busy: loading }}
      disabled={inactive}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        compact ? styles.buttonCompact : styles.buttonWide,
        grow && styles.buttonGrow,
        variant === 'primary' && styles.buttonPrimary,
        variant === 'secondary' && (compact ? styles.buttonSecondary : styles.buttonSecondaryWide),
        variant === 'quiet' && styles.buttonQuiet,
        pressed && !inactive && (variant === 'primary' ? styles.buttonPrimaryPressed : styles.buttonSecondaryPressed),
        inactive && styles.buttonDisabled,
      ]}
    >
      <Text
        style={[
          styles.buttonLabel,
          compact ? styles.buttonLabelCompact : styles.buttonLabelWide,
          variant === 'primary' && styles.buttonLabelPrimary,
          variant === 'secondary' && (compact ? styles.buttonLabelSecondary : styles.buttonLabelSecondaryWide),
          variant === 'quiet' && styles.buttonLabelQuiet,
          inactive && variant === 'primary' && styles.buttonLabelDisabled,
        ]}
      >
        {loading ? '잠시만요…' : label}
      </Text>
    </Pressable>
  );
}

/** 글자 링크(예: "나머지 N명 펼쳐 보기", "엑셀 양식 내려받기 ↓"). */
export function ClassLinkTextLink({ label, onPress, accessibilityLabel }: { label: string; onPress: () => void; accessibilityLabel?: string }) {
  const compact = useClassLinkCompact();
  return (
    <Pressable accessibilityRole="link" accessibilityLabel={accessibilityLabel ?? label} hitSlop={8} onPress={onPress}>
      {({ pressed }) => <Text style={[compact ? styles.link : styles.linkWide, pressed && styles.linkPressed]}>{label}</Text>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: L.bg.interactive.secondary.hover },
  content: { flexGrow: 1, paddingHorizontal: space[64], paddingVertical: space[48], alignItems: 'center' },
  contentCompact: { paddingHorizontal: space[24], paddingVertical: space[32] },
  column: { width: '100%', gap: space[24] },
  // 시안처럼 제목은 가운데, 뒤로 버튼은 왼쪽 위에 따로 둔다.
  header: { position: 'relative', minHeight: space[72], justifyContent: 'center', paddingHorizontal: space[96] },
  headerCompact: { paddingHorizontal: space[80] },
  back: {
    width: space[72],
    height: space[72],
    borderRadius: radius.rounded,
    backgroundColor: L.bg.brand,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'absolute',
    left: 0,
    top: 0,
  },
  backPressed: { backgroundColor: L.bg.interactive.primary.pressed },
  // SVG 루트 크기(16.2×27) 그대로.
  backIcon: { width: 16.2, height: 27 },
  titles: { gap: space[8], alignItems: 'center' },
  title: { color: L.text.primary, textAlign: 'center' },
  subtitle: { ...textStyles.desktop.bodyLarge, fontWeight: '500', color: L.text.secondary, textAlign: 'center' },

  // 넓은 화면(시안 1920 프레임) 값.
  contentWide: { flexGrow: 1, paddingTop: WIDE_TOP, paddingHorizontal: 72, paddingBottom: 32.6, alignItems: 'center' },
  headerWide: { position: 'relative', width: '100%', alignItems: 'center' },
  titlesWide: { width: 1260, maxWidth: '100%', alignItems: 'center', paddingTop: 12, gap: 10.4 },
  titleWide: { fontSize: 52, lineHeight: 64, fontWeight: '700', color: W.neutral900, textAlign: 'center' },
  subtitleWide: { fontSize: 24, lineHeight: 34, fontWeight: '700', color: W.neutral700, textAlign: 'center' },
  columnWide: { width: '100%' },
  footerWide: { marginTop: 'auto', paddingTop: space[24] },
  footer: { flexDirection: 'row', flexWrap: 'wrap', gap: space[16], alignItems: 'center', justifyContent: 'center' },
  card: {
    width: '100%',
    backgroundColor: L.bg.primary,
    borderWidth: borderWidth[2],
    borderColor: L.border.interactive.primary.default,
    borderRadius: radius[32],
    padding: space[48],
    gap: space[24],
  },
  cardCompact: { padding: space[24], gap: space[16] },
  cardWide: { borderRadius: 40, borderColor: W.purple500 },
  cardTitle: { ...textStyles.desktop.heading3, fontWeight: '700', color: L.text.primary },
  button: {
    minHeight: space[72],
    paddingHorizontal: space[40],
    borderRadius: radius.rounded,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: borderWidth[2],
    borderColor: 'transparent',
  },
  buttonCompact: { minHeight: space[56], paddingHorizontal: space[24] },
  // 시안 버튼: 좌우 38.4 위아래 19.2, 테두리 1, 글자 26.4/38.4.
  buttonWide: { paddingHorizontal: 38.4, paddingVertical: 19.2, borderWidth: borderWidth[1] },
  buttonSecondaryWide: { backgroundColor: W.neutral50, borderColor: W.purple300 },
  buttonGrow: { flexGrow: 1 },
  buttonPrimary: { backgroundColor: L.bg.brand, borderColor: L.bg.brand },
  buttonPrimaryPressed: { backgroundColor: L.bg.interactive.primary.pressed, borderColor: L.bg.interactive.primary.pressed },
  buttonSecondary: { backgroundColor: L.bg.secondary, borderColor: L.border.brandSubtle },
  buttonSecondaryPressed: { backgroundColor: L.bg.interactive.secondary.hover },
  buttonQuiet: { backgroundColor: 'transparent' },
  buttonDisabled: { backgroundColor: L.bg.tertiary, borderColor: L.bg.tertiary },
  buttonLabel: { ...textStyles.desktop.heading3, fontWeight: '700', textAlign: 'center' },
  buttonLabelCompact: { ...textStyles.desktop.bodyLarge, fontWeight: '700' },
  buttonLabelWide: { fontSize: 26.4, lineHeight: 38.4, fontWeight: '700' },
  buttonLabelSecondaryWide: { color: W.purple600 },
  buttonLabelPrimary: { color: L.text.inverse },
  buttonLabelSecondary: { color: L.text.interactive.selected },
  buttonLabelQuiet: { color: L.text.tertiary },
  buttonLabelDisabled: { color: L.text.disabled },
  link: { ...textStyles.desktop.bodyLarge, fontWeight: '700', color: L.text.link, textDecorationLine: 'underline' },
  linkWide: { fontSize: 17, lineHeight: 26, fontWeight: '700', color: W.purple600 },
  linkPressed: { color: L.text.interactive.primary.pressed },
});
