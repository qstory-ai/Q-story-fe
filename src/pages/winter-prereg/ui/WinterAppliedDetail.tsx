import { Image, StyleSheet, Text, View } from 'react-native';

import { ct, pick, campImg } from './camp/camp-kit';
import { WINTER_PRICES } from './winter-prices';
import { WinterLink, tx } from './winter-kit';

/**
 * 사전 신청한 보호자가 프로그램을 다시 열었을 때(Figma CAMP-01B 3176:10816).
 * 긴 상세 대신 접수 완료 소개, 할인가 두 칸, 첫 그림책 미리보기 세 칸만 둔다.
 * 판매 기간에는 쓰지 않는다. 그때는 구매 카드가 서버 금액으로 보여 준다.
 * 돌아가기는 맨 위 왼쪽에 둔다(시안 "돌아가기"). 어디로 갈지는 신청 화면이 정해 넘긴다.
 */

const INK = '#27222d';
const BODY = '#5a5062';
const SKY = '#ddf1ff';
const SKY_TEXT = '#2f7cb0';
const PHOTO = '/guardian/winter-adventure.webp';

const STEPS = [
  {
    image: campImg('applied-cover.webp'),
    label: '첫 그림책 표지. 눈사람은 여름에 뭘 할까?',
    title: '1. 그림책을 읽어요',
    body: '여름이 궁금한 눈사람 동글이를 만나요.\n큐돌이와 함께 동글이의 모험 속으로 따라가 볼까요?',
  },
  {
    image: campImg('applied-letter.webp'),
    label: '동글이가 보낸 편지 봉투',
    title: '2. 동글이에게 편지가 와요',
    body: '동글이의 편지를 읽고 내가 좋아하는 여름을 들려줘요. 사진을 보며 궁금한 점이 생기면 동글이에게 직접 물어봐요.',
  },
  {
    image: campImg('applied-gift.webp'),
    label: '수박 껍질 미끄럼틀을 타는 아이와 동글이',
    title: '3. 여름을 선물해요',
    body: '동글이가 녹지 않고 즐길 여름을 만들어요. “수박 껍질로 미끄럼틀도 만들어 줘!” 와 같이 아이의 상상력을 마음껏 발휘해봐요.',
  },
] as const;

export function WinterAppliedDetail({ phone, onBack }: { phone: boolean; onBack?: () => void }) {
  return (
    <View style={[styles.page, phone && styles.pagePhone, onBack && !phone && styles.pageWithBack]}>
      {onBack ? (
        <View style={[styles.back, phone && styles.backPhone]}>
          <WinterLink label="←   돌아가기" onPress={onBack} text={phone ? tx(15, 23, '700') : tx(20, 30, '700')} />
        </View>
      ) : null}
      <View style={[styles.hero, phone && styles.heroPhone]}>
        <View style={styles.heroCopy}>
          <View style={styles.chip}>
            <Text style={[ct(14, 22), styles.white]}>접수 완료</Text>
          </View>
          <Text accessibilityRole="header" aria-level={1} style={[pick(phone, ct(44, 64, '800'), ct(26, 36, '800')), styles.ink]}>
            {'1월 4일 구매 후\n첫 모험대를 시작해봐요'}
          </Text>
          <Text style={[pick(phone, ct(20, 30, '400'), ct(15, 23, '400')), styles.body]}>사전 신청한 보호자 이메일로 로그인하면 할인이 적용돼요.</Text>
        </View>
        {phone ? null : (
          <View style={styles.photoBox}>
            <View style={styles.photoFrame}>
              <Image source={{ uri: PHOTO }} resizeMode="cover" style={styles.photo} accessibilityLabel="눈 덮인 산에서 그림책을 들고 뛰는 큐돌이" />
              <View style={styles.tape} />
            </View>
          </View>
        )}
      </View>

      <View style={[styles.price, phone && styles.pricePhone]}>
        <Text accessibilityRole="header" aria-level={2} style={[pick(phone, ct(32, 42, '800'), ct(21, 29, '800')), styles.ink]}>1월 4주 이용권 할인가</Text>
        <View style={[styles.priceRow, phone && styles.column]}>
          {(['BASIC', 'PREMIUM'] as const).map((key) => {
            const item = WINTER_PRICES[key];
            return (
              <View key={key} style={[styles.priceCard, phone && styles.priceCardPhone]}>
                <View style={styles.nameRow}>
                  <Text style={[pick(phone, ct(24, 36), ct(18, 26)), styles.ink]}>{item.name}</Text>
                  <View style={styles.discount}>
                    <Text style={[pick(phone, ct(15, 22), ct(13, 20)), styles.ink]}>{item.discount}</Text>
                  </View>
                </View>
                <View style={styles.amountRow}>
                  <Text accessibilityLabel={`정가 ${item.regular}`} style={[pick(phone, ct(22, 32), ct(16, 24)), styles.strike]}>
                    {item.regular}
                  </Text>
                  <Text accessibilityLabel={`할인가 ${item.prereg}`} style={[pick(phone, ct(44, 66, '800'), ct(28, 38, '800')), styles.sky]}>
                    {item.prereg}
                  </Text>
                </View>
                <Text style={[pick(phone, ct(20, 30, '400'), ct(14, 22, '400')), styles.body]}>{item.desc.join('\n')}</Text>
              </View>
            );
          })}
        </View>
        <Text style={[pick(phone, ct(20, 30, '400'), ct(14, 22, '400')), styles.body]}>
          1/4부터 사전 신청한 이메일로 로그인하거나 가입한 뒤, 결제를 진행해주세요.
        </Text>
      </View>

      <View style={styles.book}>
        <View style={styles.bookHead}>
          <Text style={[pick(phone, ct(20, 30), ct(14, 21)), styles.sky]}>첫 번째 그림책  ·  눈사람은 여름에 뭘 할까?</Text>
          <Text accessibilityRole="header" aria-level={2} style={[pick(phone, ct(32, 42, '800'), ct(21, 29, '800')), styles.ink]}>
            첫 그림책에서 만날 친구, 동글이
          </Text>
        </View>
        <View style={[styles.steps, phone && styles.column]}>
          {STEPS.map((step) => (
            <View key={step.title} style={[styles.step, phone && styles.stepPhone]}>
              <View style={styles.stepArt}>
                <Image source={{ uri: step.image }} resizeMode="contain" style={styles.stepImage} accessibilityLabel={step.label} />
              </View>
              <Text style={[pick(phone, ct(22, 33), ct(17, 25)), styles.ink]}>{step.title}</Text>
              <Text style={[pick(phone, ct(20, 30, '400'), ct(14, 22, '400')), styles.body]}>{step.body}</Text>
            </View>
          ))}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { width: '100%', maxWidth: 1232 + 48, alignSelf: 'center', paddingHorizontal: 24, paddingTop: 40, paddingBottom: 120, gap: 72 },
  pagePhone: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 64, gap: 32 },
  // 시안 CAMP-01B. 돌아가기는 머리 띠 아래 36, 카드는 그 아래 약 27.
  pageWithBack: { paddingTop: 36 },
  back: { alignSelf: 'flex-start', marginBottom: 27 - 72 },
  backPhone: { marginBottom: 12 - 32 },
  hero: { flexDirection: 'row', alignItems: 'center', gap: 48, borderRadius: 32, backgroundColor: SKY, paddingVertical: 56, paddingLeft: 56, paddingRight: 48 },
  heroPhone: { paddingVertical: 28, paddingHorizontal: 20, borderRadius: 24 },
  heroCopy: { flex: 1, gap: 20 },
  chip: { alignSelf: 'flex-start', height: 28, justifyContent: 'center', paddingHorizontal: 14, borderRadius: 999, backgroundColor: '#5eb6f6' },
  photoBox: { width: 508, height: 370, alignItems: 'center', justifyContent: 'center' },
  photoFrame: { width: 463, height: 312, padding: 16, borderRadius: 23, backgroundColor: '#ffffff', transform: [{ rotate: '4deg' }], boxShadow: '0px 12px 24px rgba(47, 124, 176, 0.18)' },
  photo: { width: '100%', height: '100%', borderRadius: 12 },
  tape: { position: 'absolute', top: -18, left: 117, width: 229, height: 37, backgroundColor: '#ffe27a', opacity: 0.9, transform: [{ rotate: '-3deg' }] },
  price: { gap: 28, borderRadius: 32, backgroundColor: SKY, paddingTop: 52, paddingHorizontal: 56, paddingBottom: 56 },
  pricePhone: { gap: 16, paddingVertical: 24, paddingHorizontal: 20, borderRadius: 24 },
  priceRow: { flexDirection: 'row', gap: 24 },
  column: { flexDirection: 'column', gap: 16 },
  priceCard: { flex: 1, gap: 12, borderRadius: 24, backgroundColor: '#ffffff', paddingTop: 28, paddingHorizontal: 32, paddingBottom: 32 },
  priceCardPhone: { flex: 0, paddingVertical: 20, paddingHorizontal: 20 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  discount: { paddingHorizontal: 12, paddingVertical: 4, borderRadius: 999, backgroundColor: '#ffe58a' },
  amountRow: { flexDirection: 'row', alignItems: 'center', gap: 20, flexWrap: 'wrap' },
  strike: { color: '#94889f', textDecorationLine: 'line-through' },
  book: { gap: 32 },
  bookHead: { gap: 10 },
  steps: { flexDirection: 'row', gap: 24 },
  step: { flex: 1, gap: 12, padding: 24, borderRadius: 24, borderWidth: 1, borderColor: '#e0dee5', backgroundColor: '#ffffff' },
  stepPhone: { flex: 0 },
  stepArt: { width: '100%', aspectRatio: 345 / 256, alignItems: 'center', justifyContent: 'center' },
  stepImage: { width: '100%', height: '100%' },
  ink: { color: INK },
  body: { color: BODY },
  sky: { color: SKY_TEXT },
  white: { color: '#ffffff' },
});
