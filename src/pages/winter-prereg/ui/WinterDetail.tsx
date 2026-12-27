import { Image, Platform, StyleSheet, Text, View } from 'react-native';

import { webColors as C } from '@/shared/ui';

import { WinterButton, WinterLink, tx } from './winter-kit';

/**
 * 프로그램 상세(Figma B / 01 비회원 3178:15420, 03 모바일 3178:15720).
 * 소개 → 한 주 미리보기 → 4주의 역할 → 리포트와 모험록 → 사전신청 가격 → 자주 묻는 질문 → 마지막 안내 순서다.
 * phone(720 미만)은 03 모바일 크기, 그 위는 01 크기다. 카드 줄은 폭이 모자라면 아래로 넘어간다.
 */

/** 가격 칸 위치. "사전신청 혜택 보기"가 여기로 내려간다. */
export const WINTER_PRICE_ANCHOR = 'winter-price';

/** 확정 가격(2026-12-27 토니). 주문 금액은 1월 4일 구매 때 서버가 다시 정한다. */
export const WINTER_PRICES = {
  BASIC: { name: '기본형', regular: '24,900원', prereg: '19,900원', discount: '5,000원 할인', desc: ['그림책 4편과 대화·창작 활동', '주간 보호자 리포트와 서재 속 디지털 모험록'] },
  PREMIUM: { name: '프리미엄', regular: '59,900원', prereg: '49,900원', discount: '10,000원 할인', desc: ['기본형 전체 + 아이 한 명의 맞춤 PDF', '실물 모험책 1권과 국내 기본 배송'] },
} as const;

const PREVIEW = [
  { image: '/winter/preview-read.webp', title: '01   그림책을 읽어요', body: '여름이 궁금한 눈사람 동글이를 만나요. 큐돌이와 함께 동글이를 따라가 볼까요?', alt: '눈사람 동글이 그림책 장면' },
  { image: '/winter/preview-letter.webp', title: '02   동글이에게 편지가 와요', body: '“왜 맨날 트럭 안에 있어?” 아이가 묻고 동글이가 답해요. 어떤 선물이 필요할까요?', alt: '동글이가 보낸 편지' },
  { image: '/winter/preview-gift.webp', title: '03   여름을 선물해요', body: '“수박 껍질로 미끄럼틀도 만들어 줘!” 아이의 말이 동글이의 수영장에 담겨요.', alt: '아이가 만든 수박 수영장 그림' },
];

const WEEKS = [
  { title: '1주차    꼬마 발명가', body: '동글이에게 여름을 선물해요.', bg: C.skyblue50 },
  { title: '2주차    마음을 잇는 친구', body: '친구 둘의 마음을 그림으로 전해요.', bg: C.pink100 },
  { title: '3주차    구름 연구원', body: '나만의 능력을 지닌 구름을 만들어요.', bg: C.yellow100 },
  { title: '4주차    그림책 작가', body: '잃어버린 꿈의 조각으로 결말을 지어요.', bg: C.green100 },
];

const FAQ = [
  { q: '아이가 혼자 할 수 있나요?', a: '4~9세가 참여해요. 처음에 보호자님이 마이크 사용을 허용해 주세요. 이후엔 큐돌이가 활동을 안내해요.' },
  { q: '먼저 가입해야 하나요?', a: '이메일 인증만으로 사전신청할 수 있어요. 1월 4일부터 구매할 때 같은 이메일로 가입하거나 로그인해 주세요.' },
  { q: '모험책은 누구에게 배송되나요?', a: '디지털 모험록은 모두 서재에서 봐요. 프리미엄은 구매할 때 선택한 아이 한 명의 실물책 한 권을 보내 드려요.' },
  { q: '이용 기간과 환불 조건은요?', a: '이용권은 4주 동안 사용해요. 결제 전 주문 화면에서 이용 시작일과 종료일, 환불 조건을 확인할 수 있어요.' },
];

/** 시안 글자 크기. 왼쪽이 01(1920), 오른쪽이 03(390). */
function sizes(phone: boolean) {
  const pick = <T,>(desktop: T, mobile: T) => (phone ? mobile : desktop);
  return {
    heroChip: pick(tx(19, 29, '700'), tx(14, 21, '700')),
    heroTitle: pick(tx(46, 61, '900'), tx(26, 36, '900')),
    heroBody: pick(tx(24, 36, '500'), tx(16, 24, '500')),
    heroMeta: pick(tx(21, 32, '700'), tx(14, 21, '700')),
    heroButton: pick(tx(22, 33, '700'), tx(17, 26, '700')),
    heroNote: pick(tx(19, 29, '500'), tx(14, 21, '500')),
    eyebrow: pick(tx(20, 30, '700'), tx(14, 21, '700')),
    title: pick(tx(36, 50, '700'), tx(22, 31, '700')),
    cardTitle: pick(tx(24, 36, '700'), tx(18, 27, '700')),
    cardBody: pick(tx(19, 31, '400'), tx(15, 24, '400')),
    weekTitle: pick(tx(22, 33, '700'), tx(17, 26, '700')),
    weekBody: pick(tx(18, 28, '500'), tx(14, 21, '500')),
    note: pick(tx(17, 26, '400'), tx(13, 20, '400')),
    reportTitle: pick(tx(24, 36, '700'), tx(17, 26, '700')),
    reportQuote: pick(tx(20, 30, '700'), tx(15, 23, '700')),
    reportBody: pick(tx(20, 30, '500'), tx(15, 23, '500')),
    reportBookBody: pick(tx(20, 30, '500'), tx(14, 21, '500')),
    priceEyebrow: pick(tx(22, 33, '700'), tx(16, 24, '700')),
    priceTitle: pick(tx(35, 52, '900'), tx(21, 32, '900')),
    priceName: pick(tx(23, 35, '700'), tx(17, 26, '700')),
    priceChip: pick(tx(16, 24, '700'), tx(13, 20, '700')),
    priceRegular: pick(tx(21, 32, '400'), tx(15, 23, '400')),
    pricePrereg: pick(tx(36, 54, '900'), tx(25, 37, '900')),
    priceDesc: pick(tx(20, 30, '500'), tx(14, 21, '500')),
    priceNote: pick(tx(19, 29, '500'), tx(14, 21, '500')),
    priceButton: pick(tx(24, 36, '700'), tx(17, 26, '700')),
    faqTitle: pick(tx(34, 51, '700'), tx(22, 33, '700')),
    faqQ: pick(tx(21, 32, '700'), tx(16, 24, '700')),
    faqA: pick(tx(18, 27, '400'), tx(14, 21, '400')),
    finalButton: pick(tx(23, 35, '700'), tx(17, 26, '700')),
    finalLink: pick(tx(19, 29, '700'), tx(14, 21, '700')),
  };
}

export function WinterDetail({
  phone,
  applied,
  onBenefits,
  onApply,
  onTrial,
}: {
  phone: boolean;
  /** 이미 신청했으면 가격 칸 버튼이 신청 내역을 연다. */
  applied: boolean;
  onBenefits: () => void;
  onApply: () => void;
  onTrial: () => void;
}) {
  const T = sizes(phone);
  return (
    <View style={[styles.body, phone && styles.bodyPhone]}>
      {/* 소개 */}
      <View style={[styles.hero, phone && styles.heroPhone]}>
        <View style={[styles.heroText, phone && styles.heroTextPhone]}>
          <View style={[styles.heroChip, phone && styles.heroChipPhone]}>
            <Text style={[T.heroChip, styles.sky700]}>겨울방학 그림책 모험대 1기    ·    4~9세</Text>
          </View>
          <Text style={[T.heroTitle, styles.ink]} accessibilityRole="header" aria-level={1}>
            {'그림책을 읽었더니,\n주인공에게 편지가 왔어요!'}
          </Text>
          <Text style={[T.heroBody, styles.body700]}>
            {phone ? '방학 동안 읽을 책도, 읽고 나서 할 놀이도 큐돌이가 이끌어 주는 4주 독서 프로그램' : '방학 동안 읽을 책도, 읽고 나서 할 놀이도\n큐돌이가 이끌어 주는 4주 독서 프로그램'}
          </Text>
          {phone ? <HeroPhoto phone /> : null}
          <Text style={[T.heroMeta, styles.sky700]}>그림책 4편   ·   한 번에 10~20분   ·   주간 리포트</Text>
          <WinterButton label="사전신청 혜택 보기   ↓" onPress={onBenefits} height={phone ? 52 : 66} width={phone ? undefined : 316} text={T.heroButton} />
          <Text style={[T.heroNote, styles.body700]}>지금은 0원  ·  1월 4일부터 유료 구매</Text>
        </View>
        {phone ? null : <HeroPhoto phone={false} />}
      </View>

      {/* 한 주 미리보기 */}
      <View style={phone ? styles.gap16 : styles.gap24}>
        <SectionHead phone={phone} eyebrow="첫 번째 그림책  ·  눈사람은 여름에 뭘 할까?" title="동글이에게 줄 여름 선물, 우리 아이는 뭘 떠올릴까요?" />
        <View style={[styles.row, phone ? styles.stack16 : styles.gap22]}>
          {PREVIEW.map((item) => (
            <View key={item.title} style={[styles.previewCard, phone && styles.cardPhone]}>
              <Image source={{ uri: item.image }} resizeMode="cover" accessibilityLabel={item.alt} style={[styles.previewImage, phone && styles.previewImagePhone]} />
              <Text style={[T.cardTitle, styles.ink]}>{item.title}</Text>
              <Text style={[T.cardBody, styles.body700]}>{item.body}</Text>
            </View>
          ))}
        </View>
      </View>

      {/* 4주의 역할 */}
      <View style={phone ? styles.gap12 : styles.gap18}>
        <SectionHead phone={phone} eyebrow="4주 모험 일정" title="매주 한 권, 매번 다른 역할로 만나요" />
        <View style={[styles.row, phone ? styles.stack8 : styles.gap16]}>
          {WEEKS.map((week) => (
            <View key={week.title} style={[styles.weekCard, { backgroundColor: week.bg }, phone && styles.weekCardPhone]}>
              <Text style={[T.weekTitle, styles.ink]}>{week.title}</Text>
              <Text style={[T.weekBody, styles.body700]}>{week.body}</Text>
            </View>
          ))}
        </View>
        <Text style={[T.note, styles.muted]}>2~4주차 세부 활동은 준비 과정에서 달라질 수 있어요.</Text>
      </View>

      {/* 리포트와 디지털 모험록 */}
      <View style={phone ? styles.gap12 : styles.gap18}>
        <SectionHead phone={phone} eyebrow="활동이 끝나면" title="아이의 말과 작품이 남아요" />
        <View style={[styles.row, phone ? styles.stack10 : styles.gap24]}>
          <View style={[styles.reportCard, styles.reportGreen, phone && styles.reportCardPhone]}>
            <Text style={[T.reportTitle, styles.green800]}>주말  /  보호자 리포트</Text>
            <View style={[styles.quote, phone && styles.quotePhone]}>
              <Text style={[T.reportQuote, styles.ink]}>“넌 왜 맨날 트럭 안에 있어?”</Text>
            </View>
            <Text style={[T.reportBody, styles.body700]}>어떤 장면에서 나온 말인지 살펴보고, 아이와 이어서 나눌 질문도 확인해 보세요.</Text>
          </View>
          <View style={[styles.reportCard, styles.reportYellow, phone && styles.reportCardPhone]}>
            <Text style={[T.reportTitle, styles.ink]}>매주  /  서재 속 디지털 모험록</Text>
            <View style={[styles.bookRow, phone && styles.bookRowPhone]}>
              <BookPreview scale={phone ? 0.6087 : 1} />
              <Text style={[T.reportBookBody, styles.body700, styles.bookText]}>대표 질문과 작품이 주마다 쌓여요. 아이와 언제든 서재에서 꺼내 보세요.</Text>
            </View>
          </View>
        </View>
      </View>

      {/* 사전신청 가격과 구성 */}
      <View nativeID={WINTER_PRICE_ANCHOR} style={[styles.price, phone && styles.pricePhone]}>
        <View>
          <Text style={[T.priceEyebrow, styles.brand]}>12월 28일 ~ 1월 3일   ·   사전신청</Text>
          <Text style={[T.priceTitle, styles.ink]} accessibilityRole="header" aria-level={2}>4주 이용권을 미리 신청하세요</Text>
        </View>
        <View style={[styles.row, phone ? styles.stack12 : styles.gap20]}>
          {(['BASIC', 'PREMIUM'] as const).map((key) => {
            const item = WINTER_PRICES[key];
            return (
              <View key={key} style={[styles.priceCard, phone && styles.priceCardPhone]}>
                <View style={styles.priceNameRow}>
                  <Text style={[T.priceName, styles.ink]}>{item.name}</Text>
                  <View style={[styles.priceChip, phone && styles.priceChipPhone]}>
                    <Text style={[T.priceChip, styles.ink]}>{item.discount}</Text>
                  </View>
                </View>
                <View style={styles.priceRow}>
                  <Text style={[T.priceRegular, styles.muted, styles.strike]} accessibilityLabel={`정가 ${item.regular}`}>{item.regular}</Text>
                  <Text style={[T.pricePrereg, styles.brand]} accessibilityLabel={`사전신청가 ${item.prereg}`}>{item.prereg}</Text>
                </View>
                <Text style={[T.priceDesc, styles.body700]}>{item.desc.join('\n')}</Text>
              </View>
            );
          })}
        </View>
        <Text style={[T.priceNote, styles.body700]}>사전신청은 무료예요. 1월 4일부터 신청한 이메일로 로그인하거나 가입해 구매를 결정하세요. 자동 결제되지 않아요.</Text>
        <WinterButton label={applied ? '내 사전신청 보기    →' : '0원으로 사전신청하기    →'} onPress={onApply} height={phone ? 54 : 76} text={T.priceButton} />
      </View>

      {/* 자주 묻는 질문 */}
      <View style={phone ? styles.gap12 : styles.gap20}>
        <Text style={[T.faqTitle, styles.ink]} accessibilityRole="header" aria-level={2}>자주 묻는 질문</Text>
        <View style={phone ? styles.gap16 : styles.gap20}>
          {FAQ.map((item) => (
            <View key={item.q} style={styles.gap5}>
              <Text style={[T.faqQ, styles.ink]}>{item.q}</Text>
              <Text style={[T.faqA, styles.body700]}>{item.a}</Text>
            </View>
          ))}
        </View>
      </View>

      {/* 마지막 안내 */}
      <View style={styles.final}>
        <WinterButton label={applied ? '내 사전신청 보기   →' : '1월 3일까지 무료로 신청하기   →'} onPress={onApply} height={phone ? 54 : 70} width={phone ? undefined : 580} text={T.finalButton} />
        <View style={styles.finalLink}>
          <WinterLink label="먼저 무료 그림책을 체험해 볼게요   →" onPress={onTrial} text={T.finalLink} />
        </View>
      </View>
    </View>
  );
}

function SectionHead({ phone, eyebrow, title }: { phone: boolean; eyebrow: string; title: string }) {
  const T = sizes(phone);
  return (
    <View style={phone ? styles.gap6 : null}>
      <Text style={[T.eyebrow, styles.brand]}>{eyebrow}</Text>
      <Text style={[T.title, styles.ink]} accessibilityRole="header" aria-level={2}>{title}</Text>
    </View>
  );
}

/** 기울인 흰 액자 사진과 노란 테이프. 03 모바일은 01을 0.583배로 줄인 크기다. */
function HeroPhoto({ phone }: { phone: boolean }) {
  return (
    <View style={[styles.photoBox, phone && styles.photoBoxPhone]}>
      <View style={[styles.photo, phone && styles.photoPhone]}>
        <Image
          source={{ uri: '/guardian/winter-adventure.webp' }}
          resizeMode="cover"
          style={[styles.photoImage, phone && styles.photoImagePhone]}
          accessibilityLabel="눈 덮인 산에서 그림책을 들고 뛰는 큐돌이"
        />
        <View style={[styles.tape, phone && styles.tapePhone]} />
      </View>
    </View>
  );
}

/** 서재 속 모험록 책 모양(184×125). 뒤표지, 속지, 앞표지, 표지 그림, 책등을 겹친다. */
function BookPreview({ scale }: { scale: number }) {
  const k = (value: number) => value * scale;
  return (
    <View style={{ width: k(184), height: k(125) }} accessibilityElementsHidden importantForAccessibility="no">
      <View style={[styles.bookAbs, { left: k(4.9), top: k(4.9), width: k(179), height: k(120), borderRadius: k(7.4), backgroundColor: C.purple600 }]} />
      <View style={[styles.bookAbs, { left: k(4.9), top: k(3.7), width: k(174), height: k(116.5), borderRadius: k(4.9), backgroundColor: C.white }]} />
      <View style={[styles.bookAbs, { left: 0, top: 0, width: k(174), height: k(115), borderRadius: k(7.4), backgroundColor: C.purple500 }]} />
      <Image
        source={{ uri: '/guardian/winter-adventure.webp' }}
        resizeMode="cover"
        style={[styles.bookAbs, { left: k(19.6), top: k(12.3), width: k(142), height: k(91), borderRadius: k(7.4) }]}
      />
      <View style={[styles.bookAbs, { left: 0, top: 0, width: k(8.6), height: k(115), borderTopLeftRadius: k(7.4), borderBottomLeftRadius: k(7.4), backgroundColor: C.purple600 }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  ink: { color: C.neutral900 },
  body700: { color: C.neutral700 },
  muted: { color: C.neutral600 },
  brand: { color: C.purple600 },
  sky700: { color: C.skyblue700 },
  green800: { color: C.green800 },
  strike: { textDecorationLine: 'line-through' },
  gap5: { gap: 5 },
  gap6: { gap: 6 },
  gap12: { gap: 12 },
  gap16: { gap: 16 },
  gap18: { gap: 18 },
  gap20: { gap: 20 },
  gap22: { gap: 22 },
  gap24: { gap: 24 },
  // 본문 - 1232 폭, 위아래 42, 칸 사이 62. 03 모바일은 좌우 20, 칸 사이 30.
  body: { width: '100%', maxWidth: 1232 + 48, alignSelf: 'center', paddingHorizontal: 24, paddingVertical: 42, gap: 62 },
  bodyPhone: { paddingHorizontal: 20, paddingVertical: 10, gap: 30 },
  // 카드 줄. 폭이 모자라면 아래로 넘어간다. 폰은 한 줄에 하나씩 쌓는다.
  row: { flexDirection: 'row', flexWrap: 'wrap' },
  stack8: { flexDirection: 'column', gap: 8 },
  stack10: { flexDirection: 'column', gap: 10 },
  stack12: { flexDirection: 'column', gap: 12 },
  stack16: { flexDirection: 'column', gap: 16 },
  cardPhone: { flexBasis: 'auto', gap: 8 },
  // 소개 - 하늘색 50, 반지름 36, 안쪽 56/50, 글과 사진 사이 34.
  hero: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 34, paddingHorizontal: 56, paddingVertical: 50, borderRadius: 36, backgroundColor: C.skyblue50 },
  heroPhone: { flexDirection: 'column', alignItems: 'stretch', gap: 12, paddingHorizontal: 22, paddingVertical: 24, borderRadius: 24 },
  heroText: { flexGrow: 1, flexShrink: 1, flexBasis: 578, minWidth: 0, gap: 19, alignItems: 'flex-start' },
  heroTextPhone: { flexBasis: 'auto', gap: 12, alignItems: 'stretch' },
  heroChip: { alignSelf: 'flex-start', paddingHorizontal: 18, paddingVertical: 7, borderRadius: 999, backgroundColor: C.skyblue200 },
  heroChipPhone: { paddingHorizontal: 13, paddingVertical: 5 },
  photoBox: { width: 506, maxWidth: '100%', height: 368, alignItems: 'center', justifyContent: 'center', marginHorizontal: 'auto' },
  photoBoxPhone: { width: '100%', height: 215 },
  photo: {
    padding: 16.1,
    borderRadius: 23,
    backgroundColor: C.white,
    transform: [{ rotate: '4deg' }],
    ...webOnly({ filter: 'drop-shadow(0px 13.8px 16.1px rgba(48, 33, 105, 0.18))' }),
  },
  photoPhone: { padding: 9.4, borderRadius: 13.4 },
  photoImage: { width: 427, height: 276, borderRadius: 23 },
  photoImagePhone: { width: 249, height: 161, borderRadius: 13.4 },
  tape: { position: 'absolute', top: -30, left: 151, width: 228, height: 37, backgroundColor: C.yellow300, transform: [{ rotate: '-7deg' }] },
  tapePhone: { top: -17.5, left: 88, width: 133, height: 21.5 },
  // 한 주 미리보기 카드 - 396 폭, 그림 224 높이 반지름 20, 사이 14.
  previewCard: { flexGrow: 1, flexShrink: 1, flexBasis: 320, minWidth: 0, gap: 14 },
  previewImage: { width: '100%', height: 224, borderRadius: 20 },
  previewImagePhone: { height: 166 },
  // 4주의 역할 - 296×151, 반지름 18, 안쪽 21/24.
  weekCard: { flexGrow: 1, flexShrink: 1, flexBasis: 240, minWidth: 0, minHeight: 151, gap: 14, paddingHorizontal: 21, paddingVertical: 24, borderRadius: 18 },
  weekCardPhone: { flexBasis: 'auto', minHeight: 0, gap: 5, paddingHorizontal: 16, paddingVertical: 14 },
  // 리포트 카드 - 604×245, 반지름 22, 안쪽 32/30, 사이 16.
  reportCard: { flexGrow: 1, flexShrink: 1, flexBasis: 480, minWidth: 0, minHeight: 245, gap: 16, paddingHorizontal: 32, paddingVertical: 30, borderRadius: 22 },
  reportCardPhone: { flexBasis: 'auto', minHeight: 0, gap: 12, paddingHorizontal: 18, paddingVertical: 20 },
  reportGreen: { backgroundColor: C.green100 },
  reportYellow: { backgroundColor: C.yellow100 },
  quote: { alignSelf: 'flex-start', paddingHorizontal: 18, paddingVertical: 7, borderRadius: 999, backgroundColor: C.white },
  quotePhone: { paddingHorizontal: 14, paddingVertical: 6 },
  bookRow: { flexDirection: 'row', alignItems: 'center', gap: 20 },
  bookRowPhone: { gap: 12 },
  bookText: { flex: 1, minWidth: 0, maxWidth: 336 },
  bookAbs: { position: 'absolute' },
  // 사전신청 가격 - 보라 50, 반지름 26, 안쪽 36/34, 사이 24.
  price: { gap: 24, paddingHorizontal: 36, paddingVertical: 34, borderRadius: 26, backgroundColor: C.purple50 },
  pricePhone: { gap: 13, paddingHorizontal: 16, paddingVertical: 24, borderRadius: 20 },
  priceCard: { flexGrow: 1, flexShrink: 1, flexBasis: 420, minWidth: 0, gap: 14, paddingHorizontal: 26, paddingVertical: 24, borderRadius: 18, backgroundColor: C.white },
  priceCardPhone: { flexBasis: 'auto', gap: 9, paddingHorizontal: 16, paddingVertical: 18 },
  priceNameRow: { flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' },
  priceChip: { paddingHorizontal: 15, paddingVertical: 6, borderRadius: 999, backgroundColor: C.yellow100 },
  priceChipPhone: { paddingHorizontal: 12, paddingVertical: 5 },
  priceRow: { flexDirection: 'row', alignItems: 'baseline', gap: 16, flexWrap: 'wrap' },
  final: { alignItems: 'center', gap: 14 },
  finalLink: { alignItems: 'center' },
});

function webOnly<T extends object>(style: T): object {
  return Platform.OS === 'web' ? style : {};
}
