import { Image, StyleSheet, Text, View, type ImageStyle } from 'react-native';

import { ArtBoard, CAMP, CAMP_FONT, CampSection, CampTitle, at, campImg, ct, pick, webOnly } from './camp-kit';

/**
 * 고민 1 · 방학 중 하루(Figma 3387:12261).
 * 모눈 공책 위에 동그란 방학 계획표와 고민 메모 세 장. 공책은 시안 좌표 그림판(1232×640)에 그린다.
 * 스프링이 공책 위로 16, 연필이 오른쪽 아래로 삐져나와 그림판을 사방 16씩 넓혀 잡는다.
 * 폰은 계획표만 그림판으로 줄이고 메모는 카드로 쌓는다.
 */

const PAD = 16;

const MEMOS = [
  { title: '그림책 뭐 읽지?', body: '책은 읽히고 싶은데,\n뭐부터 읽혀야 할지 모르겠어요.', bg: '#fff0a8', tape: 'rgba(255, 156, 178, 0.85)', left: 642.97, top: 80.19, rotate: -2 },
  { title: '다 읽으면 뭐 하지?', body: '읽고 나면 그다음엔\n뭘 해 줘야 할지 막막해요.', bg: '#ffd3e0', tape: 'rgba(151, 210, 253, 0.85)', left: 845.17, top: 270.52, rotate: 3 },
  { title: '벌써 사흘째…', body: '계획표는 만들었는데,\n늘 사흘이면 흐지부지돼요.', bg: '#cfe9ff', tape: 'rgba(255, 212, 71, 0.85)', left: 633.68, top: 416.72, rotate: -2.5 },
];

/** 계획표 칸 이름. 좌표는 공책 기준, 물음표 붙은 두 칸은 진한 분홍으로 크게 쓴다. */
const PIE_LABELS = [
  { text: '꿈나라', left: 354.75, top: 243.45, alert: false },
  { text: '아침 먹기', left: 425.75, top: 414.05, alert: false },
  { text: '그림책?', left: 367.25, top: 506.74, alert: true },
  { text: '바깥 놀이', left: 246.78, top: 521.74, alert: false },
  { text: '만들기?', left: 138.15, top: 447.35, alert: true },
  { text: '영상', left: 137.6, top: 372.05, alert: false },
  { text: '저녁·씻기', left: 140.6, top: 276.75, alert: false },
];

/** 공책 위 큰 물음표. 회전 상자 좌표와 크기는 시안 그대로다. */
const MARKS = [
  { left: 1051.1, top: 92, width: 84.654, height: 147.813, size: 96, color: '#c445e8', rotate: 12, memo: true },
  { left: 1020, top: 509.84, width: 65.428, height: 109.131, size: 70, color: CAMP.brand, rotate: -14, memo: true },
  { left: 560, top: 63.92, width: 49.055, height: 88.802, size: 58, color: CAMP.orangeBottom, rotate: -10, memo: false },
];

const GRID_X = Array.from({ length: 27 }, (_, index) => 44 * (index + 1));
const GRID_Y = Array.from({ length: 14 }, (_, index) => 44 * (index + 1));
const SPRINGS = Array.from({ length: 11 }, (_, index) => 70 + 108 * index);

export function CampPain({ phone }: { phone: boolean }) {
  return (
    <CampSection phone={phone} bg="#f6f4ff" style={pick(phone, styles.sectionDesktop, styles.sectionPhone)} innerStyle={[styles.inner, phone && styles.innerPhone]}>
      <View style={[styles.head, phone && styles.headPhone]}>
        <View style={[styles.chip, phone && styles.chipPhone]}>
          <Text style={[pick(phone, ct(20, 29, '800'), ct(14, 20, '800')), styles.brand]}>방학 첫 주, 부모님 마음</Text>
        </View>
        <CampTitle phone={phone}>{phone ? '방학 계획표를 어떻게\n짜야 할지 막막하셨죠?' : '방학 계획표를 어떻게 짜야 할지 막막하셨죠?'}</CampTitle>
      </View>

      {phone ? (
        <>
          <ArtBoard width={600} height={640}>
            <Notebook memos={false} />
          </ArtBoard>
          <View style={styles.memoStack}>
            {MEMOS.map((memo) => (
              <View key={memo.title} style={[styles.memoPhone, { backgroundColor: memo.bg }]}>
                <View style={[styles.tapePhone, { backgroundColor: memo.tape }]} />
                <Text dataSet={CAMP_FONT.title} style={[ct(18, 26, '800'), styles.ink]}>{memo.title}</Text>
                <Text style={[ct(14, 21, '700'), styles.memoBody]}>{memo.body.replace('\n', ' ')}</Text>
              </View>
            ))}
          </View>
        </>
      ) : (
        <ArtBoard width={1232 + PAD * 2} height={640 + PAD + 70} style={styles.boardWide}>
          <Notebook memos />
        </ArtBoard>
      )}

      <Text style={[pick(phone, ct(17, 25, '400'), ct(13, 19, '400')), styles.caption]}>부모님들의 고민을 바탕으로 재구성한 장면이에요.</Text>
    </CampSection>
  );
}

/** 공책 한 장. memos가 false면 메모와 오른쪽 물음표, 연필을 빼고 왼쪽 계획표만 그린다. */
function Notebook({ memos }: { memos: boolean }) {
  return (
    <View style={[styles.notebook, !memos && styles.notebookNarrow]} accessibilityRole="image" accessibilityLabel="아름이의 방학 계획표. 꿈나라, 아침 먹기, 바깥 놀이, 영상, 저녁·씻기 사이에 그림책과 만들기는 물음표로 남아 있어요.">
      <View style={styles.grid}>
        {GRID_X.map((x) => (
          <View key={`x${x}`} style={[styles.lineV, { left: x }]} />
        ))}
        {GRID_Y.map((y) => (
          <View key={`y${y}`} style={[styles.lineH, { top: y }]} />
        ))}
      </View>
      {SPRINGS.filter((left) => memos || left < 600).map((left) => (
        <View key={left}>
          <View style={[styles.hole, { left }]} />
          <View style={[styles.spring, { left: left + 4 }]} />
        </View>
      ))}

      {/* 손글씨(개구 Bold). 시안 크기 그대로 쓰고 혹시 넘치면 한 줄에서 자른다. */}
      <Text numberOfLines={1} dataSet={CAMP_FONT.hand} style={[styles.planTitle, at(176, 51.9, 348, 61, -2)]}>아름이의 방학 계획표</Text>

      <Image source={{ uri: campImg('pain-pie.webp') }} resizeMode="contain" style={at(79, 120, 497, 497) as ImageStyle} />
      {PIE_LABELS.map((label) => (
        <Text key={label.text} dataSet={CAMP_FONT.hand} style={[label.alert ? styles.pieAlert : styles.pieLabel, { position: 'absolute', left: label.left, top: label.top }]}>
          {label.text}
        </Text>
      ))}

      {memos
        ? MEMOS.map((memo) => (
            <View key={memo.title} style={[at(memo.left, memo.top, 330, 176, memo.rotate), styles.memo, { backgroundColor: memo.bg }]}>
              <View style={[styles.tape, { backgroundColor: memo.tape }]} />
              <Text dataSet={CAMP_FONT.title} style={[styles.memoTitle, at(28, 30, 290, 40)]}>{memo.title}</Text>
              <Text style={[styles.memoText, at(28, 78, 280, 64)]}>{memo.body}</Text>
            </View>
          ))
        : null}

      {MARKS.filter((mark) => memos || !mark.memo).map((mark) => (
        <Text key={`${mark.left}`} dataSet={CAMP_FONT.title} style={[at(mark.left, mark.top, mark.width, mark.height, mark.rotate), styles.mark, { fontSize: mark.size, lineHeight: mark.height, color: mark.color }]}>
          ?
        </Text>
      ))}

      {memos ? <Image source={{ uri: campImg('pain-pencil.webp') }} resizeMode="contain" style={at(1130.74, 425.68, 76, 263, -15) as ImageStyle} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  brand: { color: CAMP.brand },
  ink: { color: CAMP.ink },
  caption: { color: '#8a85a0', textAlign: 'center' },
  sectionDesktop: { paddingVertical: 110 },
  sectionPhone: { paddingVertical: 56 },
  inner: { alignItems: 'center', gap: 52 },
  innerPhone: { gap: 24, alignItems: 'stretch' },
  head: { alignItems: 'center', gap: 16 },
  headPhone: { gap: 10 },
  chip: { paddingHorizontal: 18, paddingVertical: 7, borderRadius: 999, backgroundColor: '#edeaff' },
  chipPhone: { paddingHorizontal: 13, paddingVertical: 5 },
  // 공책 그림자와 연필이 잘리지 않게 그림판을 양옆 16씩 넓혀 쓴다.
  boardWide: { marginHorizontal: -PAD, marginBottom: -70 },
  notebook: {
    position: 'absolute',
    left: PAD,
    top: PAD,
    width: 1232,
    height: 640,
    borderRadius: 28,
    backgroundColor: CAMP.white,
    ...webOnly({ filter: 'drop-shadow(0px 10px 15px rgba(74, 63, 154, 0.16))' }),
  },
  notebookNarrow: { left: -50, width: 640 },
  grid: { position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, overflow: 'hidden', borderRadius: 28 },
  lineV: { position: 'absolute', top: 0, width: 1, height: 640, backgroundColor: '#e3eefb' },
  lineH: { position: 'absolute', left: 0, width: 1232, height: 1, backgroundColor: '#e3eefb' },
  hole: { position: 'absolute', top: 16, width: 16, height: 16, borderRadius: 8, backgroundColor: '#d9d3ff' },
  spring: { position: 'absolute', top: -16, width: 8, height: 42, borderRadius: 4, backgroundColor: '#8272ff' },
  planTitle: { fontSize: 42, lineHeight: 61, fontWeight: '700', color: CAMP.ink, textAlign: 'center' },
  pieLabel: { fontSize: 27, lineHeight: 32, fontWeight: '700', color: CAMP.ink, letterSpacing: -1.08 },
  pieAlert: { fontSize: 30, lineHeight: 36, fontWeight: '700', color: '#c2185b', letterSpacing: -1.2 },
  memo: { borderRadius: 4, ...webOnly({ filter: 'drop-shadow(3px 8px 7px rgba(74, 63, 154, 0.2))' }) },
  tape: { position: 'absolute', left: 118, top: -14, width: 94, height: 28, borderRadius: 2 },
  memoTitle: { fontSize: 27, lineHeight: 39, fontWeight: '800', color: CAMP.ink },
  memoText: { fontSize: 21, lineHeight: 31, fontWeight: '700', color: '#443d63' },
  mark: { fontWeight: '800', textAlign: 'center' },
  memoStack: { gap: 18, paddingTop: 8 },
  memoPhone: { gap: 4, paddingHorizontal: 18, paddingTop: 20, paddingBottom: 16, borderRadius: 4 },
  tapePhone: { position: 'absolute', top: -8, alignSelf: 'center', left: '50%', marginLeft: -36, width: 72, height: 18, borderRadius: 2 },
  memoBody: { color: '#443d63' },
});
