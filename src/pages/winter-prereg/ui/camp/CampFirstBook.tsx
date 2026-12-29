import { Image, StyleSheet, Text, View, type ImageStyle, type ViewStyle } from 'react-native';

import { ArtBoard, CAMP, CAMP_FONT, CampSection, at, campImg, ct, pick, webOnly } from './camp-kit';

/**
 * 첫 번째 그림책 한 주(Figma "2 · 첫 번째 그림책" 3371:12480).
 * 모험 1 큰 카드, 오른쪽에 모험 2와 모험 3 카드, 아래 보라 띠에 동글이의 답장을 둔다.
 * 카드는 시안 좌표 그대로 그림판(ArtBoard)에 놓고 폭에 맞게 줄인다.
 * 폰은 카드마다 따로 그림판을 만들어 한 장씩 쌓고, 답장 띠는 폰 크기로 다시 짠다.
 */

const BODY = '#55506e';
/** 그림 조각 위치. at()과 같고 Image 스타일 타입으로 돌려준다. */
const imgAt = (...args: Parameters<typeof at>) => at(...args) as ImageStyle;
/** 모험 2 편지 봉투가 카드 위로 10px 넘게 올라와서 그림판 위에 여유를 둔다. */
const TOP = 12;

export function CampFirstBook({ phone }: { phone: boolean }) {
  return (
    <CampSection phone={phone} bg="#e6e4ff" style={phone ? styles.sectionPhone : styles.section} innerStyle={phone ? styles.innerPhone : styles.inner}>
      <View style={phone ? styles.headPhone : styles.head}>
        <Text accessibilityRole="header" aria-level={2} dataSet={CAMP_FONT.title} style={[phone ? styles.titlePhone : styles.title]}>
          {'첫째 주에는 눈사람 동글이에게\n'}
          <Text style={styles.pink}>여름을 선물</Text>
          해요
        </Text>
        <Text style={[pick(phone, ct(24, 34), ct(15, 21)), styles.ink, styles.center]}>첫 번째 그림책  ·  눈사람은 여름에 뭘 할까?</Text>
      </View>

      {phone ? (
        <View style={styles.stackPhone}>
          <ArtBoard width={604} height={660}>
            <MonCard origin={at(0, 0, 604, 660)} />
          </ArtBoard>
          <ArtBoard width={604} height={318 + TOP}>
            <WedCard origin={at(0, TOP, 604, 318)} />
          </ArtBoard>
          <ArtBoard width={604} height={318}>
            <FriCard origin={at(0, 0, 604, 318)} />
          </ArtBoard>
          <View style={styles.replyPhone}>
            <Image source={{ uri: campImg('book-donggeul.webp') }} accessibilityElementsHidden importantForAccessibility="no" style={styles.replyFacePhone} />
            <View style={styles.replyTextPhone}>
              <Text dataSet={CAMP_FONT.title} style={[ct(19, 26, '800'), styles.white]}>“나한테도 여름이 생겼네.”</Text>
              <Text style={[ct(13, 19), styles.lavender]}>선물을 받은 동글이가 아이에게 답장을 보내요.</Text>
            </View>
          </View>
        </View>
      ) : (
        <ArtBoard width={1232} height={800 + TOP}>
          <MonCard origin={at(0, TOP, 604, 660)} />
          <WedCard origin={at(628, TOP, 604, 318)} />
          <FriCard origin={at(628, TOP + 342, 604, 318)} />
          {/* 동글이의 답장 */}
          <View style={[at(0, TOP + 690, 1232, 110), styles.reply]}>
            <Image source={{ uri: campImg('book-donggeul.webp') }} accessibilityElementsHidden importantForAccessibility="no" style={imgAt(56, -44, 154, 154)} />
            <Text dataSet={CAMP_FONT.title} style={[styles.abs, { left: 236, top: 31 }, ct(34, 49, '800'), styles.white]}>“나한테도 여름이 생겼네.”</Text>
            <Text style={[styles.abs, { left: 700, top: 38 }, ct(22, 32), styles.lavender]}>선물을 받은 동글이가 아이에게 답장을 보내요.</Text>
          </View>
        </ArtBoard>
      )}
    </CampSection>
  );
}

/** 모험 칩(모험 1 보라, 모험 2 진분홍, 모험 3 주황). 요일 대신 순서로 적는다(언제 시작해도 모험 1부터 열린다). */
function DayChip({ label, bg, left, top }: { label: string; bg: string; left: number; top: number }) {
  return (
    <View style={[styles.chip, { left, top, backgroundColor: bg }]}>
      <Text style={[ct(20, 23, '800'), styles.white]}>{label}</Text>
    </View>
  );
}

/** 모험 1 - 흰 카드, 그림책 장면 위에 첫 번째 그림책 표지를 기울여 올린다. */
function MonCard({ origin }: { origin: ViewStyle }) {
  return (
    <View style={[origin, styles.card, styles.cardShadow, { backgroundColor: CAMP.white }]}>
      <View style={[at(16, 16, 572, 440), styles.scene]}>
        <Image source={{ uri: campImg('book-mon-scene.webp') }} resizeMode="cover" accessibilityLabel="트럭 짐칸에 앉은 아이와 눈사람 동글이" style={imgAt(0, -120, 572, 716)} />
        <View style={[at(0, 0, 572, 440), webOnly({ backgroundImage: 'linear-gradient(134.27deg, rgba(58, 44, 150, 0) 28.571%, rgba(58, 44, 150, 0) 51.429%, rgba(58, 44, 150, 0.82) 100%)' })]} />
      </View>
      <DayChip label="모험 1" bg={CAMP.brand} left={36} top={36} />
      <Text dataSet={CAMP_FONT.title} style={[styles.abs, { left: 36, top: 482 }, ct(36, 52, '800'), styles.ink]}>그림책을 읽어요</Text>
      <Text style={[styles.abs, { left: 36, top: 544, width: 540 }, ct(21, 30), styles.body]}>
        {'여름이 궁금한 눈사람 동글이를 만나요.\n궁금한 장면에서는 언제든 멈춰 물어볼 수 있어요.'}
      </Text>
      {/* 기울인 그림책 표지. 시안 바깥 상자(356.66, 206, 251.2×314.3) 가운데에 217.5×290을 7도 돌린다. */}
      <View style={[at(356.66 + (251.221 - 217.5) / 2, 206 + (314.345 - 290) / 2, 217.5, 290, 7), styles.cover]}>
        <View style={[at(0, 0, 7.415, 290), styles.spine]} />
        <Image source={{ uri: campImg('book-cover-01.webp') }} resizeMode="cover" accessibilityLabel="첫 번째 그림책 표지" style={imgAt(-8.78, 0, 235.053, 290)} />
        <Text dataSet={CAMP_FONT.book} style={[styles.abs, { left: 19.99, top: 28.78 }, styles.coverTitle]}>{'눈사람은\n여름에 뭘 할까?'}</Text>
      </View>
    </View>
  );
}

/** 모험 2 - 분홍 카드, 동글이 편지와 아이·동글이 말풍선. */
function WedCard({ origin }: { origin: ViewStyle }) {
  return (
    <View style={[origin, styles.card, styles.cardShadow, { backgroundColor: '#ffd9e5' }]}>
      <DayChip label="모험 2" bg="#e0457f" left={32} top={30} />
      <Text dataSet={CAMP_FONT.title} style={[styles.abs, { left: 32, top: 86 }, ct(32, 46, '800'), styles.ink]}>동글이에게 편지가 와요</Text>
      {/* 시안 바깥 상자(377.07, -22, 209.5×145.5) 가운데에 196×122.5 봉투를 7도 돌린다. */}
      <Envelope style={at(377.07 + (209.468 - 196) / 2, -22 + (145.473 - 122.5) / 2, 196, 122.5, 7)} />
      <View style={[at(32, 156, 52, 52), styles.face, { backgroundColor: CAMP.white }]}>
        <Image source={{ uri: campImg('book-face-child.webp') }} resizeMode="cover" accessibilityElementsHidden importantForAccessibility="no" style={imgAt(2.08, 4.16, 47.84, 47.84)} />
      </View>
      <View style={[styles.bubble, styles.bubbleLeft, { left: 96, top: 156, backgroundColor: CAMP.white }]}>
        <Text style={[ct(19, 26, '800'), styles.ink]}>“엄마랑 수영장 가! 물속에서 슝 밀어 줘.”</Text>
      </View>
      <View style={[styles.bubble, styles.bubbleRight, { left: 170, top: 226, backgroundColor: '#ffe27a' }]}>
        <Text style={[ct(19, 26, '800'), styles.ink]}>“나한테도 여름을 배달해 줄 수 있어?”</Text>
      </View>
      <View style={[at(520, 226, 52, 52), styles.face, { backgroundColor: '#cfe6ff' }]}>
        <Image source={{ uri: campImg('book-donggeul.webp') }} resizeMode="cover" accessibilityElementsHidden importantForAccessibility="no" style={imgAt(2.08, 4.16, 47.84, 47.84)} />
      </View>
    </View>
  );
}

/** 모험 3 - 노란 카드, 수박 미끄럼틀 장면. */
function FriCard({ origin }: { origin: ViewStyle }) {
  return (
    <View style={[origin, styles.card, styles.cardShadow, { backgroundColor: '#ffe9a6' }]}>
      <View style={[at(290, 16, 298, 286), styles.scene]}>
        <Image source={{ uri: campImg('book-fri-scene.webp') }} resizeMode="cover" accessibilityLabel="수박 껍질 미끄럼틀을 타는 아이와 동글이" style={imgAt(-106.79, 0, 464, 286)} />
      </View>
      <DayChip label="모험 3" bg={CAMP.orangeBottom} left={32} top={30} />
      <Text dataSet={CAMP_FONT.title} style={[styles.abs, { left: 32, top: 86 }, ct(32, 46, '800'), styles.ink]}>여름을 선물해요</Text>
      <Text style={[styles.abs, { left: 32, top: 142, width: 250 }, ct(21, 30), styles.body]}>{'아이의 말이 그대로\n동글이의 수영장이 돼요.'}</Text>
      <View style={[styles.bubble, styles.bubbleLeft, { left: 32, top: 222, backgroundColor: CAMP.white }]}>
        <Text style={[ct(18, 25, '800'), styles.ink]}>{'“수박 껍질로\n미끄럼틀도 만들어 줘!”'}</Text>
      </View>
    </View>
  );
}

/**
 * 동글이가 보낸 편지 봉투(피그마 "편지 봉투" 컴포넌트를 196 폭으로 줄인 것).
 * 위아래 테두리에 파랑·분홍 사선 줄무늬 14개씩, 왼쪽에 보낸 친구와 받는 사람, 오른쪽에 동글이 우표.
 */
function Envelope({ style }: { style: ViewStyle }) {
  const stripes = Array.from({ length: 14 }, (_, i) => i);
  return (
    <View style={[style, styles.envelope]}>
      {stripes.map((i) => (
        <Image key={`t${i}`} source={{ uri: campImg(i === 13 ? 'book-stripe-end.svg' : i % 2 ? 'book-stripe-b.svg' : 'book-stripe-a.svg') }} style={imgAt(-2.45 + i * 15.19, 0, 14.21, 6.37)} />
      ))}
      {stripes.map((i) => (
        <Image key={`b${i}`} source={{ uri: campImg(i % 2 ? 'book-stripe-b.svg' : 'book-stripe-a.svg') }} style={imgAt(-2.45 + i * 15.19, 116.13, 14.21, 6.37)} />
      ))}
      <Text style={[styles.abs, { left: 15.68, top: 20.58 }, styles.envLabel]}>보낸 친구</Text>
      <Text dataSet={CAMP_FONT.hand} style={[styles.abs, { left: 15.68, top: 29.4 }, styles.envName]}>눈사람 동글이</Text>
      <Text style={[styles.abs, { left: 15.68, top: 57.82 }, styles.envLabel]}>받는 사람</Text>
      <Text dataSet={CAMP_FONT.hand} style={[styles.abs, { left: 15.68, top: 66.64 }, styles.envTo]}>아름 대원에게</Text>
      <View style={[at(140.63, 17.64, 39.2, 46.55), styles.stamp]}>
        <View style={[at(2.94 - 0.98, 2.94 - 0.98, 31.36, 38.71), styles.stampArt]}>
          <Image source={{ uri: campImg('book-stamp-donggeul.webp') }} resizeMode="cover" style={imgAt(-8.19, 0, 41.16, 41.16)} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  ink: { color: CAMP.ink },
  white: { color: CAMP.white },
  body: { color: BODY },
  lavender: { color: '#e0dbff' },
  pink: { color: '#c445e8' },
  center: { textAlign: 'center' },
  abs: { position: 'absolute' },
  // 칸 - 위 100 아래 110, 제목과 카드 사이 48.
  section: { paddingTop: 100, paddingBottom: 110 },
  sectionPhone: { paddingTop: 48, paddingBottom: 56 },
  inner: { alignItems: 'center', gap: 48 },
  innerPhone: { gap: 24 },
  head: { alignItems: 'center', gap: 14 },
  headPhone: { alignItems: 'center', gap: 8 },
  // 제목 - 56 보라, "여름을 선물"만 분홍. 글꼴은 Cafe24 Ssurround(CAMP_FONT.title).
  title: { ...ct(56, 73, '800'), color: CAMP.brand, textAlign: 'center' },
  titlePhone: { ...ct(26, 34, '800'), color: CAMP.brand, textAlign: 'center' },
  stackPhone: { gap: 16 },
  card: { borderRadius: 32 },
  cardShadow: webOnly({ filter: 'drop-shadow(0px 6px 9px rgba(74, 63, 154, 0.12))' }),
  scene: { borderRadius: 22, overflow: 'hidden' },
  chip: { position: 'absolute', paddingHorizontal: 18, paddingVertical: 7, borderRadius: 999 },
  // 그림책 표지 - 하늘색 700 바탕, 반지름 4.9, 그림자 두 겹.
  cover: { borderRadius: 4.943, overflow: 'hidden', backgroundColor: '#2f7cb0', ...webOnly({ boxShadow: '0px 3px 6px rgba(24, 16, 80, 0.25), 0px 14px 30px rgba(24, 16, 80, 0.45)' }) },
  spine: { backgroundColor: CAMP.neutral900, opacity: 0.18 },
  // 시안 손글씨 PDH는 나눔손글씨 펜(CAMP_FONT.hand)으로 대신한다. 표지 제목은 류류체(CAMP_FONT.book)다.
  coverTitle: { fontSize: 28.835, lineHeight: 28.835, fontWeight: '400', color: '#000000', letterSpacing: -0.29 },
  face: { borderRadius: 26, overflow: 'hidden' },
  bubble: { position: 'absolute', paddingHorizontal: 20, paddingVertical: 12, borderRadius: 20 },
  bubbleLeft: { borderBottomLeftRadius: 4 },
  bubbleRight: { borderBottomRightRadius: 4 },
  reply: { borderRadius: 32, backgroundColor: CAMP.brand },
  replyPhone: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 14, paddingHorizontal: 14, marginTop: 8, borderRadius: 22, backgroundColor: CAMP.brand },
  replyFacePhone: { width: 72, height: 72, marginTop: -28 },
  replyTextPhone: { flex: 1, minWidth: 0, gap: 2 },
  // 편지 봉투 - 노랑 50, 반지름 8.8.
  envelope: { borderRadius: 8.82, overflow: 'hidden', backgroundColor: '#fffcef', ...webOnly({ boxShadow: '0px 2.45px 5.88px rgba(38, 33, 46, 0.16)' }) },
  envLabel: { fontSize: 6.37, lineHeight: 9.6, fontWeight: '700', color: CAMP.neutral700 },
  envName: { fontSize: 12.25, lineHeight: 18.4, color: CAMP.neutral900 },
  envTo: { fontSize: 17.15, lineHeight: 25.7, color: CAMP.neutral900 },
  stamp: { backgroundColor: CAMP.white, borderWidth: 0.98, borderStyle: 'dashed', borderColor: '#97d2fd' },
  stampArt: { borderRadius: 1.96, overflow: 'hidden', backgroundColor: '#bfe4ff' },
});
