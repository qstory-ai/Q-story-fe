import { StyleSheet, Text, View } from 'react-native';

import { CAMP, CAMP_FONT, CampSection, ct, pick, webOnly } from './camp-kit';

/**
 * 언제 시작하면 좋을까요(Figma "3-2 · 언제 시작하면 좋을까요" 3527:12127).
 * 4주 일정 아래에 둔다. 월요일에 시작한 한 주(모험 1·2·3과 리포트)와 구매 기간·이용 기간·늦은 시작 카드 셋이다.
 * 이용 기간은 이용권이 열린 날부터 한 달이다. 1월 4일에 시작하면 2월 3일까지 열린다(서버 WinterAdventure.lastDay와 같다).
 * 폰은 카드를 한 줄에 한 장씩 쌓는다.
 */

const WEEK = [
  { chip: '모험 1', title: '그림책을 읽어요', day: '월요일', tone: CAMP.brand, soft: '#eae2fa' },
  { chip: '모험 2', title: '편지를 주고받아요', day: '수요일', tone: '#e0457f', soft: '#ffe0e8' },
  { chip: '모험 3', title: '선물을 만들어요', day: '금요일', tone: CAMP.orangeBottom, soft: '#fff6d2' },
  { chip: '리포트', title: '아이의 말을 만나요', day: '주말', tone: '#2f7cb0', soft: '#ddf1ff' },
] as const;

const FACTS = [
  { label: '구매 기간', title: '1월 11일까지', body: '1월 이용권은 1월 11일까지만\n구매할 수 있어요.', tone: CAMP.brand },
  { label: '이용 기간', title: '시작한 날부터 한 달', body: '1월 4일에 시작하면\n2월 3일까지 열려 있어요.', tone: '#e0457f' },
  { label: '늦게 시작한다면', title: '그래도 괜찮아요', body: '언제 시작해도 모험 1부터\n차례대로 만나요.', tone: CAMP.orangeBottom },
] as const;

const BODY = '#55506e';

export function CampStart({ phone }: { phone: boolean }) {
  return (
    <CampSection phone={phone} bg="#e6e4ff" style={phone ? styles.sectionPhone : styles.section} innerStyle={[styles.inner, phone && styles.innerPhone]}>
      <View style={styles.head}>
        <Text accessibilityRole="header" aria-level={2} dataSet={CAMP_FONT.title} style={[styles.title, phone && styles.titlePhone]}>
          <Text style={styles.violet}>1월 4일 월요일,</Text>
          {'\n첫 모험을 떠나요'}
        </Text>
        <Text style={[pick(phone, ct(24, 34), ct(15, 21)), styles.ink, styles.center]}>
          {phone ? '월요일에 시작하면 한 주가\n모험 세 번과 리포트로 꼭 맞게 채워져요' : '월요일에 시작하면 한 주가 모험 세 번과 리포트로 꼭 맞게 채워져요'}
        </Text>
      </View>

      <View style={styles.body}>
        <View style={[styles.card, styles.weekCard, phone && styles.cardPhone]}>
          <Text dataSet={CAMP_FONT.title} style={[pick(phone, ct(28, 36, '800'), ct(19, 26, '800')), styles.ink]}>월요일에 시작한 한 주</Text>
          <View style={[styles.weekRow, phone && styles.weekRowPhone]}>
            {WEEK.map((item) => (
              <View key={item.chip} style={[styles.step, phone && styles.stepPhone, { backgroundColor: item.soft }]}>
                <View style={[styles.chip, phone && styles.chipPhone, { backgroundColor: item.tone }]}>
                  <Text style={[pick(phone, ct(20, 23, '800'), ct(14, 17, '800')), styles.white]}>{item.chip}</Text>
                </View>
                <Text dataSet={CAMP_FONT.title} style={[pick(phone, ct(26, 34, '800'), ct(18, 24, '800')), styles.ink]}>{item.title}</Text>
                <Text style={[pick(phone, ct(20, 26), ct(14, 19)), styles.muted]}>{item.day}</Text>
              </View>
            ))}
          </View>
        </View>

        <View style={[styles.facts, phone && styles.factsPhone]}>
          {FACTS.map((item) => (
            <View key={item.label} style={[styles.card, styles.fact, phone && styles.cardPhone]}>
              <Text style={[pick(phone, ct(20, 26, '800'), ct(14, 19, '800')), { color: item.tone }]}>{item.label}</Text>
              <Text dataSet={CAMP_FONT.title} style={[pick(phone, ct(32, 40, '800'), ct(22, 29, '800')), styles.ink]}>{item.title}</Text>
              <Text style={[pick(phone, ct(21, 29), ct(14, 20)), styles.muted]}>{item.body}</Text>
            </View>
          ))}
        </View>
      </View>

      <Text style={[pick(phone, ct(17, 26, '400'), ct(12, 18, '400')), styles.ink, styles.center]}>
        이용권은 입금이 확인된 날 바로 열려요. 다른 요일에 시작하면 그날 모험 1이 열리고, 이틀 간격으로 다음 모험이 이어져요.
      </Text>
    </CampSection>
  );
}

const styles = StyleSheet.create({
  ink: { color: CAMP.ink },
  white: { color: CAMP.white },
  muted: { color: BODY },
  violet: { color: '#c445e8' },
  center: { textAlign: 'center' },
  // 칸 - 위 100 아래 110, 사이 48.
  section: { paddingTop: 100, paddingBottom: 110 },
  sectionPhone: { paddingTop: 48, paddingBottom: 56 },
  inner: { alignItems: 'center', gap: 48 },
  innerPhone: { alignItems: 'stretch', gap: 24 },
  head: { alignItems: 'center', gap: 14 },
  title: { ...ct(56, 73, '800'), color: CAMP.brand, textAlign: 'center' },
  titlePhone: { ...ct(26, 34, '800') },
  body: { width: '100%', gap: 24 },
  // 흰 카드 - 반지름 32, 아래 6 연보라 그림자.
  card: { backgroundColor: CAMP.white, borderRadius: 32, ...webOnly({ filter: 'drop-shadow(0px 6px 9px rgba(74, 63, 154, 0.12))' }) },
  cardPhone: { borderRadius: 22, padding: 20, flexGrow: 0, flexShrink: 0, flexBasis: 'auto' },
  weekCard: { padding: 36, gap: 24 },
  weekRow: { flexDirection: 'row', gap: 20 },
  weekRowPhone: { flexDirection: 'column', gap: 12 },
  step: { flex: 1, minWidth: 0, gap: 12, paddingHorizontal: 24, paddingVertical: 26, borderRadius: 24, alignItems: 'flex-start' },
  stepPhone: { flexGrow: 0, flexShrink: 0, flexBasis: 'auto', gap: 6, paddingHorizontal: 16, paddingVertical: 14, borderRadius: 18 },
  chip: { paddingHorizontal: 18, paddingVertical: 7, borderRadius: 999 },
  chipPhone: { paddingHorizontal: 12, paddingVertical: 4 },
  facts: { flexDirection: 'row', gap: 24 },
  factsPhone: { flexDirection: 'column', gap: 12 },
  fact: { flex: 1, minWidth: 0, gap: 12, padding: 32 },
});
