import { Image, StyleSheet, View } from 'react-native';

import { primitives } from '../design-tokens';

/** 시안 「책 목업/정면」 기준 크기. 책 상세는 381×508, 완독 화면은 282×376으로 같은 비율이다. */
const BASE = { width: 381, height: 508 } as const;

const SPINE =
  'linear-gradient(90deg, rgba(0,0,0,0.3) 0%, rgba(0,0,0,0.08) 18%, rgba(255,255,255,0.28) 42%, rgba(0,0,0,0.22) 62%, rgba(0,0,0,0) 100%)';
const GLOSS = 'linear-gradient(121deg, rgba(255,255,255,0.16) 7.4%, rgba(255,255,255,0) 40.7%, rgba(255,255,255,0.06) 81.5%)';

/**
 * 정면 책 목업(피그마 컴포넌트 1881:1866). 표지 그림만 바꿔 끼우고 책등 홈 · 광택 · 그림자는 고정이다.
 * 책등 쪽 모서리는 3, 바깥 모서리는 8로 둥글린다. 표지가 없으면 시안 바탕색(하늘 800)만 보인다.
 * width는 화면에 맞춘 px다. 나머지 값은 381 너비 시안을 width 비율로 줄인다.
 */
export function KidBookMockup({ uri, label, width }: { uri: string | null | undefined; label: string; width: number }) {
  const r = width / BASE.width;
  const px = (value: number) => value * r;
  return (
    <View
      style={[
        styles.book,
        {
          width,
          height: px(BASE.height),
          borderWidth: Math.max(1, px(1.47)),
          borderTopLeftRadius: px(3),
          borderBottomLeftRadius: px(3),
          borderTopRightRadius: px(8),
          borderBottomRightRadius: px(8),
          boxShadow: `${px(4)}px ${px(22)}px ${px(48)}px rgba(28, 33, 77, 0.16), 0px ${px(3)}px ${px(6)}px rgba(28, 33, 77, 0.22)`,
        } as never,
      ]}
    >
      {uri ? <Image source={{ uri }} resizeMode="cover" style={styles.fill} accessibilityLabel={label} /> : null}
      <View pointerEvents="none" style={[styles.cover, { backgroundImage: GLOSS } as never]} />
      <View pointerEvents="none" style={[styles.spine, { width: px(28), backgroundImage: SPINE } as never]} />
    </View>
  );
}

const styles = StyleSheet.create({
  book: { overflow: 'hidden', flexShrink: 0, backgroundColor: primitives.skyblue[800], borderColor: 'rgba(0, 0, 0, 0.08)' },
  fill: { width: '100%', height: '100%' },
  cover: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  spine: { position: 'absolute', top: 0, bottom: 0, left: 0 },
});
