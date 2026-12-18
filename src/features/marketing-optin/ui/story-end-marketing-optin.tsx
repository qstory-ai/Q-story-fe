import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { ActionButton, semanticColors } from '@/shared/ui';

import { enableMarketingFromStoryEnd, fetchMarketingEnabled } from '../api/marketing-optin-api';
import { canAskMarketingOptIn, isOptInDismissed, markOptInDismissed } from '../model/optin-dismissed';

const L = semanticColors.light;

type Phase = 'hidden' | 'ask' | 'saving' | 'done' | 'error';

/**
 * 동화를 다 읽은 뒤 리포트 아래에서 한 번 묻는 "새 동화 소식 받기"(12-19). 가입 때 선택 동의를 건너뛴 고객에게
 * 좋은 순간에 다시 묻는다. 누르면 알림 설정의 마케팅 수신을 켜고 서버가 동의 이력을 남긴다(STORY_END).
 * 이미 켜져 있거나, 이 계정이 "괜찮아요"를 눌렀거나, 설정을 못 불러오면 보이지 않는다.
 */
export function StoryEndMarketingOptIn({ token, userId, role }: { token: string; userId: string; role: string }) {
  const [phase, setPhase] = useState<Phase>('hidden');

  useEffect(() => {
    if (!canAskMarketingOptIn(role) || isOptInDismissed(userId)) return;
    let cancelled = false;
    fetchMarketingEnabled(token)
      .then((enabled) => {
        if (!cancelled && !enabled) setPhase('ask');
      })
      .catch(() => {
        // 설정을 못 불러오면 묻지 않는다. 리포트는 그대로 보인다.
      });
    return () => {
      cancelled = true;
    };
  }, [token, userId, role]);

  if (phase === 'hidden') return null;

  async function accept() {
    setPhase('saving');
    try {
      const enabled = await enableMarketingFromStoryEnd(token);
      setPhase(enabled ? 'done' : 'error');
    } catch {
      setPhase('error');
    }
  }

  function decline() {
    markOptInDismissed(userId);
    setPhase('hidden');
  }

  if (phase === 'done') {
    return (
      <View style={styles.card} accessibilityLiveRegion="polite">
        <Text style={styles.title}>신청했어요</Text>
        <Text style={styles.body}>새 동화가 나오면 메일로 알려 드릴게요. 마이페이지 알림 설정에서 언제든 끌 수 있어요.</Text>
      </View>
    );
  }

  return (
    <View style={styles.card}>
      <Text style={styles.title} accessibilityRole="header">새 동화가 나오면 메일로 알려 드릴까요?</Text>
      <Text style={styles.body}>
        새 동화와 이벤트 소식을 이메일로 보내 드려요. 광고성 정보이고, 마이페이지 알림 설정에서 언제든 끌 수 있어요.
      </Text>
      {phase === 'error' ? (
        <Text style={styles.error} accessibilityLiveRegion="polite">신청하지 못했어요. 잠시 뒤에 다시 눌러 주세요.</Text>
      ) : null}
      <View style={styles.actions}>
        <View style={styles.primary}>
          <ActionButton label="알려 주세요" onPress={() => void accept()} loading={phase === 'saving'} />
        </View>
        <Pressable accessibilityRole="button" onPress={decline} disabled={phase === 'saving'} hitSlop={8} style={styles.decline}>
          <Text style={styles.declineText}>괜찮아요</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: 12, padding: 28, borderRadius: 28, borderWidth: 1, borderColor: L.border.secondary, backgroundColor: L.bg.brandSubtle },
  title: { fontSize: 22, lineHeight: 32, fontWeight: '700', color: L.text.primary },
  body: { fontSize: 16, lineHeight: 24, color: L.text.secondary },
  error: { fontSize: 16, lineHeight: 24, color: L.text.error },
  actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 16, paddingTop: 4 },
  primary: { minWidth: 180 },
  decline: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 8 },
  declineText: { fontSize: 16, lineHeight: 24, fontWeight: '500', color: L.text.secondary, textDecorationLine: 'underline' },
});
