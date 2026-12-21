import type { ReactNode } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';

import { primitives } from '../design-tokens';
import { kidAsset, kidColor } from './kid-ui';
import { useKidScale } from './use-kid-scale';

/**
 * 웹사이트 시안(2026-12 개편, 「04 · 독후 활동과 보호자에게 보여주기」)의 작아진 아이 화면 틀.
 * 기존 Kid* 버튼(88·72·Bold 34)은 태블릿 시안 크기라 그대로 두고, 웹 시안 크기는 여기 따로 둔다.
 * 값은 모두 1920×1080 시안 px이고 k()로 화면에 맞춘다.
 */

const MIN_TOUCH = 44;

/** 웹 시안에서 새로 쓰는 색. 공통 kidColor에 없는 것만 둔다. */
export const kidWebColor = {
  neutral50: primitives.neutral[50],
  purple50: primitives.purple[50],
  purple600: primitives.purple[600],
  neutral100: primitives.neutral[100],
  neutral600: primitives.neutral[600],
  /** 책 상세 「읽는 중」 칩(시안 BOOK-03). */
  orange600: primitives.orange[600],
  /** 보호자 코드·비밀번호가 틀렸을 때 글도 이 색이다(시안 TR-05 보호자 코드 오류). */
  pink600: primitives.pink[600],
} as const;
const pressedStyle = { opacity: 0.9, transform: [{ scale: 0.97 }] };

/** 상단 바 동그란 버튼(79.2, 흰 테두리 1.2, 아이콘 39.6). */
export function KidWebIconButton({ icon, label, onPress }: { icon: 'home' | 'pause'; label: string; onPress: () => void }) {
  const { k } = useKidScale();
  const box = Math.max(MIN_TOUCH, k(79.2));
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [
        styles.center,
        { width: box, height: box, borderRadius: box / 2, borderWidth: Math.max(1, k(1.2)), borderColor: primitives.neutral[50], backgroundColor: kidColor.purple500 },
        pressed && pressedStyle,
      ]}
    >
      <Image source={{ uri: kidAsset(`${icon}.svg`) }} style={{ width: box / 2, height: box / 2 }} resizeMode="contain" />
    </Pressable>
  );
}

/** 상단 바. 화면 x68, y84에 홈(왼쪽)과 일시정지(오른쪽)를 둔다. center는 가운데 제목 자리다. */
export function KidWebTopBar({ left, right, center }: { left?: ReactNode; right?: ReactNode; center?: ReactNode }) {
  const { k } = useKidScale();
  const slot = Math.max(MIN_TOUCH, k(79.2));
  return (
    <View pointerEvents="box-none" style={[styles.topBar, { top: k(84), left: k(68), right: k(67), minHeight: slot, gap: k(16) }]}>
      <View style={{ width: slot, height: slot }}>{left}</View>
      <View pointerEvents="box-none" style={styles.topCenter}>{center}</View>
      <View style={{ width: slot, height: slot }}>{right}</View>
    </View>
  );
}

const PILL_SIZE = { l: { height: 72, x: 40, y: 20 }, s: { height: 57.6, x: 28, y: 16 }, xs: { height: 43.2, x: 20, y: 8 } } as const;

export type KidPillTone = 'orange' | 'purple' | 'white';

const PILL: Record<KidPillTone, { bg: string; border: string; text: string }> = {
  orange: { bg: kidColor.orange500, border: kidColor.orange500, text: primitives.neutral[50] },
  purple: { bg: kidColor.purple500, border: kidColor.purple500, text: primitives.neutral[50] },
  white: { bg: primitives.neutral[50], border: kidColor.neutral200, text: kidColor.neutral900 },
};

/**
 * 알약 버튼. 큰 것(l)은 높이 72 · 글자 22/32 · 여백 40×20, 작은 것(s)은 57.6 · 여백 28×16,
 * 가장 작은 것(xs, 보호자 화면의 돌아가기)은 43.2 · 여백 20×8 · 글자 20/30.
 * arrow를 켜면 글자 오른쪽에 21.6×18.3 화살표가 붙는다.
 */
export function KidPillButton({
  label,
  onPress,
  tone = 'purple',
  size = 'l',
  arrow = false,
  disabled = false,
  textSize,
}: {
  label: string;
  onPress: () => void;
  tone?: KidPillTone;
  size?: 'l' | 's' | 'xs';
  arrow?: boolean;
  disabled?: boolean;
  /** 작은 버튼 글자 크기(시안마다 20 또는 22). */
  textSize?: number;
}) {
  const { k } = useKidScale();
  const color = PILL[tone];
  const large = size === 'l';
  const box = PILL_SIZE[size];
  const font = textSize ?? (large ? 22 : 20);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.pill,
        {
          minHeight: Math.max(MIN_TOUCH, k(box.height)),
          paddingHorizontal: k(box.x),
          paddingVertical: k(box.y),
          gap: k(8),
          borderWidth: 1,
          borderColor: color.border,
          backgroundColor: color.bg,
        },
        disabled && styles.disabled,
        pressed && pressedStyle,
      ]}
    >
      <Text style={[styles.pillText, { color: color.text, fontSize: Math.max(14, k(font)), lineHeight: Math.max(20, k(font + 10)) }]}>{label}</Text>
      {arrow ? (
        <Image
          source={{ uri: kidAsset('web-arrow.svg') }}
          style={{ width: Math.max(12, k(21.6)), height: Math.max(10, k(18.28)) }}
          resizeMode="contain"
        />
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  topBar: { position: 'absolute', flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', zIndex: 10 },
  topCenter: { flex: 1, minWidth: 0, alignItems: 'center' },
  pill: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', borderRadius: 999, overflow: 'hidden' },
  pillText: { fontWeight: '700', textAlign: 'center' },
  disabled: { opacity: 0.5 },
});
