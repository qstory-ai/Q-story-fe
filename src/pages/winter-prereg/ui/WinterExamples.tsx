import type { ReactNode } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';

import { webColors as C } from '@/shared/ui';

import { WinterButton, WinterLink, tx } from './winter-kit';

/**
 * 상세 화면 예시와 배너(Figma G-01 25577·25726, G-02 25691·25788, B-07 21837).
 * 주간 리포트 예시와 모험록 예시는 주소를 바꾸지 않고 상세 화면 안에서 갈아 끼운다.
 * 아이 이름(아름이)과 문장은 시안의 예시 그대로다. 실제 아이 기록이 아니다.
 */

export const WINTER_IMG = {
  read: '/winter/preview-read.webp',
  letter: '/winter/preview-letter.webp',
  gift: '/winter/preview-gift.webp',
  wed: '/guardian/winter/week-wed.webp',
  qdori: '/guardian/winter/report-qdori.webp',
} as const;

/** 모험록 두 쪽. 왼쪽은 아이가 한 질문, 오른쪽은 아이가 만든 선물과 동글이의 답장이다. */
const SPREAD = [
  {
    chip: '내가 궁금했던 것',
    tone: 'sky' as const,
    title: '동글이는 왜 트럭 안에 있을까?',
    image: WINTER_IMG.wed,
    alt: '트럭 안에서 밖을 내다보는 눈사람 동글이',
    quote: '“넌 왜 맨날 트럭 안에 있어?”',
    body: '햇볕을 받으면 당근 코가 자꾸 내려간대.\n동글이가 녹지 않고 놀 수 있는 여름을 부탁했어.',
  },
  {
    chip: '내가 만든 여름',
    tone: 'pink' as const,
    title: '동글이의 수박 수영장',
    image: WINTER_IMG.gift,
    alt: '수박 수영장에서 미끄럼틀을 타는 동글이',
    quote: '“수박 껍질로 미끄럼틀도 만들어 줘!”',
    body: '동글이가 수박 미끄럼틀을 타고 풍덩!\n“나한테도 여름이 생겼네.”',
  },
];

/** 펼친 두 쪽. card는 상세 화면 리포트 칸(706×374), full은 G-02 예시 화면 크기다. 폰은 위아래로 쌓는다. */
export function WinterSpread({ phone, size }: { phone: boolean; size: 'card' | 'full' }) {
  const full = size === 'full';
  const T = full
    ? phone
      ? { chip: tx(13, 20, '700'), title: tx(20, 29, '900'), quote: tx(17, 25, '700'), body: tx(15, 23, '400') }
      : { chip: tx(17, 26, '700'), title: tx(32, 42, '900'), quote: tx(26, 36, '700'), body: tx(22, 32, '400') }
    : phone
      ? { chip: tx(11, 16, '700'), title: tx(16, 24, '900'), quote: tx(14, 21, '700'), body: tx(13, 20, '400') }
      : { chip: tx(11, 16, '700'), title: tx(16, 23, '900'), quote: tx(13.5, 20, '700'), body: tx(12, 18, '400') };
  return (
    <View style={[styles.spread, full && styles.spreadFull, phone && styles.spreadPhone]}>
      {SPREAD.map((page) => (
        <View key={page.title} style={[styles.page, full && styles.pageFull, phone && styles.pagePhone]}>
          <View style={[styles.spreadChip, full && styles.spreadChipFull, page.tone === 'sky' ? styles.skyBox : styles.pinkBox]}>
            <Text style={[T.chip, page.tone === 'sky' ? styles.sky700 : styles.pink700]}>{page.chip}</Text>
          </View>
          <Text style={[T.title, styles.ink]}>{page.title}</Text>
          <Image source={{ uri: page.image }} resizeMode="cover" accessibilityLabel={page.alt} style={[styles.spreadImage, full && styles.spreadImageFull]} />
          <Text style={[T.quote, styles.brand]}>{page.quote}</Text>
          <Text style={[T.body, styles.body700]}>{phone ? page.body.replace('\n', ' ') : page.body}</Text>
        </View>
      ))}
    </View>
  );
}

/** 예시 화면 공통 머리. 뒤로 가기 링크, 경로, 제목, 그림책 이름. */
function ExampleHead({ phone, crumb, title, onBack }: { phone: boolean; crumb: string; title: string; onBack: () => void }) {
  const T = phone
    ? { back: tx(15, 24, '700'), crumb: tx(14, 21, '700'), title: tx(24, 34, '900'), sub: tx(15, 23, '500') }
    : { back: tx(21, 36, '700'), crumb: tx(20, 36, '500'), title: tx(40, 57, '900'), sub: tx(22, 33, '700') };
  return (
    <View style={phone ? styles.gap12 : styles.gap16}>
      <View style={styles.headRow}>
        <WinterLink label="←   이전 화면으로 돌아가기" onPress={onBack} text={T.back} />
        {phone ? null : <Text style={[T.crumb, styles.muted]}>{`그림책 모험대 1기    /    ${crumb}`}</Text>}
      </View>
      <View style={styles.gap4}>
        {phone ? <Text style={[T.crumb, styles.brand]}>{`${crumb}   ·   첫 번째 모험`}</Text> : null}
        <Text style={[T.title, styles.ink]} accessibilityRole="header" aria-level={1}>{title}</Text>
        <Text style={[T.sub, phone ? styles.body700 : styles.brand]}>{phone ? '《눈사람은 여름에 뭘 할까?》' : '첫 번째 모험    ·    《눈사람은 여름에 뭘 할까?》'}</Text>
      </View>
    </View>
  );
}

const STATS = [
  { label: '활동 참여', value: '3회', box: { backgroundColor: C.pink50 }, text: { color: C.pink700 } },
  { label: '아이의 질문', value: '1개', box: { backgroundColor: C.skyblue50 }, text: { color: C.skyblue700 } },
  { label: '함께한 시간', value: '28분', box: { backgroundColor: C.green100 }, text: { color: C.green800 } },
  { label: '완성한 작품', value: '1편', box: { backgroundColor: C.yellow100 }, text: { color: C.yellow700 } },
];

const DAYS = [
  { day: '월요일   ·   그림책 세계', quote: '“나는 아빠랑 눈싸움해!”', desc: '눈놀이 장면을 보며 가족과 놀았던 경험을 들려줬어요.', image: WINTER_IMG.read },
  { day: '수요일   ·   비밀 우체국', quote: '“넌 왜 맨날 트럭 안에 있어?”', desc: '동글이에게 트럭 밖으로 나가지 않은 이유를 물었어요.', image: WINTER_IMG.wed },
  { day: '금요일   ·   상상력 연구소', quote: '“수박 껍질로 미끄럼틀도 만들어 줘!”', desc: '시원한 수영장에 동글이가 타고 놀 미끄럼틀을 더했어요.', image: WINTER_IMG.gift },
];

const THOUGHTS = [
  { title: '사진 속 동글이에게 이유를 물었어요.', said: '“넌 왜 맨날 트럭 안에 있어?”' },
  { title: '먹고 남는 수박 껍질을 놀이기구로 상상했어요.', said: '“수박 껍질로 미끄럼틀도 만들어 줘!”' },
];

function reportSizes(phone: boolean) {
  const pick = <T,>(desktop: T, mobile: T) => (phone ? mobile : desktop);
  return {
    greetTitle: tx(32, 45, '900'),
    greetBody: tx(27, 40, '500'),
    num: tx(20, 30, '700'),
    cardTitle: pick(tx(32, 42, '900'), tx(18, 27, '900')),
    pill: tx(23, 32, '700'),
    bigQuote: pick(tx(32, 42, '900'), tx(18, 27, '900')),
    body: pick(tx(22, 32, '400'), tx(15, 24, '400')),
    meta: pick(tx(17, 26, '700'), tx(13, 20, '700')),
    statLabel: pick(tx(17, 26, '700'), tx(12, 18, '700')),
    statValue: pick(tx(32, 42, '900'), tx(18, 27, '900')),
    day: pick(tx(17, 26, '700'), tx(12, 18, '700')),
    dayQuote: pick(tx(22, 32, '700'), tx(15, 23, '700')),
    dayDesc: pick(tx(17, 26, '400'), tx(13, 20, '400')),
    thoughtTitle: pick(tx(24, 34, '700'), tx(15, 23, '700')),
    thoughtSaid: pick(tx(20, 30, '500'), tx(13, 20, '500')),
    family: pick(tx(20, 30, '400'), tx(14, 22, '400')),
    bookTitle: tx(26, 36, '700'),
    bookBody: tx(20, 30, '400'),
    button: pick(tx(22, 33, '700'), tx(16, 24, '700')),
  };
}

/** 카드 머리. 01은 번호 칸(48, 회색 900, 반지름 16)과 제목. 폰은 번호 없이 제목만 둔다. */
function CardHead({ phone, num, title, right }: { phone: boolean; num: string; title: string; right?: ReactNode }) {
  const T = reportSizes(phone);
  return (
    <View style={styles.cardHead}>
      {phone ? null : (
        <View style={styles.num}>
          <Text style={[T.num, styles.white]}>{num}</Text>
        </View>
      )}
      <Text style={[T.cardTitle, styles.ink, styles.flex]} accessibilityRole="header" aria-level={2}>{title}</Text>
      {right}
    </View>
  );
}

/** G-01 주간 독서 리포트 예시. */
export function WinterReportExample({ phone, onBack, onOpenBook }: { phone: boolean; onBack: () => void; onOpenBook: () => void }) {
  const T = reportSizes(phone);
  return (
    <View style={[styles.screen, styles.screenGray]}>
      <View style={[styles.inner, phone && styles.innerPhone]}>
        <ExampleHead phone={phone} crumb="주간 독서 리포트 예시" title="아름이의 첫 번째 그림책 모험" onBack={onBack} />

        {phone ? null : (
          <View style={styles.greet}>
            <Image source={{ uri: WINTER_IMG.qdori }} resizeMode="contain" accessibilityElementsHidden importantForAccessibility="no" style={styles.greetImage} />
            <View style={[styles.flex, styles.gap8]}>
              <Text style={[T.greetTitle, styles.ink]}>아름이 보호자님, 한 주를 함께해 주셔서 감사합니다.</Text>
              <Text style={[T.greetBody, styles.body700]}>{'동글이에게 건넨 질문과 아름이가 만든 여름을 모았어요.\n이번 주말엔 아이와 수박 수영장 그림을 펼쳐 보세요.'}</Text>
            </View>
          </View>
        )}

        {/* 01 이번 주 아이의 한 장면 */}
        <View style={[styles.card, phone && styles.cardPhone]}>
          <CardHead
            phone={phone}
            num="01"
            title="이번 주 아이의 한 장면"
            right={
              phone ? null : (
                <Pressable accessibilityRole="button" onPress={onOpenBook} style={({ pressed }) => [styles.pill, pressed && styles.pressed]}>
                  <Text style={[T.pill, styles.brand]}>아이와 함께 보기   →</Text>
                </Pressable>
              )
            }
          />
          <View style={[styles.scene, phone && styles.scenePhone]}>
            <Image source={{ uri: WINTER_IMG.gift }} resizeMode="cover" accessibilityLabel="아름이가 만든 수박 수영장" style={[styles.sceneImage, phone && styles.sceneImagePhone]} />
            <View style={[styles.flex, styles.gap12, styles.center]}>
              <Text style={[T.bigQuote, styles.brand]}>“수박 껍질로 미끄럼틀도 만들어 줘!”</Text>
              <Text style={[T.body, styles.body700]}>동글이에게 시원한 여름을 선물하던 아름이는 수박 수영장에 미끄럼틀을 더했어요.</Text>
              {phone ? null : <Text style={[T.meta, styles.muted]}>금요일  ·  상상력 연구소에서 한 말</Text>}
            </View>
          </View>
        </View>

        {/* 02 이번 주 모험 기록 */}
        <View style={[styles.card, phone && styles.cardPhone]}>
          <CardHead phone={phone} num="02" title="이번 주 모험 기록" />
          <View style={[styles.statRow, phone && styles.statRowPhone]}>
            {STATS.map((stat) => (
              <View key={stat.label} style={[styles.stat, stat.box, phone && styles.statPhone]}>
                <Text style={[T.statLabel, styles.body700]}>{stat.label}</Text>
                <Text style={[T.statValue, stat.text]}>{stat.value}</Text>
              </View>
            ))}
          </View>
        </View>

        {/* 03 아이의 일주일 */}
        <View style={[styles.card, phone && styles.cardBare]}>
          <CardHead phone={phone} num="03" title="아이의 일주일" />
          <View style={phone ? styles.gap12 : styles.gap16}>
            {DAYS.map((item) => (
              <View key={item.day} style={[styles.day, phone && styles.dayPhone]}>
                <Image source={{ uri: item.image }} resizeMode="cover" accessibilityElementsHidden importantForAccessibility="no" style={[styles.dayImage, phone && styles.dayImagePhone]} />
                <View style={[styles.flex, styles.gap4]}>
                  <Text style={[T.day, styles.brand]}>{item.day}</Text>
                  <Text style={[T.dayQuote, styles.ink]}>{item.quote}</Text>
                  <Text style={[T.dayDesc, styles.body700]}>{item.desc}</Text>
                </View>
                {phone ? null : <Text style={[T.dayQuote, styles.muted]} accessibilityElementsHidden importantForAccessibility="no">›</Text>}
              </View>
            ))}
          </View>
        </View>

        {/* 04 큐돌이가 발견한 아이의 생각 */}
        <View style={[styles.card, phone && styles.cardPhone]}>
          <CardHead phone={phone} num="04" title="큐돌이가 발견한 아이의 생각" />
          <View style={phone ? styles.gap10 : styles.gap16}>
            {THOUGHTS.map((item) => (
              <View key={item.title} style={[styles.thought, phone && styles.thoughtPhone]}>
                <Text style={[T.thoughtTitle, styles.ink]}>{item.title}</Text>
                <Text style={[T.thoughtSaid, styles.brand]}>{`아름이가 한 말     ${item.said}`}</Text>
              </View>
            ))}
          </View>
        </View>

        {/* 05 이번 주말, 이렇게 말해 보세요 */}
        <View style={[styles.card, phone && styles.cardPhone, phone && styles.cardYellow]}>
          <CardHead phone={phone} num="05" title="이번 주말, 이렇게 말해 보세요" />
          <Text style={[T.bigQuote, styles.brand]}>“우리도 저 수영장에 들어간다면 뭐부터 해 볼까?”</Text>
          <Text style={[T.body, styles.body700]}>아이가 미끄럼틀을 가리키면 “둘이 같이 탈 만큼 넓을까?” 하고 이어 보세요.</Text>
          {phone ? (
            <Text style={[T.family, styles.body700]}>손가락을 미끄럼틀 삼아 동글이가 물에 빠지는 순간을 흉내 내 보세요.</Text>
          ) : (
            <>
              <View style={styles.family}>
                <Text style={[T.family, styles.yellow700, styles.bold]}>가족 놀이</Text>
                <Text style={[T.family, styles.body700, styles.flex]}>손가락을 미끄럼틀 삼아 동글이가 물에 빠지는 순간을 흉내 내 보세요.</Text>
              </View>
              <WinterButton label="아이와 함께 보기" onPress={onOpenBook} height={64} text={T.button} />
            </>
          )}
        </View>

        {/* 06 모험록에 담겼어요 */}
        {phone ? null : (
          <View style={styles.card}>
            <CardHead phone={false} num="06" title="모험록에 담겼어요" />
            <View style={styles.bookRow}>
              <Image source={{ uri: WINTER_IMG.gift }} resizeMode="cover" accessibilityElementsHidden importantForAccessibility="no" style={styles.bookImage} />
              <View style={[styles.flex, styles.gap4]}>
                <Text style={[T.bookTitle, styles.ink]}>동글이의 수박 수영장</Text>
                <Text style={[T.bookBody, styles.body700]}>서재의 ‘내 작품’에서 다시 펼쳐 볼 수 있어요.</Text>
              </View>
              <WinterButton label="두 쪽 펼쳐 보기" onPress={onOpenBook} height={56} width={220} variant="outline" text={T.button} />
            </View>
          </View>
        )}

        <View style={phone ? styles.gap10 : styles.footer}>
          {phone ? <WinterButton label="아름이의 모험록 펼쳐 보기   →" onPress={onOpenBook} height={50} text={T.button} /> : null}
          <WinterButton label="이전 화면으로 돌아가기" onPress={onBack} height={phone ? 50 : 58} width={phone ? undefined : 360} variant="outline" text={T.button} />
        </View>
      </View>
    </View>
  );
}

/** G-02 디지털 모험록 예시. */
export function WinterBookExample({ phone, onBack }: { phone: boolean; onBack: () => void }) {
  const button = phone ? tx(16, 24, '700') : tx(22, 33, '700');
  return (
    <View style={[styles.screen, styles.screenPurple]}>
      <View style={[styles.inner, phone && styles.innerPhone]}>
        <ExampleHead phone={phone} crumb="디지털 모험록 예시" title="아름이의 그림책 모험록" onBack={onBack} />
        <WinterSpread phone={phone} size="full" />
        <View style={phone ? null : styles.footer}>
          <WinterButton label="이전 화면으로 돌아가기" onPress={onBack} height={phone ? 50 : 58} width={phone ? undefined : 360} variant="outline" text={button} />
        </View>
      </View>
    </View>
  );
}

/**
 * B-07 체험 리포트 아래 "그림책 모험대로 돌아가기" 배너(21837).
 * 체험을 마친 보호자를 상세 화면으로 되돌린다. 어느 화면에 둘지는 부르는 쪽이 정한다.
 */
export function WinterTrialReturnBanner({ phone, onPress }: { phone: boolean; onPress: () => void }) {
  const T = phone
    ? { title: tx(19, 28, '700'), body: tx(14, 22, '500'), button: tx(16, 24, '700') }
    : { title: tx(30, 45, '700'), body: tx(21, 32, '500'), button: tx(22, 33, '700') };
  return (
    <View style={[styles.trial, phone && styles.trialPhone]}>
      <Image source={{ uri: WINTER_IMG.letter }} resizeMode="cover" accessibilityLabel="동글이가 보낸 편지" style={[styles.trialImage, phone && styles.trialImagePhone]} />
      <View style={[styles.trialText, phone && styles.trialTextPhone]}>
        <Text style={[T.title, styles.ink]}>동글이의 다음 이야기도 궁금하신가요?</Text>
        <Text style={[T.body, styles.body700]}>방금 보던 겨울방학 그림책 모험대의 일정과 혜택을 이어서 살펴보세요.</Text>
      </View>
      <WinterButton label="그림책 모험대로 돌아가기   →" onPress={onPress} height={phone ? 50 : 64} width={phone ? undefined : 410} text={T.button} />
    </View>
  );
}

const styles = StyleSheet.create({
  ink: { color: C.neutral900 },
  body700: { color: C.neutral700 },
  muted: { color: C.neutral600 },
  brand: { color: C.purple600 },
  white: { color: C.white },
  sky700: { color: C.skyblue700 },
  pink700: { color: C.pink700 },
  yellow700: { color: C.yellow700 },
  bold: { fontWeight: '800' },
  flex: { flex: 1, minWidth: 0 },
  center: { justifyContent: 'center' },
  pressed: { opacity: 0.8 },
  gap4: { gap: 4 },
  gap8: { gap: 8 },
  gap10: { gap: 10 },
  gap12: { gap: 12 },
  gap16: { gap: 16 },
  // 예시 화면 - 화면 폭 전체 배경, 안쪽은 상세 본문과 같은 1232 폭, 칸 사이 28.
  screen: { width: '100%' },
  screenGray: { backgroundColor: C.neutral50 },
  screenPurple: { backgroundColor: C.purple50 },
  inner: { width: '100%', maxWidth: 1232 + 48, alignSelf: 'center', paddingHorizontal: 24, paddingVertical: 42, gap: 28 },
  innerPhone: { paddingHorizontal: 20, paddingVertical: 20, gap: 16 },
  headRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  footer: { alignItems: 'center' },
  // 인사 상자 - 연보라, 높이 190, 반지름 27.
  greet: { flexDirection: 'row', alignItems: 'center', gap: 28, minHeight: 190, paddingHorizontal: 36, paddingVertical: 20, borderRadius: 27, backgroundColor: C.purple100 },
  greetImage: { width: 161, height: 161 },
  // 카드 - 흰색, 회색 200 테두리, 반지름 32, 안쪽 36, 사이 24.
  card: { gap: 24, padding: 36, borderRadius: 32, borderWidth: 1, borderColor: C.neutral200, backgroundColor: C.white },
  cardPhone: { gap: 14, padding: 16, borderRadius: 20, borderWidth: 0 },
  cardBare: { gap: 12, padding: 0, borderWidth: 0, backgroundColor: 'transparent' },
  cardYellow: { backgroundColor: C.yellow100 },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  num: { width: 48, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: C.neutral900 },
  pill: { paddingHorizontal: 22, paddingVertical: 10, borderRadius: 999, backgroundColor: C.purple100 },
  scene: { flexDirection: 'row', gap: 32, padding: 24, borderRadius: 24, backgroundColor: C.purple50 },
  scenePhone: { flexDirection: 'column', gap: 12, padding: 0, backgroundColor: 'transparent' },
  sceneImage: { width: 422, height: 284, borderRadius: 16 },
  sceneImagePhone: { width: '100%', height: undefined, aspectRatio: 422 / 284, borderRadius: 12 },
  statRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 16 },
  statRowPhone: { flexWrap: 'nowrap', gap: 6 },
  stat: { flexGrow: 1, flexShrink: 1, flexBasis: 220, minWidth: 0, minHeight: 142, alignItems: 'center', justifyContent: 'center', gap: 6, borderRadius: 16 },
  statPhone: { flexBasis: 0, minHeight: 72, gap: 2, borderRadius: 10 },
  day: { flexDirection: 'row', alignItems: 'center', gap: 24, padding: 20, borderRadius: 16, backgroundColor: C.neutral50 },
  dayPhone: { gap: 12, padding: 12, backgroundColor: C.white },
  dayImage: { width: 120, height: 92, borderRadius: 12 },
  dayImagePhone: { width: 76, height: 76, borderRadius: 10 },
  thought: { gap: 12, padding: 24, borderRadius: 16, backgroundColor: C.neutral50 },
  thoughtPhone: { gap: 6, padding: 14 },
  family: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 16, paddingHorizontal: 24, paddingVertical: 18, borderRadius: 16, backgroundColor: C.yellow100 },
  bookRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 24 },
  bookImage: { width: 166, height: 132, borderRadius: 14 },
  // 모험록 두 쪽 - 보라 200 바탕. card는 안쪽 5 반지름 14, full은 안쪽 12 반지름 32.
  spread: { flexDirection: 'row', gap: 5, padding: 5, borderRadius: 14, backgroundColor: C.purple200 },
  spreadFull: { gap: 2, padding: 12, borderRadius: 32 },
  spreadPhone: { flexDirection: 'column', gap: 8, padding: 8, borderRadius: 18 },
  page: { flex: 1, minWidth: 0, gap: 8.6, padding: 15.6, borderRadius: 10, backgroundColor: C.white },
  pageFull: { gap: 20, padding: 36, borderRadius: 24 },
  pagePhone: { flex: 0, gap: 8, padding: 14, borderRadius: 12 },
  spreadChip: { alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999 },
  spreadChipFull: { paddingHorizontal: 16, paddingVertical: 6 },
  skyBox: { backgroundColor: C.skyblue50 },
  pinkBox: { backgroundColor: C.pink50 },
  spreadImage: { width: '100%', aspectRatio: 316 / 186, borderRadius: 8 },
  spreadImageFull: { aspectRatio: 731 / 430, borderRadius: 16 },
  // B-07 - 하늘색 50, 좌우 54 위아래 28, 반지름 24, 사이 44.
  trial: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 44, paddingHorizontal: 54, paddingVertical: 28, borderRadius: 24, backgroundColor: C.skyblue50 },
  trialPhone: { flexDirection: 'column', alignItems: 'stretch', gap: 14, paddingHorizontal: 18, paddingVertical: 22 },
  trialImage: { width: 230, height: 145, borderRadius: 18 },
  trialImagePhone: { width: '100%', height: undefined, aspectRatio: 230 / 145, borderRadius: 14 },
  trialText: { flexGrow: 1, flexShrink: 1, flexBasis: 360, minWidth: 0, gap: 8 },
  trialTextPhone: { flexBasis: 'auto', gap: 6 },
});
