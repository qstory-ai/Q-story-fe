import { Image, Platform, StyleSheet, Text, View, type ImageStyle, type ViewStyle } from 'react-native';

import { primitives as p } from './design-tokens';

/** 가입 선물 시안(TRY-03 무료 회원 혜택·REV-05 A안)이 쓰는 에셋(public/gift). */
export const giftAsset = (name: string) => `${import.meta.env.BASE_URL}gift/${name}`;

/** 가입하면 받는 것 세 줄. 체험 리포트(TRY-03)와 1분 후기 마지막 화면(REV-05)이 같은 문구를 쓴다. */
export const GIFT_BENEFITS = ['<헨젤과 그레텔> 무료로 읽기', '오늘의 독서 리포트와 대화 기록 저장', '아이가 만든 작품 모아보기'] as const;

/** 선물 동화 제목. 표지 그림(gift/hg-cover.webp)과 짝이다. */
export const GIFT_STORY_TITLE = '헨젤과 그레텔';

const web = <T extends object>(style: T): object => (Platform.OS === 'web' ? style : {});

/** 시안 책 목업(REV-05 2751:1313) 원래 크기. TRY-03은 같은 목업을 0.92배로 쓴다. */
export const GIFT_BOOK_W = 307.897;
export const GIFT_BOOK_H = 387.25;

/** 그림 한 장을 시안 좌표 그대로 놓는다. inset은 SVG 번짐(그림자 흐림) 여백을 칸 밖으로 빼는 값이다. */
function Layer({ src, left, top, width, height, inset }: {
  src: string;
  left: number;
  top: number;
  width: number;
  height: number;
  inset?: { top: string; right: string; bottom: string; left: string };
}) {
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left, top, width, height }}>
      <Image
        source={{ uri: giftAsset(src) }}
        style={[styles.fill, inset ? ({ top: inset.top, right: inset.right, bottom: inset.bottom, left: inset.left, width: undefined, height: undefined } as ImageStyle) : null]}
        resizeMode="stretch"
      />
    </View>
  );
}

/** 책등 쪽 결 다섯 줄(시안 종이결). x·top·높이는 시안 값 그대로다. */
const GRAIN = [
  { x: 290.83, top: 9.61, h: 368.961 },
  { x: 293.07, top: 11.48, h: 365.557 },
  { x: 295.31, top: 13.36, h: 362.155 },
  { x: 297.55, top: 15.24, h: 358.753 },
  { x: 299.79, top: 17.11, h: 355.351 },
];

/**
 * 선물 동화 책 목업. 표지·책장 두께·바닥 그림자를 시안 조각 그대로 쌓는다.
 * 시안 원래 크기로 그린 뒤 scale만큼 통째로 줄이니, 바깥 칸은 GIFT_BOOK_W·H에 scale을 곱한 크기다.
 */
export function GiftBookMockup({ scale = 1, style }: { scale?: number; style?: ViewStyle }) {
  return (
    <View style={[{ width: GIFT_BOOK_W * scale, height: GIFT_BOOK_H * scale }, style]} accessibilityLabel={`선물 동화 ${GIFT_STORY_TITLE} 표지`}>
      <View style={[styles.canvas, { transform: [{ scale }] } as ViewStyle]}>
        <Layer src="book-floor-shadow.svg" left={-5.53} top={370.66} width={330.019} height={36.869} inset={{ top: '-65%', right: '-7.26%', bottom: '-65%', left: '-7.26%' }} />
        <Layer src="book-fold-shadow.svg" left={3.69} top={380.8} width={300.524} height={11.061} inset={{ top: '-58.33%', right: '-2.15%', bottom: '-58.33%', left: '-2.15%' }} />
        <Layer src="book-back-inside.svg" left={36.83} top={14.7} width={269.49} height={360.529} />
        <Layer src="book-back-edge.svg" left={306.32} top={26.7} width={1.46} height={336.5} />
        <Layer src="book-page-edge.svg" left={285.97} top={5.55} width={16.052} height={376.332} inset={{ top: '1.21%', right: '0%', bottom: '0.95%', left: '0%' }} />
        {GRAIN.map((g, i) => (
          <Layer key={g.x} src={`book-grain-${i + 1}.svg`} left={g.x} top={g.top} width={0.466} height={g.h} />
        ))}
        <Layer src="book-page-shade.svg" left={285.97} top={5.55} width={6.719} height={376.332} />
        <Layer src="book-front-edge.svg" left={289.46} top={14} width={1.28} height={359.25} />
        <View style={styles.cover}>
          <Image source={{ uri: giftAsset('hg-cover.webp') }} style={styles.fill} resizeMode="cover" />
          <Text style={styles.coverTitle} numberOfLines={1}>{GIFT_STORY_TITLE}</Text>
          {/* 책등 쪽 접힘 그늘과 표지 전체 옅은 그늘(시안 그대로) */}
          <View pointerEvents="none" style={[styles.spine, web({ backgroundImage: 'linear-gradient(90deg, rgba(20,26,26,0.16) 0%, rgba(20,26,26,0.04) 45%, rgba(20,26,26,0.26) 62%, rgba(20,26,26,0.22) 72%, rgba(20,26,26,0) 100%)' })]} />
          <View pointerEvents="none" style={[styles.fill, web({ backgroundImage: 'linear-gradient(126.78deg, rgba(0,0,0,0) 0%, rgba(0,0,0,0.12) 100%)' })]} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%' },
  canvas: { position: 'absolute', left: 0, top: 0, width: GIFT_BOOK_W, height: GIFT_BOOK_H, ...web({ transformOrigin: 'top left' }) } as ViewStyle,
  cover: {
    position: 'absolute',
    left: 0,
    top: 0,
    width: 289.463,
    height: GIFT_BOOK_H,
    overflow: 'hidden',
    backgroundColor: p.green[800],
    borderTopLeftRadius: 4,
    borderBottomLeftRadius: 4,
    borderTopRightRadius: 14,
    borderBottomRightRadius: 14,
  },
  // 시안 제목 가운데가 x 150.87이라 책등 폭만큼 오른쪽으로 민다.
  coverTitle: {
    position: 'absolute',
    left: 12.4,
    right: 0,
    top: 44.59,
    textAlign: 'center',
    fontSize: 38.886,
    lineHeight: 50,
    fontWeight: '800',
    color: p.base.white,
    ...web({ textShadow: '0 2px 6px rgba(39,34,45,0.35)' }),
  },
  spine: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 28.768 },
});
