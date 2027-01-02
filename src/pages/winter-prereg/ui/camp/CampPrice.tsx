import { Image, Pressable, StyleSheet, Text, View, type ImageStyle } from 'react-native';

import { WINTER_PRICES, WINTER_PRICE_ANCHOR } from '../winter-prices';
import { ArtBoard, CAMP, CAMP_FONT, CampSection, at, campImg, ct, pick, webOnly } from './camp-kit';
/** 그림 조각 위치. at()은 View 스타일이라 Image에 넣을 때 형을 맞춘다. */const atImg = (...args: Parameters<typeof at>) => at(...args) as ImageStyle;

/**
 * 5 · 이용권 사전 신청(Figma 3371:12512). 리본 달린 선물 상자 안에 두 이용권과 프리미엄 책 안내가 들어 있다.
 * 금액과 할인 글자는 WINTER_PRICES에서만 가져온다. 시안 숫자가 바뀌어도 여기서는 손대지 않는다.
 * 판매 기간(sale)에는 사전 신청 문구를 구매 문구로 바꾼다.
 */
export function CampPrice({ phone, sale, applied, onApply }: { phone: boolean; sale: boolean; applied: boolean; onApply: () => void }) {
  const button = sale ? '이용권 구매하기' : applied ? '내 사전 신청 보기' : '사전 신청하고 할인받기';
  // 할인은 사전 신청한 이메일로 구매할 때만 붙는다(피그마 CAMP-01F·PAY-01C). 판매 기간 문구도 그 조건을 붙인다.
  const headline = sale ? `사전 신청한 이메일로 구매하면 최대 ${WINTER_PRICES.PREMIUM.discount}` : `1월 3일까지 신청하면 최대 ${WINTER_PRICES.PREMIUM.discount}`;
  return (
    <CampSection phone={phone} bg="#e6e4ff" nativeID={WINTER_PRICE_ANCHOR} style={pick(phone, styles.sectionDesk, styles.sectionPhone)}>
      <View style={[styles.head, phone && styles.headPhone]}>
        <Text accessibilityRole="header" aria-level={2} dataSet={CAMP_FONT.title} style={[pick(phone, ct(56, 73, '800'), ct(26, 34, '800')), styles.brand, styles.center]}>
          {'우리 아이 겨울방학,\n지금 '}
          <Text style={styles.pink}>미리 준비</Text>
          해 두세요
        </Text>
        <Text style={[pick(phone, ct(24, 34, '700'), ct(15, 22, '700')), styles.ink, styles.center]}>
          {sale ? '1월 11일까지 모험대 이용권을 구매할 수 있어요' : '모험대 이용권 사전 신청은 무료예요'}
        </Text>
      </View>

      {/* 선물 상자 */}
      <View style={[styles.box, phone && styles.boxPhone, webOnly({ filter: 'drop-shadow(0px 6px 0px rgba(142, 134, 216, 0.35))' })]}>
        <View style={[styles.boxHead, phone && styles.boxHeadPhone, webOnly({ backgroundImage: 'linear-gradient(90deg, #dd6cf2, #8a5bfa)' })]}>
          <Text dataSet={CAMP_FONT.title} style={[pick(phone, ct(34, 48, '800'), ct(18, 25, '800')), styles.white, styles.center]}>{headline}</Text>
        </View>

        <View style={[styles.boxBody, phone && styles.boxBodyPhone]}>
          <View style={[styles.cards, phone && styles.cardsPhone]}>
            {(['BASIC', 'PREMIUM'] as const).map((key) => {
              const item = WINTER_PRICES[key];
              const premium = key === 'PREMIUM';
              return (
                <View key={key} style={[styles.card, phone && styles.cardPhone, { borderColor: premium ? '#d9b8ff' : '#cfcbff' }]}>
                  <View style={styles.nameRow}>
                    <Text style={[pick(phone, ct(24, 36), ct(17, 26)), styles.n900]}>{item.name}</Text>
                    <View style={[styles.chip, phone && styles.chipPhone]}>
                      <Text style={[pick(phone, ct(17, 26, '800'), ct(13, 20, '800')), styles.white]}>{item.discount}</Text>
                    </View>
                  </View>
                  <View style={[styles.priceRow, phone && styles.priceRowPhone]}>
                    <Text
                      accessibilityLabel={`정가 ${item.regular}`}
                      style={[pick(phone, ct(24, 34), ct(16, 24)), styles.muted, styles.strike]}
                    >
                      {item.regular}
                    </Text>
                    <Text
                      accessibilityLabel={`${sale ? '할인가' : '사전 신청가'} ${item.prereg}`}
                      dataSet={CAMP_FONT.title}
                      style={[pick(phone, ct(52, 66, '800'), ct(30, 40, '800')), { color: premium ? '#c445e8' : CAMP.brand }]}
                    >
                      {item.prereg}
                    </Text>
                  </View>
                  <Text style={[pick(phone, ct(20, 30, '400'), ct(14, 22, '400')), styles.body]}>{item.desc.join('\n')}</Text>
                </View>
              );
            })}
          </View>

          {/* 프리미엄에서만 받는 책 */}
          <View style={[styles.panel, phone && styles.panelPhone]}>
            <View style={[styles.panelCopy, phone && styles.panelCopyPhone]}>
              <Text style={[pick(phone, ct(17, 26), ct(13, 20)), { color: '#6a530e' }]}>오직 프리미엄에서만</Text>
              <Text dataSet={CAMP_FONT.title} style={[pick(phone, ct(31, 41, '800'), ct(21, 29, '800')), styles.n900]}>
                {'우리 아이가 겪은 이야기가\n'}
                <Text style={styles.pink}>한 권의 책</Text>이 돼요
              </Text>
              <Text style={[pick(phone, ct(18.8, 29, '400'), ct(14, 22, '400')), styles.body]}>
                {phone
                  ? '아이가 건넨 질문과 떠올린 생각, 직접 만든 선물까지 아이 이름이 적힌 책에 담아요. 사전 신청가에서 3만 원을 더하면 아이 한 명의 맞춤 PDF와 실물책 한 권을 보내 드려요.'
                  : '아이가 건넨 질문과 떠올린 생각, 직접 만든\n선물까지 아이 이름이 적힌 책에 담아요.\n사전 신청가에서 3만 원을 더하면 아이 한 명의\n맞춤 PDF와 실물책 한 권을 보내 드려요.'}
              </Text>
            </View>
            <View style={[styles.mockup, phone && styles.mockupPhone, webOnly({ backgroundImage: 'linear-gradient(150deg, #c9e9e1 14%, #b2ddd3 86%)' })]}>
              <ArtBoard width={704} height={410}>
                <BookMockup />
              </ArtBoard>
            </View>
          </View>

          <Text style={[pick(phone, ct(20, 30, '400'), ct(13, 20, '400')), styles.note, styles.center]}>
            {sale
              ? '1월 11일 23:59까지 구매할 수 있어요. 사전 신청한 이메일로 로그인하면 할인이 적용돼요. 자동 결제되지 않아요.'
              : '사전 신청은 무료예요. 신청한 이메일로 로그인하거나 가입해 1월 11일까지 구매를 결정하세요. 자동 결제되지 않아요.'}
          </Text>

          <Pressable
            accessibilityRole="button"
            onPress={onApply}
            style={({ pressed }) => [
              styles.cta,
              phone && styles.ctaPhone,
              webOnly({ backgroundImage: 'linear-gradient(180deg, #ffa23f, #ff7a1a)', filter: `drop-shadow(0px 6px 0px ${CAMP.orangeShadow})` }),
              pressed && styles.pressed,
            ]}
          >
            <Text style={[pick(phone, ct(26, 32, '800'), ct(18, 24, '800')), styles.white]}>{button}</Text>
            <Image source={{ uri: campImg('price-arrow.svg') }} style={phone ? styles.arrowPhone : styles.arrow} accessibilityElementsHidden importantForAccessibility="no" />
          </Pressable>
        </View>

        {/* 상자 위 리본. 가운데에서 상자 위로 84 올라온다. */}
        <Image
          source={{ uri: campImg('price-ribbon.svg') }}
          style={[styles.ribbon, phone && styles.ribbonPhone]}
          accessibilityElementsHidden
          importantForAccessibility="no"
        />
      </View>
    </CampSection>
  );
}

/** 실물책 목업(3439:12101). 덮은 책과 펼친 책. 704×410 시안 좌표. 손글씨는 시안대로 류류체(CAMP_FONT.book)다. */
function BookMockup() {
  return (
    <>
      {/* 덮은 책 */}
      <View style={at(44.9, 52.7, 200, 262, -4)}>
        <View style={[at(5, 7, 200, 262), styles.backCover, webOnly({ boxShadow: '16px 22px 34px rgba(31, 74, 69, 0.28), 3px 4px 6px rgba(31, 74, 69, 0.22)' })]} />
        <View style={[at(4, 6, 199, 261), styles.sheetDark]} />
        <View style={[at(3, 4.8, 199, 261), styles.sheetLight]} />
        <View style={[at(2, 3.6, 199, 261), styles.sheetDark]} />
        <View style={[at(1, 2.4, 199, 261), styles.sheetLight]} />
        <View style={[at(0, 0, 200, 262), styles.cover, webOnly({ backgroundImage: 'linear-gradient(180deg, #ffffff, #f8f7f3)' })]} />
        <View style={[at(9, 0, 7, 262), webOnly({ backgroundImage: 'linear-gradient(90deg, rgba(138,135,126,0), rgba(138,135,126,0.22), rgba(255,255,255,0))' })]} />
        <Text dataSet={CAMP_FONT.book} style={[ct(25, 25, '400'), styles.ink, { position: 'absolute', left: 30, top: 22, width: 150 }]}>{'아름이의\n그림책 모험록'}</Text>
        <Image source={{ uri: campImg('price-cover.webp') }} resizeMode="cover" style={[atImg(30, 90, 146, 146), styles.r2]} />
      </View>

      {/* 펼친 책 */}
      <View style={at(266.1, 75.6, 400, 270, 4)}>
        <Image source={{ uri: campImg('price-book-shadow.svg') }} style={atImg(-22, -10, 472, 342)} />
        <Image source={{ uri: campImg('price-sheet-l1.svg') }} style={atImg(-4.8, 3.6, 200, 271.5)} />
        <Image source={{ uri: campImg('price-sheet-r1.svg') }} style={atImg(204.8, 3.6, 200, 271.5)} />
        <Image source={{ uri: campImg('price-sheet-l2.svg') }} style={atImg(-3.2, 2.4, 200, 271.5)} />
        <Image source={{ uri: campImg('price-sheet-r2.svg') }} style={atImg(203.2, 2.4, 200, 271.5)} />
        <Image source={{ uri: campImg('price-sheet-l1.svg') }} style={atImg(-1.6, 1.2, 200, 271.5)} />
        <Image source={{ uri: campImg('price-sheet-r1.svg') }} style={atImg(201.6, 1.2, 200, 271.5)} />
        <Image source={{ uri: campImg('price-page-left.svg') }} style={atImg(0, 0, 200, 271.5)} />
        <Image source={{ uri: campImg('price-page-right.svg') }} style={atImg(200, 0, 200, 271.5)} />
        <Image source={{ uri: campImg('record-truck.webp') }} resizeMode="cover" style={[atImg(18, 24, 76, 96), styles.r15]} />
        <Image source={{ uri: campImg('price-photo2.webp') }} resizeMode="cover" style={[atImg(99, 24, 76, 96), styles.r15]} />
        <View style={[at(18, 128, 76, 96), styles.r15, styles.clip]}>
          <Image source={{ uri: campImg('record-winter-gift.webp') }} resizeMode="cover" style={atImg(-91.8, 0, 173.1, 96)} />
        </View>
        <Image source={{ uri: campImg('record-summer-gift.webp') }} resizeMode="cover" style={[atImg(99, 128, 76, 96), styles.r15]} />
        <Text style={[ct(6, 9, '400'), styles.pageNum, { position: 'absolute', left: 18, top: 238 }]}>12</Text>
        <Text style={[ct(6, 9, '400'), styles.pageNum, { position: 'absolute', left: 376, top: 238 }]}>13</Text>
        <Text dataSet={CAMP_FONT.book} style={[ct(20, 22, '400'), styles.ink, { position: 'absolute', left: 225, top: 30.4, width: 160 }]}>{'동글이에게\n여름을 선물한 날'}</Text>
        <Text dataSet={CAMP_FONT.book} style={[ct(11, 16, '400'), styles.pink, { position: 'absolute', left: 222, top: 94, width: 155 }]}>“수박 껍질로 미끄럼틀도 만들어 줘!”</Text>
        <Text dataSet={CAMP_FONT.book} style={[ct(10, 16, '400'), { color: '#55506e', position: 'absolute', left: 223.6, top: 133.4, width: 163 }]}>
          {'물 대신 수박 맛 얼음 주스를 넣었더니\n동글이가 신나게 미끄러졌어.'}
        </Text>
        <Text dataSet={CAMP_FONT.book} style={[ct(11, 16, '400'), styles.ink, { position: 'absolute', left: 224.5, top: 193.2, width: 155 }]}>{'“나한테도 여름이 생겼네.”\n- 동글이가'}</Text>
      </View>

      <Text style={[ct(14, 21), styles.mockNote, styles.center, { position: 'absolute', left: 0, top: 376, width: 704 }]}>
        제작 예시  ·  실제 표지와 판형은 달라질 수 있어요.
      </Text>
    </>
  );
}

const styles = StyleSheet.create({
  ink: { color: CAMP.ink },
  brand: { color: CAMP.brand },
  pink: { color: '#c445e8' },
  n900: { color: CAMP.neutral900 },
  body: { color: CAMP.neutral700 },
  muted: { color: '#766b80' },
  note: { color: '#55506e' },
  white: { color: CAMP.white },
  center: { textAlign: 'center' },
  strike: { textDecorationLine: 'line-through' },
  pressed: { opacity: 0.85 },
  // 칸 - 위 110, 아래 120. 제목과 상자 사이는 리본 자리까지 106.
  sectionDesk: { paddingTop: 110, paddingBottom: 120 },
  sectionPhone: { paddingTop: 48, paddingBottom: 56 },
  head: { alignItems: 'center', gap: 14, marginBottom: 106 },
  headPhone: { gap: 8, marginBottom: 64 },
  // 선물 상자 - 연보라 바탕, 반지름 36.
  box: { borderRadius: 36, backgroundColor: '#fbf3ff' },
  boxPhone: { borderRadius: 22 },
  boxHead: { paddingHorizontal: 40, paddingVertical: 24, borderTopLeftRadius: 36, borderTopRightRadius: 36, alignItems: 'center', backgroundColor: '#b463f6' },
  boxHeadPhone: { paddingHorizontal: 16, paddingVertical: 16, borderTopLeftRadius: 22, borderTopRightRadius: 22 },
  boxBody: { paddingTop: 36, paddingBottom: 40, paddingHorizontal: 36, gap: 24, alignItems: 'center' },
  boxBodyPhone: { paddingTop: 20, paddingBottom: 28, paddingHorizontal: 14, gap: 16, alignItems: 'stretch' },
  ribbon: { position: 'absolute', top: -84, left: '50%', marginLeft: -110, width: 220, height: 110 },
  ribbonPhone: { top: -50, marginLeft: -66, width: 132, height: 66 },
  // 이용권 카드 - 흰 바탕, 테두리 2, 반지름 24, 안쪽 32/28.
  cards: { flexDirection: 'row', flexWrap: 'wrap', gap: 24, alignSelf: 'stretch' },
  cardsPhone: { flexDirection: 'column', flexWrap: 'nowrap', gap: 12 },
  card: { flexGrow: 1, flexShrink: 1, flexBasis: 420, minWidth: 0, gap: 12, paddingHorizontal: 32, paddingTop: 28, paddingBottom: 32, borderRadius: 24, borderWidth: 2, backgroundColor: CAMP.white },
  cardPhone: { flexBasis: 'auto', gap: 8, paddingHorizontal: 18, paddingTop: 18, paddingBottom: 20, borderRadius: 18 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  chip: { paddingHorizontal: 14, paddingVertical: 4, borderRadius: 999, backgroundColor: CAMP.orangeBottom },
  chipPhone: { paddingHorizontal: 10, paddingVertical: 3 },
  priceRow: { flexDirection: 'row', alignItems: 'center', gap: 20, flexWrap: 'wrap' },
  priceRowPhone: { gap: 12 },
  // 프리미엄 책 안내 - 1160×410, 왼쪽 글 401, 오른쪽 704 목업.
  panel: { flexDirection: 'row', flexWrap: 'wrap', alignSelf: 'stretch', minHeight: 410, borderRadius: 22.6, borderWidth: 1, borderColor: '#cfcbff', backgroundColor: CAMP.white, overflow: 'hidden' },
  panelPhone: { flexDirection: 'column', flexWrap: 'nowrap', minHeight: 0, borderRadius: 18 },
  panelCopy: { flexGrow: 1, flexShrink: 1, flexBasis: 401, minWidth: 0, gap: 13, paddingHorizontal: 32, paddingVertical: 34, justifyContent: 'center' },
  panelCopyPhone: { flexBasis: 'auto', gap: 8, paddingHorizontal: 18, paddingVertical: 20 },
  mockup: { flexGrow: 0, flexShrink: 1, flexBasis: 704, minWidth: 0, justifyContent: 'center', backgroundColor: '#bee3da' },
  mockupPhone: { flexBasis: 'auto' },
  cta: { flexDirection: 'row', gap: 12, width: 560, maxWidth: '100%', height: 84, borderRadius: 999, alignItems: 'center', justifyContent: 'center', backgroundColor: CAMP.orangeBottom },
  ctaPhone: { width: '100%', height: 58 },
  arrow: { width: 24, height: 24 },
  arrowPhone: { width: 20, height: 20 },
  // 목업 속 책
  backCover: { backgroundColor: '#e4e2dc', borderRadius: 3 },
  sheetDark: { backgroundColor: '#dedbd3', borderRadius: 2 },
  sheetLight: { backgroundColor: '#f7f5f0', borderRadius: 2 },
  cover: { borderRadius: 3, backgroundColor: '#fbfaf7' },
  r2: { borderRadius: 2 },
  r15: { borderRadius: 1.5 },
  clip: { overflow: 'hidden' },
  pageNum: { color: '#a5a1b3' },
  mockNote: { color: '#2f5f57' },
});
