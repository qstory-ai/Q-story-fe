import { useId, useState, type ReactNode } from 'react';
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
}) {
  const off = disabled || loading;
  const color = variant === 'primary' ? C.white : C.purple600;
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
export function WinterChip({ label, size = 'sm' }: { label: string; size?: 'xs' | 'sm' }) {
  return (
    <View style={[styles.chip, size === 'xs' ? styles.chipXs : styles.chipSm]}>
      <Text style={[size === 'xs' ? tx(12, 18, '700') : tx(13, 20, '700'), styles.chipText]}>{label}</Text>
    </View>
  );
}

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
  return (
    <View style={styles.checkRow}>
      <Pressable
        accessibilityRole="checkbox"
        accessibilityLabel={label}
        aria-checked={checked}
        onPress={() => onChange(!checked)}
        hitSlop={4}
        style={styles.checkPress}
      >
        <View style={[styles.checkBox, checked && styles.checkBoxOn]}>
          {checked ? <Text style={[tx(14, 16, '700'), styles.checkMark]}>✓</Text> : null}
        </View>
        <Text style={[tx(14, 21, '500'), styles.ink, styles.checkLabel]}>{label}</Text>
      </Pressable>
      {trailing}
    </View>
  );
}

/** 보호자 이메일 같은 입력 묶음(52 높이, 반지름 16). 칩이나 작은 버튼을 입력칸 안 오른쪽에 둔다. */
export function WinterField({
  label,
  trailing,
  hint,
  errorText,
  readOnly = false,
  style,
  onFocus,
  onBlur,
  ...rest
}: TextInputProps & { label: string; trailing?: ReactNode; hint?: string; errorText?: string; readOnly?: boolean }) {
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const describedBy = [hint ? hintId : null, errorText ? errorId : null].filter(Boolean).join(' ') || undefined;
  const [focused, setFocused] = useState(false);
  return (
    <View style={styles.field}>
      <Text style={[tx(15, 23, '700'), styles.ink]}>{label}</Text>
      <View style={[styles.inputBox, readOnly && styles.inputReadOnly, focused && styles.inputFocused, errorText ? styles.inputError : null]}>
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
          style={[tx(15, 23, '500'), styles.input, style]}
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
      {errorText ? (
        <Text nativeID={errorId} style={[tx(13, 20, '500'), styles.error]} accessibilityLiveRegion="polite">{errorText}</Text>
      ) : null}
      {hint ? <Text nativeID={hintId} style={[tx(13, 20, '500'), styles.muted]}>{hint}</Text> : null}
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
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      aria-disabled={off}
      disabled={off}
      onPress={onPress}
      style={({ pressed }) => [styles.fieldButton, off && styles.buttonOff, pressed && !off && styles.buttonActive]}
    >
      {loading ? <ActivityIndicator color={C.purple600} /> : <Text style={[tx(13, 20, '700'), styles.brand]} numberOfLines={1}>{label}</Text>}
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
            style={({ pressed }) => [styles.toggle, on && styles.toggleOn, pressed && styles.buttonActive]}
          >
            <Text style={[tx(14, 21, '700'), on ? styles.brand : styles.body700]}>{option.label}</Text>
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
  chip: { alignSelf: 'flex-start', borderRadius: 999, backgroundColor: C.green100 },
  chipXs: { paddingHorizontal: 11, paddingVertical: 5 },
  chipSm: { paddingHorizontal: 12, paddingVertical: 5 },
  chipText: { color: C.green800 },
  checkRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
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
  checkBoxOn: { borderColor: C.purple500, backgroundColor: C.purple500 },
  checkMark: { color: C.white },
  checkLabel: { flex: 1, minWidth: 0 },
  field: { gap: 10 },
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
  input: { flex: 1, minWidth: 0, paddingVertical: 14, color: C.neutral900 },
  inputReadOnly: { backgroundColor: C.neutral50 },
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
  toggleOn: { borderColor: C.purple500, backgroundColor: C.purple50 },
});
