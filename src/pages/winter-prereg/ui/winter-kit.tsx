import { createContext, useContext, useId, useState, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View, type StyleProp, type TextInputProps, type TextStyle, type ViewStyle } from 'react-native';

import { FIELD_RING_DATASET, webColors as C } from '@/shared/ui';

/**
 * 그림책 모험대 1기 사전신청 화면 조각(Figma "B / 프로그램 상세", 3178:15392).
 * 시안 글자는 Noto Sans KR에 자간 -2%다. 크기·줄 높이는 시안 숫자를 그대로 쓴다.
 */

/**
 * 시안 글자 한 줄. weight는 시안 기준 900 Black, 700 Bold, 500 Medium, 400 Regular.
 * 앱 글꼴(NanumSquareRound)의 Bold는 시안의 Noto Sans KR Bold보다 가늘어 보여 한 단계 굵게(800) 쓴다.
 */
export function tx(size: number, line: number, weight: '400' | '500' | '700' | '900'): TextStyle {
  return { fontSize: size, lineHeight: line, fontWeight: weight === '700' ? '800' : weight, letterSpacing: -0.02 * size };
}

/**
 * 신청 카드 글자 크기. 폰 카드(sm)와 데스크톱 2단 카드(lg, Figma C-02 3208:21955)가 숫자만 다르다.
 * 신청 영역이 WinterSize로 감싸면 입력칸·체크·상품 버튼도 같이 커진다. 상세 페이지는 감싸지 않아 sm 그대로다.
 */
export type WinterSizeName = 'sm' | 'lg';
const WinterSizeContext = createContext<WinterSizeName>('sm');
export const WinterSize = WinterSizeContext.Provider;

export function useWinterSize(): WinterSizeName {
  return useContext(WinterSizeContext);
}

const TEXT = {
  sm: {
    title: tx(22, 33, '900'), sub: tx(14, 21, '400'), label: tx(15, 23, '700'), input: tx(15, 23, '500'), hint: tx(13, 20, '500'),
    check: tx(14, 21, '500'), toggle: tx(14, 21, '700'), chip: tx(13, 20, '700'), fieldButton: tx(13, 20, '700'),
    infoHead: tx(15, 23, '700'), infoBody: tx(13, 20, '500'), rowLabel: tx(13, 20, '500'), rowValue: tx(14, 21, '700'),
    button: tx(17, 26, '700'), link: tx(14, 21, '700'), linkMuted: tx(14, 21, '500'),
  },
  lg: {
    title: tx(32, 48, '900'), sub: tx(19, 29, '400'), label: tx(19, 29, '700'), input: tx(20, 30, '500'), hint: tx(17, 26, '500'),
    check: tx(18, 27, '500'), toggle: tx(18, 27, '700'), chip: tx(17, 26, '700'), fieldButton: tx(17, 26, '700'),
    infoHead: tx(20, 30, '700'), infoBody: tx(17, 26, '500'), rowLabel: tx(19, 29, '500'), rowValue: tx(20, 30, '700'),
    button: tx(22, 33, '700'), link: tx(18, 27, '700'), linkMuted: tx(18, 27, '500'),
  },
} as const;

export type WinterText = (typeof TEXT)['sm'];

export function useWinterText(): WinterText {
  return TEXT[useWinterSize()];
}

/** 보라 채움 알약 버튼. 높이·글자는 자리마다 달라 size로 받는다. */
export function WinterButton({
  label,
  onPress,
  height,
  text,
  width,
  disabled = false,
  loading = false,
  variant = 'primary',
  accessibilityLabel,
  style,
  tint,
}: {
  label: string;
  onPress: () => void;
  height: number;
  text: TextStyle;
  width?: number;
  disabled?: boolean;
  loading?: boolean;
  /** outline: 흰 바탕에 보라 200 테두리(취소 확인처럼 보조 행동). */
  variant?: 'primary' | 'outline';
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
  /** 글자색을 바꿀 때(취소 같은 위험 행동은 진한 분홍). */
  tint?: string;
}) {
  const off = disabled || loading;
  const color = tint ?? (variant === 'primary' ? C.white : C.purple600);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      aria-disabled={off}
      disabled={off}
      onPress={onPress}
      style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
        styles.button,
        { height, borderRadius: height / 2 },
        width ? { width, maxWidth: '100%' } : styles.buttonFull,
        variant === 'outline' && styles.buttonOutline,
        (pressed || hovered) && !off && styles.buttonActive,
        disabled && (variant === 'primary' ? styles.buttonDisabled : styles.buttonOff),
        style,
      ]}
    >
      {loading ? <ActivityIndicator color={color} /> : <Text style={[text, { color }]} numberOfLines={1}>{label}</Text>}
    </Pressable>
  );
}

/** "←   프로그램 다시 보기" 같은 보라 글자 링크. */
export function WinterLink({ label, onPress, text, tone = 'brand' }: { label: string; onPress: () => void; text: TextStyle; tone?: 'brand' | 'muted' }) {
  return (
    <Pressable accessibilityRole="link" onPress={onPress} hitSlop={8} style={({ pressed }) => [styles.link, pressed && styles.buttonActive]}>
      <Text style={[text, tone === 'brand' ? styles.brand : styles.muted]}>{label}</Text>
    </Pressable>
  );
}

/** 초록 상태 칩("인증 완료", "접수 완료"). */
export function WinterChip({ label, size = 'sm', tone = 'green' }: { label: string; size?: 'xs' | 'sm'; tone?: 'green' | 'pink' | 'purple' | 'sky' }) {
  const lg = useWinterSize() === 'lg';
  const text = lg ? TEXT.lg.chip : size === 'xs' ? tx(12, 18, '700') : tx(13, 20, '700');
  return (
    <View style={[styles.chip, size === 'xs' ? styles.chipXs : styles.chipSm, lg && styles.chipLg, CHIP_TONES[tone].box]}>
      <Text style={[text, CHIP_TONES[tone].text]}>{label}</Text>
    </View>
  );
}

/** 칩 색. 초록은 완료, 분홍은 취소·오류, 보라는 설정(Figma D 카드). */
const CHIP_TONES = {
  green: { box: { backgroundColor: C.green100 }, text: { color: C.green800 } },
  pink: { box: { backgroundColor: C.pink100 }, text: { color: C.pink800 } },
  purple: { box: { backgroundColor: C.purple50 }, text: { color: C.purple600 } },
  // 메일 설정(피그마 PRE-05).
  sky: { box: { backgroundColor: C.skyblue100 }, text: { color: C.skyblue700 } },
} as const;

/** 시안 체크박스(23, 반지름 7). 켜지면 보라 채움에 흰 ✓. 오른쪽에 "보기" 같은 글자 버튼을 붙인다. */
export function WinterCheck({
  checked,
  onChange,
  label,
  trailing,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  trailing?: ReactNode;
}) {
  const lg = useWinterSize() === 'lg';
  return (
    <View style={[styles.checkRow, lg && styles.checkRowLg]}>
      <Pressable
        accessibilityRole="checkbox"
        accessibilityLabel={label}
        aria-checked={checked}
        onPress={() => onChange(!checked)}
        hitSlop={4}
        style={styles.checkPress}
      >
        <View style={[styles.checkBox, lg && styles.checkBoxLg, checked && styles.checkBoxOn]}>
          {checked ? <Text style={[lg ? tx(18, 20, '700') : tx(14, 16, '700'), styles.checkMark]}>✓</Text> : null}
        </View>
        <Text style={[lg ? TEXT.lg.check : TEXT.sm.check, styles.ink, styles.checkLabel]}>{label}</Text>
      </Pressable>
      {trailing}
    </View>
  );
}

/** 보호자 이메일 같은 입력 묶음(52 높이, 반지름 16). 칩이나 작은 버튼을 입력칸 안 오른쪽에 둔다. */
export function WinterField({
  label,
  trailing,
  aside,
  hint,
  errorText,
  readOnly = false,
  style,
  onFocus,
  onBlur,
  pill = false,
  hideLabel = false,
  boxStyle,
  ...rest
}: TextInputProps & {
  label: string;
  trailing?: ReactNode;
  aside?: ReactNode;
  hint?: string;
  errorText?: string;
  readOnly?: boolean;
  /** 알약 입력칸(피그마 PRE-01B 보호자 이메일). 반지름 999, Neutral 300 테두리. */
  pill?: boolean;
  /** 카드 제목이 이름을 대신할 때 위 이름 줄을 숨긴다. 읽기 프로그램은 그대로 이름을 읽는다. */
  hideLabel?: boolean;
  /** 입력 상자 겉모양을 자리에 맞춰 덧씌울 때(사전 신청 비회원 이메일의 흰 바탕). 포커스·오류 테두리는 그 위에 그대로 얹힌다. */
  boxStyle?: StyleProp<ViewStyle>;
}) {
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const describedBy = [hint ? hintId : null, errorText ? errorId : null].filter(Boolean).join(' ') || undefined;
  const [focused, setFocused] = useState(false);
  const t = useWinterText();
  const lg = useWinterSize() === 'lg';
  return (
    <View style={styles.field}>
      {hideLabel ? null : <Text style={[t.label, styles.ink]}>{label}</Text>}
      <View style={styles.fieldRow}>
      <View
        style={[
          styles.inputBox,
          styles.inputGrow,
          lg && styles.inputBoxLg,
          readOnly && styles.inputReadOnly,
          pill && styles.inputPill,
          pill && lg && styles.inputPillLg,
          boxStyle,
          focused && styles.inputFocused,
          errorText ? styles.inputError : null,
        ]}
      >
        <TextInput
          dataSet={FIELD_RING_DATASET}
          placeholderTextColor={C.neutral400}
          autoCapitalize="none"
          autoCorrect={false}
          accessibilityLabel={label}
          editable={!readOnly}
          {...rest}
          aria-invalid={Boolean(errorText)}
          aria-describedby={describedBy}
          style={[t.input, styles.input, style]}
          onFocus={(event) => {
            setFocused(true);
            onFocus?.(event);
          }}
          onBlur={(event) => {
            setFocused(false);
            onBlur?.(event);
          }}
        />
        {trailing}
      </View>
      {aside}
      </View>
      {errorText ? (
        <Text nativeID={errorId} style={[t.hint, styles.error]} accessibilityLiveRegion="polite">{errorText}</Text>
      ) : null}
      {hint ? <Text nativeID={hintId} style={[t.hint, styles.muted]}>{hint}</Text> : null}
    </View>
  );
}

/** 입력칸 안 작은 버튼("인증번호 받기", "확인"). */
export function WinterFieldButton({ label, onPress, disabled = false, loading = false, accessibilityLabel }: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
  accessibilityLabel?: string;
}) {
  const off = disabled || loading;
  const t = useWinterText();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      aria-disabled={off}
      disabled={off}
      onPress={onPress}
      style={({ pressed }) => [styles.fieldButton, t === TEXT.lg && styles.fieldButtonLg, off && styles.buttonOff, pressed && !off && styles.buttonActive]}
    >
      {loading ? <ActivityIndicator color={C.purple600} /> : <Text style={[t.fieldButton, styles.brand]} numberOfLines={1}>{label}</Text>}
    </Pressable>
  );
}

/** 관심 있는 상품 고르기. 같은 걸 다시 누르면 고르지 않은 상태로 돌아간다. */
export function WinterToggle<T extends string>({ options, value, onChange, label }: {
  options: { value: T; label: string }[];
  value: T | null;
  onChange: (next: T | null) => void;
  label: string;
}) {
  const t = useWinterText();
  const lg = t === TEXT.lg;
  return (
    <View style={styles.toggleRow} accessibilityRole="radiogroup" accessibilityLabel={label}>
      {options.map((option) => {
        const on = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="radio"
            aria-checked={on}
            onPress={() => onChange(on ? null : option.value)}
            style={({ pressed }) => [styles.toggle, lg && styles.toggleLg, on && styles.toggleOn, pressed && styles.buttonActive]}
          >
            <Text style={[t.toggle, on ? styles.brand : styles.body700]}>{option.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  ink: { color: C.neutral900 },
  body700: { color: C.neutral700 },
  muted: { color: C.neutral600 },
  brand: { color: C.purple600 },
  error: { color: C.error },
  button: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24, backgroundColor: C.purple500 },
  buttonFull: { alignSelf: 'stretch' },
  buttonOutline: { backgroundColor: C.white, borderWidth: 1, borderColor: C.purple200 },
  buttonActive: { opacity: 0.85 },
  buttonDisabled: { backgroundColor: C.neutral300 },
  buttonOff: { opacity: 0.45 },
  link: { alignSelf: 'flex-start' },
  chip: { alignSelf: 'flex-start', borderRadius: 999 },
  chipXs: { paddingHorizontal: 11, paddingVertical: 5 },
  chipSm: { paddingHorizontal: 12, paddingVertical: 5 },
  chipLg: { paddingHorizontal: 16, paddingVertical: 6 },
  checkRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  checkRowLg: { gap: 12 },
  checkPress: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 9 },
  checkBox: {
    width: 23,
    height: 23,
    borderRadius: 7,
    borderWidth: 1,
    borderColor: C.purple200,
    backgroundColor: C.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkBoxLg: { width: 30, height: 30 },
  checkBoxOn: { borderColor: C.purple500, backgroundColor: C.purple500 },
  checkMark: { color: C.white },
  checkLabel: { flex: 1, minWidth: 0 },
  field: { gap: 10 },
  // 입력칸 오른쪽 바깥에 붙는 칩(Figma C-02 "인증 완료").
  fieldRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  inputGrow: { flex: 1, minWidth: 0 },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 52,
    paddingHorizontal: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: C.neutral200,
    backgroundColor: C.white,
  },
  inputBoxLg: { minHeight: 62, paddingHorizontal: 20, backgroundColor: C.neutral50 },
  input: { flex: 1, minWidth: 0, paddingVertical: 14, color: C.neutral900 },
  inputReadOnly: { backgroundColor: C.neutral50 },
  inputPill: { borderRadius: 999, borderColor: C.neutral300, backgroundColor: C.neutral50, paddingLeft: 20, paddingRight: 8 },
  inputPillLg: { minHeight: 66, paddingLeft: 24, paddingRight: 10 },
  inputFocused: { borderColor: C.purple500 },
  inputError: { borderColor: C.pink500 },
  fieldButton: {
    minHeight: 34,
    paddingHorizontal: 12,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: C.purple200,
    backgroundColor: C.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fieldButtonLg: { minHeight: 42, paddingHorizontal: 16, borderRadius: 21 },
  toggleRow: { flexDirection: 'row', gap: 8 },
  toggle: {
    flex: 1,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: C.neutral200,
    backgroundColor: C.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toggleLg: { height: 52, borderRadius: 26 },
  toggleOn: { borderColor: C.purple500, backgroundColor: C.purple50 },
});
