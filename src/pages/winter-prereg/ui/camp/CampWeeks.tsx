import { Image, StyleSheet, Text, View } from 'react-native';

import { CAMP, CAMP_FONT, CampSection, campImg, ct, pick, webOnly } from './camp-kit';

/**
 * 4주 모험 일정(Figma "3 · 4주 모험 일정" 3371:12496).
 * 하늘색 그라데이션 칸에 달력 카드 네 장, 아래 보라 띠에 4주 뒤 남는 것을 적는다.
 * 카드는 290 폭 네 장이 한 줄(1232)이고, 폭이 모자라면 아래로 넘어간다. 폰은 한 줄에 한 장씩 쌓는다.
 */

const WEEKS = [
  { week: '1주차', date: '1월 4일~', title: '꼬마 발명가', body: '동글이에게\n여름을 선물해요.', topic: '관찰과 문제 해결', tone: '#ff7fa3', soft: '#ffe6ee', icon: 'weeks-1-bulb.svg' },
  { week: '2주차', date: '1월 11일~', title: '마음을 잇는 친구', body: '친구 둘의 마음을\n그림으로 전해요.', topic: '마음 이해하기', tone: '#f5b82e', soft: '#fff4d1', icon: 'weeks-2-hearts.svg' },
  { week: '3주차', date: '1월 18일~', title: '구름 연구원', body: '나만의 능력을 지닌\n구름을 만들어요.', topic: '상상과 탐색', tone: '#3dbe8b', soft: '#ddf6ea', icon: 'weeks-3-flask.svg' },
  { week: '4주차', date: '1월 25일~', title: '그림책 작가', body: '잃어버린 꿈의 조각으로\n결말을 지어요.', topic: '이야기 짓기', tone: '#8272ff', soft: '#eae6ff', icon: 'weeks-4-book.svg' },
] as const;

/** 모험 도장. 1 읽기, 2 대화, 3 만들기. 요일 대신 순서로 적는다(시작한 날 모험 1이 열린다). */
const DAYS = [
  { day: '1', label: '읽기' },
  { day: '2', label: '대화' },
  { day: '3', label: '만들기' },
] as const;

/** 4주 뒤 남는 것. */
const RESULTS = [
  { label: '그림책', count: '4권' },
  { label: '활동', count: '12번' },
  { label: '나만의 모험록', count: '1권' },
] as const;

const BODY = '#55506e';

export function CampWeeks({ phone }: { phone: boolean }) {
  return (
    <CampSection
      phone={phone}
      style={[styles.section, phone && styles.sectionPhone, webOnly({ backgroundImage: 'linear-gradient(180deg, #6fb4ff, #c4e9ff)' })]}
      innerStyle={[styles.inner, phone && styles.innerPhone]}
    >
      <Text accessibilityRole="header" aria-level={2} dataSet={CAMP_FONT.title} style={[styles.title, phone && styles.titlePhone]}>
        {'텅 비었던 방학 계획표가\n4주 동안 이렇게 채워져요'}
      </Text>

      <View style={[styles.cards, phone && styles.cardsPhone]}>
        {WEEKS.map((item) => (
          <View key={item.week} style={[styles.card, phone && styles.cardPhone]}>
            <View style={[styles.head, phone && styles.headPhone, { backgroundColor: item.tone }]}>
              <Text dataSet={CAMP_FONT.title} style={[styles.headWeek, phone && styles.headWeekPhone]}>{item.week}</Text>
              <Text style={[pick(phone, ct(19, 28, '800'), ct(14, 20, '800')), styles.white]}>{item.date}</Text>
            </View>
            {/* 달력 고리 두 개 */}
            <View style={[styles.ring, phone ? styles.ringLeftPhone : styles.ringLeft]} />
            <View style={[styles.ring, phone ? styles.ringRightPhone : styles.ringRight]} />
            <View style={[styles.content, phone && styles.contentPhone]}>
              <View style={[styles.art, phone && styles.artPhone, { backgroundColor: item.soft }]}>
                <Image
                  source={{ uri: campImg(item.icon) }}
                  accessibilityElementsHidden
                  importantForAccessibility="no"
                  style={phone ? styles.iconPhone : styles.icon}
                />
              </View>
              <Text dataSet={CAMP_FONT.title} style={[styles.cardTitle, phone && styles.cardTitlePhone]}>{item.title}</Text>
              <Text style={[pick(phone, ct(20, 29, '700'), ct(14, 20, '700')), styles.body, styles.center]}>{item.body}</Text>
              <View style={[styles.days, phone && styles.daysPhone]}>
                {DAYS.map((d) => (
                  <View key={d.day} style={styles.day}>
                    <View style={[styles.stamp, phone && styles.stampPhone, { backgroundColor: item.tone }]}>
                      <Text dataSet={CAMP_FONT.title} style={[styles.stampText, phone && styles.stampTextPhone]}>{d.day}</Text>
                    </View>
                    <Text style={[pick(phone, ct(17, 25, '800'), ct(12, 17, '800')), styles.ink]}>{d.label}</Text>
                  </View>
                ))}
              </View>
              <View style={[styles.topic, phone && styles.topicPhone, { backgroundColor: item.soft }]}>
                <Text style={[pick(phone, ct(17, 25, '800'), ct(12, 17, '800')), styles.ink]}>{item.topic}</Text>
              </View>
            </View>
          </View>
        ))}
      </View>

      {/* 4주 뒤에 남는 것 */}
      <View style={[styles.result, phone && styles.resultPhone]}>
        <Text style={[pick(phone, ct(26, 38, '800'), ct(15, 22, '800')), styles.resultLead]}>4주 뒤, 우리 아이에게는</Text>
        <View style={[styles.resultRow, phone && styles.resultRowPhone]}>
          {RESULTS.map((r) => (
            <View key={r.label} style={[styles.resultItem, phone && styles.resultItemPhone]}>
              <Text style={[pick(phone, ct(24, 35, '800'), ct(14, 20, '800')), styles.white]}>{r.label}</Text>
              <Text dataSet={CAMP_FONT.title} style={[styles.resultCount, phone && styles.resultCountPhone]}>{r.count}</Text>
            </View>
          ))}
        </View>
      </View>

      <Text style={[pick(phone, ct(17, 26, '400'), ct(12, 18, '400')), styles.ink, styles.center]}>
        1월 4일에 시작했을 때의 일정이에요. 2~4주차 세부 활동은 준비 과정에서 달라질 수 있어요.
      </Text>
    </CampSection>
  );
}

const styles = StyleSheet.create({
  ink: { color: CAMP.ink },
  white: { color: CAMP.white },
  body: { color: BODY },
  center: { textAlign: 'center' },
  // 칸 - 위 100 아래 110, 사이 44. 그라데이션을 못 그리는 곳은 위쪽 색으로 칠한다.
  section: { paddingTop: 100, paddingBottom: 110, backgroundColor: '#8ccaff' },
  sectionPhone: { paddingTop: 48, paddingBottom: 56 },
  inner: { alignItems: 'center', gap: 44 },
  innerPhone: { alignItems: 'stretch', gap: 24 },
  // 제목 - 56, 흰 글자에 아래 4 파란 그림자. 글꼴은 Cafe24 Ssurround(CAMP_FONT.title).
  title: { ...ct(56, 73, '800'), color: CAMP.white, textAlign: 'center', textShadowColor: 'rgba(47, 111, 201, 0.45)', textShadowOffset: { width: 0, height: 4 }, textShadowRadius: 0 },
  titlePhone: { ...ct(26, 34, '800'), textShadowOffset: { width: 0, height: 2 } },
  // 달력 카드 - 290 폭, 반지름 28, 사이 24.
  cards: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 24, paddingTop: 16, width: '100%' },
  cardsPhone: { flexDirection: 'column', flexWrap: 'nowrap', gap: 24, paddingTop: 12 },
  // 태블릿 폭(1024)에서도 네 장이 한 줄에 들어가게 290을 최대로 두고 줄어들게 한다.
  card: { flexGrow: 1, flexBasis: 200, maxWidth: 290, borderRadius: 28, backgroundColor: CAMP.white, ...webOnly({ filter: 'drop-shadow(0px 8px 11px rgba(47, 111, 201, 0.22))' }) },
  cardPhone: { width: '100%', maxWidth: undefined, flexBasis: 'auto', borderRadius: 22 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 26, paddingBottom: 18, paddingHorizontal: 26, borderTopLeftRadius: 28, borderTopRightRadius: 28 },
  headPhone: { paddingTop: 18, paddingBottom: 12, paddingHorizontal: 20, borderTopLeftRadius: 22, borderTopRightRadius: 22 },
  headWeek: { ...ct(28, 41, '800'), color: CAMP.white },
  headWeekPhone: { ...ct(20, 29, '800') },
  ring: { position: 'absolute', top: -16, width: 12, height: 34, borderRadius: 6, backgroundColor: CAMP.ink },
  // 시안 290 폭에서 80, 198 자리. 카드가 줄어도 같은 비율에 두려고 양 끝 28%로 둔다.
  ringLeft: { left: '28%' },
  ringRight: { right: '28%' },
  ringLeftPhone: { left: '28%', top: -12, height: 26, width: 10 },
  ringRightPhone: { right: '28%', top: -12, height: 26, width: 10 },
  // 내용 - 좌우 20 위아래 26. 그림칸 250×168, 그림 136.
  content: { alignItems: 'center', paddingHorizontal: 20, paddingVertical: 26 },
  contentPhone: { paddingHorizontal: 16, paddingVertical: 18 },
  art: { width: '100%', maxWidth: 250, height: 168, borderRadius: 20, alignItems: 'center', paddingTop: 16, marginBottom: 20 },
  artPhone: { width: '100%', height: 110, borderRadius: 16, paddingTop: 13, marginBottom: 12 },
  icon: { width: 136, height: 136 },
  iconPhone: { width: 84, height: 84 },
  cardTitle: { ...ct(28, 41, '800'), color: CAMP.ink, textAlign: 'center', marginBottom: 8 },
  cardTitlePhone: { ...ct(20, 29, '800'), marginBottom: 4 },
  days: { flexDirection: 'row', gap: 12, marginTop: 20, marginBottom: 18 },
  daysPhone: { gap: 10, marginTop: 12, marginBottom: 12 },
  day: { alignItems: 'center', gap: 6 },
  stamp: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center' },
  stampPhone: { width: 40, height: 40, borderRadius: 20 },
  stampText: { ...ct(24, 24, '800'), color: CAMP.white },
  stampTextPhone: { ...ct(17, 17, '800') },
  topic: { paddingHorizontal: 16, paddingVertical: 6, borderRadius: 999 },
  topicPhone: { paddingHorizontal: 12, paddingVertical: 4 },
  // 4주 뒤에 남는 것 - 보라, 반지름 32, 위아래 28, 사이 44.
  result: { width: '100%', flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: 44, paddingVertical: 28, paddingHorizontal: 24, borderRadius: 32, backgroundColor: CAMP.brand },
  resultPhone: { flexDirection: 'column', gap: 10, paddingVertical: 20, paddingHorizontal: 16, borderRadius: 22 },
  resultLead: { color: '#e0dbff', textAlign: 'center' },
  resultRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: 44 },
  resultRowPhone: { gap: 16 },
  resultItem: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  resultItemPhone: { gap: 6 },
  resultCount: { ...ct(42, 46, '800'), color: '#ffe27a' },
  resultCountPhone: { ...ct(24, 28, '800') },
});
