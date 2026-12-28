import { Image, Pressable, StyleSheet, Text, View, type ImageStyle } from 'react-native';

import { ArtBoard, CAMP, CAMP_FONT, CampSection, at, campImg, ct, pick, webOnly } from './camp-kit';
/** 그림 조각 위치. at()은 View 스타일이라 Image에 넣을 때 형을 맞춘다. */const atImg = (...args: Parameters<typeof at>) => at(...args) as ImageStyle;

/**
 * 4 · 아이의 기록(Figma 3371:12499). 제목 아래 보호자 리포트 카드와 디지털 모험록 카드가 놓인다.
 * 카드 그림(태블릿, 펼친 모험록)은 시안 좌표 그대로 그림판에 그리고, 글은 카드 안 흐름으로 둔다.
 * 카드에는 따로 버튼이 없어 카드 전체를 누르면 예시 화면이 열린다.
 */
export function CampRecord({ phone, onOpenReport, onOpenBook }: { phone: boolean; onOpenReport: () => void; onOpenBook: () => void }) {
  return (
    <CampSection phone={phone} bg={CAMP.white} style={pick(phone, styles.sectionDesk, styles.sectionPhone)}>
      <View style={[styles.head, phone && styles.headPhone]}>
        <Text accessibilityRole="header" aria-level={2} dataSet={CAMP_FONT.title} style={[pick(phone, ct(56, 73, '800'), ct(26, 34, '800')), styles.brand, styles.center]}>
          {'방학이 끝나도\n아이의 '}
          <Text style={styles.pink}>말과 작품</Text>
          이 남아요
        </Text>
        <Text style={[pick(phone, ct(24, 34, '700'), ct(15, 22, '700')), styles.ink, styles.center]}>
          의미 있게 보냈는지, 아이가 남긴 기록으로 확인해 보세요
        </Text>
      </View>

      <View style={phone ? styles.gap16 : styles.gap24}>
        {/* 보호자용 주간 독서 리포트 */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="주간 보호자 리포트 예시 자세히 보기"
          onPress={onOpenReport}
          style={({ pressed }) => [styles.card, phone && styles.cardPhone, webOnly({ backgroundImage: 'linear-gradient(90deg, #d5ecff, #e3e0ff)' }), pressed && styles.pressed]}
        >
          <View style={[styles.copy, phone ? styles.copyPhone : styles.copyReport]}>
            <View style={styles.target}>
              <View style={[styles.chip, { backgroundColor: '#ffdb5c' }]}>
                <Text style={[pick(phone, ct(17, 26), ct(13, 20)), { color: '#6a530e' }]}>주말</Text>
              </View>
              <Text style={[pick(phone, ct(20, 30), ct(14, 21)), { color: '#6a530e' }]}>부모님을 위한 주간 독서 리포트</Text>
            </View>
            <Text style={[pick(phone, ct(32, 42, '800'), ct(21, 29, '800')), styles.ink]}>{'수박 껍질을 보고\n미끄럼틀을 떠올렸대요'}</Text>
            <Text style={[pick(phone, ct(20, 30, '400'), ct(14, 22, '400')), styles.body]}>
              {phone
                ? '아이가 어떤 장면에서 무슨 말을 했는지, 그림에 어떤 생각을 더했는지 매주 확인해요. 아이와 이어서 나눌 질문도 받아 보세요.'
                : '아이가 어떤 장면에서 무슨 말을 했는지,\n그림에 어떤 생각을 더했는지 매주 확인해요.\n아이와 이어서 나눌 질문도 받아 보세요.'}
            </Text>
          </View>
          <View style={phone ? styles.artPhone : styles.artReport}>
            <ArtBoard width={714} height={508}>
              <ReportTablet />
            </ArtBoard>
          </View>
        </Pressable>

        {/* 아이용 서재 속 디지털 모험록 */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="디지털 모험록 예시 펼쳐 보기"
          onPress={onOpenBook}
          style={({ pressed }) => [styles.card, phone ? styles.cardPhone : styles.cardBook, webOnly({ backgroundImage: 'linear-gradient(90deg, #ffe3ee, #f1e1ff)' }), pressed && styles.pressed]}
        >
          <View style={phone ? styles.artPhone : styles.artBook}>
            <ArtBoard width={712} height={512}>
              <OpenRecordBook />
            </ArtBoard>
          </View>
          <View style={[styles.copy, phone ? styles.copyPhone : styles.copyBook]}>
            <View style={styles.target}>
              <View style={[styles.chip, { backgroundColor: '#ff9cb2' }]}>
                <Text style={[pick(phone, ct(17, 26), ct(13, 20)), { color: '#6a1a2f' }]}>매주</Text>
              </View>
              <Text style={[pick(phone, ct(20, 30), ct(14, 21)), { color: '#922742' }]}>아이를 위한 디지털 모험록</Text>
            </View>
            <Text style={[pick(phone, ct(32, 42, '800'), ct(21, 29, '800')), styles.ink]}>{'내가 건넨 질문과 선물이\n한 주에 두 쪽씩 쌓여요'}</Text>
            <Text style={[pick(phone, ct(20, 30, '400'), ct(14, 22, '400')), styles.body]}>
              {phone
                ? '왼쪽에는 동글이에게 한 질문, 오른쪽에는 내가 만든 선물과 동글이의 답장이 담겨요. 서재의 ‘내 작품’에서 함께 펼쳐 보세요.'
                : '왼쪽에는 동글이에게 한 질문,\n오른쪽에는 내가 만든 선물과 동글이의\n답장이 담겨요. 서재의 ‘내 작품’에서\n함께 펼쳐 보세요.'}
            </Text>
          </View>
        </Pressable>
      </View>
    </CampSection>
  );
}

/** 태블릿 속 실제 주간 리포트(3425:12171). 714×508 시안 좌표. */
function ReportTablet() {
  return (
    <View style={[at(0, 0, 714, 508), styles.tablet, webOnly({ filter: 'drop-shadow(0px 18px 20px rgba(42, 35, 80, 0.3))' })]}>
      <View style={[at(16, 16, 682, 476), styles.screen]}>
        <View style={[at(18, 16, 646, 444.6), styles.binder]}>
          <View style={[styles.miniChip, { position: 'absolute', left: 27.3, top: 10.5 }]}>
            <Text style={[ct(8.9, 12.5), styles.n900]}>그림책 모험대 1기 · 1주차</Text>
          </View>
          <Text style={[ct(17.8, 25, '800'), styles.n900, { position: 'absolute', left: 27.3, top: 30.4 }]}>아름이의 첫 번째 그림책 모험</Text>
          <Image source={{ uri: campImg('record-qdori-read.webp') }} resizeMode="cover" style={atImg(529.6, -3.2, 73.8, 73.8)} />
          <View style={[at(27.3, 204.5, 591.5, 230.7), styles.paperBack2]} />
          <View style={[at(21, 199.3, 604, 230.7), styles.paperBack1]} />

          {/* 위 종이: 이번 주 아이의 한 장면 */}
          <View style={[at(14.7, 64, 616.6, 112.2), styles.paper]}>
            <View style={[at(21, 10.5, 22.5, 22.5), styles.num]}>
              <Text style={[ct(8.9, 12.5), styles.white]}>01</Text>
            </View>
            <Text style={[ct(14.7, 20.5, '800'), styles.n900, { position: 'absolute', left: 51.4, top: 11 }]}>이번 주 아이의 한 장면</Text>
            <View style={[at(21, 39.9, 574.7, 51.4), styles.quote]}>
              <Text style={[ct(8.9, 12.5), styles.body]}>금요일, 수박 수영장을 만들다가</Text>
              <Text style={[ct(17.8, 25, '800'), styles.n900]}>“수박 껍질로 미끄럼틀도 만들어 줘!”</Text>
            </View>
          </View>

          {/* 아래 종이: 두 장의 사진 */}
          <View style={[at(14.7, 193, 616.6, 231.8), styles.paper]}>
            <Polaroid left={57.6} rotate={-1.6} image="record-winter-gift.webp" day="월요일" dayColor="#2f7cb0" title="동글이가 선물한 겨울" />
            <View style={[at(141.1, 15, 62.9, 16.8, 3.2), { backgroundColor: '#97d2fd' }]} />
            <Polaroid left={328.2} rotate={1.6} image="record-summer-gift.webp" day="금요일" dayColor="#b84e0d" title="아름이가 선물한 여름" />
            <View style={[at(412.6, 14.5, 62.9, 16.8, -3.2), { backgroundColor: '#ffa66b' }]} />
            <Text style={[ct(10.5, 14.7), { color: '#3f3846', position: 'absolute', left: 206.1, top: 204.5 }]}>아름이가 동글이에게 수박 수영장을 선물했어요.</Text>
          </View>

          <Image source={{ uri: campImg('record-ring1.svg') }} style={atImg(81.3, 162.6, 14.7, 44)} />
          <Image source={{ uri: campImg('record-ring2.svg') }} style={atImg(315.7, 162.6, 14.7, 44)} />
          <Image source={{ uri: campImg('record-ring3.svg') }} style={atImg(550, 162.6, 14.7, 44)} />
        </View>
      </View>
    </View>
  );
}

function Polaroid({ left, rotate, image, day, dayColor, title }: { left: number; rotate: number; image: string; day: string; dayColor: string; title: string }) {
  return (
    <View style={[at(left, 21, 230.7, 174.5, rotate), styles.polaroid, webOnly({ filter: 'drop-shadow(0px 4.2px 5.2px rgba(26, 13, 64, 0.18))' })]}>
      <Image source={{ uri: campImg(image) }} resizeMode="cover" style={styles.polaroidImage} />
      <View style={styles.polaroidText}>
        <Text style={[ct(9.4, 10.5), { color: dayColor }]}>{day}</Text>
        <Text style={[ct(12.6, 15.7), styles.n900]}>{title}</Text>
      </View>
    </View>
  );
}

/** 펼친 디지털 모험록(3425:12213)과 아래 동글이 답장(3425:12241). 712×512 시안 좌표. */
function OpenRecordBook() {
  return (
    <>
      <Image source={{ uri: campImg('record-cover-left.svg') }} style={atImg(-15.3, -14, 379.5, 480)} />
      <Image source={{ uri: campImg('record-cover-right.svg') }} style={atImg(349.9, -14, 380.4, 480)} />
      <Image source={{ uri: campImg('record-sheet-l1.svg') }} style={atImg(4.5, 9, 350, 441)} />
      <Image source={{ uri: campImg('record-sheet-r1.svg') }} style={atImg(357.5, 9, 350, 441)} />
      <Image source={{ uri: campImg('record-sheet-l2.svg') }} style={atImg(6, 6, 350, 441)} />
      <Image source={{ uri: campImg('record-sheet-r2.svg') }} style={atImg(356, 6, 350, 441)} />
      <Image source={{ uri: campImg('record-sheet-l1.svg') }} style={atImg(7.5, 3, 350, 441)} />
      <Image source={{ uri: campImg('record-sheet-r1.svg') }} style={atImg(354.5, 3, 350, 441)} />
      <Image source={{ uri: campImg('record-page-left.svg') }} style={atImg(6, 0, 350, 441)} />
      <Image source={{ uri: campImg('record-page-right.svg') }} style={atImg(356, 0, 350, 441)} />

      <BookPage left={32} chip="내가 만난 이야기" chipBg="#ddf1ff" chipColor="#236089" title="눈사람은 여름에 뭘 할까?" image="record-truck.webp" quote="“너는 왜 트럭 안에만 있어?”" />
      <BookPage left={386} chip="내가 더한 이야기" chipBg="#ffe0e8" chipColor="#bc3857" title="동글이의 수박 수영장" image="record-summer-gift.webp" quote={'“수박 껍질로 미끄럼틀도\n만들어 줘!”'} />

      <View style={[styles.reply, { position: 'absolute', left: 163, top: 426 }, webOnly({ boxShadow: '0px 8px 20px rgba(42, 35, 80, 0.18)' })]}>
        <Image source={{ uri: campImg('record-donggeul.webp') }} style={styles.replyFace} accessibilityElementsHidden importantForAccessibility="no" />
        <Text dataSet={CAMP_FONT.title} style={[ct(23, 30, '800'), styles.ink]}>“나한테도 여름이 생겼네.”</Text>
      </View>
    </>
  );
}

function BookPage({ left, chip, chipBg, chipColor, title, image, quote }: { left: number; chip: string; chipBg: string; chipColor: string; title: string; image: string; quote: string }) {
  return (
    <View style={at(left, 30, 294, 370)}>
      <View style={[styles.bookChip, { backgroundColor: chipBg }]}>
        <Text style={[ct(16, 20, '800'), { color: chipColor }]}>{chip}</Text>
      </View>
      <Text dataSet={CAMP_FONT.title} style={[ct(22, 31, '800'), styles.ink, styles.center, { marginTop: 10 }]}>{title}</Text>
      <Image source={{ uri: campImg(image) }} resizeMode="cover" style={styles.bookImage} />
      <Text style={[ct(18, 25, '800'), styles.ink, styles.center, { marginTop: 18 }]}>{quote}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  ink: { color: CAMP.ink },
  brand: { color: CAMP.brand },
  pink: { color: '#c445e8' },
  body: { color: CAMP.neutral700 },
  n900: { color: CAMP.neutral900 },
  white: { color: CAMP.white },
  center: { textAlign: 'center' },
  pressed: { opacity: 0.92 },
  gap16: { gap: 16 },
  gap24: { gap: 24 },
  // 칸 - 위 110, 아래 120, 제목과 카드 사이 48.
  sectionDesk: { paddingTop: 110, paddingBottom: 120 },
  sectionPhone: { paddingTop: 48, paddingBottom: 56 },
  head: { alignItems: 'center', gap: 14, marginBottom: 48 },
  headPhone: { gap: 8, marginBottom: 24 },
  // 카드 - 1232×600, 반지름 32. 글은 왼쪽 56에서 시작한다.
  card: { flexDirection: 'row', alignItems: 'center', height: 600, paddingLeft: 56, borderRadius: 32, overflow: 'hidden', backgroundColor: '#dce6ff' },
  cardBook: { paddingLeft: 56, backgroundColor: '#f8e2f6' },
  cardPhone: { flexDirection: 'column', alignItems: 'stretch', height: 'auto', paddingLeft: 18, paddingRight: 18, paddingVertical: 22, gap: 16, borderRadius: 20 },
  copy: { gap: 20, alignItems: 'flex-start' },
  copyReport: { flexBasis: 414, flexShrink: 1, minWidth: 300 },
  copyBook: { marginLeft: 68, paddingRight: 24, flexShrink: 1, minWidth: 300 },
  copyPhone: { gap: 10 },
  target: { flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' },
  chip: { paddingHorizontal: 16, paddingVertical: 4, borderRadius: 999 },
  artReport: { flex: 1, maxWidth: 714, minWidth: 0 },
  // 시안은 책이 카드 위에서 62 내려와 있다. 가운데 정렬에서 아래로 36을 더 민다.
  artBook: { flex: 1, maxWidth: 712, minWidth: 0, marginTop: 36 },
  artPhone: { width: '100%' },
  // 태블릿 그림
  tablet: { backgroundColor: CAMP.ink, borderRadius: 36 },
  screen: { backgroundColor: '#bfe4ff', borderRadius: 22, overflow: 'hidden' },
  binder: { backgroundColor: '#5eb6f6', borderRadius: 25.2 },
  miniChip: { paddingHorizontal: 8.4, paddingVertical: 2.1, borderRadius: 999, backgroundColor: '#ffd447' },
  paperBack2: { backgroundColor: '#ddf1ff', borderRadius: 14.7 },
  paperBack1: { backgroundColor: '#f3f0f7', borderRadius: 14.7 },
  paper: { backgroundColor: CAMP.white, borderRadius: 16.8 },
  num: { backgroundColor: '#7550d3', borderRadius: 7.3, alignItems: 'center', justifyContent: 'center' },
  quote: { backgroundColor: '#ffeea8', borderRadius: 12.6, paddingLeft: 16.8, paddingTop: 5.2 },
  polaroid: { backgroundColor: CAMP.white, borderRadius: 6.3, paddingTop: 9.4, paddingHorizontal: 9.4, paddingBottom: 10.5, gap: 7.3, alignItems: 'center' },
  polaroidImage: { width: '100%', height: 117.5, borderRadius: 4.2 },
  polaroidText: { alignItems: 'center', gap: 1 },
  // 모험록 그림
  bookChip: { alignSelf: 'center', paddingHorizontal: 16, paddingVertical: 5, borderRadius: 999 },
  bookImage: { width: 294, height: 214, borderRadius: 16, marginTop: 11 },
  reply: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingLeft: 18, paddingRight: 30, paddingVertical: 12, borderRadius: 999, backgroundColor: CAMP.white },
  replyFace: { width: 60, height: 60 },
});
