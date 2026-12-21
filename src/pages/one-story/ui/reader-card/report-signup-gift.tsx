import { useState } from 'react';
import { Image, Platform, Pressable, StyleSheet, Text, View, type LayoutChangeEvent, type ViewStyle } from 'react-native';

import { GIFT_BENEFITS, GiftBookMockup, giftAsset, webColors as C } from '@/shared/ui';
import { reportAsset, reportType as RT } from '@/widgets/session-report';

const web = <T extends object>(style: T): object => (Platform.OS === 'web' ? style : {});

/**
 * TRY-03 수정안(2738:1159) 사이드바 마지막 상자 "오늘의 독서 기록을 간직해 보세요".
 * 가입하면 옮겨질 기록 수를 보여 주고 가입으로 잇는다. 0인 줄은 빼고 리포트 줄은 늘 둔다.
 */
export function TrialSaveBox({ records, onSignup }: {
  records: { label: string; value: string }[];
  onSignup: () => void;
}) {
  return (
    <View style={styles.saveBox}>
      <Image source={{ uri: giftAsset('bookmark.svg') }} style={styles.bookmark} accessibilityElementsHidden importantForAccessibility="no" />
      <Text style={styles.saveTitle} accessibilityRole="header">오늘의 독서 기록을{'\n'}간직해 보세요</Text>
      <View style={styles.saveRows}>
        {records.map((row) => (
          <View key={row.label} style={styles.saveRow}>
            <Text style={styles.saveLabel}>{row.label}</Text>
            <Text style={styles.saveValue}>{row.value}</Text>
          </View>
        ))}
      </View>
      <Pressable
        accessibilityRole="button"
        onPress={onSignup}
        style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [styles.saveButton, (pressed || hovered) && styles.saveButtonActive]}
      >
        <Text style={styles.saveButtonText}>무료 가입하고 저장하기</Text>
      </Pressable>
    </View>
  );
}

/** 시안 카드 폭. 오른쪽 그림은 이 폭을 기준으로 줄인다. */
const CARD_W = 1231;
/** 오른쪽 그림 칸 - 시안 카드 (600, 30)을 원점으로 잡았다. */
const ART_X = 600;
const ART_Y = 30;
const ART_W = 600;
const ART_H = 600;

/**
 * TRY-03 수정안 "무료 회원 혜택" 카드. 04 아래, 1분 후기 위에 놓는다(가입 전 체험만).
 * 왼쪽은 혜택 세 줄과 가입 버튼, 오른쪽은 봉투에 담긴 리포트·작품·선물 동화 그림이다.
 * heading은 작은 리포트 그림 제목에 그대로 쓴다.
 */
export function ReportSignupGift({ heading, onSignup, onLogin }: {
  heading: string;
  onSignup: () => void;
  onLogin: () => void;
}) {
  const [width, setWidth] = useState(0);
  const side = width >= 1000;
  // 옆에 둘 때는 카드 폭 비율로, 아래로 내릴 때는 카드 안쪽 폭에 맞춰 줄인다.
  const artScale = side ? Math.min(1, width / CARD_W) : Math.min(0.9, Math.max(0, width - 48) / ART_W);
  const onLayout = (e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width);

  return (
    <View onLayout={onLayout} style={[styles.card, side ? styles.cardSide : styles.cardStack]}>
      <View style={[styles.copy, side && { maxWidth: ART_X * Math.min(1, width / CARD_W) }]}>
        <View style={styles.chip}>
          <Image source={{ uri: giftAsset('gift.svg') }} style={styles.chipIcon} accessibilityElementsHidden importantForAccessibility="no" />
          <Text style={styles.chipText}>무료 회원 혜택</Text>
        </View>
        <Text style={styles.headline} accessibilityRole="header">
          오늘의 동화가 즐거웠다면,{'\n'}
          <Text style={styles.headlineAccent}>한 편 더 선물할게요!</Text>
        </Text>
        <View style={styles.benefits}>
          {GIFT_BENEFITS.map((label) => (
            <View key={label} style={styles.benefit}>
              <View style={styles.benefitDot}>
                <Image source={{ uri: giftAsset('check-cream.svg') }} style={styles.benefitCheck} accessibilityElementsHidden importantForAccessibility="no" />
              </View>
              <Text style={styles.benefitText}>{label}</Text>
            </View>
          ))}
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="무료 가입하고 동화 한 편 더 받기"
          onPress={onSignup}
          style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [styles.cta, (pressed || hovered) && styles.ctaActive]}
        >
          <Text style={styles.ctaText}>무료 가입하고 동화 한 편 더 받기</Text>
          <Image source={{ uri: giftAsset('arrow-white.svg') }} style={styles.ctaArrow} accessibilityElementsHidden importantForAccessibility="no" />
        </Pressable>
        <View style={styles.notes}>
          <Text style={styles.note}>결제 정보를 입력하지 않아도 돼요.</Text>
          <View style={styles.loginRow}>
            <Text style={styles.note}>이미 회원이신가요?</Text>
            <Pressable accessibilityRole="link" onPress={onLogin} hitSlop={8}>
              <Text style={styles.loginLink}>로그인</Text>
            </Pressable>
          </View>
        </View>
      </View>

      {width > 0 ? (
        <View
          style={[
            { width: ART_W * artScale, height: ART_H * artScale },
            side ? { position: 'absolute', left: ART_X * artScale, top: ART_Y * artScale } : styles.artStack,
          ]}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          <View style={[styles.artCanvas, { transform: [{ scale: artScale }] } as ViewStyle]}>
            <GiftEnvelope heading={heading} />
          </View>
        </View>
      ) : null}
    </View>
  );
}

/** 시안 좌표를 카드 (600, 30) 기준으로 옮긴 값. */
const CONFETTI = [
  { left: 25.84, top: 79.73, color: C.pink500, deg: -20 },
  { left: 85.8, top: 22.94, color: C.skyblue500, deg: 25 },
  { left: 552.02, top: 53.61, color: C.green500, deg: -35 },
  { left: 505.99, top: 12.58, color: C.orange400, deg: 15 },
  { left: 572.23, top: 261.5, color: C.pink500, deg: -10 },
  { left: 14.27, top: 247.07, color: C.purple300, deg: -40 },
];

function GiftEnvelope({ heading }: { heading: string }) {
  return (
    <>
      <View style={[styles.abs, { left: 52.59, top: 529, width: 525.396, height: 54.701 }]}>
        <Image source={{ uri: giftAsset('envelope-shadow.svg') }} style={[styles.abs, { top: '-18.28%', bottom: '-18.28%', left: '-1.9%', right: '-1.9%' }]} resizeMode="stretch" />
      </View>
      <Image source={{ uri: giftAsset('envelope-flap.svg') }} style={[styles.abs, { left: 59, top: 189, width: 516, height: 167.5 }]} resizeMode="stretch" />
      <View style={[styles.abs, styles.envelopeInside]} />

      {/* 작은 리포트 - 칸 291.137x332.73 안에 -12도 돌린 236x290 카드 */}
      <View style={[styles.abs, styles.center, { left: 25.43, top: 62.64, width: 291.137, height: 332.73 }]}>
        <View style={[styles.miniReport, { transform: [{ rotate: '-12deg' }] }]}>
          <MiniReport heading={heading} />
        </View>
      </View>
      {/* 아이 작품 두 장(어린이신문·그림) */}
      <View style={[styles.abs, styles.center, { left: 292.92, top: 93.22, width: 280.155, height: 219.55 }]}>
        <View style={[styles.work, { width: 250, height: 171.316, transform: [{ rotate: '12deg' }] }]}>
          <View style={[styles.workImage, { width: 230, height: 151.316 }]}>
            <Image source={{ uri: giftAsset('kid-work-1.webp') }} style={[styles.abs, { top: '-241.66%', left: '-158.14%', width: '599.21%', height: '859.55%' }]} resizeMode="stretch" />
          </View>
        </View>
      </View>
      <View style={[styles.abs, styles.center, { left: 323.55, top: 226.2, width: 242.909, height: 177.602 }]}>
        <View style={[styles.work, { width: 230, height: 158.158, transform: [{ rotate: '5deg' }] }]}>
          <View style={[styles.workImage, { width: 210, height: 138.158 }]}>
            <Image source={{ uri: giftAsset('kid-work-2.webp') }} style={[styles.abs, { top: '-4.72%', left: 0, width: '100%', height: '235.85%' }]} resizeMode="stretch" />
          </View>
        </View>
      </View>

      <GiftBookMockup scale={0.92} style={{ position: 'absolute', left: 175.37, top: 60.86 }} />

      <Image source={{ uri: giftAsset('envelope-front.svg') }} style={[styles.abs, { left: 59, top: 339, width: 516, height: 218.305 }]} resizeMode="stretch" />
      <Image source={{ uri: giftAsset('ribbon.svg') }} style={[styles.abs, { left: 59, top: 339, width: 516, height: 232 }]} resizeMode="stretch" />
      {CONFETTI.map((c) => (
        <View key={`${c.left}-${c.top}`} style={[styles.abs, styles.confetti, { left: c.left, top: c.top, backgroundColor: c.color, transform: [{ rotate: `${c.deg}deg` }] }]} />
      ))}
    </>
  );
}

/** 봉투 속 작은 리포트. 실제 리포트 머리 카드·01·02를 약 0.19배로 줄여 그린 모양이다(글자는 장식). */
function MiniReport({ heading }: { heading: string }) {
  const tiles = [
    { icon: 'metric-story.svg', bg: C.pink50 },
    { icon: 'metric-question.svg', bg: C.skyblue50 },
    { icon: 'metric-activity.svg', bg: C.green50 },
    { icon: 'metric-time.svg', bg: C.orange100 },
  ];
  return (
    <View style={styles.miniInner}>
      <View style={styles.miniBlock}>
        <Text style={styles.miniHeading} numberOfLines={1}>{heading}</Text>
        <View style={styles.miniBanner}>
          <View style={[styles.miniLine, { width: 18, backgroundColor: C.purple200 }]} />
          <View style={[styles.miniLine, { width: 120, backgroundColor: C.white }]} />
        </View>
      </View>
      <View style={styles.miniBlock}>
        <Text style={styles.miniSection}>01 오늘의 독서</Text>
        <View style={styles.miniTiles}>
          {tiles.map((t) => (
            <View key={t.icon} style={[styles.miniTile, { backgroundColor: t.bg }]}>
              <Image source={{ uri: reportAsset(t.icon) }} style={styles.miniIcon} />
            </View>
          ))}
        </View>
      </View>
      <View style={[styles.miniBlock, { flex: 1 }]}>
        <Text style={styles.miniSection}>02 아이의 독서 여정</Text>
        {[0, 1, 2].map((i) => (
          <View key={i} style={styles.miniTalk}>
            <View style={[styles.miniBubble, { width: 110 - i * 14, backgroundColor: C.neutral100 }]} />
            <View style={[styles.miniBubble, { alignSelf: 'flex-end', width: 70, backgroundColor: i === 1 ? C.orange400 : C.skyblue200 }]} />
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  // 사이드바 상자
  saveBox: { gap: 20, paddingVertical: 24, paddingHorizontal: 28, borderRadius: 32, borderWidth: 1, borderColor: C.neutral200, backgroundColor: C.purple100 },
  bookmark: { width: 28, height: 28 },
  saveTitle: { fontSize: 22, lineHeight: 32, fontWeight: '700', color: C.neutral900 },
  saveRows: { gap: 10 },
  saveRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  saveLabel: { ...RT.bodySRegular, color: C.neutral800 },
  saveValue: { ...RT.bodyS, color: C.purple600 },
  saveButton: { minHeight: 64, borderRadius: 999, borderWidth: 2, borderColor: C.purple500, backgroundColor: C.white, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  saveButtonActive: { backgroundColor: C.purple50 },
  saveButtonText: { ...RT.bodyM, color: C.purple600 },

  // 무료 회원 혜택 카드
  card: { borderRadius: 32, borderWidth: 1, borderColor: C.pink600, backgroundColor: C.pink50, overflow: 'hidden' },
  cardSide: { minHeight: 640, padding: 55 },
  cardStack: { padding: 24, gap: 24 },
  copy: { gap: 0 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', borderRadius: 999, backgroundColor: C.white, paddingHorizontal: 12, paddingVertical: 3 },
  chipIcon: { width: 20, height: 20 },
  chipText: { ...RT.bodyS, color: C.pink700 },
  headline: { marginTop: 24, fontSize: 44, lineHeight: 54, fontWeight: '700', color: C.neutral900 },
  headlineAccent: { fontWeight: '800', color: C.pink600 },
  benefits: { marginTop: 42, gap: 18 },
  benefit: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  benefitDot: { width: 32, height: 32, borderRadius: 999, backgroundColor: C.pink500, alignItems: 'center', justifyContent: 'center' },
  benefitCheck: { width: 18, height: 18 },
  benefitText: { ...RT.bodyL, color: C.neutral900, flexShrink: 1 },
  cta: { marginTop: 38, width: 500, maxWidth: '100%', minHeight: 76, borderRadius: 999, backgroundColor: C.pink500, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12, paddingHorizontal: 24 },
  ctaActive: { backgroundColor: C.pink600 },
  ctaText: { ...RT.bodyL, color: C.white, flexShrink: 1, textAlign: 'center' },
  ctaArrow: { width: 24, height: 24 },
  notes: { marginTop: 26, gap: 6 },
  note: { ...RT.bodySRegular, color: C.neutral700 },
  loginRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  loginLink: { ...RT.bodyS, color: C.pink600, borderBottomWidth: 1.5, borderBottomColor: C.pink700 },

  // 오른쪽 그림
  artStack: { alignSelf: 'center' },
  artCanvas: { width: ART_W, height: ART_H, ...web({ transformOrigin: 'top left' }) } as ViewStyle,
  abs: { position: 'absolute' },
  center: { alignItems: 'center', justifyContent: 'center' },
  envelopeInside: { left: 59, top: 299, width: 516, height: 256, borderRadius: 28, backgroundColor: C.pink400 },
  miniReport: { width: 236, height: 290, borderRadius: 16, backgroundColor: C.white, overflow: 'hidden', boxShadow: '0 6px 18px rgba(81,47,168,0.18)' } as ViewStyle,
  miniInner: { flex: 1, padding: 10, gap: 6, backgroundColor: C.neutral50 },
  miniBlock: { gap: 5, padding: 8, borderRadius: 8, borderWidth: 0.5, borderColor: C.neutral200, backgroundColor: C.white },
  miniHeading: { fontSize: 8, lineHeight: 11, fontWeight: '700', color: C.neutral900 },
  miniBanner: { gap: 3, padding: 6, borderRadius: 999, backgroundColor: C.purple500 },
  miniLine: { height: 3, borderRadius: 2 },
  miniSection: { fontSize: 6.5, lineHeight: 9, fontWeight: '700', color: C.neutral900 },
  miniTiles: { flexDirection: 'row', gap: 4 },
  miniTile: { flex: 1, height: 26, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  miniIcon: { width: 7, height: 7 },
  miniTalk: { gap: 3, padding: 5, borderRadius: 6, borderWidth: 0.5, borderColor: C.neutral200 },
  miniBubble: { height: 8, borderRadius: 999 },
  work: { borderRadius: 14, backgroundColor: C.white, padding: 10, boxShadow: '0 6px 16px rgba(81,47,168,0.18)' } as ViewStyle,
  workImage: { borderRadius: 8, overflow: 'hidden' },
  confetti: { width: 24, height: 11, borderRadius: 4 },
});
