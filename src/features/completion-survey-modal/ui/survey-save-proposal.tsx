import { Image, Platform, Pressable, ScrollView, StyleSheet, Text, View, type ViewStyle } from 'react-native';

import { GIFT_BENEFITS, GiftBookMockup, WebTopBar, giftAsset, useWebScale, webColors } from '@/shared/ui';

const web = <T extends object>(style: T): object => (Platform.OS === 'web' ? style : {});

/** 시안 Purple/700. 공용 토큰에는 아직 없는 단계라 이 화면 배지에서만 값 그대로 쓴다. */
const PURPLE_700 = '#512fa8';

/**
 * 시안 REV-05 A안(2746:1177) - 로그인하지 않은 체험에서 1분 후기를 보낸 뒤 "한 편 더 선물할게요" 가입 권유.
 * 가입하면 지금 체험 기록이 계정으로 옮겨진다(가입 뒤 sync-demo-completion이 claim).
 * 전화 인터뷰를 신청했으면 연락 안내 두 줄을, 아니면 "다음 동화에 참고할게요" 한 줄을 보인다(팀장 코멘트).
 * 오른쪽은 펼친 선물 동화와 표지 책 목업이다.
 */
export function SurveySaveProposal({
  onSignup,
  onLogin,
  onFinish,
  interviewRequested = false,
}: {
  onSignup: () => void;
  onLogin: () => void;
  onFinish: () => void;
  /** 후기 마지막 질문에서 전화 인터뷰에 "참여할 의향이 있어요"를 골랐는지 */
  interviewRequested?: boolean;
}) {
  const { s, text, width, phone } = useWebScale();
  const wide = width >= 1200;
  const k = Math.max(s, 0.8);
  // 오른쪽 그림은 시안 크기(ART_W x ART_H)로 그린 뒤 통째로 줄인다.
  const artScale = wide ? s : Math.min(0.8, (width - 32) / ART_W);

  return (
    <View style={[styles.page, web({ backgroundImage: 'radial-gradient(ellipse at 50% 50%, rgb(153,121,225) 0%, rgb(126,93,209) 50%, rgb(99,64,192) 100%)' })]}>
      <WebTopBar trailingLabel="체험 독서 리포트" />
      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
        <View
          style={[
            styles.row,
            !wide && styles.rowStack,
            { paddingLeft: phone ? 16 : Math.round(144 * s), paddingRight: phone ? 16 : Math.round(80 * s), paddingVertical: Math.round(96 * s), gap: Math.round(96 * s) },
          ]}
        >
          <View style={[styles.left, { gap: Math.round(36 * k) }]}>
            <View>
              <View style={[styles.badge, { paddingLeft: Math.round(16 * k), paddingRight: Math.round(20 * k), paddingVertical: Math.round(8 * k) }]}>
                <Text style={[text.bodySBold, styles.white]}>후기를 보내주셔서 감사합니다</Text>
              </View>
              <Text style={[text.bodyM, styles.soft, { marginTop: Math.round(16 * k) }]}>
                {interviewRequested
                  ? '전화 인터뷰도 신청해 주셨어요.\n통화 전, 문자로 편한 시간을 먼저 여쭤볼게요.'
                  : '남겨주신 의견은 다음 동화를 만들 때 참고할게요.'}
              </Text>
              <Text style={[text.h1, styles.white, { marginTop: Math.round(28 * k) }]} accessibilityRole="header">
                오늘의 동화가 즐거웠다면,{'\n'}
                <Text style={styles.highlight}>한 편 더 선물할게요!</Text>
              </Text>
            </View>

            <View style={{ gap: Math.round(16 * k) }}>
              {GIFT_BENEFITS.map((label) => (
                <View key={label} style={[styles.check, { gap: Math.round(16 * k) }]}>
                  <View style={[styles.checkCircle, { padding: Math.round(8 * k) }]}>
                    <View style={[styles.checkBox, { width: Math.round(18 * k), height: Math.round(18 * k) }]}>
                      <Image source={{ uri: giftAsset('check-purple.svg') }} style={{ width: 14.25 * k, height: 10.5 * k }} resizeMode="contain" />
                    </View>
                  </View>
                  <Text style={[text.bodyL, styles.white]}>{label}</Text>
                </View>
              ))}
            </View>

            <View>
              <View style={[styles.actions, { gap: Math.round(28 * k) }, phone && styles.actionsStack]}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="무료 가입하고 동화 한 편 더 받기"
                  onPress={onSignup}
                  style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
                    styles.cta,
                    { minHeight: Math.round(72 * k), paddingLeft: Math.round(40 * k), paddingRight: Math.round(36 * k), gap: Math.round(14 * k) },
                    (pressed || hovered) && styles.ctaHover,
                  ]}
                >
                  <Text style={[text.title, styles.ctaText]}>무료 가입하고 동화 한 편 더 받기</Text>
                  <Image source={{ uri: giftAsset('arrow-purple.svg') }} style={{ width: Math.round(24 * k), height: Math.round(24 * k) }} resizeMode="center" />
                </Pressable>
                <Pressable accessibilityRole="button" onPress={onFinish} hitSlop={8} style={styles.finish}>
                  <Text style={[text.bodyMBold, styles.white]}>오늘은 마칠게요</Text>
                </Pressable>
              </View>
              <Text style={[text.bodyS, styles.soft, { marginTop: Math.round(20 * k) }]}>결제 정보 없이 무료로 가입할 수 있어요.</Text>
              <View style={[styles.loginRow, { marginTop: Math.round(10 * k), gap: Math.round(8 * k) }]}>
                <Text style={[text.bodyS, styles.soft]}>이미 회원이신가요?</Text>
                <Pressable accessibilityRole="link" onPress={onLogin} hitSlop={8}>
                  <Text style={[text.bodySBold, styles.white, styles.underline]}>로그인하고 기록 연결하기</Text>
                </Pressable>
              </View>
            </View>
          </View>

          <View style={{ width: ART_W * artScale, height: ART_H * artScale, marginTop: wide ? Math.round(16 * s) : 0 }}>
            <View style={[styles.artCanvas, { transform: [{ scale: artScale }] } as ViewStyle]}>
              <GiftArt />
            </View>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

/** 오른쪽 그림 칸. 시안 프레임 (1000, 280)을 원점으로 잡은 크기다. */
const ART_W = 720;
const ART_H = 560;

/** 펼친 책 안쪽 크기(시안 2744:5429). 5도 기울여 놓는다. */
const OPEN_W = 546.247;
const OPEN_H = 347.612;
const tilt = (w: number, h: number, deg: number) => {
  const r = (deg * Math.PI) / 180;
  return { w: w * Math.cos(r) + h * Math.sin(r), h: w * Math.sin(r) + h * Math.cos(r) };
};
const OPEN_BOX = tilt(OPEN_W, OPEN_H, 5);

/** 펼친 선물 동화(밤 숲·과자집 두 쪽)와 그 그림자, 앞에 세운 표지 책. 좌표는 모두 시안 값이다. */
function GiftArt() {
  return (
    <>
      {/* 펼친 책 그림자. 칸 508.567x414.942 안에 5.01도 돌린 477.665x374.646 그림 */}
      <View style={[styles.abs, { left: 206.43, top: 16.11, width: 508.567, height: 414.942, alignItems: 'center', justifyContent: 'center' }]}>
        <View style={{ width: 477.665, height: 374.646, transform: [{ rotate: '5.01deg' }] }}>
          <Image source={{ uri: giftAsset('open-book-shadow.svg') }} style={[styles.abs, { top: '-6.4%', bottom: '-6.4%', left: '-5.02%', right: '-5.02%' }]} resizeMode="stretch" />
        </View>
      </View>

      <View style={[styles.abs, { left: 118.2, top: 9.71, width: OPEN_BOX.w, height: OPEN_BOX.h, alignItems: 'center', justifyContent: 'center' }]}>
        <View style={{ width: OPEN_W, height: OPEN_H, transform: [{ rotate: '5deg' }] }}>
          <View style={[styles.abs, styles.openCover, { left: -7.45, top: -4.97, width: 561.144, height: 360.026 }]} />
          <View style={[styles.abs, styles.innerPage, { left: -2.48, top: 2.48 }]} />
          <View style={[styles.abs, styles.innerPage, { left: 275.61, top: 2.48 }]} />
          <View style={[styles.abs, styles.bookPage, { left: 0, top: 0 }]} />
          <View style={[styles.abs, styles.bookPage, { left: 273.12, top: 0 }]} />
          {/* 왼쪽 쪽 "밤 숲", 오른쪽 쪽 "과자집". 그림은 시안 자르기 비율 그대로 칸을 넘치게 놓고 잘라 쓴다. */}
          <View style={[styles.abs, styles.pageArt, { left: 12.41, top: 14.9 }]}>
            <Image source={{ uri: giftAsset('night-forest.webp') }} style={[styles.abs, { top: 0, height: '100%', left: '-122.73%', width: '227.27%' }]} resizeMode="stretch" />
          </View>
          <View style={[styles.abs, styles.pageArt, { left: 285.54, top: 14.9 }]}>
            <Image source={{ uri: giftAsset('hg-cover.webp') }} style={[styles.abs, { top: '-40.66%', height: '270.5%', left: '-118.18%', width: '259.74%' }]} resizeMode="stretch" />
          </View>
          <View pointerEvents="none" style={[styles.abs, { left: 229.67, top: 0, width: 86.903, height: OPEN_H }, web({ backgroundImage: 'linear-gradient(90deg, rgba(38,33,46,0) 0%, rgba(38,33,46,0.32) 50%, rgba(38,33,46,0) 100%)' })]} />
        </View>
      </View>

      <GiftBookMockup style={{ position: 'absolute', left: 10, top: 148.75 }} />
    </>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: webColors.purple600 },
  scroll: { flex: 1 },
  scrollContent: { flexGrow: 1, overflow: 'hidden', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'flex-start', width: '100%' },
  rowStack: { flexDirection: 'column', alignItems: 'center' },
  left: { width: 760, maxWidth: '100%', flexShrink: 1 },
  badge: { alignSelf: 'flex-start', borderRadius: 9999, backgroundColor: PURPLE_700 },
  white: { color: webColors.white },
  soft: { color: webColors.purple100 },
  highlight: { color: webColors.yellow300 },
  check: { flexDirection: 'row', alignItems: 'center' },
  checkCircle: { borderRadius: 9999, backgroundColor: webColors.white },
  checkBox: { alignItems: 'center', justifyContent: 'center' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' },
  actionsStack: { flexDirection: 'column', alignItems: 'flex-start' },
  cta: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 9999,
    backgroundColor: webColors.white,
    boxShadow: '0 12px 28.8px rgba(46,20,115,0.25)',
  } as ViewStyle,
  ctaHover: { backgroundColor: webColors.purple50 },
  ctaText: { color: webColors.purple600, fontWeight: '800' },
  finish: { borderBottomWidth: 1.5, borderBottomColor: webColors.white, paddingBottom: 2 },
  loginRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap' },
  underline: { borderBottomWidth: 1.5, borderBottomColor: webColors.white },
  artCanvas: { width: ART_W, height: ART_H, ...web({ transformOrigin: 'top left' }) } as ViewStyle,
  abs: { position: 'absolute' },
  openCover: { borderRadius: 9.932, backgroundColor: webColors.green800, boxShadow: '0 4.966px 14.898px rgba(117,80,211,0.16)' } as ViewStyle,
  innerPage: { width: 273.123, height: OPEN_H, borderRadius: 6.207, backgroundColor: webColors.neutral200 },
  bookPage: { width: 273.12, height: OPEN_H, borderRadius: 6.207, backgroundColor: webColors.ivory },
  pageArt: { width: 248.294, height: 317.816, borderRadius: 7.449, overflow: 'hidden' },
});
