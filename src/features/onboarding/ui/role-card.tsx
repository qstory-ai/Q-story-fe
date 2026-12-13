import { Pressable, StyleSheet, Text } from 'react-native';

import { webColors } from '@/shared/ui';

type RoleCardProps = {
  title: string;
  description: string;
  onPress: () => void;
  /** 가로로 나란히 둘 때(넓은 화면 "/") 같은 폭으로 나눠 갖는다. */
  fill?: boolean;
};

/** 역할 카드 한 장 - "/" 비로그인 패널(홈 시안 2181:973). 흰 바탕, 1px 테두리, 28 여백, 제목 24 Bold, 설명 18. */
export function RoleCard({ title, description, onPress, fill = false }: RoleCardProps) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.card, fill && styles.fill, pressed && styles.pressed]}
    >
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.body}>{description}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: webColors.white,
    borderWidth: 1,
    borderColor: webColors.neutral200,
    borderRadius: 32,
    padding: 28,
    gap: 8,
  },
  fill: { flex: 1 },
  pressed: { opacity: 0.9 },
  title: { color: webColors.neutral900, fontSize: 24, lineHeight: 34, fontWeight: '700' },
  body: { color: webColors.neutral700, fontSize: 18, lineHeight: 28, fontWeight: '400' },
});
