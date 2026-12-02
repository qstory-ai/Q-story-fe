import { Image, Pressable, StyleSheet, Text, View } from 'react-native';

import { kidAsset, kidColor, useKidScale } from '@/shared/ui';

import type { Activity } from '../model/script';

/**
 * 활동 카드(553×521, radius 48). 고르면 계열색 바탕 · 테두리 6 · 딱딱한 그림자 · 체크 배지가 붙는다.
 * 폭은 줄어들 수 있게 두고 삽화는 493:260 비율로 따라가게 했다.
 */
export function ActivityCard({ activity, selected, onPress, stacked = false, dimmed = false }: { activity: Activity; selected: boolean; onPress: () => void; stacked?: boolean; /** 다른 카드를 골랐을 때 글을 흐리게(2차 시안) */ dimmed?: boolean }) {
  const { k, border } = useKidScale();
  const borderWidth = border(selected ? 6 : 3);
  const dim = dimmed ? { color: DIM_TEXT } : null;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${activity.title}. ${activity.lines.join(' ')}`}
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        {
          maxWidth: k(553),
          minHeight: k(521),
          borderRadius: k(48),
          borderWidth,
          borderColor: selected ? activity.accent : kidColor.neutral200,
          backgroundColor: selected ? activity.cardTint : kidColor.white,
          // 시안 안쪽 여백 30은 테두리 바깥선 기준이다.
          padding: Math.max(0, k(30) - borderWidth),
          gap: k(30),
        },
        stacked && { flexGrow: 0, flexShrink: 0, flexBasis: 'auto', width: '100%', maxWidth: 400, minHeight: 0, padding: 16, gap: 12 },
        selected && ({ boxShadow: `0px ${k(10)}px 0px ${kidColor.hardShadow}` } as never),
        pressed && styles.pressed,
      ]}
    >
      <View style={[styles.illustration, { borderRadius: k(36) }]}>
        <Image source={{ uri: kidAsset(activity.illustration) }} style={styles.fill} resizeMode="cover" />
      </View>
      <View style={[styles.texts, { gap: k(12) }]}>
        <Text
          style={[styles.title, { fontSize: stacked ? 24 : k(46), lineHeight: stacked ? 36 : k(69), letterSpacing: k(-0.92) }, dim]}
        >
          {activity.title}
        </Text>
        <Text style={[styles.description, { fontSize: Math.max(14, k(26)), lineHeight: Math.max(21, k(39)), letterSpacing: k(-0.52) }, dim]}>
          {activity.lines.join('\n')}
        </Text>
      </View>
      {selected ? (
        <Image
          source={{ uri: kidAsset(activity.badge) }}
          // 시안 좌표는 테두리 바깥선 기준이고 absolute는 테두리 안쪽 기준이라 두께만큼 더 뺀다.
          style={{ position: 'absolute', top: k(-30) - borderWidth, right: k(-24) - borderWidth, width: k(84), height: k(84) }}
          resizeMode="contain"
        />
      ) : null}
    </Pressable>
  );
}

/** 고르지 않은 카드 글색(시안 값, 공통 색에 없음) */
const DIM_TEXT = '#b5abbf';

const styles = StyleSheet.create({
  card: { flex: 1, alignItems: 'center' },
  pressed: { opacity: 0.92 },
  illustration: { width: '100%', aspectRatio: 493 / 260, overflow: 'hidden', backgroundColor: kidColor.white },
  fill: { width: '100%', height: '100%' },
  texts: { width: '100%', alignItems: 'center' },
  title: { width: '100%', fontWeight: '800', textAlign: 'center', color: kidColor.neutral900 },
  description: { fontWeight: '700', textAlign: 'center', color: kidColor.neutral700 },
});
