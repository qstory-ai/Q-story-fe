import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ActionButton, storybookTheme } from '@/shared/ui';

/** 읽기 직후와 독후활동에서 돌아온 리포트가 공유하는 하단 안내. */
export function ReportFeedbackActions({ onReview, onFinish, onSignup, onLogin }: {
  onReview: () => void;
  onFinish: () => void;
  onSignup?: () => void;
  onLogin?: () => void;
}) {
  return <View style={styles.body}>
    <View style={styles.review}>
      <Text accessibilityRole="header" style={styles.title}>오늘의 체험은 어떠셨나요?</Text>
      <Text style={styles.description}>아이가 즐거워한 순간도, 도움이 필요했던 순간도 들려주세요. 다음 독서 경험을 다듬는 데 큰 도움이 됩니다.</Text>
      <ActionButton variant="primary" label="짧은 후기 남기기 →" onPress={onReview} />
    </View>
    {onSignup ? <View style={styles.signup}>
      <Text style={styles.subtitle}>오늘의 생각을 다음에도 꺼내 보세요.</Text>
      <Text style={styles.description}>가입하고 이번 체험 기록을 아이의 서재에 모아보세요.</Text>
      <ActionButton variant="secondaryFull" label="가입하고 기록 저장하기" onPress={onSignup} />
      {onLogin ? <Pressable accessibilityRole="button" onPress={onLogin} style={styles.link}>
        <Text style={styles.linkText}>이미 계정이 있나요? 로그인</Text>
      </Pressable> : null}
    </View> : null}
    <Pressable accessibilityRole="button" onPress={onFinish} style={styles.link}>
      <Text style={styles.linkText}>후기는 다음에 · 체험 마치기</Text>
    </Pressable>
  </View>;
}

const c = storybookTheme.color;
const styles = StyleSheet.create({
  body: { gap: 16 },
  review: { padding: 24, gap: 16, borderRadius: storybookTheme.radius.card, backgroundColor: c.accentSoft, borderWidth: 1, borderColor: c.lightCardBorder },
  title: { fontSize: storybookTheme.type.xl, fontWeight: storybookTheme.type.weight.bold, color: c.onLightHeading, lineHeight: 32 },
  description: { fontSize: storybookTheme.type.sm, color: c.onLightBody, lineHeight: 22 },
  signup: { gap: 10, padding: 20, borderRadius: storybookTheme.radius.card, borderWidth: 1, borderColor: c.lightCardBorder, backgroundColor: c.surfaceWhite },
  subtitle: { fontSize: storybookTheme.type.md, fontWeight: storybookTheme.type.weight.bold, color: c.onLightHeading, lineHeight: 24 },
  link: { minHeight: 44, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 12 },
  linkText: { fontSize: storybookTheme.type.sm, color: c.onLightMuted, textAlign: 'center', textDecorationLine: 'underline' },
});
