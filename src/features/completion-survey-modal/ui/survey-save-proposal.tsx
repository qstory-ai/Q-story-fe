import { Image, Pressable, ScrollView, StyleSheet, Text, View, type ViewStyle } from 'react-native';

import { WebPillButton, WebTopBar, useWebScale, webColors } from '@/shared/ui';

const CHECKS = ['오늘의 독서 리포트 저장', '아이의 활동 결과물 보관', '독서 기록 모아보기'];

/**
 * 시안 FB-05(2102:3090) - 로그인하지 않은 체험에서 후기를 보낸 뒤 "오늘의 독서를 아이의 기록으로 만나보세요".
 * 가입하면 지금 체험 기록이 계정으로 옮겨진다(가입 뒤 sync-demo-completion이 claim).
 * 오른쪽은 시안의 보호자 리포트 화면 캡처(report-preview.png)를 흰 카드에 얹는다.
 */
export function SurveySaveProposal({
  onSignup,
  onLogin,
  onBrowse,
  onFinish,
}: {
  onSignup: () => void;
  onLogin: () => void;
  onBrowse: () => void;
  onFinish: () => void;
}) {
  const { s, text, width, phone } = useWebScale();
  const wide = width >= 1200;
  const k = Math.max(s, 0.8);
  // 오른쪽 카드는 시안 크기(742x453)를 그대로 쓰고 통째로 줄인다.
  const previewScale = wide ? s : Math.min(1, (width - 32) / CARD_W);
  const ctaPad = { minHeight: Math.round(82 * k) };

  return (
    <View style={styles.page}>
      <WebTopBar onBrowse={onBrowse} tone="brand" />
      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
        <View style={[styles.row, !wide && styles.rowStack, { paddingHorizontal: phone ? 16 : Math.round(120 * s), paddingVertical: Math.round(96 * s), gap: Math.round(34 * s) }]}>
          <View style={[styles.left, { gap: Math.round(32 * k) }]}>
            <View style={[styles.badge, { paddingLeft: Math.round(16 * k), paddingRight: Math.round(20 * k), paddingVertical: Math.round(8 * k) }]}>
              <Text style={[text.bodySBold, styles.white]}>후기를 보내주셔서 감사합니다</Text>
            </View>
            <View style={{ gap: Math.round(20 * k) }}>
              <Text style={[text.h1, styles.white]} accessibilityRole="header">
                오늘의 독서를<Text style={styles.highlight}> 아이의 기록으로</Text>
                {'\n'}만나보세요
              </Text>
              <Text style={[text.bodyL, styles.lead]}>
                오늘 아이가 남긴 질문과 활동 결과물을 저장하고,{'\n'}다음 이야기에서도 기록을 이어갈 수 있어요.
              </Text>
            </View>
            <View style={{ gap: Math.round(16 * k) }}>
              {CHECKS.map((label) => (
                <View key={label} style={[styles.check, { gap: Math.round(16 * k) }]}>
                  <View style={[styles.checkCircle, { width: Math.round(33.6 * k), height: Math.round(33.6 * k) }]}>
                    <Image source={{ uri: '/guardian/check.svg' }} style={{ width: Math.round(14.59 * k), height: Math.round(10.4 * k) }} resizeMode="contain" />
                  </View>
                  <Text style={[text.title, styles.white]}>{label}</Text>
                </View>
              ))}
            </View>
            <View style={[styles.actions, { paddingTop: Math.round(8 * k) }, phone && styles.actionsStack]}>
              <WebPillButton variant="white" size="cta" label="무료로 가입하고 기록 저장하기 →" onPress={onSignup} accessibilityLabel="무료로 가입하고 기록 저장하기"
                style={[ctaPad, styles.ctaShadow, { paddingHorizontal: Math.round(40 * k) }]} />
              <WebPillButton variant="outlineOnBrand" size="cta" label="오늘은 마칠게요" onPress={onFinish}
                style={[ctaPad, { paddingHorizontal: Math.round(32 * k) }]} />
            </View>
            <View style={styles.loginRow}>
              <Text style={[text.bodySBold, styles.loginHint]}>이미 계정이 있으신가요?  </Text>
              <Pressable accessibilityRole="link" onPress={onLogin} hitSlop={8}>
                <Text style={[text.bodySBold, styles.white]}>로그인</Text>
              </Pressable>
            </View>
          </View>

          <View style={{ width: CARD_W * previewScale, height: CARD_H * previewScale }}>
            <View style={[styles.previewCanvas, { transform: [{ scale: previewScale }] } as ViewStyle]}>
              <View style={styles.reportCard}>
                <View style={styles.reportShot}>
                  <Image source={{ uri: '/guardian/report-preview.png' }} style={styles.reportImage} accessibilityLabel="저장될 독서 리포트 화면 예시" />
                </View>
              </View>
            </View>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const CARD_W = 742.484;
const CARD_H = 453;

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: webColors.purple500 },
  scroll: { flex: 1 },
  scrollContent: { flexGrow: 1, overflow: 'hidden', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', width: '100%' },
  rowStack: { flexDirection: 'column' },
  left: { maxWidth: 720, flexShrink: 1 },
  badge: { alignSelf: 'flex-start', borderRadius: 9999, backgroundColor: webColors.purple600 },
  white: { color: webColors.white },
  highlight: { color: webColors.yellow300 },
  lead: { color: webColors.purple100 },
  check: { flexDirection: 'row', alignItems: 'center' },
  checkCircle: { borderRadius: 9999, backgroundColor: webColors.white, alignItems: 'center', justifyContent: 'center' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 16 },
  actionsStack: { flexDirection: 'column', alignItems: 'stretch' },
  loginRow: { flexDirection: 'row', alignItems: 'center' },
  loginHint: { color: webColors.purple100 },
  ctaShadow: { boxShadow: '0 12px 28.8px rgba(46,20,115,0.25)' } as ViewStyle,
  previewCanvas: { width: CARD_W, height: CARD_H, transformOrigin: 'top left' } as ViewStyle,
  reportCard: {
    width: CARD_W,
    height: CARD_H,
    borderRadius: 38.759,
    backgroundColor: webColors.white,
    boxShadow: '0 23.256px 58.139px rgba(46,20,115,0.2)',
  } as ViewStyle,
  // 시안 image 25: 카드 안 (29.07, 33.92)에 684x385 칸. 원본 그림은 가로로 112.76% 넓혀 양옆을 잘라 쓴다.
  reportShot: { position: 'absolute', left: 29.07, top: 33.92, width: 684.345, height: 385.171, overflow: 'hidden' },
  reportImage: { position: 'absolute', top: 0, left: '-5.85%', width: '112.76%', height: '100%' },
});
