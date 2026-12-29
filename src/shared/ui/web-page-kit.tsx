import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View, useWindowDimensions, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';

import { BrandLockup } from './brand-lockup';
import { primitives as p } from './design-tokens';
import { Icon } from './icon';

/**
 * 웹사이트 개편 시안(Figma "웹사이트" 섹션)의 보호자 화면이 함께 쓰는 조각 - 상단 바(COM/Top Bar), 알약 버튼, 흰 카드, 글자 크기.
 * 시안은 1920 폭 기준이라 글자 크기를 그대로 두면 1024 화면에서 너무 크다. webScale로 화면 폭에 맞춰 줄인다.
 * 색은 Figma 변수(design-tokens.ts primitives)를 그대로 쓴다.
 */
export const webColors = {
  white: p.base.white,
  purple50: p.purple[50],
  purple100: p.purple[100],
  purple200: p.purple[200],
  purple300: p.purple[300],
  purple400: p.purple[400],
  purple500: p.purple[500],
  purple600: p.purple[800],
  neutral50: p.neutral[50],
  neutral100: p.neutral[100],
  neutral200: p.neutral[200],
  neutral300: p.neutral[300],
  neutral400: p.neutral[400],
  neutral500: p.neutral[500],
  neutral600: p.neutral[600],
  neutral700: p.neutral[700],
  neutral800: p.neutral[800],
  neutral900: p.neutral[900],
  ivory: p.base.ivory,
  orange100: p.orange[100],
  orange400: p.orange[400],
  orange700: p.orange[700],
  yellow50: p.yellow[50],
  yellow100: p.yellow[100],
  yellow200: p.yellow[200],
  yellow300: p.yellow[300],
  yellow500: p.yellow[500],
  yellow700: p.yellow[700],
  skyblue50: p.skyblue[50],
  skyblue100: p.skyblue[100],
  skyblue200: p.skyblue[200],
  skyblue300: p.skyblue[300],
  skyblue500: p.skyblue[500],
  skyblue600: p.skyblue[600],
  skyblue700: p.skyblue[700],
  green50: p.green[50],
  green100: p.green[100],
  green500: p.green[500],
  green600: p.green[600],
  green700: p.green[700],
  green800: p.green[800],
  pink50: p.pink[50],
  pink100: p.pink[100],
  pink400: p.pink[400],
  pink500: p.pink[500],
  pink600: p.pink[600],
  pink700: p.pink[700],
  pink800: p.pink[800],
  error: p.pink[700],
} as const;

/** 1920 시안 → 화면 폭 비율. 1600 이상은 시안 그대로, 좁을수록 줄이되 너무 작아지지 않게 0.62에서 멈춘다. */
export function webScale(width: number): number {
  if (width >= 1600) return 1;
  return Math.max(0.62, Math.min(1, width / 1600 + 0.05));
}

/** 시안 글자 스타일(Web). s는 webScale 값. 본문은 덜 줄여 읽기 쉽게 둔다. */
export function webText(s: number) {
  const body = Math.max(s, 0.8);
  const t = (size: number, line: number, weight: TextStyle['fontWeight'], k = s): TextStyle => ({
    fontSize: Math.round(size * k),
    lineHeight: Math.round(line * k),
    fontWeight: weight,
  });
  return {
    h1: t(52, 64, '700'),
    h2: t(44, 56, '700'),
    h4: t(26, 36, '800', body),
    title: t(24, 34, '700', body),
    bodyL: t(22, 32, '400', body),
    bodyM: t(20, 30, '400', body),
    bodyMBold: t(20, 30, '700', body),
    bodyS: t(17, 26, '400', body),
    bodySBold: t(17, 26, '700', body),
    caption: t(14, 20, '400', body),
  };
}

export type WebText = ReturnType<typeof webText>;

/** 화면 폭에 맞춘 시안 크기·글자 - 페이지마다 const { s, text } = useWebScale(). */
export function useWebScale() {
  const { width } = useWindowDimensions();
  const s = webScale(width);
  return { width, s, text: webText(s), narrow: width < 1280, phone: width < 720 };
}

/** COM/Top Bar - 84 높이 흰 바, 왼쪽 로고(140×48), 오른쪽 "둘러보기 →"(22 Bold). 로그인 2171:2846 기준(12-14). */
export function WebTopBar({ onBrowse, browseLabel = '둘러보기', onLogo, tone = 'light', trailingLabel }: {
  onBrowse?: () => void;
  browseLabel?: string;
  /** 오른쪽 끝 안내 글자(누르지 않는다). REV-05는 "체험 독서 리포트"를 둔다. */
  trailingLabel?: string;
  onLogo?: () => void;
  /** brand: 보라 바탕 화면(FB-05) - 바는 그대로 흰색이다. */
  tone?: 'light' | 'brand';
}) {
  const { s, phone } = useWebScale();
  return (
    <View style={[styles.topBar, { paddingHorizontal: phone ? 16 : Math.round(144 * s) }, tone === 'brand' && styles.topBarBrand]}>
      <Pressable accessibilityRole="link" accessibilityLabel="Q-Story 처음으로" onPress={onLogo} disabled={!onLogo}>
        {/* 시안 머리 막대(1920 기준) 로고는 높이 약 47이다. 좁은 화면에서는 32 아래로 줄이지 않는다. */}
        <BrandLockup height={Math.max(32, Math.round(47 * s))} />
      </Pressable>
      {onBrowse ? (
        <Pressable accessibilityRole="link" onPress={onBrowse} hitSlop={8} style={styles.browse}>
          <Text style={[styles.browseText, { fontSize: Math.max(16, Math.round(22 * s)) }]}>{browseLabel} →</Text>
        </Pressable>
      ) : trailingLabel ? (
        <Text style={[styles.browseText, { fontSize: Math.max(15, Math.round(17 * s)) }]}>{trailingLabel}</Text>
      ) : null}
    </View>
  );
}

export type WebPillVariant = 'primary' | 'secondary' | 'white' | 'outlineOnBrand';

/** 시안 알약 버튼. primary(보라 채움)·secondary(옅은 보라)·white(보라 바탕 위 흰 채움)·outlineOnBrand(보라 바탕 위 테두리). */
export function WebPillButton({
  label,
  onPress,
  variant = 'primary',
  size = 'md',
  arrow = false,
  disabled = false,
  loading = false,
  accessibilityLabel,
  style,
}: {
  label: string;
  onPress: () => void;
  variant?: WebPillVariant;
  /**
   * md: 카드 안(57.6 높이·20 글자), lg: 화면 주 CTA(86.4 높이·26 글자), cta: 후기 화면 CTA(88 높이·24 글자, FB-01·FB-02),
   * hero: 보호자 홈 "오늘의 추천" 버튼(72 높이·22 글자, 안쪽 20/32).
   */
  size?: 'md' | 'lg' | 'cta' | 'hero';
  arrow?: boolean;
  disabled?: boolean;
  loading?: boolean;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const { s } = useWebScale();
  const k = Math.max(s, 0.8);
  const lg = size === 'lg';
  const cta = size === 'cta';
  const hero = size === 'hero';
  const color = variant === 'primary' ? webColors.neutral50
    : variant === 'outlineOnBrand' ? webColors.white
      : webColors.purple600;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      aria-disabled={disabled || loading}
      disabled={disabled || loading}
      onPress={onPress}
      style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
        styles.pill,
        {
          minHeight: Math.round((cta ? 88 : lg ? 86.4 : hero ? 72 : 57.6) * k),
          paddingHorizontal: Math.round((cta ? 56 : lg ? 48 : hero ? 32 : 28) * k),
          paddingVertical: Math.round((cta ? 0 : lg ? 24 : hero ? 20 : 16) * k),
        },
        styles[variant],
        (pressed || hovered) && !disabled && styles.pillActive,
        disabled && styles.pillDisabled,
        style,
      ]}
    >
      {loading ? <ActivityIndicator color={color} /> : (
        <>
          <Text style={[styles.pillText, { color, fontSize: Math.round((cta ? 24 : lg ? 26 : hero ? 22 : 20) * k), lineHeight: Math.round((cta ? 34 : lg ? 36 : hero ? 32 : 28) * k), fontWeight: lg ? '800' : '700' }]}>
            {label}
          </Text>
          {arrow ? <Icon name="next" size={Math.round((lg ? 28 : 22) * k)} color={color} strokeWidth={2.4} /> : null}
        </>
      )}
    </Pressable>
  );
}

/** 시안 흰 카드 - 2px Neutral 200 테두리, 반지름 32, 안쪽 28. */
export function WebCard({ children, style, error = false }: { children: ReactNode; style?: StyleProp<ViewStyle>; error?: boolean }) {
  const { s } = useWebScale();
  const pad = Math.round(28 * Math.max(s, 0.75));
  return <View style={[styles.card, { padding: pad }, error && styles.cardError, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  topBar: {
    height: 84,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: webColors.white,
    borderBottomWidth: 1.2,
    borderBottomColor: webColors.neutral200,
  },
  topBarBrand: { borderBottomColor: 'transparent' },
  browse: { minHeight: 44, justifyContent: 'center' },
  browseText: { fontWeight: '700', color: webColors.neutral700 },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    borderRadius: 9999,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  primary: { backgroundColor: webColors.purple500 },
  secondary: { backgroundColor: webColors.purple50, borderColor: webColors.neutral200 },
  white: { backgroundColor: webColors.white, boxShadow: '0 12px 28.8px rgba(46,20,115,0.25)' } as ViewStyle,
  outlineOnBrand: { backgroundColor: 'transparent', borderColor: webColors.purple300 },
  pillActive: { opacity: 0.9 },
  pillDisabled: { opacity: 0.45 },
  pillText: { textAlign: 'center' },
  card: {
    backgroundColor: webColors.white,
    borderWidth: 2,
    borderColor: webColors.neutral200,
    borderRadius: 32,
  },
  cardError: { borderColor: webColors.error },
});
