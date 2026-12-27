import { useId, useState, type ReactNode } from 'react';
import { ActivityIndicator, Image, Pressable, StyleSheet, Text, TextInput, View, type StyleProp, type TextInputProps, type ViewStyle } from 'react-native';

import { FIELD_RING_DATASET, webColors as C } from '@/shared/ui';

/**
 * 그림책 모험대 1기 사전 신청 화면 조각(Figma 5 섹션 PRE-01~03, 3141:17393 · 17507 · 17593).
 * 시안의 WEB/버튼(3027:4943), WEB/칩(3027:5036), WEB/칩 · 그림책 모험대 1기(3028:8427)를 이 화면 크기 그대로 옮겼다.
 * 시안은 1920 폭 기준이고 대시보드처럼 글자를 화면 폭으로 줄이지 않는다. 폰에서만 큰 제목을 줄인다.
 */

export const winterText = {
  /** 웹사이트/heading-1 · 44 Bold */
  h1: { fontSize: 44, lineHeight: 56, fontWeight: '700' as const },
  /** 웹사이트/heading-2 · 32 ExtraBold */
  h2: { fontSize: 32, lineHeight: 42, fontWeight: '800' as const },
  /** 웹사이트/body-large · 22 Bold */
  bodyLBold: { fontSize: 22, lineHeight: 32, fontWeight: '700' as const },
  /** 웹사이트/body · 20 */
  body: { fontSize: 20, lineHeight: 30, fontWeight: '400' as const },
  bodyBold: { fontSize: 20, lineHeight: 30, fontWeight: '700' as const },
  /** 웹사이트/body-small · 17 Bold */
  smallBold: { fontSize: 17, lineHeight: 26, fontWeight: '700' as const },
  small: { fontSize: 17, lineHeight: 26, fontWeight: '400' as const },
  chip: { fontSize: 14, lineHeight: 21, fontWeight: '700' as const },
};

export type WinterButtonVariant = 'primary' | 'secondary' | 'text';

/**
 * WEB/버튼. primary = 크게(64 높이, 보라 채움, 22 Bold), secondary = 중간 보조(56, 흰 바탕 보라 200 테두리 2, 17 Bold),
 * text = 중간 글자(56, 바탕 없음, 회색 17 Bold).
 */
export function WinterButton({
  label,
  onPress,
  variant = 'primary',
  disabled = false,
  loading = false,
  full = false,
  accessibilityLabel,
  style,
}: {
  label: string;
  onPress: () => void;
  variant?: WinterButtonVariant;
  disabled?: boolean;
  loading?: boolean;
  full?: boolean;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const off = disabled || loading;
  const color = variant === 'primary' ? C.neutral50 : variant === 'secondary' ? C.purple600 : C.neutral600;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      aria-disabled={off}
      disabled={off}
      onPress={onPress}
      style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
        styles.button,
        styles[variant],
        full && styles.buttonFull,
        (pressed || hovered) && !off && styles.buttonActive,
        disabled && (variant === 'primary' ? styles.primaryDisabled : styles.buttonDisabled),
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={color} />
      ) : (
        <Text style={[variant === 'primary' ? winterText.bodyLBold : winterText.smallBold, { color }]} numberOfLines={1}>
          {label}
        </Text>
      )}
    </Pressable>
  );
}

/** WEB/칩 초록 작게(28 높이). 누를 수 없는 상태 표시. */
export function WinterStatusChip({ label }: { label: string }) {
  return (
    <View style={styles.statusChip}>
      <Text style={[winterText.chip, styles.statusChipText]}>{label}</Text>
    </View>
  );
}

/** WEB/칩 · 그림책 모험대 1기. 겨울방학 프로그램 안내에 붙이는 이름표. */
export function AdventureChip() {
  return (
    <View style={styles.adventureChip}>
      <Text style={[winterText.smallBold, styles.adventureChipText]}>그림책 모험대 1기</Text>
    </View>
  );
}

/** 이름-값 한 줄(정보 · 일반 구매가 등). strong은 "오늘 결제한 금액"처럼 이름을 진하게, 값을 크게 쓴다. */
export function WinterInfoRow({ label, value, tone = 'ink', strong = false }: { label: string; value: string; tone?: 'ink' | 'brand'; strong?: boolean }) {
  return (
    <View style={styles.infoRow}>
      <Text style={[strong ? winterText.bodyBold : winterText.body, strong ? styles.ink : styles.label, styles.infoLabel]}>{label}</Text>
      <Text style={[strong ? winterText.h2 : winterText.bodyBold, tone === 'brand' ? styles.brand : styles.ink, styles.infoValue]}>{value}</Text>
    </View>
  );
}

/** 시안 checkbox/on·off(36, 반지름 8). 켜지면 보라 채움에 흰 체크. 오른쪽 끝에 "보기" 같은 글자 버튼을 붙일 수 있다. */
export function WinterCheck({
  checked,
  onChange,
  badge,
  label,
  trailing,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  badge: { text: string; tone: 'required' | 'optional' };
  label: string;
  trailing?: ReactNode;
}) {
  return (
    <View style={styles.checkRow}>
      <Pressable
        accessibilityRole="checkbox"
        accessibilityLabel={`${badge.text} ${label}`}
        aria-checked={checked}
        onPress={() => onChange(!checked)}
        hitSlop={4}
        style={styles.checkPress}
      >
        <View style={[styles.checkBox, checked && styles.checkBoxOn]}>
          {checked ? <Image source={{ uri: '/winter/icon-check.svg' }} style={styles.checkIcon} accessibilityElementsHidden importantForAccessibility="no" /> : null}
        </View>
        <Text style={[winterText.smallBold, styles.checkLabel]}>
          <Text style={badge.tone === 'required' ? styles.brand : styles.muted}>{`${badge.text} `}</Text>
          {label}
        </Text>
      </Pressable>
      {trailing}
    </View>
  );
}

/** field/보호자 이메일 같은 입력 묶음. 라벨 위, 알약 입력칸 오른쪽에 버튼이나 칩을 둔다. */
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
      <Text style={[winterText.bodyBold, styles.ink]}>{label}</Text>
      <View style={styles.fieldRow}>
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
          style={[
            winterText.body,
            styles.input,
            readOnly && styles.inputReadOnly,
            focused && styles.inputFocused,
            errorText ? styles.inputError : null,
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
        {trailing ? <View style={styles.fieldTrailing}>{trailing}</View> : null}
      </View>
      {errorText ? (
        <Text nativeID={errorId} style={[winterText.small, styles.error]} accessibilityLiveRegion="polite">{errorText}</Text>
      ) : null}
      {hint ? <Text nativeID={hintId} style={[winterText.small, styles.muted]}>{hint}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  ink: { color: C.neutral900 },
  label: { color: C.neutral600 },
  muted: { color: C.neutral500 },
  brand: { color: C.purple600 },
  error: { color: C.error },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 999,
  },
  primary: { minHeight: 64, paddingHorizontal: 32, backgroundColor: C.purple500 },
  secondary: { minHeight: 56, paddingHorizontal: 28, backgroundColor: C.white, borderWidth: 2, borderColor: C.purple200 },
  text: { minHeight: 56, paddingHorizontal: 16 },
  buttonFull: { alignSelf: 'stretch' },
  buttonActive: { opacity: 0.85 },
  buttonDisabled: { opacity: 0.45 },
  primaryDisabled: { backgroundColor: C.neutral300 },
  statusChip: { height: 28, paddingHorizontal: 14, borderRadius: 999, backgroundColor: C.green50, alignItems: 'center', justifyContent: 'center', alignSelf: 'flex-start' },
  statusChipText: { color: C.green600 },
  adventureChip: { height: 34, paddingHorizontal: 24, borderRadius: 16, backgroundColor: C.skyblue500, alignItems: 'center', justifyContent: 'center', alignSelf: 'flex-start' },
  adventureChipText: { color: C.white },
  infoRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 16 },
  infoLabel: { flexShrink: 0 },
  infoValue: { flexShrink: 1, textAlign: 'right' },
  checkRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  checkPress: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 14 },
  checkBox: {
    width: 36,
    height: 36,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: C.neutral300,
    backgroundColor: C.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkBoxOn: { borderColor: C.purple500, backgroundColor: C.purple500 },
  checkIcon: { width: 16, height: 12 },
  checkLabel: { flex: 1, minWidth: 0, color: C.neutral900 },
  field: { gap: 8 },
  // 폰처럼 좁으면 버튼·칩이 입력칸 아래로 내려간다.
  fieldRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12 },
  fieldTrailing: { flexDirection: 'row', alignItems: 'center' },
  input: {
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: 240,
    minWidth: 0,
    minHeight: 66,
    paddingHorizontal: 24,
    paddingVertical: 17,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: C.neutral300,
    backgroundColor: C.white,
    color: C.neutral900,
  },
  inputReadOnly: { backgroundColor: C.neutral50 },
  inputFocused: { borderColor: C.purple500 },
  inputError: { borderColor: C.pink500 },
});
