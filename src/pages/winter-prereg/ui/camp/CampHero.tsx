import { createPortal } from 'react-dom';
import { Image, Platform, Pressable, StyleSheet, Text, View, type ImageStyle } from 'react-native';

import { ArtBoard, CAMP, CAMP_FONT, OrangeButton, at, campImg, ct, pick, webOnly } from './camp-kit';

/**
 * 첫 화면(Figma "1 · 첫 화면" 3371:12377)과 아래 고정 신청 바(3393:12232).
 * 배경 큰 원은 1920 폭 그대로 가운데에 깔고, 글은 바로 그리고, 그림은 시안 좌표 그림판(1920×560)에 놓는다.
 * 돌아가기 링크는 첫 화면 안 왼쪽 위(시안 x344 y36)에 둔다. 어디로 돌아갈지는 신청 화면(WinterPreregPage)이 정해 넘긴다.
 */

/** 배경 큰 원. 시안 좌표(left, top, 지름) 그대로다. */
const CIRCLES = [
  { file: 'hero-circle1.svg', left: -60, top: 330, size: 900 },
  { file: 'hero-circle2.svg', left: 190, top: -250, size: 1180 },
  { file: 'hero-circle3.svg', left: 1010, top: 60, size: 1150 },
  { file: 'hero-circle4.svg', left: 890, top: 90, size: 170 },
  { file: 'hero-circle5.svg', left: 1330, top: 560, size: 190 },
];

/** 별. 회전 전 크기와 왼쪽 위 좌표(그림판 기준). */
const STARS = [
  { file: 'hero-star1.svg', left: 543.6, top: 105.38, size: 34, rotate: -14 },
  { file: 'hero-star2.svg', left: 739.24, top: 42.23, size: 24, rotate: 12 },
  { file: 'hero-star3.svg', left: 1005.92, top: 73.18, size: 30, rotate: 14 },
  { file: 'hero-star4.svg', left: 252.22, top: 357.36, size: 28, rotate: -10 },
  { file: 'hero-star5.svg', left: 1693.6, top: 295.38, size: 34, rotate: -14 },
  { file: 'hero-star6.svg', left: 1150, top: 40, size: 20, rotate: 0 },
];

/** 그림판 시작 높이(첫 화면 위에서 436)와 글 묶음 아래 끝(약 473)의 차이. 그림이 버튼 아래로 살짝 겹친다. */
const BOARD_OVERLAP = -36;

export function CampHero({
  phone,
  sale,
  onBenefits,
  onBack,
}: {
  phone: boolean;
  sale: boolean;
  applied: boolean;
  onBenefits: () => void;
  onBack?: () => void;
}) {
  return (
    <View style={[styles.hero, phone && styles.heroPhone]}>
      {/* 배경 큰 원. 화면이 좁아도 줄이지 않고 가운데 기준으로 자른다. */}
      <View pointerEvents="none" style={styles.circles}>
        {CIRCLES.map((circle) => (
          <Image key={circle.file} source={{ uri: campImg(circle.file) }} style={at(circle.left, circle.top, circle.size, circle.size) as ImageStyle} />
        ))}
      </View>

      {onBack ? (
        <View style={[styles.backRow, phone && styles.backRowPhone]}>
          <Pressable accessibilityRole="link" onPress={onBack} style={({ pressed }) => [styles.back, pressed && styles.pressed]}>
            <Image source={{ uri: campImg('back-arrow.svg') }} accessibilityElementsHidden importantForAccessibility="no" style={phone ? styles.backIconPhone : styles.backIcon} />
            <Text style={[pick(phone, ct(20, 30, '700'), ct(15, 23, '700')), styles.ink]}>돌아가기</Text>
          </Pressable>
        </View>
      ) : null}

      <View style={[styles.copy, phone && styles.copyPhone]}>
        <View style={[styles.ribbon, phone && styles.ribbonPhone]}>
          <Text style={[pick(phone, ct(24, 34, '800'), ct(15, 21, '800')), styles.white, styles.center]}>겨울방학 그림책 모험대 1기 - 1월 4일부터</Text>
        </View>
        <Text accessibilityRole="header" aria-level={1} dataSet={CAMP_FONT.title} style={[styles.title, phone && styles.titlePhone]}>
          {phone ? '겨울방학,\n어떻게 보내야\n의미 있을지\n고민이신가요?' : '겨울방학, 어떻게 보내야\n의미 있을지 고민이신가요?'}
        </Text>
        <Text style={[pick(phone, ct(24, 34, '700'), ct(15, 22, '700')), styles.ink, styles.center]}>
          {phone ? '매주 그림책 한 권과 놀이까지,\n4주 계획을 저희가 준비했어요' : '매주 그림책 한 권과 놀이까지, 4주 계획을 저희가 준비했어요'}
        </Text>
        <OrangeButton phone={phone} label={sale ? '가격 보기   ↓' : '사전 신청 혜택 보기   ↓'} onPress={onBenefits} width={330} />
      </View>

      <View style={{ marginTop: phone ? 8 : BOARD_OVERLAP }}>
        {phone ? (
          // 폰은 가운데 인물들만 보이게 잘라서 키운다(시안 x 450~1670).
          <ArtBoard width={1220} height={560}>
            <View style={styles.phoneShift}>
              <HeroArt />
            </View>
          </ArtBoard>
        ) : (
          <ArtBoard width={1920} height={560}>
            <HeroArt />
          </ArtBoard>
        )}
      </View>
    </View>
  );
}

/** 펼친 그림책에서 친구들이 나오는 그림(3412:12135)과 아래 그림책(image 53). 그림판 좌표는 첫 화면 y 436 기준이다. */
function HeroArt() {
  return (
    <View style={styles.art} accessibilityRole="image" accessibilityLabel="펼친 그림책에서 아이, 눈사람 동글이, 큐돌이가 나와 같이 모험 떠나자고 말하는 그림">
      <Image source={{ uri: campImg('hero-light.svg') }} style={at(310, 60, 1300, 620) as ImageStyle} />

      {/* 동화 표지 */}
      <View style={[at(493.1, 194.18, 176.25, 235, -10), styles.cover]}>
        <Image source={{ uri: campImg('hero-cover.webp') }} resizeMode="cover" style={at(-7.11, 0, 190.474, 235) as ImageStyle} />
        <View style={styles.spine} />
        <Text dataSet={CAMP_FONT.book} style={styles.coverText}>{'눈사람은\n여름에 뭘 할까?'}</Text>
      </View>

      <Envelope />

      <Image source={{ uri: campImg('hero-yeoreumi.webp') }} style={at(626.06, 119.9, 290, 290, 2.29) as ImageStyle} />
      <Image source={{ uri: campImg('hero-qdori.webp') }} style={at(1037.69, 120.33, 370, 370, 5.46) as ImageStyle} />
      <Image source={{ uri: campImg('hero-dongle.webp') }} style={at(790, 76, 340, 340) as ImageStyle} />

      <Image source={{ uri: campImg('hero-bubble.svg') }} style={at(1248.75, 51.38, 328, 154) as ImageStyle} />
      <Text dataSet={CAMP_FONT.title} style={[styles.bubbleText, at(1306.75, 89.88, 240, 40)]}>같이 모험 떠날래?</Text>

      {STARS.map((star) => (
        <Star key={star.file} file={star.file} left={star.left} top={star.top} size={star.size} rotate={star.rotate} />
      ))}

      <Image source={{ uri: campImg('hero-book.webp') }} resizeMode="cover" style={at(306.25, 301.97, 1360.827, 453.609) as ImageStyle} />
    </View>
  );
}

/** 별 하나. 별 그림은 상자 안쪽 여백(위 10.29%, 좌우 11.78%, 아래 16.14%)을 두고 그린다. */
function Star({ file, left, top, size, rotate }: { file: string; left: number; top: number; size: number; rotate: number }) {
  return (
    <View style={at(left, top, size, size, rotate)}>
      <Image source={{ uri: campImg(file) }} style={at(size * 0.1178, size * 0.1029, size * 0.7644, size * 0.7357) as ImageStyle} />
    </View>
  );
}

/** 동글이가 보낸 편지 봉투(3412:12141). 위아래 줄무늬, 보낸 친구와 받는 사람, 우표. */
function Envelope() {
  const stripes = Array.from({ length: 14 }, (_, index) => index);
  return (
    <View style={[at(1324.5, 218.6, 300, 187.5, 8), styles.envelope]}>
      {stripes.map((index) => (
        <Image
          key={`t${index}`}
          source={{ uri: campImg(index === 13 ? 'hero-stripe-c.svg' : index % 2 === 0 ? 'hero-stripe-a.svg' : 'hero-stripe-b.svg') }}
          style={at(-3.75 + index * 23.25, 0, 21.75, 9.75) as ImageStyle}
        />
      ))}
      {stripes.map((index) => (
        <Image
          key={`b${index}`}
          source={{ uri: campImg(index % 2 === 0 ? 'hero-stripe-a.svg' : 'hero-stripe-b.svg') }}
          style={at(-3.75 + index * 23.25, 177.75, 21.75, 9.75) as ImageStyle}
        />
      ))}
      <Text style={[styles.envLabel, at(24, 31.5, 120, 15)]}>보낸 친구</Text>
      <Text dataSet={CAMP_FONT.hand} style={[styles.envName, at(24, 45, 180, 28)]}>눈사람 동글이</Text>
      <Text style={[styles.envLabel, at(24, 88.5, 120, 15)]}>받는 사람</Text>
      <Text dataSet={CAMP_FONT.hand} style={[styles.envTo, at(24, 102, 190, 40)]}>아름 대원에게</Text>
      <View style={[at(215.25, 27, 60, 71.25), styles.stamp]}>
        <View style={styles.stampArt}>
          <Image source={{ uri: campImg('hero-stamp-dongle.webp') }} style={at(-12.54, 0, 63, 63) as ImageStyle} />
        </View>
      </View>
    </View>
  );
}

/**
 * 아래 고정 신청 바(3393:12232). 웹은 화면 아래에 붙어 따라다닌다.
 * label은 노란 "그림책 모험대" 뒤에 붙는 흰 글자다(예: " 사전 신청하기").
 * lead는 그 앞에 붙는 노란 글자다(시안 "최대 10,000원 할인 받고"). 폰은 폭이 좁아 lead를 빼고 그린다.
 * 본문 맨 아래가 가려지지 않게 바깥에서 CAMP_STICKY_SPACE만큼 아래 여백을 둔다.
 * 페이지를 감싼 화면 전환 틀에 transform이 걸려 있어 그 안의 fixed는 화면이 아니라 페이지 끝에 붙는다.
 * 그래서 웹에서는 body 바로 아래로 꺼내 그린다.
 */
export function CampStickyBar({ phone, label, lead, onPress }: { phone: boolean; label: string; lead?: string; onPress: () => void }) {
  const shownLead = phone ? undefined : lead;
  const bar = (
    <View pointerEvents="box-none" style={[styles.barDock, phone && styles.barDockPhone, webOnly({ position: 'fixed' })]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${shownLead ? `${shownLead} 받고 ` : ''}그림책 모험대${label}`}
        onPress={onPress}
        style={({ pressed }) => [styles.bar, phone && styles.barPhone, webOnly({ filter: 'drop-shadow(0px -6px 12px rgba(42, 35, 80, 0.22))' }), pressed && styles.pressed]}
      >
        {phone ? null : (
          <View pointerEvents="none" style={styles.barStars}>
            <Star file="bar-star5.svg" left={-98.75 + 2.25} top={-11.1 + 2.25} size={28.462} rotate={-10} />
            <Star file="bar-star4.svg" left={-44.45 + 2.25} top={7.18 + 2.25} size={20} rotate={-15} />
          </View>
        )}
        <View style={[styles.barRow, phone && styles.barRowPhone]}>
          <Text style={[pick(phone, ct(34, 40, '800'), ct(19, 24, '800')), styles.white]}>
            {shownLead ? (
              <>
                <Text style={styles.yellow}>{shownLead}</Text>
                {' 받고 '}
              </>
            ) : null}
            <Text style={styles.yellow}>그림책 모험대</Text>
            {label}
          </Text>
          <View style={[styles.barArrow, phone && styles.barArrowPhone]}>
            <Image source={{ uri: campImg('bar-arrow.svg') }} style={phone ? styles.barArrowIconPhone : styles.barArrowIcon} />
          </View>
        </View>
      </Pressable>
    </View>
  );
  return Platform.OS === 'web' && typeof document !== 'undefined' ? createPortal(bar, document.body) : bar;
}

/** 고정 바 높이만큼 본문 아래에 둘 여백. */
export const CAMP_STICKY_SPACE = { desktop: 96, phone: 64 } as const;

const styles = StyleSheet.create({
  white: { color: CAMP.white },
  ink: { color: CAMP.ink },
  yellow: { color: CAMP.yellow },
  center: { textAlign: 'center' },
  pressed: { opacity: 0.9 },
  hero: { width: '100%', overflow: 'hidden', backgroundColor: CAMP.white, paddingTop: 44 },
  heroPhone: { paddingTop: 24 },
  // 돌아가기. 넓은 화면은 1232 칸 왼쪽 위(top 36)에 띄우고, 폰은 리본 위에 한 줄로 둔다.
  backRow: { position: 'absolute', top: 36, left: 0, right: 0, width: '100%', maxWidth: 1232 + 48, marginHorizontal: 'auto', paddingHorizontal: 24, zIndex: 2, alignItems: 'flex-start' },
  backRowPhone: { position: 'relative', top: 0, paddingHorizontal: 20, marginTop: -8, marginBottom: 12 },
  back: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  backIcon: { width: 22, height: 22 },
  backIconPhone: { width: 18, height: 18 },
  circles: { position: 'absolute', top: 0, left: '50%', marginLeft: -960, width: 1920, height: 996 },
  copy: { alignItems: 'center', gap: 18, paddingHorizontal: 24, zIndex: 1 },
  copyPhone: { gap: 12, paddingHorizontal: 20 },
  ribbon: { paddingHorizontal: 30, paddingVertical: 9, borderRadius: 999, backgroundColor: CAMP.brand },
  ribbonPhone: { paddingHorizontal: 16, paddingVertical: 6 },
  title: {
    fontSize: 92,
    lineHeight: 107,
    fontWeight: '800',
    color: CAMP.brand,
    textAlign: 'center',
    textShadowColor: 'rgba(106, 90, 216, 0.35)',
    textShadowOffset: { width: 0, height: 8 },
    textShadowRadius: 14,
  },
  titlePhone: { fontSize: 36, lineHeight: 44, textShadowOffset: { width: 0, height: 4 }, textShadowRadius: 8 },
  art: { position: 'absolute', left: 0, top: 0, width: 1920, height: 560 },
  phoneShift: { position: 'absolute', left: -450, top: 0, width: 1920, height: 560 },
  cover: {
    overflow: 'hidden',
    borderRadius: 4,
    backgroundColor: '#2f7cb0',
    ...webOnly({ boxShadow: '0px 3.3px 8px rgba(38, 33, 46, 0.16)' }),
  },
  spine: { position: 'absolute', left: 0, top: 0, width: 6, height: 235, backgroundColor: CAMP.neutral900, opacity: 0.18 },
  coverText: { position: 'absolute', left: 16.2, top: 23.32, fontSize: 23.4, lineHeight: 23.4, fontWeight: '700', color: '#000000', letterSpacing: -0.23 },
  envelope: {
    overflow: 'hidden',
    borderRadius: 13.5,
    backgroundColor: '#fffcef',
    ...webOnly({ boxShadow: '0px 3.75px 9px rgba(38, 33, 46, 0.16)' }),
  },
  envLabel: { fontSize: 9.75, lineHeight: 14.6, fontWeight: '700', color: CAMP.neutral700 },
  envName: { fontSize: 18.75, lineHeight: 28, fontWeight: '700', color: CAMP.neutral900 },
  envTo: { fontSize: 26.25, lineHeight: 39, fontWeight: '700', color: CAMP.neutral900 },
  stamp: { backgroundColor: CAMP.white, borderWidth: 1.5, borderColor: '#97d2fd', borderStyle: 'dashed' },
  stampArt: { position: 'absolute', left: 3, top: 3, width: 48, height: 59.25, overflow: 'hidden', borderRadius: 3, backgroundColor: '#bfe4ff' },
  bubbleText: { fontSize: 27, lineHeight: 34, fontWeight: '800', color: CAMP.ink },
  barDock: { left: 0, right: 0, bottom: 0, alignItems: 'center', paddingHorizontal: 24, zIndex: 50 },
  barDockPhone: { paddingHorizontal: 12 },
  bar: {
    width: '100%',
    maxWidth: 1616,
    height: 96,
    alignItems: 'center',
    justifyContent: 'center',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    backgroundColor: CAMP.violet,
  },
  barPhone: { height: 64, borderTopLeftRadius: 20, borderTopRightRadius: 20 },
  barStars: { position: 'absolute', top: 0, left: '50%', width: 0, height: 0 },
  barRow: { flexDirection: 'row', alignItems: 'center', gap: 24 },
  barRowPhone: { gap: 12 },
  barArrow: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: CAMP.yellow },
  barArrowPhone: { width: 32, height: 32, borderRadius: 16 },
  barArrowIcon: { width: 24, height: 24 },
  barArrowIconPhone: { width: 18, height: 18 },
});
