import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useNavigate } from 'react-router-dom';

import { WebTopBar, useWebScale, webColors } from '@/shared/ui';

/**
 * TR-S01 틀 - 옅은 보라 바탕, 상단 바, 가운데 본문 기둥(눈썹 글·H2·설명).
 * 시안 본문 폭은 912다.
 */
export function TrialPageFrame({ eyebrow, title, lead, width, children }: {
  eyebrow: string;
  title: string;
  lead: string;
  width: number;
  children: ReactNode;
}) {
  const navigate = useNavigate();
  const { s, text, phone } = useWebScale();
  return (
    <View style={styles.page}>
      {/* 시안 TR-S01 위쪽 "둘러보기 →". 프로토타입 연결이 없어 서재로 보낸다. */}
      <WebTopBar onLogo={() => navigate('/parent')} onBrowse={() => navigate('/library')} />
      <ScrollView style={styles.scroll} contentContainerStyle={[styles.content, { paddingTop: Math.round(84 * s), paddingHorizontal: phone ? 16 : 32 }]}>
        <View style={[styles.column, { maxWidth: width, gap: 28 }]}>
          <View style={styles.intro}>
            <Text style={[text.bodySBold, styles.eyebrow]}>{eyebrow}</Text>
            <Text style={[text.h2, styles.title]} accessibilityRole="header">{title}</Text>
            <Text style={[text.bodyL, styles.lead]}>{lead}</Text>
          </View>
          {children}
        </View>
      </ScrollView>
    </View>
  );
}

export const trialPageStyles = StyleSheet.create({
  buttons: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 16 },
  name: { color: webColors.neutral900 },
  sub: { color: webColors.neutral700 },
  error: { color: webColors.error },
});

const styles = StyleSheet.create({
  page: { flex: 1, minHeight: '100%', backgroundColor: webColors.purple100 },
  scroll: { flex: 1 },
  content: { flexGrow: 1, alignItems: 'center', paddingBottom: 40 },
  column: { width: '100%' },
  intro: { gap: 16 },
  eyebrow: { color: webColors.purple600 },
  title: { color: webColors.neutral900 },
  lead: { color: webColors.neutral700 },
});
