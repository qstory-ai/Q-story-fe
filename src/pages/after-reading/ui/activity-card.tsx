import { Image, Pressable, StyleSheet, Text, View } from 'react-native';

import { kidAsset, kidColor, kidWebColor, useKidScale } from '@/shared/ui';

import type { Activity } from '../model/script';

/**
 * 활동 카드(웹 시안 TR-02 · 497.7×468.9, radius 40, 안쪽 여백 28). 고르면 계열색 바탕 · 테두리 2 · 딱딱한 그림자 9 ·
 * 체크 배지 75.6이 붙는다. 고르지 않은 카드는 Neutral/50 바탕에 글을 Neutral/400으로 흐리게 쓴다.
 * 폭은 줄어들 수 있게 두고 삽화는 443.7:234 비율로 따라가게 했다.
 */
export function ActivityCard({ activity, selected, onPress, stacked = false, dimmed = false, done = false }: { activity: Activity; selected: boolean; onPress: () => void; stacked?: boolean; /** 다른 카드를 골랐을 때 글을 흐리게(2차 시안) */ dimmed?: boolean; /** 이미 끝낸 활동(QA 12-22). 그림 위에 「완료했어요」 표시를 붙인다. 다시 고를 수는 있다. */ done?: boolean }) {
  const { k, border } = useKidScale();
  const borderWidth = border(2);
  const dim = dimmed ? { color: kidColor.neutral400 } : null;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${activity.title}. ${done ? `${DONE_LABEL}. ` : ''}${activity.lines.join(' ')}`}
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        {
          maxWidth: k(497.7),
          minHeight: k(468.9),
          borderRadius: k(40),
          borderWidth,
          borderColor: selected ? activity.accent : kidColor.neutral200,
          backgroundColor: selected ? activity.cardTint : kidWebColor.neutral50,
          // 시안 안쪽 여백 28은 테두리 바깥선 기준이다.
          padding: Math.max(0, k(28) - borderWidth),
          gap: k(20),
        },
        stacked && { flexGrow: 0, flexShrink: 0, flexBasis: 'auto', width: '100%', maxWidth: 400, minHeight: 0, padding: 16, gap: 12 },
        selected && ({ boxShadow: `0px ${k(9)}px 0px ${kidColor.hardShadow}` } as never),
        pressed && styles.pressed,
      ]}
    >
      <View style={[styles.illustration, { borderRadius: k(32) }]}>
        <Image source={{ uri: kidAsset(activity.illustration) }} style={styles.fill} resizeMode="cover" />
        {done ? (
          <View
            style={[
              styles.doneChip,
              { backgroundColor: activity.accent, top: stacked ? 8 : k(16), left: stacked ? 8 : k(16), paddingHorizontal: stacked ? 10 : Math.max(10, k(18)), paddingVertical: stacked ? 4 : Math.max(4, k(8)), borderRadius: 999 },
            ]}
          >
            <Text style={[styles.doneText, { fontSize: stacked ? 14 : Math.max(13, k(22)), lineHeight: stacked ? 20 : Math.max(18, k(30)) }]}>✓ {DONE_LABEL}</Text>
          </View>
        ) : null}
      </View>
      <View style={[styles.texts, { gap: k(8) }]}>
        <Text
          style={[styles.title, { fontSize: stacked ? 24 : k(44), lineHeight: stacked ? 32 : k(56) }, dim]}
        >
          {activity.title}
        </Text>
        <Text style={[styles.description, { fontSize: Math.max(14, k(24)), lineHeight: Math.max(20, k(34)) }, dim]}>
          {activity.lines.join('\n')}
        </Text>
      </View>
      {selected ? (
        <Image
          source={{ uri: kidAsset(activity.badge) }}
          // 시안 좌표는 테두리 바깥선 기준이고 absolute는 테두리 안쪽 기준이라 두께만큼 더 뺀다.
          style={{ position: 'absolute', top: k(-23.6) - borderWidth, right: k(-19.6) - borderWidth, width: k(75.6), height: k(75.6) }}
          resizeMode="contain"
        />
      ) : null}
    </Pressable>
  );
}

const DONE_LABEL = '완료했어요';

const styles = StyleSheet.create({
  doneChip: { position: 'absolute' },
  doneText: { fontWeight: '700', color: kidColor.white },
  card: { flex: 1, alignItems: 'center' },
  pressed: { opacity: 0.92 },
  illustration: { width: '100%', aspectRatio: 443.7 / 234, overflow: 'hidden', backgroundColor: kidWebColor.neutral50 },
  fill: { width: '100%', height: '100%' },
  texts: { width: '100%', alignItems: 'center' },
  title: { width: '100%', fontWeight: '700', textAlign: 'center', color: kidColor.neutral900 },
  description: { fontWeight: '700', textAlign: 'center', color: kidColor.neutral700 },
});
