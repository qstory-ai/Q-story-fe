import { Image, Pressable, ScrollView, StyleSheet, Text, View, type ViewStyle } from 'react-native';

import { WebPillButton, WebTopBar, useWebScale, webColors } from '@/shared/ui';

/** FB-05 미리보기 카드에 넣는 실제 이야기 정보. */
export type SurveyStoryPreview = {
  title: string;
  /** 이야기 그림(첫 장면). 없으면 그림 칸을 비운다. */
  imageUri?: string | null;
  /** 아이가 남긴 질문 하나. 없으면 질문 상자를 숨긴다. */
  childQuestion?: string | null;
  /** 읽은 날. 기본은 오늘. */
  date?: Date;
  /** 이번 체험에서 만든 로봇 이름. 있으면 시안처럼 로봇 설계도 카드와 "+ 로봇 설계도 1개"를 함께 그린다. */
  robotTitle?: string | null;
};

const CHECKS = ['오늘의 독서 리포트 저장', '아이의 활동 결과물 보관', '독서 기록 모아보기'];

function formatDay(date: Date) {
  return `${date.getMonth() + 1}월 ${date.getDate()}일`;
}

/**
 * 시안 FB-05(1795:720) - 로그인하지 않은 체험에서 후기를 보낸 뒤 "오늘의 독서를 아이의 기록으로 만나보세요".
 * 가입하면 지금 체험 기록이 계정으로 옮겨진다(가입 뒤 sync-demo-completion이 claim). 오른쪽 카드는 방금 읽은 실제 이야기로 채운다.
 * 로봇 설계도 카드는 로봇 만들기를 한 체험에서만 그린다. 다른 활동만 했으면 독서 기록 카드만 보인다.
 */
export function SurveySaveProposal({
  preview,
  onSignup,
  onLogin,
  onBrowse,
  onFinish,
}: {
  preview?: SurveyStoryPreview;
  onSignup: () => void;
  onLogin: () => void;
  onBrowse: () => void;
  onFinish: () => void;
}) {
  const { s, text, width, phone } = useWebScale();
  const wide = width >= 1200;
  const k = Math.max(s, 0.8);
  // 오른쪽 미리보기는 시안 좌표(672x768)를 그대로 쓰고 통째로 줄인다.
  const previewScale = wide ? s : Math.min(1, (width - 32) / 900);

  return (
    <View style={styles.page}>
      <WebTopBar onBrowse={onBrowse} tone="brand" />
      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
        <Image source={{ uri: '/guardian/deco-purple.webp' }} style={[styles.deco, { width: 264 * s, height: 264 * s, left: 12 * s, top: 705 * s }]} accessibilityElementsHidden importantForAccessibility="no" />
        <Image source={{ uri: '/guardian/deco-pink.webp' }} style={[styles.deco, { width: 421 * s, height: 421 * s, right: -109 * s, top: 705 * s }]} accessibilityElementsHidden importantForAccessibility="no" />
        <View style={[styles.row, !wide && styles.rowStack, { paddingHorizontal: phone ? 16 : Math.round(120 * s), paddingVertical: Math.round(96 * s), gap: Math.round(64 * s) }]}>
          <View style={[styles.left, { gap: Math.round(32 * k) }]}>
            <View style={[styles.badge, { paddingHorizontal: Math.round(16 * k), paddingVertical: Math.round(6 * k) }]}>
              <Text style={[text.bodySBold, styles.white]}>후기를 보내주셔서 감사합니다</Text>
            </View>
            <Text style={[text.h1, styles.white]} accessibilityRole="header">
              오늘의 독서를<Text style={styles.highlight}> 아이의 기록으로</Text>
              {'\n'}만나보세요
            </Text>
            <Text style={[text.bodyL, styles.lead]}>
              오늘 아이가 남긴 질문과 활동 결과물을 저장하고,{'\n'}다음 이야기에서도 기록을 이어갈 수 있어요.
            </Text>
            <View style={{ gap: Math.round(14 * k) }}>
              {CHECKS.map((label) => (
                <View key={label} style={styles.check}>
                  <View style={[styles.checkCircle, { width: Math.round(33.6 * k), height: Math.round(33.6 * k) }]}>
                    <Image source={{ uri: '/guardian/check.svg' }} style={{ width: Math.round(14.59 * k), height: Math.round(10.4 * k) }} resizeMode="contain" />
                  </View>
                  <Text style={[text.title, styles.white]}>{label}</Text>
                </View>
              ))}
            </View>
            {/* 시안은 두 버튼이 한 줄(409 + 16 + 227)이다. 넓은 화면에서는 줄바꿈하지 않는다. */}
            <View style={[styles.actions, wide && styles.actionsOneLine, phone && styles.actionsStack]}>
              <WebPillButton variant="white" size="lg" label="무료로 가입하고 기록 저장하기 →" onPress={onSignup} accessibilityLabel="무료로 가입하고 기록 저장하기" style={{ paddingHorizontal: Math.round(40 * k) }} />
              <WebPillButton variant="outlineOnBrand" size="lg" label="오늘은 마칠게요" onPress={onFinish} style={{ paddingHorizontal: Math.round(32 * k) }} />
            </View>
            <View style={styles.loginRow}>
              <Text style={[text.bodySBold, styles.loginHint]}>이미 계정이 있으신가요?  </Text>
              <Pressable accessibilityRole="link" onPress={onLogin} hitSlop={8}>
                <Text style={[text.bodySBold, styles.white]}>로그인</Text>
              </Pressable>
            </View>
          </View>

          <View style={{ width: 672 * previewScale, height: 768 * previewScale }} accessibilityLabel="저장될 독서 리포트 미리보기">
            <View style={[styles.previewCanvas, { transform: [{ scale: previewScale }] } as ViewStyle]}>
              {preview?.robotTitle ? (
                <View style={[styles.abs, styles.blueprintCard]}>
                  <View style={styles.blueprint}>
                    <Text style={styles.blueprintEyebrow}>ROBOT BLUEPRINT</Text>
                    <Text style={styles.blueprintTitle} numberOfLines={2}>{preview.robotTitle}</Text>
                  </View>
                </View>
              ) : null}
              <Image source={{ uri: '/guardian/star.webp' }} style={[styles.abs, { left: 0, top: 144, width: 100.8, height: 100.8 }]} accessibilityElementsHidden importantForAccessibility="no" />
              <View style={[styles.recordCard, styles.abs, { left: 48, top: 228 }]}>
                <Text style={[styles.recordDate]}>{formatDay(preview?.date ?? new Date())} · 독서 리포트</Text>
                <View style={styles.recordImageBox}>
                  {preview?.imageUri ? <Image source={{ uri: preview.imageUri }} resizeMode="cover" style={styles.recordImage} accessibilityLabel={`${preview.title} 그림`} /> : null}
                </View>
                {preview ? <Text style={styles.recordTitle} numberOfLines={2}>{preview.title}</Text> : null}
                {preview?.childQuestion ? (
                  <View style={styles.questionBox}>
                    <Text style={styles.questionLabel}>아이가 남긴 질문</Text>
                    <Text style={styles.questionText} numberOfLines={3}>“{preview.childQuestion}”</Text>
                  </View>
                ) : null}
              </View>
              <View style={[styles.abs, styles.countPill, { left: -48, top: 396 }]}>
                <Text style={styles.countPillText}>+ 독서 리포트 1개</Text>
              </View>
              {preview?.robotTitle ? (
                <View style={[styles.abs, styles.countPill, styles.countPillYellow, { left: 420, top: 627.6 }]}>
                  <Text style={[styles.countPillText, styles.countPillYellowText]}>+ 로봇 설계도 1개</Text>
                </View>
              ) : null}
              <Image source={{ uri: '/guardian/qdori-hello.webp' }} style={[styles.abs, { left: -108, top: 576, width: 240, height: 240 }]} accessibilityElementsHidden importantForAccessibility="no" />
            </View>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: webColors.purple500 },
  scroll: { flex: 1 },
  scrollContent: { flexGrow: 1, overflow: 'hidden', justifyContent: 'center' },
  deco: { position: 'absolute' },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', width: '100%' },
  rowStack: { flexDirection: 'column' },
  left: { maxWidth: 720, flexShrink: 1 },
  badge: { alignSelf: 'flex-start', borderRadius: 9999, backgroundColor: webColors.purple600 },
  white: { color: webColors.white },
  highlight: { color: webColors.yellow300 },
  lead: { color: webColors.purple100 },
  check: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  checkCircle: { borderRadius: 9999, backgroundColor: webColors.white, alignItems: 'center', justifyContent: 'center' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 16 },
  actionsOneLine: { flexWrap: 'nowrap' },
  actionsStack: { flexDirection: 'column', alignItems: 'stretch' },
  loginRow: { flexDirection: 'row', alignItems: 'center' },
  loginHint: { color: webColors.purple100 },
  previewCanvas: { width: 672, height: 768, transformOrigin: 'top left' } as ViewStyle,
  abs: { position: 'absolute' },
  recordCard: {
    width: 504,
    padding: 28,
    gap: 16,
    borderRadius: 40,
    backgroundColor: webColors.white,
    boxShadow: '0 28.8px 67.2px rgba(46,20,115,0.28)',
  } as ViewStyle,
  recordDate: { fontSize: 17, lineHeight: 26, fontWeight: '700', color: webColors.neutral700 },
  recordImageBox: { height: 204, borderRadius: 20, overflow: 'hidden', backgroundColor: webColors.purple50 },
  recordImage: { width: '100%', height: '100%' },
  recordTitle: { fontSize: 26, lineHeight: 36, fontWeight: '800', color: webColors.neutral900 },
  questionBox: {
    padding: 20,
    gap: 6,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: webColors.purple200,
    backgroundColor: webColors.purple50,
  },
  questionLabel: { fontSize: 17, lineHeight: 26, fontWeight: '700', color: webColors.purple600 },
  questionText: { fontSize: 22, lineHeight: 32, color: webColors.neutral900 },
  countPill: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 9999,
    backgroundColor: webColors.white,
    boxShadow: '0 8px 20px rgba(46,20,115,0.18)',
  } as ViewStyle,
  countPillText: { fontSize: 17, lineHeight: 24, fontWeight: '700', color: webColors.purple600 },
  countPillYellow: { backgroundColor: webColors.yellow100 },
  countPillYellowText: { color: webColors.yellow700 },
  // 시안 1795:765 - 회전 전 크기 346x187을 8도 돌리면 시안 외곽(368.8x233, 좌상단 295,48)과 맞는다.
  blueprintCard: {
    left: 306.7,
    top: 71.1,
    width: 346,
    padding: 24,
    borderRadius: 32,
    backgroundColor: webColors.white,
    transform: [{ rotate: '8deg' }],
    boxShadow: '0 19.2px 48px rgba(46,20,115,0.2)',
  } as ViewStyle,
  blueprint: {
    padding: 20,
    gap: 8,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: webColors.skyblue200,
    backgroundColor: webColors.skyblue50,
  },
  blueprintEyebrow: { fontSize: 14, lineHeight: 20, fontWeight: '700', color: webColors.skyblue600 },
  blueprintTitle: { fontSize: 26, lineHeight: 36, fontWeight: '800', color: webColors.neutral900 },
});
