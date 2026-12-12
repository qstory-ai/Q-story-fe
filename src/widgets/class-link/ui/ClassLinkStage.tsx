import type { ReactNode } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View, type StyleProp, type ViewStyle } from 'react-native';

import { borderWidth, radius, semanticColors, space, textStyles } from '@/shared/ui';

const L = semanticColors.light;
/** 이 너비보다 좁으면(노트북·태블릿) 제목과 여백을 한 단계 줄인다. */
const COMPACT_WIDTH = 1280;
/** 이 너비보다 좁으면(휴대폰) 뒤로 버튼을 제목 위 줄로 올리고 제목을 한 단계 더 줄인다. */
const PHONE_WIDTH = 600;

export function useClassLinkCompact() {
  const { width } = useWindowDimensions();
  return width < COMPACT_WIDTH;
}

function useClassLinkPhone() {
  const { width } = useWindowDimensions();
  return width < PHONE_WIDTH;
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
  children,
  footer,
}: {
  title: string;
  subtitle?: string | null;
  onBack?: () => void;
  maxWidth?: number;
  children?: ReactNode;
  footer?: ReactNode;
}) {
  const compact = useClassLinkCompact();
  const phone = useClassLinkPhone();
  const heading = phone ? textStyles.mobile.heading2 : compact ? textStyles.desktop.heading1 : textStyles.desktop.display;
  // 시안 제목은 굵게(700) - display·heading1 토큰 굵기도 700이다.
  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={[styles.content, compact && styles.contentCompact, phone && styles.contentPhone]}
      keyboardShouldPersistTaps="handled"
    >
      <View style={[styles.column, { maxWidth }]}>
        <View style={[styles.header, compact && styles.headerCompact, phone && styles.headerPhone]}>
          {onBack ? (
            <Pressable
              accessibilityRole="link"
              accessibilityLabel="뒤로가기"
              hitSlop={8}
              onPress={onBack}
              style={({ pressed }) => [styles.back, phone && styles.backPhone, pressed && styles.backPressed]}
            >
              <Image source={{ uri: '/class-link/icon-back.svg' }} style={styles.backIcon} accessibilityIgnoresInvertColors />
            </Pressable>
          ) : null}
          <View style={styles.titles}>
            <Text accessibilityRole="header" style={[styles.title, heading]}>
              {title}
            </Text>
            {subtitle ? <Text style={[styles.subtitle, !compact && styles.subtitleWide]}>{subtitle}</Text> : null}
          </View>
        </View>
        {children}
        {footer ? <View style={styles.footer}>{footer}</View> : null}
      </View>
    </ScrollView>
  );
}

/** 흰 카드 - 2px 보라 테두리. */
export function ClassLinkCard({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const compact = useClassLinkCompact();
  const phone = useClassLinkPhone();
  return <View style={[styles.card, compact && styles.cardCompact, phone && styles.cardPhone, style]}>{children}</View>;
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
        compact && styles.buttonCompact,
        grow && styles.buttonGrow,
        variant === 'primary' && styles.buttonPrimary,
        variant === 'secondary' && styles.buttonSecondary,
        variant === 'quiet' && styles.buttonQuiet,
        pressed && !inactive && (variant === 'primary' ? styles.buttonPrimaryPressed : styles.buttonSecondaryPressed),
        inactive && styles.buttonDisabled,
      ]}
    >
      <Text
        style={[
          styles.buttonLabel,
          compact && styles.buttonLabelCompact,
          variant === 'primary' && styles.buttonLabelPrimary,
          variant === 'secondary' && styles.buttonLabelSecondary,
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
  return (
    <Pressable accessibilityRole="link" accessibilityLabel={accessibilityLabel ?? label} hitSlop={8} onPress={onPress}>
      {({ pressed }) => <Text style={[styles.link, pressed && styles.linkPressed]}>{label}</Text>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: L.bg.interactive.secondary.hover },
  content: { flexGrow: 1, paddingHorizontal: space[64], paddingVertical: space[48], alignItems: 'center' },
  contentCompact: { paddingHorizontal: space[24], paddingVertical: space[32] },
  contentPhone: { paddingHorizontal: space[16], paddingVertical: space[24] },
  column: { width: '100%', gap: space[24] },
  // 시안처럼 제목은 가운데, 뒤로 버튼은 왼쪽 위에 따로 둔다.
  header: { position: 'relative', minHeight: space[72], justifyContent: 'center', paddingHorizontal: space[96] },
  headerCompact: { paddingHorizontal: space[80] },
  // 휴대폰은 좌우 80px를 비우면 제목 칸이 180px 남짓이라 글이 다섯 줄로 깨진다. 뒤로 버튼을 제목 위 줄에 둔다.
  headerPhone: { paddingHorizontal: 0, minHeight: 0, gap: space[16] },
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
  backPhone: { position: 'relative', alignSelf: 'flex-start', width: space[48], height: space[48] },
  backPressed: { backgroundColor: L.bg.interactive.primary.pressed },
  // SVG 루트 크기(16.2×27) 그대로.
  backIcon: { width: 16.2, height: 27 },
  titles: { gap: space[8], alignItems: 'center' },
  title: { color: L.text.primary, textAlign: 'center' },
  subtitle: { ...textStyles.desktop.bodyLarge, fontWeight: '500', color: L.text.secondary, textAlign: 'center' },
  subtitleWide: { ...textStyles.desktop.heading4, fontWeight: '500' },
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
  cardPhone: { padding: space[16] },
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
  buttonGrow: { flexGrow: 1 },
  buttonPrimary: { backgroundColor: L.bg.brand, borderColor: L.bg.brand },
  buttonPrimaryPressed: { backgroundColor: L.bg.interactive.primary.pressed, borderColor: L.bg.interactive.primary.pressed },
  buttonSecondary: { backgroundColor: L.bg.secondary, borderColor: L.border.brandSubtle },
  buttonSecondaryPressed: { backgroundColor: L.bg.interactive.secondary.hover },
  buttonQuiet: { backgroundColor: 'transparent' },
  buttonDisabled: { backgroundColor: L.bg.tertiary, borderColor: L.bg.tertiary },
  buttonLabel: { ...textStyles.desktop.heading3, fontWeight: '700', textAlign: 'center' },
  buttonLabelCompact: { ...textStyles.desktop.bodyLarge, fontWeight: '700' },
  buttonLabelPrimary: { color: L.text.inverse },
  buttonLabelSecondary: { color: L.text.interactive.selected },
  buttonLabelQuiet: { color: L.text.tertiary },
  buttonLabelDisabled: { color: L.text.disabled },
  link: { ...textStyles.desktop.bodyLarge, fontWeight: '700', color: L.text.link, textDecorationLine: 'underline' },
  linkPressed: { color: L.text.interactive.primary.pressed },
});
