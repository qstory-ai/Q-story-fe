import { useEffect } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useNavigate } from 'react-router-dom';

import { WebPillButton, WebTopBar, enterFadeUp, useWebScale, webColors } from '@/shared/ui';
import { homePathFor, useAuth } from '@/entities/auth';
import { loadTrials } from '@/entities/trial-session';

/**
 * PSU-08 가입 완료(2795:1191). 보호자 온보딩(PSU-07)에서 아이를 등록하거나 나중으로 미루면 여기로 온다.
 * "홈으로 가기"를 누르면 보호자 홈으로 간다. 체험 기록이 있으면 홈에 도착해서 옮겨진다
 * (sync-demo-completion은 /onboarding 아래에서는 기다리기 때문).
 */
export function OnboardingParentDonePage() {
  const navigate = useNavigate();
  const { state } = useAuth();
  const { s, text, phone } = useWebScale();

  useEffect(() => {
    if (state.status === 'anonymous') navigate('/', { replace: true });
  }, [state.status, navigate]);

  if (state.status !== 'authenticated') return null;
  const home = homePathFor(state.user);
  // 체험 기록은 홈에 도착하면 옮겨지고, 홈 맨 위 카드에서 리포트를 열 수 있다.
  const subtitle = loadTrials().length ? '홈에서 아이의 첫 독서 리포트를 바로 볼 수 있어요.' : '이제 아이와 함께 이야기를 시작해 보세요.';

  return (
    <View style={styles.page}>
      <WebTopBar onLogo={() => navigate(home)} />
      <ScrollView style={styles.scroll} contentContainerStyle={[styles.content, { paddingHorizontal: phone ? 16 : 32, paddingVertical: Math.round(72 * s) }]}>
        <View style={[styles.column, enterFadeUp, { gap: Math.round(48 * s) }]}>
          <View style={[styles.heading, { gap: Math.round(16 * s) }]}>
            <Text style={[text.h1, styles.title]} accessibilityRole="header">가입이 완료되었어요</Text>
            <Text style={[text.title, styles.subtitle]}>{subtitle}</Text>
          </View>
          <WebPillButton size="cta" label="홈으로 가기" onPress={() => navigate(home, { replace: true })} style={styles.cta} />
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, minHeight: '100%', backgroundColor: webColors.purple100 },
  scroll: { flex: 1 },
  content: { flexGrow: 1, alignItems: 'center', justifyContent: 'center' },
  column: { width: '100%', alignItems: 'center' },
  heading: { alignItems: 'center' },
  title: { color: webColors.neutral900, textAlign: 'center' },
  subtitle: { color: webColors.neutral700, textAlign: 'center' },
  cta: { minHeight: 72 },
});
