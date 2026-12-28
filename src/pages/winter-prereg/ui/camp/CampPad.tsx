import { Image, StyleSheet, Text, View, type ImageStyle } from 'react-native';

import { ArtBoard, CAMP, CAMP_FONT, CampSection, at, campImg, ct, pick, webOnly } from './camp-kit';

/** 그림 조각 위치. at()과 같고 Image 스타일 타입으로 맞춘다. */
const imgAt = (...args: Parameters<typeof at>) => at(...args) as ImageStyle;

/**
 * 고민 3 · 같은 패드, 다른 시간(Figma 3387:12309).
 * 혼자 보는 영상 카드(404×580)와 큐돌이와 읽는 그림책 카드(804×700)를 1232×700 그림판에 놓고,
 * 아래에 "그동안 부모님은 쉬세요" 카드를 둔다. 폰은 두 카드를 각자 폭에 맞춰 줄여 위아래로 쌓는다.
 */

const SUB = '#55506e';
const ACCENT = '#c445e8';
const SKY700 = '#2f7cb0';
const PURPLE500 = '#7550d3';

const hidden = { accessibilityElementsHidden: true, importantForAccessibility: 'no' } as const;

export function CampPad({ phone }: { phone: boolean }) {
  const titleSize = pick(phone, 56, 26);
  return (
    <CampSection
      phone={phone}
      bg="#e6ebff"
      style={[pick(phone, styles.pad, styles.padPhone), webOnly({ backgroundImage: 'linear-gradient(142.96deg, rgb(228, 241, 255) 14.286%, rgb(233, 226, 255) 85.714%)' })]}
    >
      <View style={[styles.wrap, phone && styles.wrapPhone]}>
        <View style={styles.head}>
          <Text accessibilityRole="header" aria-level={2} dataSet={CAMP_FONT.title} style={[styles.title, { fontSize: titleSize, lineHeight: Math.round(titleSize * 1.3) }]}>
            {'패드를 건네는 시간도\n'}
            <Text style={styles.accent}>의미 있게</Text>
            {' 보낼 수 있어요'}
          </Text>
          <Text style={[pick(phone, ct(24, 35, '700'), ct(15, 22, '700')), styles.sub, styles.center]}>
            아이에게는 내 말을 들어 줄 친구가, 부모님에게는 마음 편한 여유가 필요하니까요
          </Text>
        </View>

        {phone ? (
          <View style={styles.stack}>
            <ArtBoard width={404} height={580}>
              <VideoCard left={0} top={0} />
            </ArtBoard>
            <ArtBoard width={804} height={700}>
              <ReadCard left={0} top={0} />
            </ArtBoard>
          </View>
        ) : (
          <ArtBoard width={1232} height={700}>
            <VideoCard left={0} top={60} />
            <ReadCard left={428} top={0} />
            {/* 두 카드 사이 노란 화살표 */}
            <View {...hidden} style={[at(384, 316, 64, 64), styles.arrow]}>
              <Image source={{ uri: campImg('pad-icon-arrow.svg') }} style={imgAt(17, 17, 30, 30)} />
            </View>
          </ArtBoard>
        )}

        <RestCard phone={phone} />
      </View>
    </CampSection>
  );
}

/** 혼자 보는 영상(404×580). 회색 화면과 다음 영상 목록, 흘러가 버린 질문 칩. */
function VideoCard({ left, top }: { left: number; top: number }) {
  return (
    <View style={[at(left, top, 404, 580), styles.videoCard]}>
      <View style={[styles.chip, styles.abs, { left: 32, top: 32, backgroundColor: '#dedbe8' }]}>
        <Text style={[ct(20, 23, '800'), { color: SUB }]}>혼자 보는 영상</Text>
      </View>
      <Text style={[ct(26, 37, '800'), styles.abs, { left: 32, top: 92, color: '#6d6884' }]}>{'궁금한 게 생겨도\n영상은 그대로 흘러가요'}</Text>
      <Image {...hidden} source={{ uri: campImg('pad-video.svg') }} style={imgAt(32, 186, 340, 200)} />
      <View style={[at(32, 406, 96, 58), { backgroundColor: '#c9c5d8', borderRadius: 10 }]} />
      <View style={[at(144, 418, 190, 11), { backgroundColor: '#d2cedf', borderRadius: 5 }]} />
      <View style={[at(144, 440, 130, 9), { backgroundColor: '#e0ddea', borderRadius: 4 }]} />
      <View style={[at(32, 478, 96, 58), { backgroundColor: '#d6d3e1', borderRadius: 10 }]} />
      <View style={[at(144, 490, 150, 11), { backgroundColor: '#d2cedf', borderRadius: 5 }]} />
      <View style={[at(144, 512, 110, 9), { backgroundColor: '#e0ddea', borderRadius: 4 }]} />
      <View style={[styles.chip, styles.abs, styles.questionChip, { left: 176, top: 356 }]}>
        <Text style={[ct(19, 22, '800'), styles.ink]}>“응? 왜 그런 거야?”</Text>
      </View>
    </View>
  );
}

/** 큐돌이와 읽는 그림책(804×700). 보라 카드 안에 실제 대화 화면(WED-08)을 담은 태블릿. */
function ReadCard({ left, top }: { left: number; top: number }) {
  return (
    <View style={[at(left, top, 804, 700), styles.readCard]}>
      <View style={[styles.chip, styles.abs, { left: 36, top: 34, backgroundColor: '#ffe27a' }]}>
        <Text style={[ct(20, 23, '800'), styles.ink]}>큐돌이와 읽는 그림책</Text>
      </View>
      <Text dataSet={CAMP_FONT.title} style={[ct(32, 44, '800'), styles.abs, { left: 36, top: 94, color: CAMP.white }]}>{'아이가 물으면 멈추고,\n대답하며 이야기를 이어 가요'}</Text>

      <View {...hidden} style={[at(36, 206, 732, 412), styles.tablet]}>
        <View style={[at(14, 13, 704, 386), styles.screen]}>
          <View style={at(0, -5, 704, 396)}>
            <Image source={{ uri: campImg('pad-screen-bg.webp') }} resizeMode="cover" style={[imgAt(-7.33, -4.03, 718.67, 404.07), webOnly({ filter: 'blur(2.75px)' })]} />
            {/* 상단 바 - 홈, 일시정지 */}
            <View style={[at(33, 33, 32.27, 32.27), styles.roundBtn]}>
              <Image source={{ uri: campImg('pad-icon-home.svg') }} style={{ width: 16.13, height: 16.13 }} />
            </View>
            <View style={[at(638.73, 33, 32.27, 32.27), styles.roundBtn]}>
              <Image source={{ uri: campImg('pad-icon-pause.svg') }} style={{ width: 16.13, height: 16.13 }} />
            </View>
            {/* 이야기 상대 카드 - 여름이 생일날 */}
            <View style={[at(33, 77, 176, 188.47), styles.storyCard]}>
              <Image source={{ uri: campImg('pad-truck.webp') }} resizeMode="cover" style={imgAt(-1.1, -32.71, 176, 220.07)} />
            </View>
            <View style={[styles.abs, styles.tag, { left: 78.1, top: 252.63, backgroundColor: SKY700, borderWidth: 1.1, borderColor: CAMP.white }]}>
              <Text style={[styles.tagText, { fontSize: 11.73, lineHeight: 17.6 }]}>여름이 생일날</Text>
            </View>
            {/* 아이 말풍선 */}
            <View style={[styles.abs, { left: 370.33, top: 77, width: 286 }]}>
              <View style={styles.kidBubble}>
                <Text style={styles.kidText}>너는 왜 트럭 안에만 있어?</Text>
              </View>
              <Image source={{ uri: campImg('pad-tail-purple.svg') }} style={imgAt(283.98, 7.52, 15.77, 26.03)} />
            </View>
            {/* 동글이 말풍선 */}
            <View style={[styles.abs, { left: 231, top: 125.4, width: 425.33 }]}>
              <View style={styles.dongleBubble}>
                <Text style={styles.speaker}>동글이</Text>
                <Text style={styles.dongleText}>{'밖은 너무 더워서 내가 녹을 수 있거든.\n그래도 나도 한번은 나가 보려고 했어!'}</Text>
              </View>
              <Image source={{ uri: campImg('pad-tail-sky.svg') }} style={imgAt(-13.57, 20.9, 16.87, 27.13)} />
            </View>
            {/* 하단 버튼 */}
            <View style={[styles.abs, styles.bottomRow, { left: 236.13, top: 336.6 }]}>
              <View style={[styles.smallBtn, { backgroundColor: '#eae2fa', borderColor: PURPLE500 }]}>
                <Image source={{ uri: campImg('pad-icon-ask.svg') }} style={{ width: 17.6, height: 17.6 }} />
                <Text style={styles.smallBtnText}>더 물어볼래</Text>
              </View>
              <View style={[styles.smallBtn, { backgroundColor: '#ffe5d4', borderColor: '#fd7b26' }]}>
                <Image source={{ uri: campImg('pad-icon-photo.svg') }} style={{ width: 17.6, height: 17.6 }} />
                <Text style={styles.smallBtnText}>그때 사진 보기</Text>
              </View>
            </View>
            <View style={[at(609.4, 290.4, 61.6, 61.6), styles.qdoriBtn]}>
              <Image source={{ uri: campImg('pad-qdori.webp') }} style={imgAt(-1.83, -1.83, 62.7, 62.7)} />
            </View>
            <View style={[styles.abs, styles.tag, { left: 617.1, top: 340.63, backgroundColor: PURPLE500 }]}>
              <Text style={[styles.tagText, { fontSize: 9.53, lineHeight: 14.3 }]}>도와줘!</Text>
            </View>
          </View>
        </View>
      </View>

      <View style={[styles.abs, styles.canRow, { left: 162, top: 632 }]}>
        {['멈춰서 묻고', '내 말로 대답하고', '다시 이야기 속으로'].map((label) => (
          <View key={label} style={[styles.chip, { backgroundColor: '#7663ff' }]}>
            <Text style={[ct(18, 21, '800'), { color: CAMP.white }]}>{label}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const REST = [
  { label: '커피 한 잔', icon: 'pad-coffee.svg', bg: '#fff1c9' },
  { label: '저녁 준비', icon: 'pad-pot.svg', bg: '#ffe3ec' },
  { label: '밀린 책 읽기', icon: 'pad-book.svg', bg: '#ddf6ea' },
];

/** 그동안 부모님은 쉬세요(1232×236). 보호자 그림, 안내 글, 쉬는 시간 세 칸. */
function RestCard({ phone }: { phone: boolean }) {
  const headSize = pick(phone, 36, 22);
  return (
    <View style={[styles.rest, phone && styles.restPhone]}>
      <View style={[styles.restLeft, phone && styles.restLeftPhone]}>
        <View {...hidden} style={[styles.avatar, phone && styles.avatarPhone]}>
          <Image source={{ uri: campImg('pad-mom.webp') }} style={phone ? imgAt(2.7, 9, 84.6, 84.6) : imgAt(5.28, 17.6, 165.44, 165.44)} />
        </View>
        <View style={styles.restText}>
          <Text dataSet={CAMP_FONT.title} style={[styles.restHead, { fontSize: headSize, lineHeight: Math.round(headSize * 1.35) }]}>
            {'그동안 부모님은 '}
            <Text style={styles.accent}>쉬세요</Text>
          </Text>
          <Text style={[pick(phone, ct(21, 30, '700'), ct(14, 20, '700')), styles.sub]}>
            {phone ? '저녁을 준비해도, 커피를 마셔도 괜찮아요. 아이가 나눈 이야기는 모두 리포트로 확인할 수 있어요.' : '저녁을 준비해도, 커피를 마셔도 괜찮아요.\n아이가 나눈 이야기는 모두 리포트로\n확인할 수 있어요.'}
          </Text>
        </View>
      </View>
      <View style={[styles.tiles, phone && styles.tilesPhone]}>
        {REST.map((item) => (
          <View key={item.label} style={[styles.tile, { backgroundColor: item.bg }, phone && styles.tilePhone]}>
            <Image {...hidden} source={{ uri: campImg(item.icon) }} style={phone ? styles.tileIconPhone : styles.tileIcon} />
            <Text style={[pick(phone, ct(20, 29, '800'), ct(14, 20, '800')), styles.ink, styles.center]}>{item.label}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  abs: { position: 'absolute' },
  pad: { paddingVertical: 110 },
  padPhone: { paddingVertical: 56 },
  wrap: { alignItems: 'center', gap: 48 },
  wrapPhone: { gap: 24 },
  head: { alignItems: 'center', gap: 16 },
  title: { color: CAMP.ink, fontWeight: '800', textAlign: 'center' },
  accent: { color: ACCENT },
  ink: { color: CAMP.ink },
  sub: { color: SUB },
  center: { textAlign: 'center' },
  stack: { width: '100%', gap: 16 },
  chip: { alignSelf: 'flex-start', paddingHorizontal: 18, paddingVertical: 8, borderRadius: 999 },
  questionChip: { backgroundColor: CAMP.white, boxShadow: '0px 5px 14px 0px rgba(27, 17, 96, 0.14)' },
  videoCard: { backgroundColor: '#f4f3f8', borderRadius: 32 },
  readCard: { backgroundColor: CAMP.brand, borderRadius: 36, ...webOnly({ filter: 'drop-shadow(0px 16px 20px rgba(27, 17, 96, 0.26))' }) },
  arrow: { backgroundColor: '#ffe27a', borderRadius: 32, ...webOnly({ filter: 'drop-shadow(0px 6px 7px rgba(27, 17, 96, 0.2))' }) },
  tablet: { backgroundColor: '#1b1446', borderRadius: 30, ...webOnly({ filter: 'drop-shadow(0px 16px 17px rgba(27, 17, 96, 0.4))' }) },
  screen: { backgroundColor: CAMP.white, borderRadius: 18, overflow: 'hidden' },
  roundBtn: { alignItems: 'center', justifyContent: 'center', borderRadius: 16.13, borderWidth: 1.1, borderColor: CAMP.white, backgroundColor: PURPLE500 },
  storyCard: { backgroundColor: '#f3f0f7', borderWidth: 1.1, borderColor: CAMP.white, borderRadius: 17.6, overflow: 'hidden' },
  tag: { paddingHorizontal: 8.8, paddingVertical: 2.93, borderRadius: 13.2 },
  tagText: { fontWeight: '800', color: CAMP.white },
  kidBubble: { width: 286, paddingHorizontal: 12.1, paddingVertical: 11, borderRadius: 13.2, borderWidth: 1.1, borderColor: PURPLE500, backgroundColor: '#eae2fa' },
  kidText: { fontSize: 10.27, lineHeight: 15.4, fontWeight: '700', color: CAMP.neutral900 },
  dongleBubble: {
    width: 425.33,
    gap: 2.2,
    paddingHorizontal: 22,
    paddingVertical: 13.2,
    borderRadius: 17.6,
    borderWidth: 2.2,
    borderColor: '#5eb6f6',
    backgroundColor: CAMP.white,
    ...webOnly({ filter: 'drop-shadow(0px 3.667px 0px rgba(0, 0, 0, 0.25))' }),
  },
  speaker: { fontSize: 9.53, lineHeight: 14.3, fontWeight: '700', color: SKY700 },
  dongleText: { fontSize: 16.13, lineHeight: 24.2, fontWeight: '800', color: CAMP.neutral900 },
  bottomRow: { flexDirection: 'row', gap: 8.8, alignItems: 'center' },
  smallBtn: { flexDirection: 'row', alignItems: 'center', gap: 5.13, height: 26.4, paddingLeft: 4.4, paddingRight: 11.73, borderRadius: 13.2, borderWidth: 1.1 },
  smallBtnText: { fontSize: 13.2, lineHeight: 19.8, fontWeight: '700', color: CAMP.neutral900 },
  qdoriBtn: { backgroundColor: '#fffdf8', borderWidth: 1.1, borderColor: '#e8e2ee', borderRadius: 366, overflow: 'hidden' },
  canRow: { flexDirection: 'row', gap: 10 },
  // 쉬는 시간 카드 - 흰 바탕, 반지름 36, 높이 236. 안쪽 좌우 40, 그림과 글 사이 32.
  rest: {
    width: '100%',
    maxWidth: 1232,
    minHeight: 236,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 24,
    paddingLeft: 40,
    paddingRight: 42,
    paddingVertical: 30,
    borderRadius: 36,
    backgroundColor: CAMP.white,
    ...webOnly({ filter: 'drop-shadow(0px 8px 12px rgba(27, 17, 96, 0.08))' }),
  },
  restPhone: { flexDirection: 'column', alignItems: 'stretch', minHeight: 0, gap: 16, paddingHorizontal: 18, paddingVertical: 20, borderRadius: 24 },
  // 태블릿 폭에서 글이 한두 글자씩 꺾이지 않게 글 쪽에 기본 폭을 준다.
  restLeft: { flexDirection: 'row', alignItems: 'center', gap: 32, flexShrink: 1, flexGrow: 1, flexBasis: 420 },
  restLeftPhone: { gap: 14, flexBasis: 'auto' },
  avatar: { width: 176, height: 176, borderRadius: 88, backgroundColor: '#e7deff', overflow: 'hidden' },
  avatarPhone: { width: 90, height: 90, borderRadius: 45 },
  restText: { flexShrink: 1, gap: 10 },
  restHead: { color: CAMP.ink, fontWeight: '800' },
  tiles: { flexDirection: 'row', gap: 16 },
  tilesPhone: { gap: 8 },
  tile: { width: 156, height: 168, borderRadius: 26, alignItems: 'center', paddingTop: 20, gap: 12 },
  tilePhone: { flex: 1, width: 'auto', height: 'auto', paddingTop: 12, paddingBottom: 12, gap: 6, borderRadius: 18 },
  tileIcon: { width: 88, height: 88 },
  tileIconPhone: { width: 52, height: 52 },
});
