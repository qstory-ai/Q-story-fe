import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { borderWidth, radius, semanticColors, space, textStyles } from '@/shared/ui';

const L = semanticColors.light;

/**
 * 출석 자리 한 칸(시안 컴포넌트 CLS/출석 자리). selected 보호자가 고른 우리 아이, connected 보호자가 연결된 아이,
 * waiting 아직 연결 전, muted 고를 수 없는 자리.
 */
export type SeatTone = 'selected' | 'connected' | 'waiting' | 'muted';

export function Seat({
  number,
  name,
  status,
  tone,
  onPress,
  accessibilityLabel,
}: {
  number: number;
  name: string;
  status: string;
  tone: SeatTone;
  onPress?: () => void;
  accessibilityLabel?: string;
}) {
  const label = accessibilityLabel ?? `${number}번 ${name}, ${status}`;
  const body = (
    <>
      <Text style={[styles.number, tone === 'selected' && styles.onBrand]}>{`${number}번`}</Text>
      <Text style={[styles.name, tone === 'selected' && styles.onBrand, tone === 'connected' && styles.statusConnected]} numberOfLines={1}>
        {name}
      </Text>
      <Text
        style={[
          styles.status,
          tone === 'selected' && styles.onBrand,
          tone === 'connected' && styles.statusConnected,
        ]}
        numberOfLines={1}
      >
        {status}
      </Text>
    </>
  );
  const toneStyle = [
    tone === 'selected' && styles.selected,
    tone === 'connected' && styles.connected,
    tone === 'muted' && styles.muted,
  ];
  if (!onPress) {
    return (
      <View accessible accessibilityLabel={label} style={[styles.seat, toneStyle]}>
        {body}
      </View>
    );
  }
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={label}
      accessibilityState={{ checked: tone === 'selected', disabled: tone === 'muted' }}
      disabled={tone === 'muted'}
      onPress={onPress}
      style={({ pressed }) => [styles.seat, toneStyle, pressed && tone !== 'selected' && styles.pressed]}
    >
      {body}
    </Pressable>
  );
}

/** 출석 자리 격자 - 줄 바꿈으로 화면 너비에 맞춘다. */
export function SeatGrid({ children, accessibilityLabel }: { children: ReactNode; accessibilityLabel: string }) {
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={accessibilityLabel} style={styles.grid}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space[16] },
  seat: {
    width: 144,
    minHeight: 116,
    paddingHorizontal: space[12],
    paddingVertical: space[12],
    borderRadius: radius[24],
    borderWidth: borderWidth[2],
    borderColor: L.border.secondary,
    backgroundColor: L.bg.primary,
    alignItems: 'center',
    justifyContent: 'center',
    gap: space[4],
  },
  selected: { backgroundColor: L.bg.brand, borderColor: L.text.interactive.selected, borderWidth: borderWidth[4] },
  connected: { backgroundColor: L.bg.brandSubtle, borderColor: L.border.interactive.primary.default },
  muted: { backgroundColor: L.bg.secondary, opacity: 0.6 },
  pressed: { backgroundColor: L.bg.interactive.secondary.hover },
  number: { ...textStyles.desktop.bodySmall, fontWeight: '700', color: L.text.tertiary },
  name: { ...textStyles.desktop.heading4, fontWeight: '700', color: L.text.primary },
  status: { ...textStyles.desktop.bodySmall, fontWeight: '600', color: L.text.tertiary },
  statusConnected: { color: L.text.interactive.selected },
  onBrand: { color: L.text.inverse },
});
