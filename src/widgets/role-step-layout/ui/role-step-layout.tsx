import { useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type LayoutChangeEvent,
  type TextInputProps,
} from 'react-native';

import { SafeAreaView, semanticColors, TextField, webColors } from '@/shared/ui';

import iconBack from './icon-back.svg';

const L = semanticColors.light;

/**
 * 시안 "역할과 진행 단계" 화면 묶음(Figma 웹사이트 08 선생님 시작·09 기관 등록)의 공통 틀.
 * 왼쪽에 뒤로 버튼·역할과 단계·큰 제목·설명, 오른쪽에 흰 설정 카드가 선다.
 *
 * 시안은 1920 프레임에서 왼쪽 여백 180, 패널 414, 사이 150, 카드 996, 위아래 84다. 여백과 사이는 폭에 비례해 줄이고,
 * 1200보다 좁으면 패널을 카드 위로 올려 세로로 쌓는다. 폭은 창이 아니라 이 틀이 놓인 자리를 재서 정한다 -
 * 선생님 홈처럼 왼쪽 내비게이션 안에 들어가도 가로로 넘치지 않게.
 */

/** 이 폭부터 패널과 카드를 가로로 둔다. */
const WIDE_MIN = 1200;
const TABLET_MIN = 744;

type RoleStepLayoutProps = {
  /** 역할과 진행 단계 - 예: "선생님 · 가입 2단계". */
  eyebrow: string;
  title: string;
  description?: string;
  /** 생략하면 뒤로 버튼을 숨긴다. */
  onBack?: () => void;
  backLabel?: string;
  /** 카드 안 내용. */
  children: ReactNode;
  /** 카드 하단 버튼 줄. */
  footer?: ReactNode;
  /** true면 버튼 줄을 카드 맨 아래에 붙인다(시안 대부분). false면 내용 바로 아래에 둔다(TUT-S1·S4). */
  footerAtBottom?: boolean;
  /** 버튼 줄 아래에 덧붙이는 부가 내용(예: 다른 참여 방법). */
  after?: ReactNode;
  /**
   * 가입 화면과 같은 왼쪽 소개(TUT-S1). 주면 eyebrow 대신 역할 칩, 설명 아래에 단계 목록이 붙고
   * 넓은 화면에서 소개가 세로 가운데에 선다. 뒤로 버튼은 화면 왼쪽 위 모서리로 뺀다.
   * 생략하면 지금까지의 위로 붙은 패널 그대로다.
   */
  intro?: RoleStepIntro;
};

export type RoleStepIntro = {
  /** 역할 칩 글자 - 예: "선생님". */
  chip: string;
  steps: readonly string[];
  /** 지금 단계(0부터). */
  current: number;
};

export function RoleStepLayout({
  eyebrow,
  title,
  description,
  onBack,
  backLabel = '이전 화면으로',
  children,
  footer,
  footerAtBottom = true,
  after,
  intro,
}: RoleStepLayoutProps) {
  const window = useWindowDimensions();
  const [measuredWidth, setMeasuredWidth] = useState<number | null>(null);
  const width = measuredWidth ?? window.width;
  const wide = width >= WIDE_MIN;
  const tablet = width >= TABLET_MIN;

  const padX = wide ? Math.round(width * (180 / 1920)) : tablet ? 48 : 16;
  const gap = wide ? Math.round(width * (150 / 1920)) : tablet ? 40 : 24;
  const padY = wide ? 84 : tablet ? 48 : 24;
  const panelWidth = width >= 1440 ? 414 : 340;
  // 넓은 화면에서는 카드가 화면 높이를 채운다(시안 912 = 1080 - 84 × 2). 내용이 길면 그만큼 늘고 바깥이 스크롤한다.
  const cardMinHeight = wide ? Math.max(window.height - padY * 2, 560) : undefined;

  // 소개형은 넓은 화면에서 뒤로 버튼을 패널 밖 모서리(시안 왼쪽 72, 위 72)에 띄운다.
  const floatBack = Boolean(intro) && wide;

  const onLayout = (event: LayoutChangeEvent) => {
    const next = Math.round(event.nativeEvent.layout.width);
    if (next > 0 && next !== measuredWidth) setMeasuredWidth(next);
  };

  const backButton = onBack ? (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={backLabel}
      onPress={onBack}
      style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
        styles.back,
        !tablet && styles.backCompact,
        (pressed || hovered) && styles.backActive,
      ]}
    >
      <Image source={{ uri: iconBack }} style={styles.backIcon} accessibilityIgnoresInvertColors />
    </Pressable>
  ) : null;

  return (
    <SafeAreaView edges={['top', 'left', 'right', 'bottom']} style={styles.screen}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        onLayout={onLayout}
      >
        <View
          style={[
            styles.row,
            wide ? styles.rowWide : styles.rowStacked,
            { paddingHorizontal: padX, paddingVertical: padY, gap },
          ]}
        >
          {floatBack && backButton ? (
            <View style={[styles.backFloat, { left: Math.round(width * (72 / 1920)), top: 72 }]}>{backButton}</View>
          ) : null}
          <View
            style={[
              styles.panel,
              wide ? { width: intro ? Math.max(panelWidth, 468) : panelWidth } : styles.panelStacked,
              intro ? styles.panelIntro : null,
              intro && wide ? styles.panelCentered : null,
            ]}
          >
            {!floatBack ? backButton : null}
            {intro ? (
              <View style={styles.chip}>
                <Text style={styles.chipText}>{intro.chip}</Text>
              </View>
            ) : (
              <Text style={styles.eyebrow}>{eyebrow}</Text>
            )}
            <Text style={[styles.title, !tablet && styles.titleCompact]} accessibilityRole="header">
              {title}
            </Text>
            {description ? <Text style={intro ? styles.lead : styles.description}>{description}</Text> : null}
            {intro ? <IntroSteps steps={intro.steps} current={intro.current} /> : null}
          </View>

          <View
            style={[
              styles.card,
              wide ? styles.cardWide : styles.cardStacked,
              !tablet && styles.cardCompact,
              cardMinHeight ? { minHeight: cardMinHeight } : null,
              footerAtBottom && styles.cardSpread,
            ]}
          >
            <View style={styles.cardBody}>{children}</View>
            {footer || after ? (
              <View style={styles.cardEnd}>
                {footer ? <View style={styles.footer}>{footer}</View> : null}
                {after}
              </View>
            ) : null}
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

/** 소개형 패널의 단계 목록 - 가입 화면(계정 만들기)과 같은 번호 동그라미 + 이름. */
function IntroSteps({ steps, current }: { steps: readonly string[]; current: number }) {
  return (
    <View style={styles.steps} accessibilityRole="list" aria-label="가입 단계">
      {steps.map((label, index) => {
        const on = index === current;
        return (
          <View key={label} accessibilityRole="listitem" aria-current={on ? 'step' : undefined} style={styles.stepRow}>
            <View style={[styles.stepDot, on && styles.stepDotOn]}>
              <Text style={[styles.stepNumber, on && styles.stepNumberOn]}>{index + 1}</Text>
            </View>
            <Text style={[styles.stepLabel, on && styles.stepLabelOn]}>{label}</Text>
          </View>
        );
      })}
    </View>
  );
}

/* ---------------------------------------------------------------- 카드 안 조각 */

type RoleStepBoxProps = {
  /**
   * choice: 큰 제목 + 설명 + 버튼(TUT-S1 선택지). summary: 큰 제목과 설명 사이가 넓은 요약 상자.
   * note: 보라 소제목 + 설명(안내 상자).
   */
  variant: 'choice' | 'summary' | 'note';
  title: string;
  body?: string;
  /** 테두리 - brand는 Purple 200(요약 강조), neutral은 옅은 회색. 기본은 summary만 brand. */
  border?: 'brand' | 'neutral';
  children?: ReactNode;
};

export function RoleStepBox({ variant, title, body, border, children }: RoleStepBoxProps) {
  const borderTone = border ?? (variant === 'summary' ? 'brand' : 'neutral');
  const heading = variant !== 'note';
  return (
    <View
      style={[
        styles.box,
        variant === 'summary' ? styles.boxWideGap : null,
        { borderColor: borderTone === 'brand' ? L.border.brandSubtle : L.border.secondary },
      ]}
    >
      <Text style={heading ? styles.boxHeading : styles.boxLabel} accessibilityRole={heading ? 'header' : undefined}>
        {title}
      </Text>
      {body ? <Text style={styles.bodyText}>{body}</Text> : null}
      {children ? <View style={styles.boxActions}>{children}</View> : null}
    </View>
  );
}

/** 카드 안 섹션 제목(예: "반 기본 정보"). */
export function RoleStepHeading({ children }: { children: string }) {
  return (
    <Text style={styles.boxHeading} accessibilityRole="header">
      {children}
    </Text>
  );
}

type RoleStepFieldProps = Omit<TextInputProps, 'style'> & {
  label: string;
  required?: boolean;
  errorText?: string;
};

/**
 * 시안 입력칸 - 20px 굵은 라벨(필수면 분홍 *) + 높이 64 입력. 입력 자체는 공용 TextField를 쓴다.
 * 평소 테두리는 시안처럼 옅은 Neutral 200이다. 포커스와 오류일 때는 TextField 색(보라·빨강)을 그대로 쓴다.
 */
export function RoleStepField({ label, required = false, errorText, onFocus, onBlur, ...rest }: RoleStepFieldProps) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>
        {label}
        {required ? <Text style={styles.required}> *</Text> : null}
      </Text>
      <TextField
        label=""
        accessibilityLabel={required ? `${label} (필수)` : label}
        errorText={errorText}
        errorStyle={styles.error}
        style={[styles.input, !focused && !errorText && styles.inputIdle]}
        placeholderTextColor={L.text.secondary}
        {...rest}
        onFocus={(event) => {
          setFocused(true);
          onFocus?.(event);
        }}
        onBlur={(event) => {
          setFocused(false);
          onBlur?.(event);
        }}
      />
    </View>
  );
}

type RoleStepButtonProps = {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary';
  disabled?: boolean;
  loading?: boolean;
  accessibilityLabel?: string;
};

/** 시안 알약 버튼(높이 62, 22px 굵게). primary는 Purple 500 채움, secondary는 옅은 보라 바탕. */
export function RoleStepButton({ label, onPress, variant = 'primary', disabled = false, loading = false, accessibilityLabel }: RoleStepButtonProps) {
  const inactive = disabled || loading;
  const primary = variant === 'primary';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: inactive, busy: loading }}
      disabled={inactive}
      onPress={onPress}
      style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => {
        const active = pressed ? 'pressed' : hovered ? 'hover' : 'default';
        return [
          styles.button,
          primary
            ? { backgroundColor: L.bg.interactive.primary[active], borderColor: L.border.interactive.primary.default }
            : { backgroundColor: L.bg.interactive.secondary[active], borderColor: L.border.secondary },
          disabled && styles.buttonDisabled,
        ];
      }}
    >
      {loading ? <ActivityIndicator color={primary ? L.text.inverse : L.text.interactive.selected} /> : null}
      <Text
        style={[
          styles.buttonLabel,
          { color: disabled ? L.text.disabled : primary ? L.text.inverse : L.text.interactive.selected },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

/** 카드 가운데 로딩 표시. */
export function RoleStepLoading({ label }: { label: string }) {
  return (
    <View style={styles.loading} accessibilityLabel={label}>
      <ActivityIndicator color={L.bg.interactive.primary.default} />
      <Text style={styles.bodyText}>{label}</Text>
    </View>
  );
}

/** 카드 안 오류 문구. */
export function RoleStepError({ message }: { message: string }) {
  return (
    <Text style={styles.error} role="alert" aria-live="assertive">
      {message}
    </Text>
  );
}

const styles = StyleSheet.create({
  // 시안 바탕 Purple 100. Semantic에 이 단계 바탕 이름이 없어 같은 값인 옅은 보라 버튼 hover 바탕을 빌린다.
  screen: { flex: 1, backgroundColor: L.bg.interactive.secondary.hover },
  scroll: { flex: 1 },
  scrollContent: { flexGrow: 1 },
  row: { width: '100%', flexGrow: 1 },
  rowWide: { flexDirection: 'row', alignItems: 'flex-start' },
  rowStacked: { flexDirection: 'column', alignItems: 'center' },
  panel: { gap: 28 },
  panelStacked: { width: '100%', maxWidth: 996, gap: 20 },
  panelIntro: { gap: 20 },
  panelCentered: { alignSelf: 'center' },
  backFloat: { position: 'absolute', zIndex: 1 },
  chip: {
    alignSelf: 'flex-start',
    paddingHorizontal: 16,
    paddingVertical: 4,
    borderRadius: 9999,
    borderWidth: 1,
    borderColor: L.border.interactive.primary.default,
    backgroundColor: L.bg.brand,
  },
  chipText: { fontSize: 20, lineHeight: 30, fontWeight: '700', color: L.text.inverse },
  lead: { fontSize: 22, lineHeight: 32, color: L.text.secondary },
  steps: { gap: 8 },
  stepRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  stepDot: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: L.bg.secondary,
  },
  stepDotOn: { backgroundColor: L.bg.brand },
  stepNumber: { fontSize: 17, lineHeight: 26, fontWeight: '700', color: L.text.tertiary },
  stepNumberOn: { color: L.text.inverse },
  stepLabel: { fontSize: 20, lineHeight: 30, fontWeight: '700', color: L.text.tertiary },
  stepLabelOn: { color: L.text.primary },
  back: {
    width: 79.2,
    height: 79.2,
    borderRadius: 9999,
    borderWidth: 1,
    borderColor: L.border.interactive.primary.default,
    backgroundColor: L.bg.interactive.primary.default,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backCompact: { width: 56, height: 56 },
  backActive: { backgroundColor: L.bg.interactive.primary.hover },
  backIcon: { width: 16.2, height: 27 },
  eyebrow: {
    fontSize: 20,
    lineHeight: 30,
    fontWeight: '700',
    color: L.text.interactive.selected,
  },
  title: {
    fontSize: 52,
    lineHeight: 64,
    fontWeight: '700',
    color: L.text.primary,
  },
  titleCompact: { fontSize: 34, lineHeight: 44 },
  description: {
    fontSize: 20,
    lineHeight: 30,
    color: L.text.secondary,
  },
  card: {
    backgroundColor: L.bg.primary,
    borderWidth: 2,
    borderColor: L.border.interactive.primary.default,
    borderRadius: 40,
    padding: 48,
    gap: 20,
  },
  cardWide: { flex: 1, maxWidth: 996, minWidth: 0 },
  cardStacked: { width: '100%', maxWidth: 996 },
  cardCompact: { padding: 24, borderRadius: 28 },
  cardSpread: { justifyContent: 'space-between' },
  cardBody: { gap: 20, width: '100%' },
  cardEnd: { gap: 32, width: '100%' },
  footer: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 16 },
  box: {
    width: '100%',
    backgroundColor: L.bg.brandSubtle,
    borderWidth: 2,
    borderRadius: 20,
    padding: 28,
    gap: 8,
  },
  boxWideGap: { gap: 20 },
  boxHeading: {
    fontSize: 32,
    lineHeight: 42,
    fontWeight: '800',
    color: L.text.primary,
  },
  boxLabel: {
    fontSize: 20,
    lineHeight: 30,
    fontWeight: '700',
    color: L.text.interactive.selected,
  },
  bodyText: {
    fontSize: 20,
    lineHeight: 30,
    color: L.text.secondary,
  },
  boxActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 4 },
  field: { gap: 8, width: '100%' },
  fieldLabel: {
    fontSize: 20,
    lineHeight: 30,
    fontWeight: '700',
    color: L.text.primary,
  },
  required: { color: L.text.error },
  input: {
    minHeight: 60,
    borderRadius: 16,
    paddingHorizontal: 20,
    paddingVertical: 16,
    fontSize: 20,
    lineHeight: 30,
  },
  inputIdle: { borderColor: webColors.neutral200 },
  button: {
    minHeight: 62.4,
    paddingHorizontal: 28,
    paddingVertical: 14,
    borderRadius: 9999,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  buttonDisabled: { backgroundColor: L.bg.disabled, borderColor: L.border.disabled },
  buttonLabel: {
    fontSize: 22,
    lineHeight: 32,
    fontWeight: '700',
    textAlign: 'center',
  },
  loading: { alignItems: 'center', gap: 12, paddingVertical: 32 },
  // 시안 TUT-S5 실패(2233:1307): 20/30 분홍.
  error: {
    fontSize: 20,
    lineHeight: 30,
    color: L.text.error,
  },
});
