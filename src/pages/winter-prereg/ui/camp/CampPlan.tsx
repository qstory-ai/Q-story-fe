import type { ReactNode } from 'react';
import { Image, StyleSheet, Text, View, type ImageStyle } from 'react-native';

import { CAMP, CAMP_FONT, CampSection, at, campImg, ct, pick } from './camp-kit';

/** 그림 조각 위치. at()과 같고 Image 스타일 타입으로 맞춘다. */
const imgAt = (...args: Parameters<typeof at>) => at(...args) as ImageStyle;

/**
 * 고민 4 · 방학 독서 고민과 답(Figma 3387:12356).
 * 왼쪽에 보호자 고민 말풍선(476 폭), 오른쪽에 답 카드(728 폭)가 네 줄로 놓인다.
 * 폰은 말풍선 아래에 답 카드를 쌓는다.
 */

const SUB = '#55506e';
const NOTE = '#8a85a0';
const ACCENT = '#c445e8';

type Row = { question: string; title: string; body: string; bg: string; icon: ReactNode };

const ROWS: Row[] = [
  {
    question: '무슨 책을 읽히지?',
    title: '매주 새 그림책이 한 권씩 열려요',
    body: '책을 고르는 고민 없이, 4주 동안 네 권을 만나요.',
    bg: '#e3f1ff',
    icon: <Image source={{ uri: campImg('plan-book-icon.svg') }} accessibilityElementsHidden importantForAccessibility="no" style={imgAt(27.3, 21.6, 39.4, 48.75, -6)} />,
  },
  {
    question: '읽고 나서는 뭘 하지?',
    title: '주인공이 편지를 보내 와요',
    body: '궁금한 걸 묻고, 주인공에게 줄 선물도 직접 만들어요.',
    bg: '#fff3cf',
    icon: <MiniEnvelope />,
  },
  {
    question: '옆에 계속 붙어 있어야 하나?',
    title: '큐돌이가 묻고, 기다리고, 들어 줘요',
    body: '아이가 자기 말로 이야기를 이어 가도록 곁에서 도와요.',
    bg: '#eae5ff',
    icon: <Image source={{ uri: campImg('plan-qdori.webp') }} accessibilityElementsHidden importantForAccessibility="no" style={imgAt(4, 6, 84, 84)} />,
  },
  {
    question: '우리 아이는 무슨 생각을 했을까?',
    title: '주말마다 아이가 한 말을 전해 드려요',
    body: '리포트를 보고 저녁 먹으며 한마디 건네 보세요.',
    bg: '#ffe4ee',
    icon: <Image source={{ uri: campImg('plan-report-icon.svg') }} accessibilityElementsHidden importantForAccessibility="no" style={imgAt(23.5, 18.8, 37.5, 50.6)} />,
  },
];

export function CampPlan({ phone }: { phone: boolean }) {
  const titleSize = pick(phone, 56, 26);
  return (
    <CampSection phone={phone} bg={CAMP.white} style={pick(phone, styles.pad, styles.padPhone)}>
      <View style={[styles.wrap, phone && styles.wrapPhone]}>
        <Text accessibilityRole="header" aria-level={2} dataSet={CAMP_FONT.title} style={[styles.title, { fontSize: titleSize, lineHeight: Math.round(titleSize * 1.3) }]}>
          {'막막했던 방학 계획,\n4주 치를 '}
          <Text style={styles.accent}>미리 짜</Text>
          {' 두었어요'}
        </Text>

        <View style={[styles.rows, phone && styles.rowsPhone]}>
          {ROWS.map((row) => (
            <View key={row.question} style={[styles.row, phone && styles.rowPhone]}>
              <View style={[styles.questionCol, phone && styles.questionColPhone]}>
                <View style={[styles.bubble, phone && styles.bubblePhone]}>
                  <Text style={[pick(phone, ct(23, 31, '800'), ct(15, 21, '800')), styles.ink]}>{row.question}</Text>
                </View>
              </View>
              <View style={[styles.answer, { backgroundColor: row.bg }, phone && styles.answerPhone]}>
                <View style={[styles.iconBox, phone && styles.iconBoxPhone]}>
                  {/* 아이콘은 92 상자 기준 좌표라 폰에서는 상자째 줄인다. */}
                  <View style={[styles.iconInner, phone && styles.iconInnerPhone]}>{row.icon}</View>
                </View>
                <View style={styles.answerText}>
                  <Text style={[pick(phone, ct(27, 39, '800'), ct(17, 24, '800')), styles.ink]}>{row.title}</Text>
                  <Text style={[pick(phone, ct(20, 29, '700'), ct(14, 20, '700')), styles.sub]}>{row.body}</Text>
                </View>
              </View>
            </View>
          ))}
        </View>

        <Text style={[pick(phone, ct(18, 26, '400'), ct(13, 19, '400')), styles.note]}>처음 한두 번은 로그인과 마이크 켜기를 도와주세요.</Text>
      </View>
    </CampSection>
  );
}

/** 답 카드 속 작은 편지 봉투(76×47.5, -5도). 위아래 줄무늬와 동글이 우표가 붙는다. */
function MiniEnvelope() {
  const stripes = Array.from({ length: 14 }, (_, i) => -0.95 + i * 5.89);
  return (
    <View accessibilityElementsHidden importantForAccessibility="no" style={[at(8, 22.25, 76, 47.5, -5), styles.envelope]}>
      {stripes.map((left, i) => (
        <Image key={`t${left}`} source={{ uri: campImg(i === 13 ? 'plan-stripe-end.svg' : i % 2 ? 'plan-stripe-b.svg' : 'plan-stripe-a.svg') }} style={imgAt(left, 0, 5.51, 2.47)} />
      ))}
      {stripes.map((left, i) => (
        <Image key={`b${left}`} source={{ uri: campImg(i % 2 ? 'plan-stripe-b.svg' : 'plan-stripe-a.svg') }} style={imgAt(left, 45.03, 5.51, 2.47)} />
      ))}
      <Text style={[styles.envLabel, { top: 7.98 }]}>보낸 친구</Text>
      <Text style={[styles.envName, { top: 11.4, fontSize: 4.75 }]}>눈사람 동글이</Text>
      <Text style={[styles.envLabel, { top: 22.42 }]}>받는 사람</Text>
      <Text style={[styles.envName, { top: 25.84, fontSize: 6.65 }]}>아름 대원에게</Text>
      <View style={[at(54.53, 6.84, 15.2, 18.05), styles.stamp]}>
        <View style={[at(1.14, 1.14, 12.16, 15.01), styles.stampArt]}>
          <Image source={{ uri: campImg('plan-dongle-stamp.webp') }} style={imgAt(-3.18, 0, 15.96, 15.96)} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  pad: { paddingVertical: 110 },
  padPhone: { paddingVertical: 56 },
  wrap: { alignItems: 'center', gap: 48 },
  wrapPhone: { gap: 24 },
  title: { color: CAMP.ink, fontWeight: '800', textAlign: 'center' },
  accent: { color: ACCENT },
  ink: { color: CAMP.ink },
  sub: { color: SUB },
  note: { color: NOTE, textAlign: 'center' },
  rows: { gap: 20, width: '100%', maxWidth: 1232 },
  rowsPhone: { gap: 18 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 28 },
  rowPhone: { flexDirection: 'column', alignItems: 'stretch', gap: 8 },
  questionCol: { width: 476, flexShrink: 1, flexDirection: 'row', alignItems: 'center' },
  questionColPhone: { width: 'auto' },
  // 말풍선 - 왼쪽 위만 4로 뾰족하다.
  bubble: { paddingHorizontal: 22, paddingVertical: 14, backgroundColor: '#f1eff7', borderTopLeftRadius: 4, borderTopRightRadius: 22, borderBottomLeftRadius: 22, borderBottomRightRadius: 22 },
  bubblePhone: { paddingHorizontal: 14, paddingVertical: 9, borderTopRightRadius: 16, borderBottomLeftRadius: 16, borderBottomRightRadius: 16 },
  answer: { width: 728, flexShrink: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 24, paddingLeft: 24, paddingRight: 32, paddingVertical: 22, borderRadius: 28 },
  answerPhone: { width: 'auto', gap: 12, paddingLeft: 12, paddingRight: 14, paddingVertical: 12, borderRadius: 18 },
  iconBox: { width: 92, height: 92, borderRadius: 24, backgroundColor: CAMP.white, overflow: 'hidden' },
  iconBoxPhone: { width: 56, height: 56, borderRadius: 15 },
  iconInner: { width: 92, height: 92 },
  // 56/92 배로 줄이고 왼쪽 위로 당긴다.
  iconInnerPhone: { transform: [{ translateX: -18 }, { translateY: -18 }, { scale: 56 / 92 }] },
  answerText: { flex: 1, minWidth: 0, gap: 4 },
  envelope: { backgroundColor: '#fffcef', borderRadius: 3.42, overflow: 'hidden', boxShadow: '0px 0.95px 2.28px 0px rgba(38, 33, 46, 0.16)' },
  envLabel: { position: 'absolute', left: 6.08, fontSize: 2.47, lineHeight: 3.7, fontWeight: '700', color: CAMP.neutral700 },
  envName: { position: 'absolute', left: 6.08, lineHeight: 9, color: CAMP.neutral900 },
  stamp: { backgroundColor: CAMP.white, borderWidth: 0.38, borderStyle: 'dashed', borderColor: '#97d2fd' },
  stampArt: { backgroundColor: '#bfe4ff', borderRadius: 0.76, overflow: 'hidden' },
});
