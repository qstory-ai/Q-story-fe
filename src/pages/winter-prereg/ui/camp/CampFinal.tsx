import { Image, Pressable, StyleSheet, Text, View } from 'react-native';

import { CAMP, CAMP_FONT, campImg, ct, pick, webOnly } from './camp-kit';

/**
 * 마지막 신청 안내(Figma 7 · 마지막 신청 안내 3371:12561).
 * 하늘색 바탕 양쪽에 큰 원 두 개, 가운데 제목과 주황 버튼, 무료 체험 링크.
 */
export function CampFinal({
  phone,
  sale,
  applied,
  onApply,
  onTrial,
}: {
  phone: boolean;
  sale: boolean;
  applied: boolean;
  onApply: () => void;
  onTrial: () => void;
}) {
  const label = sale ? '1월 11일까지 구매하기' : applied ? '내 사전 신청 보기' : '최저가로 사전 신청하기';
  const note = sale ? '사전 신청한 이메일로 로그인하면 할인가로 구매할 수 있어요' : '1월 3일까지 사전 신청하면 최대 10,000원 할인받아요';
  const titleSize = pick(phone, 60, 28);

  return (
    <View style={[styles.section, phone && styles.sectionPhone]}>
      <Image source={{ uri: campImg('final-circle-left.svg') }} style={[styles.circle, phone ? styles.leftPhone : styles.left]} accessibilityElementsHidden importantForAccessibility="no" />
      <Image source={{ uri: campImg('final-circle-right.svg') }} style={[styles.circle, phone ? styles.rightPhone : styles.right]} accessibilityElementsHidden importantForAccessibility="no" />

      <Text accessibilityRole="header" aria-level={2} dataSet={CAMP_FONT.title} style={[styles.title, { fontSize: titleSize, lineHeight: Math.round(titleSize * 1.3) }]}>
        <Text style={styles.pink}>의미 있는</Text>
        {' 겨울방학,\n그림책 모험대와 시작해 보세요'}
      </Text>
      <Text style={[pick(phone, ct(24, 32, '700'), ct(15, 22, '700')), styles.ink, styles.center]}>{note}</Text>

      <Pressable
        accessibilityRole="button"
        onPress={onApply}
        style={({ pressed }) => [
          styles.button,
          phone && styles.buttonPhone,
          webOnly({ backgroundImage: 'linear-gradient(180deg, #ffa23f, #ff7a1a)', filter: `drop-shadow(0px 6px 0px ${CAMP.orangeShadow})` }),
          pressed && styles.pressed,
        ]}
      >
        <Text style={[pick(phone, ct(26, 32, '800'), ct(18, 24, '800')), styles.white]}>{label}</Text>
        <Image source={{ uri: campImg('final-arrow-white.svg') }} style={styles.arrow} accessibilityElementsHidden importantForAccessibility="no" />
      </Pressable>

      <Pressable accessibilityRole="link" onPress={onTrial} style={({ pressed }) => [styles.link, pressed && styles.pressed]}>
        <Text style={[pick(phone, ct(20, 30, '700'), ct(15, 22, '700')), styles.ink]}>먼저 무료 그림책을 체험해 볼게요</Text>
        <Image source={{ uri: campImg('final-arrow-ink.svg') }} style={styles.arrowSmall} accessibilityElementsHidden importantForAccessibility="no" />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { width: '100%', overflow: 'hidden', alignItems: 'center', gap: 34, paddingTop: 110, paddingBottom: 120, paddingHorizontal: 24, backgroundColor: '#dcebff' },
  sectionPhone: { gap: 18, paddingTop: 56, paddingBottom: 64, paddingHorizontal: 20 },
  // 1920 폭 시안 기준 왼쪽 원은 -120, 오른쪽 원은 1180(오른쪽 끝에서 -160)에 둔다.
  circle: { position: 'absolute', width: 900, height: 900 },
  left: { left: -120, top: -60 },
  right: { right: -160, top: -120 },
  leftPhone: { width: 360, height: 360, left: -180, top: -40 },
  rightPhone: { width: 360, height: 360, right: -200, top: -60 },
  title: { fontWeight: '800', color: CAMP.brand, textAlign: 'center' },
  pink: { color: '#c445e8' },
  ink: { color: CAMP.ink },
  white: { color: CAMP.white },
  center: { textAlign: 'center' },
  button: { width: 560, maxWidth: '100%', height: 84, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12, borderRadius: 999, backgroundColor: '#ff7a1a' },
  buttonPhone: { width: '100%', height: 58 },
  arrow: { width: 24, height: 24 },
  link: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  arrowSmall: { width: 22, height: 22 },
  pressed: { opacity: 0.85 },
});
