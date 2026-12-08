import { useRef, type ComponentRef, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View, type TextInputKeyPressEvent } from 'react-native';

import { borderWidth, radius, semanticColors, space, textStyles } from '@/shared/ui';

const L = semanticColors.light;

/**
 * 알림 띠. error는 시안의 주황 띠 자리인데 주황 Semantic 토큰이 없어 오류(error) 토큰을 쓴다.
 * info는 옅은 보라 상자, success는 옅은 초록.
 */
export function ClassLinkBanner({ tone, title, body }: { tone: 'error' | 'info' | 'success'; title: string; body?: string | null }) {
  return (
    <View
      accessibilityRole={tone === 'error' ? 'alert' : undefined}
      accessibilityLiveRegion={tone === 'error' ? 'assertive' : 'polite'}
      style={[styles.banner, tone === 'error' && styles.bannerError, tone === 'info' && styles.bannerInfo, tone === 'success' && styles.bannerSuccess]}
    >
      <Text style={[styles.bannerTitle, tone === 'error' && styles.textError]}>{title}</Text>
      {body ? <Text style={styles.bannerBody}>{body}</Text> : null}
    </View>
  );
}

/** 탭 - 전체/연결됨/대기, 직접 입력/엑셀/붙여넣기. */
export function SegmentTabs<T extends string>({
  value,
  onChange,
  options,
  accessibilityLabel,
}: {
  value: T;
  onChange: (value: T) => void;
  options: Array<{ value: T; label: string }>;
  accessibilityLabel: string;
}) {
  return (
    <View accessibilityRole="tablist" accessibilityLabel={accessibilityLabel} style={styles.tabs}>
      {options.map((option) => {
        const active = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            onPress={() => onChange(option.value)}
            style={({ pressed }) => [styles.tab, active && styles.tabActive, pressed && !active && styles.tabPressed]}
          >
            <Text style={[styles.tabLabel, active && styles.tabLabelActive]}>{option.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** 숫자 칩 - "전체 N명", "확인 필요 N건". */
export function CountChip({ label, tone = 'neutral' }: { label: string; tone?: 'neutral' | 'brand' | 'error' }) {
  return (
    <View style={[styles.chip, tone === 'brand' && styles.chipBrand, tone === 'error' && styles.chipError]}>
      <Text style={[styles.chipLabel, tone === 'brand' && styles.chipLabelBrand, tone === 'error' && styles.textError]}>{label}</Text>
    </View>
  );
}

/** 옅은 회색 안내 상자. */
export function InfoBox({ children }: { children: ReactNode }) {
  return <View style={styles.infoBox}>{children}</View>;
}

export function InfoText({ children, strong = false }: { children: ReactNode; strong?: boolean }) {
  return <Text style={[styles.infoText, strong && styles.infoTextStrong]}>{children}</Text>;
}

/**
 * 보호자 연락처 뒤 4자리 칸 네 개. 한 칸에 한 숫자, 치면 다음 칸으로 넘어가고 비어 있을 때 지우기는 앞 칸으로 간다.
 * 네 자리를 한 번에 붙여 넣어도 채워진다.
 */
export function DigitBoxes({
  value,
  onChange,
  invalid = false,
  label = '보호자 연락처 뒤 4자리',
  onSubmit,
}: {
  value: string;
  onChange: (value: string) => void;
  invalid?: boolean;
  label?: string;
  onSubmit?: () => void;
}) {
  const refs = useRef<Array<ComponentRef<typeof TextInput> | null>>([]);
  const digits = Array.from({ length: 4 }, (_, index) => value[index] ?? '');

  function change(index: number, text: string) {
    const typed = text.replace(/\D/g, '');
    const next = [...digits];
    if (typed.length === 0) {
      next[index] = '';
    } else {
      // 붙여넣기면 이 칸부터 차례로 채운다.
      Array.from(typed).forEach((digit, offset) => {
        if (index + offset < 4) next[index + offset] = digit;
      });
    }
    onChange(next.join('').slice(0, 4));
    if (typed.length > 0) refs.current[Math.min(index + typed.length, 3)]?.focus();
  }

  function keyPress(index: number, event: TextInputKeyPressEvent) {
    if (event.nativeEvent.key === 'Backspace' && digits[index] === '' && index > 0) {
      refs.current[index - 1]?.focus();
    }
  }

  return (
    <View accessibilityRole="none" style={styles.digits}>
      {digits.map((digit, index) => (
        <TextInput
          key={index}
          ref={(node) => {
            refs.current[index] = node;
          }}
          accessibilityLabel={`${label} ${index + 1}번째 숫자`}
          value={digit}
          onChangeText={(text) => change(index, text)}
          onKeyPress={(event) => keyPress(index, event)}
          onSubmitEditing={onSubmit}
          keyboardType="number-pad"
          inputMode="numeric"
          maxLength={index === 0 ? 4 : 1}
          selectTextOnFocus
          style={[styles.digit, digit !== '' && styles.digitFilled, invalid && styles.digitInvalid]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  banner: { borderRadius: radius[16], borderWidth: borderWidth[2], padding: space[20], gap: space[4] },
  bannerError: { backgroundColor: L.bg.errorSubtle, borderColor: L.border.error },
  bannerInfo: { backgroundColor: L.bg.brandSubtle, borderColor: L.border.brandSubtle },
  bannerSuccess: { backgroundColor: L.bg.successSubtle, borderColor: L.border.successSubtle },
  bannerTitle: { ...textStyles.desktop.bodyLarge, fontWeight: '700', color: L.text.primary },
  bannerBody: { ...textStyles.desktop.bodySmall, color: L.text.secondary },
  textError: { color: L.text.error },
  // 회색 알약 안의 세그먼트 - 고른 탭만 보라로 채운다.
  tabs: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignSelf: 'flex-start',
    gap: space[4],
    padding: space[4],
    borderRadius: radius.rounded,
    backgroundColor: L.bg.tertiary,
  },
  tab: {
    minHeight: space[40],
    paddingHorizontal: space[20],
    borderRadius: radius.rounded,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabActive: { backgroundColor: L.bg.brand },
  tabPressed: { backgroundColor: L.bg.interactive.secondary.hover },
  tabLabel: { ...textStyles.desktop.bodySmall, fontWeight: '700', color: L.text.secondary },
  tabLabelActive: { color: L.text.inverse },
  chip: { paddingHorizontal: space[16], paddingVertical: space[8], borderRadius: radius.rounded, backgroundColor: L.bg.tertiary },
  chipBrand: { backgroundColor: L.bg.brandSubtle },
  chipError: { backgroundColor: L.bg.errorSubtle },
  chipLabel: { ...textStyles.desktop.bodyLarge, fontWeight: '700', color: L.text.primary },
  chipLabelBrand: { color: L.text.interactive.selected },
  infoBox: { backgroundColor: L.bg.secondary, borderRadius: radius[16], padding: space[20], gap: space[4] },
  infoText: { ...textStyles.desktop.bodySmall, color: L.text.secondary },
  infoTextStrong: { fontWeight: '700', color: L.text.primary },
  digits: { flexDirection: 'row', gap: space[16] },
  digit: {
    width: space[80],
    height: 96,
    borderRadius: radius[16],
    borderWidth: borderWidth[2],
    borderColor: L.border.secondary,
    backgroundColor: L.bg.primary,
    textAlign: 'center',
    ...textStyles.desktop.heading1,
    color: L.text.primary,
  },
  digitFilled: { borderColor: L.border.interactive.primary.default, backgroundColor: L.bg.brandSubtle },
  digitInvalid: { borderColor: L.border.error, backgroundColor: L.bg.errorSubtle },
});
