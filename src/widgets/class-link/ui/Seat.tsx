import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { borderWidth, semanticColors, space, webColors as W } from '@/shared/ui';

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
  const label = accessibilityLabel ?? (status ? `${number}번 ${name}, ${status}` : `${number}번 ${name}`);
  const body = (
    <>
      <Text style={[styles.number, tone === 'selected' && styles.onBrand, tone === 'connected' && styles.statusConnected]}>{`${number}번`}</Text>
      <Text style={[styles.name, tone === 'selected' && styles.onBrand, tone === 'connected' && styles.statusConnected]} numberOfLines={1}>
        {name}
      </Text>
      {status ? (
        <Text
          style={[styles.status, tone === 'selected' && styles.onBrand, tone === 'connected' && styles.statusConnected]}
          numberOfLines={1}
        >
          {status}
        </Text>
      ) : null}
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

// 시안 CLS/출석 자리를 화면에서 1.2배로 쓴 크기: 144×115.2, 모서리 28.8, 글자 20.4 · 24 · 20.4.
const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space[20] },
  seat: {
    width: 144,
    minHeight: 115.2,
    paddingHorizontal: space[8],
    // 고른 자리(테두리 4, 세 줄)도 시안처럼 115.2 높이에 들어가도록 위아래 여백은 두지 않는다.
    paddingVertical: 0,
    borderRadius: 28.8,
    borderWidth: borderWidth[1],
    borderColor: W.neutral200,
    backgroundColor: W.white,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4.8,
  },
  selected: { backgroundColor: W.purple500, borderColor: W.purple600, borderWidth: borderWidth[4] },
  connected: { backgroundColor: W.purple50, borderColor: W.purple500 },
  muted: { backgroundColor: L.bg.secondary, opacity: 0.6 },
  pressed: { backgroundColor: L.bg.interactive.secondary.hover },
  number: { fontSize: 20.4, lineHeight: 31.2, fontWeight: '700', color: W.neutral500 },
  name: { fontSize: 24, lineHeight: 36, fontWeight: '700', color: W.neutral900 },
  status: { fontSize: 20.4, lineHeight: 31.2, fontWeight: '400', color: W.neutral500 },
  statusConnected: { color: W.purple600 },
  onBrand: { color: W.neutral50 },
});
