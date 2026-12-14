import { useId, useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';

import { FIELD_RING_DATASET } from './field-primitives';
import { SafeAreaView } from './safe-area-view';
import { semanticColors } from './tokens';

const L = semanticColors.light;

/**
 * 웹사이트 개편 시안(06 로그인·역할별 가입, 10 계정 복구)의 인증 화면 부품. 시안은 1920 캔버스라 창 폭에 맞춰
 * 줄인다(최소 0.62배). 글자는 따로 바닥값을 둬 좁은 화면에서도 너무 작아지지 않게 한다.
 * 기존 AuthScreen·TextField·Checkbox는 다른 화면(재동의, 아이·선생님 온보딩)이 계속 쓰므로 건드리지 않고 옆에 둔다.
 */
export const AUTH_CANVAS_WIDTH = 1920;
const AUTH_SCALE_MIN = 0.62;

export type AuthScale = {
  /** 창 폭 / 1920 (0.62~1). */
  s: number;
  width: number;
  /** 시안 px → 화면 px. */
  px: (value: number) => number;
  /** 글자 크기 - 시안 값을 줄이되 floor 아래로는 내리지 않는다. */
  font: (value: number, floor?: number) => number;
};

export function authScale(width: number): AuthScale {
  const s = Math.min(1, Math.max(AUTH_SCALE_MIN, width / AUTH_CANVAS_WIDTH));
  const px = (value: number) => Math.round(value * s * 10) / 10;
  const font = (value: number, floor = 14) => Math.max(floor, Math.round(value * s * 10) / 10);
  return { s, width, px, font };
}

export function useAuthScale(): AuthScale {
  const { width } = useWindowDimensions();
  return authScale(width);
}

/** 시안의 강조 보라·옅은 보라 바탕 등 인증 화면이 함께 쓰는 색(Semantic 토큰만). */
export const authColors = {
  brand: L.bg.brand,
  brandSoft: L.bg.brandSubtle,
  /** 가입·역할 선택 화면 바탕(Purple 100). */
  brandPage: L.bg.interactive.secondary.hover,
  surface: L.bg.primary,
  text: L.text.primary,
  textSecondary: L.text.secondary,
  /** 힌트·자리 표시 글자. 시안의 Neutral 400·500보다 한 단계 진하게 - 흰 바탕 4.5:1을 넘긴다. */
  textMuted: L.text.tertiary,
  link: L.text.link,
  onBrand: L.text.interactive.inverse,
  border: L.border.secondary,
  borderStrong: L.border.interactive.primary.default,
  errorBg: L.bg.errorSubtle,
  errorBorder: L.border.error,
  errorText: L.text.error,
} as const;

type AuthPageProps = {
  children: ReactNode;
  /** white: 로그인·재설정·404(흰 바탕 + 위쪽 바). brand: 역할 선택·가입(옅은 보라 바탕). */
  tone?: 'white' | 'brand';
  /** 위쪽 바(로고 + "둘러보기 →"). onBrowse가 있으면 오른쪽 링크를 보인다. */
  topBar?: { onLogo?: () => void; onBrowse?: () => void };
  contentStyle?: StyleProp<ViewStyle>;
};

/** 인증 화면 셸 - 전체 폭 스크롤. 가로 스크롤이 생기지 않게 내용 폭은 늘 100% 안에서 잡는다. */
export function AuthPage({ children, tone = 'white', topBar, contentStyle }: AuthPageProps) {
  const { px } = useAuthScale();
  const background = tone === 'brand' ? authColors.brandPage : authColors.surface;
  return (
    <SafeAreaView edges={['top', 'left', 'right', 'bottom']} style={[styles.screen, { backgroundColor: background }]}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.scrollContent, contentStyle]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {topBar ? (
          <View
            style={[
              styles.topBar,
              { height: Math.max(56, px(84)), paddingHorizontal: Math.max(16, px(144)) },
            ]}
          >
            <Pressable accessibilityRole="link" accessibilityLabel="Q-Story 처음 화면" onPress={topBar.onLogo} disabled={!topBar.onLogo}>
              {/* COM/Top Bar 로고는 140×48이다(로그인 2171:2846). 카드 안 로고(168×58)보다 작다. */}
              <AuthLogo heightPx={48} />
            </Pressable>
            {topBar.onBrowse ? (
              <Pressable accessibilityRole="link" hitSlop={8} onPress={topBar.onBrowse}>
                <Text style={[styles.topBarLink, { fontSize: px(22) < 15 ? 15 : px(22) }]}>둘러보기 →</Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}

/** 워드마크(public/brand/qstory-wordmark.png, BrandLockup과 같은 그림)를 시안 크기로. 시안 로고 168×58. */
const WORDMARK_ASPECT = 899 / 301;
export function AuthLogo({ heightPx = 58 }: { heightPx?: number }) {
  const { px } = useAuthScale();
  const height = Math.max(32, px(heightPx));
  return (
    <Image
      source={{ uri: '/brand/qstory-wordmark.png' }}
      resizeMode="contain"
      style={{ height, width: height * WORDMARK_ASPECT }}
      accessibilityLabel="Q-Story"
    />
  );
}

/** 글자만 있는 되돌아가기 링크("← 서재로", "← 로그인으로"). */
export function AuthBackLink({ label, onPress }: { label: string; onPress: () => void }) {
  const { font } = useAuthScale();
  return (
    <Pressable accessibilityRole="link" hitSlop={8} onPress={onPress} style={styles.backLink}>
      <Text style={[styles.backLinkText, { fontSize: font(24, 15) }]}>{label}</Text>
    </Pressable>
  );
}

/** 보라 동그라미 뒤로 버튼(역할 선택·가입 화면 왼쪽 위). */
export function AuthRoundBack({ onPress, label = '이전' }: { onPress: () => void; label?: string }) {
  const { px } = useAuthScale();
  const size = Math.max(48, px(79.2));
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ hovered, pressed }: { hovered?: boolean; pressed: boolean }) => [
        styles.roundBack,
        { width: size, height: size, borderRadius: size / 2 },
        (hovered || pressed) && { backgroundColor: L.bg.interactive.primary.hover },
      ]}
    >
      <Image source={{ uri: '/auth/back.svg' }} style={{ width: size * (16.2 / 79.2), height: size * (27 / 79.2) }} resizeMode="contain" />
    </Pressable>
  );
}

type AuthFieldProps = TextInputProps & {
  label: string;
  /** 라벨 옆 분홍 별표 - 시안의 필수 표시. */
  required?: boolean;
  /** 입력칸 아래 회색 안내. */
  hint?: string;
  errorText?: string;
  /** lg: 로그인·재설정(라벨 26.4, 높이 72). md: 가입(라벨 20, 높이 64.8). */
  size?: 'lg' | 'md';
  /** 입력칸 둥글기(시안 px). 기본 lg 24, md 32. */
  radiusPx?: number;
  /** 입력칸 오른쪽 안에 붙는 작은 버튼(이메일 "인증하기", 인증번호 "확인"). 글자가 버튼 밑으로 가지 않게 오른쪽 여백을 버튼 폭만큼 둔다. */
  trailing?: ReactNode;
  /** 칸 아래 안내·오류 글자 크기(시안 px). 기본 17. 재설정 화면은 20.4. */
  notePx?: number;
};

/**
 * 시안 입력칸 - 라벨이 위, 안내·오류가 아래. 누르면 옅은 보라 바탕 + 보라 테두리, 오류면 분홍 바탕 + 분홍 테두리.
 * 접근성은 TextField와 같다(aria-describedby로 안내·오류 연결, aria-invalid, 전역 포커스 링 대신 컴포넌트 링).
 */
export function AuthField({
  label,
  required,
  hint,
  errorText,
  size = 'lg',
  radiusPx,
  trailing,
  notePx = 17,
  style,
  accessibilityLabel,
  onFocus,
  onBlur,
  ...rest
}: AuthFieldProps) {
  const { px, font } = useAuthScale();
  const fieldId = useId();
  const hintId = `${fieldId}-hint`;
  const errorId = `${fieldId}-error`;
  const describedBy = [hint ? hintId : null, errorText ? errorId : null].filter(Boolean).join(' ') || undefined;
  const [focused, setFocused] = useState(false);
  const lg = size === 'lg';
  const height = Math.max(48, px(lg ? 72 : 64.8));
  const invalid = Boolean(errorText);
  const [trailingWidth, setTrailingWidth] = useState(0);
  const inset = Math.max(6, px(10));
  const paddingHorizontal = Math.max(14, px(lg ? 24 : 20));
  return (
    <View style={{ gap: px(8) }}>
      <View style={styles.labelRow}>
        <Text style={[styles.label, { fontSize: font(lg ? 26.4 : 20, 15) }]}>{label}</Text>
        {required ? (
          <Text style={[styles.requiredMark, { fontSize: font(lg ? 26.4 : 20, 15) }]} aria-hidden>
            {' *'}
          </Text>
        ) : null}
      </View>
      <View style={styles.inputWrap}>
      <TextInput
        dataSet={FIELD_RING_DATASET}
        placeholderTextColor={authColors.textMuted}
        autoCapitalize="none"
        autoCorrect={false}
        accessibilityLabel={accessibilityLabel ?? label}
        {...rest}
        aria-required={required || undefined}
        aria-invalid={invalid}
        aria-describedby={describedBy}
        style={[
          styles.input,
          {
            height,
            borderRadius: px(radiusPx ?? (lg ? 24 : 32)),
            paddingHorizontal,
            paddingRight: trailing ? trailingWidth + inset * 2 : paddingHorizontal,
            // 16 아래로 내리지 않는다 - 모바일 사파리는 16px 미만 입력칸에 포커스하면 확대한다.
            fontSize: font(lg ? 26.4 : 20, 16),
          },
          invalid
            ? styles.inputError
            : focused
              ? styles.inputFocused
              : null,
          style,
        ]}
        onFocus={(event) => {
          setFocused(true);
          onFocus?.(event);
        }}
        onBlur={(event) => {
          setFocused(false);
          onBlur?.(event);
        }}
      />
      {trailing ? (
        <View
          style={[styles.trailing, { right: inset }]}
          onLayout={(event) => setTrailingWidth(event.nativeEvent.layout.width)}
        >
          {trailing}
        </View>
      ) : null}
      </View>
      {errorText ? (
        <Text nativeID={errorId} style={[styles.errorText, { fontSize: font(notePx, 13), lineHeight: notePx === 17 ? undefined : font(notePx, 13) * 1.53 }]} accessibilityLiveRegion="polite">
          {errorText}
        </Text>
      ) : null}
      {hint ? (
        <Text nativeID={hintId} style={[styles.hint, { fontSize: font(notePx, 13), lineHeight: notePx === 17 ? undefined : font(notePx, 13) * 1.53 }]}>
          {hint}
        </Text>
      ) : null}
    </View>
  );
}

type AuthCheckProps = {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  /** 라벨 아래 작은 설명. */
  description?: string;
  /** 체크 상자 크기(시안 px) - 로그인 28.8, 가입 약관 36. */
  boxPx?: number;
  /** 라벨 글자 크기(시안 px). */
  labelPx?: number;
  /** 설명 글자 크기(시안 px). 기본 17, 가입 약관 항목은 15. */
  descriptionPx?: number;
  /** 상자 모서리(시안 px). 기본은 상자 크기의 1/3. */
  boxRadiusPx?: number;
  /** 상자와 라벨 사이(시안 px). 기본 16. */
  gapPx?: number;
  /** 꺼져 있을 때 라벨을 흐리게(로그인 유지). */
  dimWhenOff?: boolean;
  /** 라벨 앞 강조 조각([필수]·[선택]). */
  badge?: { text: string; tone: 'required' | 'optional' };
  accessibilityLabel?: string;
};

/** 시안 체크박스 - 꺼지면 흰 상자 + 회색 테두리, 켜지면 보라 채움 + 흰 체크. */
export function AuthCheck({
  checked,
  onChange,
  label,
  description,
  boxPx = 28.8,
  labelPx = 22,
  descriptionPx = 17,
  boxRadiusPx,
  gapPx = 16,
  dimWhenOff = false,
  badge,
  accessibilityLabel,
}: AuthCheckProps) {
  const { px, font } = useAuthScale();
  const box = Math.max(22, px(boxPx));
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={accessibilityLabel ?? (badge ? `${badge.text} ${label}` : label)}
      aria-checked={checked}
      onPress={() => onChange(!checked)}
      hitSlop={4}
      style={[styles.checkRow, { gap: px(gapPx) }, description ? styles.checkRowTop : null]}
    >
      <View
        style={[
          styles.checkBox,
          { width: box, height: box, borderRadius: boxRadiusPx === undefined ? box / 3 : px(boxRadiusPx) },
          checked && styles.checkBoxOn,
        ]}
      >
        {checked ? (
          <Image source={{ uri: '/auth/check.svg' }} style={{ width: box, height: box }} resizeMode="contain" />
        ) : null}
      </View>
      <View style={styles.checkText}>
        <Text style={[styles.checkLabel, { fontSize: font(labelPx, 14) }, dimWhenOff && !checked && styles.checkLabelOff]}>
          {badge ? (
            <Text style={badge.tone === 'required' ? styles.badgeRequired : styles.badgeOptional}>{`${badge.text} `}</Text>
          ) : null}
          {label}
        </Text>
        {description ? (
          <Text style={[styles.hint, { fontSize: font(descriptionPx, 13), lineHeight: font(descriptionPx, 13) * 1.6 }]}>{description}</Text>
        ) : null}
      </View>
    </Pressable>
  );
}

type AuthButtonProps = {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
  /** 글자 뒤 흰 화살표. */
  arrow?: boolean;
  /** 부모 폭을 꽉 채운다(로그인·재설정). 아니면 글자 폭(가입하기·역할 CTA). */
  full?: boolean;
  /** 글자 크기(시안 px). */
  labelPx?: number;
  /** 높이(시안 px). */
  heightPx?: number;
};

/** 시안의 알약 모양 보라 버튼. 비활성은 회색 채움 + 회색 글자(시안 재설정 요청 화면). */
export function AuthButton({ label, onPress, disabled, loading, arrow, full, labelPx = 28.8, heightPx = 81.4 }: AuthButtonProps) {
  const { px, font } = useAuthScale();
  const inactive = Boolean(disabled) && !loading;
  const height = Math.max(48, px(heightPx));
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      aria-disabled={inactive || loading}
      aria-busy={loading || undefined}
      disabled={inactive || loading}
      onPress={onPress}
      style={({ hovered, pressed }: { hovered?: boolean; pressed: boolean }) => [
        styles.button,
        { height, borderRadius: height / 2, paddingHorizontal: Math.max(20, px(36)), gap: px(10) },
        full ? styles.buttonFull : styles.buttonFit,
        inactive && styles.buttonDisabled,
        !inactive && (hovered || pressed) && { backgroundColor: L.bg.interactive.primary.hover },
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={authColors.onBrand} />
      ) : (
        <>
          <Text style={[styles.buttonLabel, { fontSize: font(labelPx, 16) }, inactive && styles.buttonLabelDisabled]}>{label}</Text>
          {arrow && !inactive ? (
            <Image source={{ uri: '/auth/arrow.svg' }} style={{ width: px(21.6), height: px(18.28) }} resizeMode="contain" />
          ) : null}
        </>
      )}
    </Pressable>
  );
}

type AuthFieldButtonProps = {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
  /** done: 인증을 마친 뒤 초록 글자 표시(누를 수 없음). */
  tone?: 'brand' | 'done';
  accessibilityLabel?: string;
};

/** 입력칸 안 오른쪽에 붙는 작은 알약 버튼(AuthField trailing). 가입 입력칸(64.8) 안에 위아래 10씩 띄운 높이다. */
export function AuthFieldButton({ label, onPress, disabled, loading, tone = 'brand', accessibilityLabel }: AuthFieldButtonProps) {
  const { px, font } = useAuthScale();
  const height = Math.max(34, px(44.8));
  const done = tone === 'done';
  const inactive = (Boolean(disabled) || done) && !loading;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      aria-disabled={inactive || loading}
      aria-busy={loading || undefined}
      disabled={inactive || loading}
      onPress={onPress}
      hitSlop={4}
      style={({ hovered, pressed }: { hovered?: boolean; pressed: boolean }) => [
        styles.fieldButton,
        { height, borderRadius: height / 2, paddingHorizontal: Math.max(12, px(20)), minWidth: Math.max(64, px(96)) },
        done ? styles.fieldButtonDone : inactive ? styles.buttonDisabled : null,
        !inactive && !done && (hovered || pressed) && { backgroundColor: L.bg.interactive.primary.hover },
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={authColors.onBrand} />
      ) : (
        <Text
          style={[
            styles.fieldButtonLabel,
            { fontSize: font(17, 13) },
            done ? styles.fieldButtonLabelDone : inactive ? styles.buttonLabelDisabled : null,
          ]}
        >
          {label}
        </Text>
      )}
    </Pressable>
  );
}

/** 문장 사이 링크("아직 계정이 없으신가요? 회원가입"). */
export function AuthInlineLink({
  prefix,
  label,
  onPress,
  sizePx = 22,
  accessibilityRole = 'link',
}: {
  prefix?: string;
  label: string;
  onPress: () => void;
  sizePx?: number;
  accessibilityRole?: 'link' | 'button';
}) {
  const { font, px } = useAuthScale();
  return (
    <View style={[styles.inlineLinkRow, { gap: px(8) }]}>
      {prefix ? <Text style={[styles.inlinePrefix, { fontSize: font(sizePx, 14) }]}>{prefix}</Text> : null}
      <Pressable accessibilityRole={accessibilityRole} hitSlop={6} onPress={onPress}>
        <Text style={[styles.inlineLink, { fontSize: font(sizePx, 14) }]}>{label}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, width: '100%' },
  scroll: { flex: 1, width: '100%' },
  scrollContent: { flexGrow: 1, width: '100%' },
  topBar: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: L.border.secondary,
    backgroundColor: L.bg.primary,
  },
  topBarLink: { color: L.text.secondary, fontWeight: '700' },
  backLink: { minHeight: 44, alignSelf: 'flex-start', justifyContent: 'center' },
  backLinkText: { color: L.text.secondary, fontWeight: '700' },
  roundBack: { alignItems: 'center', justifyContent: 'center', backgroundColor: L.bg.brand },
  labelRow: { flexDirection: 'row', alignItems: 'center' },
  label: { color: L.text.primary, fontWeight: '700' },
  requiredMark: { color: L.text.error, fontWeight: '700' },
  input: {
    width: '100%',
    borderWidth: 1.2,
    borderColor: L.border.secondary,
    backgroundColor: L.bg.primary,
    color: L.text.primary,
  },
  inputWrap: { width: '100%', justifyContent: 'center' },
  trailing: { position: 'absolute', top: 0, bottom: 0, justifyContent: 'center' },
  fieldButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: L.bg.brand },
  fieldButtonDone: { backgroundColor: L.bg.successSubtle },
  fieldButtonLabel: { color: L.text.interactive.inverse, fontWeight: '700' },
  fieldButtonLabelDone: { color: L.text.success },
  inputFocused: { borderColor: L.border.interactive.primary.default, backgroundColor: L.bg.brandSubtle },
  inputError: { borderColor: L.border.error, backgroundColor: L.bg.errorSubtle },
  hint: { color: L.text.tertiary, fontWeight: '400' },
  errorText: { color: L.text.error, fontWeight: '700' },
  checkRow: { flexDirection: 'row', alignItems: 'center', minHeight: 44 },
  /** 설명이 붙으면 상자를 첫 줄(라벨)에 맞춘다. */
  checkRowTop: { alignItems: 'flex-start' },
  checkBox: {
    borderWidth: 1.2,
    borderColor: L.border.secondary,
    backgroundColor: L.bg.primary,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  checkBoxOn: { backgroundColor: L.bg.brand, borderColor: L.bg.brand },
  checkText: { flexShrink: 1, gap: 2 },
  checkLabel: { color: L.text.primary, fontWeight: '700' },
  checkLabelOff: { color: L.text.tertiary },
  badgeRequired: { color: L.text.link, fontWeight: '700' },
  badgeOptional: { color: L.text.tertiary, fontWeight: '700' },
  button: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: L.bg.brand },
  buttonFull: { alignSelf: 'stretch' },
  buttonFit: { alignSelf: 'flex-start' },
  buttonDisabled: { backgroundColor: L.bg.tertiary },
  buttonLabel: { color: L.text.interactive.inverse, fontWeight: '700' },
  buttonLabelDisabled: { color: L.text.disabled },
  inlineLinkRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', minHeight: 44 },
  inlinePrefix: { color: L.text.secondary, fontWeight: '400' },
  inlineLink: { color: L.text.link, fontWeight: '700' },
});
