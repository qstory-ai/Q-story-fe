import { useId, useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';

import { FIELD_RING_DATASET, Icon, webColors as C, webText, type IconName } from '@/shared/ui';

/**
 * 마이페이지·결제 화면 공용 조각 - 개편된 리포트 탭(PAR-10A)과 같은 흰 둥근 카드, 카드 머리, 메뉴 줄, 알약 버튼,
 * 가입 화면(COM-06A)과 같은 옅은 입력칸. 색은 webColors, 글자 단계는 webText(시안 1920 크기 그대로)를 쓴다.
 * 대시보드형 화면이라 리포트 탭처럼 글자를 화면 폭으로 줄이지 않는다.
 */
export const MT = webText(1);

/** 폰 폭(720 미만)에서는 카드 안쪽 여백을 줄인다. */
export function useCompact() {
  return useWindowDimensions().width < 720;
}

export function MyCard({ children, style, tone = 'white' }: { children: ReactNode; style?: StyleProp<ViewStyle>; tone?: 'white' | 'soft' }) {
  const compact = useCompact();
  return <View style={[styles.card, tone === 'soft' && styles.cardSoft, compact && styles.cardCompact, style]}>{children}</View>;
}

/** 카드 머리 - 옅은 보라 아이콘 칸, 제목, 오른쪽 보조 내용. */
export function MyCardHeading({ icon, title, right }: { icon: IconName; title: string; right?: ReactNode }) {
  return (
    <View style={styles.heading}>
      <View style={styles.headingBadge}>
        <Icon name={icon} size={18} color={C.purple500} />
      </View>
      <Text style={styles.headingTitle} accessibilityRole="header" numberOfLines={2}>{title}</Text>
      {right ? <View style={styles.headingRight}>{right}</View> : null}
    </View>
  );
}

/** 아이콘 칸 + 제목·설명 + 오른쪽 내용. 누를 수 있으면 화살표가 붙는다. */
export function MyRow({
  icon,
  label,
  meta,
  right,
  onPress,
  role = 'link',
  tone = 'default',
  accessibilityLabel,
}: {
  icon?: IconName;
  label: string;
  meta?: string;
  right?: ReactNode;
  onPress?: () => void;
  role?: 'link' | 'button';
  tone?: 'default' | 'danger';
  accessibilityLabel?: string;
}) {
  const body = (
    <>
      {icon ? (
        <View style={[styles.rowIcon, tone === 'danger' && styles.rowIconDanger]}>
          <Icon name={icon} size={17} color={tone === 'danger' ? C.error : C.purple500} />
        </View>
      ) : null}
      <View style={styles.rowText}>
        <Text style={[styles.rowLabel, tone === 'danger' && styles.dangerText]} numberOfLines={1}>{label}</Text>
        {meta ? <Text style={styles.rowMeta} numberOfLines={2}>{meta}</Text> : null}
      </View>
      {right ? <View style={styles.rowRight}>{right}</View> : null}
      {onPress ? <Icon name="chevronRight" size={18} color={C.neutral500} /> : null}
    </>
  );
  if (!onPress) return <View style={styles.row}>{body}</View>;
  return (
    <Pressable
      accessibilityRole={role}
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [styles.row, (pressed || hovered) && styles.rowHover]}
    >
      {body}
    </Pressable>
  );
}

export type MyButtonVariant = 'primary' | 'outline' | 'soft' | 'danger';

/** 알약 버튼 - 리포트 탭 버튼(48 높이, 15 글자)과 같은 크기. */
export function MyButton({
  label,
  onPress,
  variant = 'primary',
  icon,
  arrow = false,
  disabled = false,
  loading = false,
  full = false,
  accessibilityLabel,
  style,
}: {
  label: string;
  onPress: () => void;
  variant?: MyButtonVariant;
  icon?: IconName;
  arrow?: boolean;
  disabled?: boolean;
  loading?: boolean;
  full?: boolean;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const color = variant === 'primary' || variant === 'danger' ? C.white : variant === 'outline' ? C.purple500 : C.purple600;
  const off = disabled || loading;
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
        (pressed || hovered) && !off && styles.pressed,
        disabled && styles.buttonDisabled,
        style,
      ]}
    >
      {loading ? <ActivityIndicator color={color} /> : (
        <>
          {icon ? <Icon name={icon} size={16} color={color} /> : null}
          <Text style={[styles.buttonText, { color }]}>{label}</Text>
          {arrow ? <Icon name="next" size={16} color={color} strokeWidth={2.4} /> : null}
        </>
      )}
    </Pressable>
  );
}

/** 작은 칩(역할·상태). */
export function MyChip({ label, tone = 'purple' }: { label: string; tone?: 'purple' | 'neutral' | 'solid' }) {
  return (
    <View style={[styles.chip, tone === 'neutral' && styles.chipNeutral, tone === 'solid' && styles.chipSolid]}>
      <Text style={[styles.chipText, tone === 'neutral' && styles.chipTextNeutral, tone === 'solid' && styles.chipTextSolid]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

/** 이름-값 한 줄(로그인 정보·주문 정보). */
export function MyInfoRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={styles.infoRow}>
      <Text style={styles.infoLabel}>{label}</Text>
      {typeof children === 'string' ? <Text style={styles.infoValue}>{children}</Text> : children}
    </View>
  );
}

/** 회색 안내 줄. */
export function MyNote({ text, icon = 'alert' }: { text: string; icon?: IconName }) {
  return (
    <View style={styles.note}>
      <Icon name={icon} size={15} color={C.neutral500} />
      <Text style={styles.noteText}>{text}</Text>
    </View>
  );
}

type MyTextFieldProps = TextInputProps & {
  label: string;
  required?: boolean;
  hint?: string;
  errorText?: string;
};

/**
 * 가입 화면(COM-06A)과 같은 입력칸 - 라벨 위, 안내·오류 아래, 옅은 바탕에 둥근 칸. 누르면 보라 테두리, 오류면 분홍 테두리.
 * 접근성은 TextField와 같다(aria-describedby로 안내·오류 연결, aria-invalid).
 */
export function MyTextField({ label, required, hint, errorText, style, accessibilityLabel, onFocus, onBlur, ...rest }: MyTextFieldProps) {
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const describedBy = [hint ? hintId : null, errorText ? errorId : null].filter(Boolean).join(' ') || undefined;
  const [focused, setFocused] = useState(false);
  const invalid = Boolean(errorText);
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>
        {label}
        {required ? <Text style={styles.required} aria-hidden>{' *'}</Text> : null}
      </Text>
      <TextInput
        dataSet={FIELD_RING_DATASET}
        placeholderTextColor={C.neutral500}
        autoCapitalize="none"
        autoCorrect={false}
        accessibilityLabel={accessibilityLabel ?? label}
        {...rest}
        aria-required={required || undefined}
        aria-invalid={invalid}
        aria-describedby={describedBy}
        style={[styles.input, focused && styles.inputFocused, invalid && styles.inputError, style]}
        onFocus={(event) => {
          setFocused(true);
          onFocus?.(event);
        }}
        onBlur={(event) => {
          setFocused(false);
          onBlur?.(event);
        }}
      />
      {errorText ? (
        <Text nativeID={errorId} style={styles.fieldError} accessibilityLiveRegion="polite">{errorText}</Text>
      ) : null}
      {hint ? <Text nativeID={hintId} style={styles.fieldHint}>{hint}</Text> : null}
    </View>
  );
}

export const myText = StyleSheet.create({
  body: { ...MT.bodyS, fontSize: 15, lineHeight: 24, color: C.neutral700 },
  muted: { ...MT.caption, fontSize: 14, lineHeight: 21, color: C.neutral500 },
  subheading: { ...MT.bodySBold, color: C.neutral900 },
  error: { ...MT.caption, fontSize: 14, color: C.error },
});

const styles = StyleSheet.create({
  card: {
    backgroundColor: C.white,
    borderWidth: 1.5,
    borderColor: C.neutral200,
    borderRadius: 32,
    padding: 36,
    gap: 24,
  },
  cardSoft: { backgroundColor: C.purple50, borderColor: 'transparent', borderRadius: 28, padding: 24, gap: 12 },
  cardCompact: { padding: 20, borderRadius: 24, gap: 18 },
  heading: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  headingBadge: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: C.purple50,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headingTitle: { ...MT.title, fontWeight: '700', color: C.neutral900, flex: 1, minWidth: 0 },
  headingRight: { flexShrink: 0 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    minHeight: 64,
    borderWidth: 1.5,
    borderColor: C.neutral200,
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: C.white,
  },
  rowHover: { borderColor: C.purple200, backgroundColor: C.purple50 },
  rowIcon: { width: 36, height: 36, borderRadius: 12, backgroundColor: C.purple50, alignItems: 'center', justifyContent: 'center' },
  rowIconDanger: { backgroundColor: C.neutral100 },
  rowText: { flex: 1, minWidth: 0, gap: 2 },
  rowLabel: { ...MT.bodySBold, color: C.neutral900 },
  rowMeta: { ...MT.caption, fontSize: 14, lineHeight: 20, color: C.neutral500 },
  rowRight: { flexShrink: 0, flexDirection: 'row', alignItems: 'center', gap: 8 },
  dangerText: { color: C.error },
  button: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'flex-start',
    gap: 8,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: 'transparent',
    paddingHorizontal: 24,
  },
  buttonFull: { alignSelf: 'stretch' },
  primary: { backgroundColor: C.purple500 },
  outline: { backgroundColor: C.white, borderColor: C.purple500 },
  soft: { backgroundColor: C.purple50, borderColor: C.neutral200 },
  danger: { backgroundColor: C.error },
  buttonDisabled: { opacity: 0.45 },
  buttonText: { ...MT.bodySBold, fontSize: 15, lineHeight: 22, textAlign: 'center' },
  pressed: { opacity: 0.88 },
  chip: { alignSelf: 'flex-start', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 4, backgroundColor: C.purple50 },
  chipNeutral: { backgroundColor: C.neutral100 },
  chipSolid: { backgroundColor: C.purple500 },
  chipText: { ...MT.caption, fontSize: 13, lineHeight: 18, fontWeight: '700', color: C.purple500 },
  chipTextNeutral: { color: C.neutral700 },
  chipTextSolid: { color: C.white },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 16,
    minHeight: 52,
    borderBottomWidth: 1,
    borderBottomColor: C.neutral100,
  },
  infoLabel: { ...MT.caption, fontSize: 15, color: C.neutral500 },
  infoValue: { ...MT.bodySBold, fontSize: 15, color: C.neutral900, flexShrink: 1, textAlign: 'right' },
  note: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: C.neutral50,
    borderRadius: 14,
    paddingHorizontal: 18,
    paddingVertical: 12,
  },
  noteText: { ...MT.caption, fontSize: 14, lineHeight: 20, color: C.neutral700, flex: 1 },
  field: { gap: 8 },
  fieldLabel: { ...MT.bodySBold, fontSize: 16, color: C.neutral900 },
  required: { color: C.orange700 },
  input: {
    minHeight: 54,
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: C.neutral200,
    backgroundColor: C.neutral50,
    paddingHorizontal: 20,
    // 16 아래로 내리지 않는다 - 모바일 사파리는 16px 미만 입력칸에 포커스하면 확대한다.
    fontSize: 16,
    color: C.neutral900,
  },
  inputFocused: { borderColor: C.purple500, backgroundColor: C.purple50 },
  inputError: { borderColor: C.error },
  fieldError: { ...MT.caption, fontSize: 13, color: C.error },
  fieldHint: { ...MT.caption, fontSize: 13, color: C.neutral500 },
});
