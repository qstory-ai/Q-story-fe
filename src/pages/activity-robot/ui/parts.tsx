import type { ReactNode } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';

import { KidIcon, kidColor, minTouchTarget, useKidScale } from '@/shared/ui';

import { kidType, robotAsset, robotIcon } from './tokens';

/** 화면을 덮는 배경 그림. blur는 방 배경처럼 시안에서 살짝 흐리게 쓴 경우에만 준다. */
export function CoverBackground({ image, blur }: { image: string; blur?: number }) {
  const { k } = useKidScale();
  return (
    <Image
      source={{ uri: robotAsset(image) }}
      style={[StyleSheet.absoluteFill, blur ? ({ filter: `blur(${k(blur)}px)` } as never) : null]}
      resizeMode="cover"
    />
  );
}

/** 화면 한가운데에 놓고 넘치는 부분은 잘라 쓰는 큰 무늬 배경(물결, 햇살). */
export function CenteredPattern({ image, size, children }: { image: string; size: number; children?: ReactNode }) {
  const { k } = useKidScale();
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.center]}>
      <Image source={{ uri: robotAsset(image) }} style={{ position: 'absolute', width: k(size), height: k(size) }} />
      {children}
    </View>
  );
}

/** 둥근 꼬리표(로봇 연구소, 설계 중, 설계도, 설계 완료, 도와줘!) */
export function LabTag({
  label,
  size = 26,
  color = kidColor.purple500,
  borderColor,
  paddingLeft = 24,
  paddingRight = 24,
  dot = false,
}: {
  label: string;
  size?: number;
  color?: string;
  borderColor?: string;
  paddingLeft?: number;
  paddingRight?: number;
  dot?: boolean;
}) {
  const { k, border } = useKidScale();
  return (
    <View
      style={[
        styles.row,
        {
          gap: k(8),
          borderRadius: k(36),
          backgroundColor: color,
          paddingLeft: k(paddingLeft),
          paddingRight: k(paddingRight),
          paddingVertical: k(8),
        },
        borderColor ? { borderWidth: border(3), borderColor } : null,
      ]}
    >
      {dot ? <View style={{ width: k(16), height: k(16), borderRadius: k(8), backgroundColor: kidColor.white }} /> : null}
      <Text numberOfLines={1} style={[styles.tagText, kidType(k, size)]}>
        {label}
      </Text>
    </View>
  );
}

const PILL_TONE = {
  purple: { bg: kidColor.purple100, border: kidColor.purple500, iconBg: kidColor.purple500 },
  orange: { bg: kidColor.orange100, border: kidColor.orange500, iconBg: kidColor.orange500 },
  white: { bg: kidColor.white, border: kidColor.purple200, iconBg: kidColor.orange500 },
} as const;

/**
 * 색 동그라미 아이콘이 앞에 붙은 알약 버튼(높이 72).
 * 공통 KidChoiceButton은 바탕까지 그려진 48 아이콘만 받아서 따로 둔다.
 */
export function PillButton({
  label,
  icon,
  iconSize = 26.67,
  tone,
  minWidth,
  onPress,
  children,
}: {
  label: string;
  icon: string;
  iconSize?: number;
  tone: keyof typeof PILL_TONE;
  minWidth?: number;
  onPress: () => void;
  children?: ReactNode;
}) {
  const { k, border } = useKidScale();
  const colors = PILL_TONE[tone];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        {
          minHeight: Math.max(minTouchTarget, k(72)),
          maxWidth: '100%',
          flexShrink: 1,
          paddingVertical: 6,
          minWidth: minWidth ? k(minWidth) : undefined,
          gap: k(14),
          paddingLeft: k(12),
          paddingRight: k(32),
          borderRadius: k(36),
          borderWidth: border(3),
          borderColor: colors.border,
          backgroundColor: colors.bg,
        },
        pressed && styles.pressed,
      ]}
    >
      <View style={[styles.center, { width: k(48), height: k(48), borderRadius: k(24), backgroundColor: colors.iconBg }]}>
        <KidIcon name={robotIcon(icon)} size={k(iconSize)} />
      </View>
      <Text style={[styles.pillText, kidType(k, 36)]}>
        {label}
      </Text>
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.9, transform: [{ scale: 0.97 }] },
  tagText: { fontWeight: '800', color: kidColor.white },
  pillText: { flexShrink: 1, textAlign: 'center', fontWeight: '700', color: kidColor.neutral900 },
});
