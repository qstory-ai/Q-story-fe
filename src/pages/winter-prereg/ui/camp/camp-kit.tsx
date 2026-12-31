import { useState, type ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';

import './fonts/camp-fonts.css';

/**
 * 상세 페이지 수정안 3(Figma CAMP-01F 3371:11898) 공통 조각.
 * 시안은 1920 폭 화면에 본문 1232 폭이다. 배경은 화면 끝까지 칠하고 글과 카드는 가운데 1232 안에 둔다.
 * 본문 글꼴은 앱 글꼴과 같은 NanumSquareRound라 굵기를 그대로 쓴다(Bold 700, ExtraBold 800).
 * 큰 제목(Cafe24 Ssurround)과 손글씨는 이 페이지 전용 글꼴을 CAMP_FONT로 붙인다.
 */

/**
 * 이 페이지 전용 글꼴. Text에 dataSet으로 붙인다(<Text dataSet={CAMP_FONT.title}>).
 * 앱 전역 글꼴 규칙이 !important라 style의 fontFamily로는 바꿀 수 없어 fonts/camp-fonts.css의 data 속성 규칙으로 덮는다.
 * title은 카페24 써라운드, hand는 손글씨(나눔손글씨 펜)다. 시안의 개구, PDH 손글씨 자리에 쓴다.
 * book은 시안 류류체 자리(그림책 표지, 실물책 글자)다. 앱 전역 [data-hand] 규칙이 온글잎 류류체 원본을 붙인다(app/global.css).
 */
export const CAMP_FONT = {
  title: { campFont: 'title' },
  hand: { campFont: 'hand' },
  book: { hand: 'true' },
} as const satisfies Record<string, Record<string, string>>;

export const CAMP = {
  ink: '#2a2350',
  brand: '#5b45f5',
  violet: '#8b3fe8',
  yellow: '#fff06a',
  orangeTop: '#ffd447',
  orangeBottom: '#ff7a1a',
  orangeShadow: '#d9560a',
  neutral900: '#27222d',
  neutral700: '#5a5062',
  white: '#ffffff',
} as const;

/** 그림 파일 위치. 피그마에서 받은 파일은 public/winter/camp/ 아래에 둔다. */
export const campImg = (name: string) => `/winter/camp/${name}`;

/** 시안 글자 한 줄. 굵기는 시안 그대로(400 Regular, 700 Bold, 800 ExtraBold). */
export function ct(size: number, line: number, weight: '400' | '700' | '800' = '700'): TextStyle {
  return { fontSize: size, lineHeight: line, fontWeight: weight };
}

/** 데스크톱과 폰 값 고르기. */
export function pick<T>(phone: boolean, desktop: T, mobile: T): T {
  return phone ? mobile : desktop;
}

/**
 * 화면 끝까지 칠하는 칸. 안쪽 글과 카드는 1232 폭 가운데에 둔다.
 * 폰은 좌우 20 여백으로 줄인다.
 */
export function CampSection({
  phone,
  bg,
  children,
  style,
  innerStyle,
  nativeID,
  full = false,
}: {
  phone: boolean;
  bg?: string;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  innerStyle?: StyleProp<ViewStyle>;
  nativeID?: string;
  /** true면 안쪽 폭 제한 없이 칸 전체를 쓴다(그림판을 화면 폭으로 펼칠 때). */
  full?: boolean;
}) {
  return (
    <View nativeID={nativeID} style={[styles.section, bg ? { backgroundColor: bg } : null, style]}>
      <View style={[full ? styles.full : styles.inner, phone && !full && styles.innerPhone, innerStyle]}>{children}</View>
    </View>
  );
}

/**
 * 시안 크기 그대로 그린 그림판을 칸 폭에 맞게 줄인다. 그림 조각을 시안 좌표(left, top)로 놓을 때 쓴다.
 * 칸이 시안보다 넓으면 키우지 않고 가운데에 둔다.
 */
export function ArtBoard({
  width,
  height,
  children,
  style,
  maxScale = 1,
}: {
  width: number;
  height: number;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  maxScale?: number;
}) {
  const [box, setBox] = useState(0);
  const scale = box > 0 ? Math.min(maxScale, box / width) : 1;
  return (
    <View
      onLayout={(event) => setBox(event.nativeEvent.layout.width)}
      style={[styles.boardOuter, { height: height * scale }, style]}
    >
      <View
        style={{
          position: 'absolute',
          top: 0,
          left: box > width * scale ? (box - width * scale) / 2 : 0,
          width,
          height,
          // 가운데 기준으로 줄인 뒤 왼쪽 위로 당긴다. transformOrigin 없이 같은 결과를 낸다.
          transform: [{ translateX: (-width * (1 - scale)) / 2 }, { translateY: (-height * (1 - scale)) / 2 }, { scale }],
        }}
      >
        {children}
      </View>
    </View>
  );
}

/** 그림판 안 조각 위치. 시안의 left, top, width, height를 그대로 넣는다. rotate는 도 단위. */
export function at(left: number, top: number, width: number, height: number, rotate = 0): ViewStyle {
  return { position: 'absolute', left, top, width, height, ...(rotate ? { transform: [{ rotate: `${rotate}deg` }] } : null) };
}

/** 칸 머리 작은 알약(예: "방학 첫 주, 부모님 마음"). */
export function CampPill({ phone, label, bg = CAMP.brand, color = CAMP.white }: { phone: boolean; label: string; bg?: string; color?: string }) {
  return (
    <View style={[styles.pill, phone && styles.pillPhone, { backgroundColor: bg }]}>
      <Text style={[pick(phone, ct(24, 34, '800'), ct(15, 21, '800')), { color }, styles.center]}>{label}</Text>
    </View>
  );
}

/** 칸 큰 제목(시안 Cafe24 Ssurround). */
export function CampTitle({ phone, children, color = CAMP.ink, size, align = 'center' }: { phone: boolean; children: string; color?: string; size?: [number, number]; align?: 'center' | 'left' }) {
  const [desktop, mobile] = size ?? [56, 26];
  return (
    <Text
      accessibilityRole="header"
      aria-level={2}
      dataSet={CAMP_FONT.title}
      style={[{ fontSize: pick(phone, desktop, mobile), lineHeight: Math.round(pick(phone, desktop, mobile) * 1.3), fontWeight: '800', color, textAlign: align }]}
    >
      {children}
    </Text>
  );
}

/** 주황 그라데이션 알약 버튼(시안 CTA). 아래 6px 진한 주황 그림자가 붙는다. */
export function OrangeButton({ phone, label, onPress, width }: { phone: boolean; label: string; onPress: () => void; width?: number }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.orange,
        phone ? styles.orangePhone : width ? { width } : null,
        webOnly({ backgroundImage: `linear-gradient(180deg, ${CAMP.orangeTop}, ${CAMP.orangeBottom})`, filter: `drop-shadow(0px 6px 0px ${CAMP.orangeShadow})` }),
        pressed && styles.pressed,
      ]}
    >
      <Text style={[pick(phone, ct(26, 32, '800'), ct(18, 24, '800')), styles.white]}>{label}</Text>
    </Pressable>
  );
}

export function webOnly(style: object): object {
  return Platform.OS === 'web' ? style : {};
}

const styles = StyleSheet.create({
  section: { width: '100%', overflow: 'hidden' },
  inner: { width: '100%', maxWidth: 1232 + 48, alignSelf: 'center', paddingHorizontal: 24 },
  innerPhone: { paddingHorizontal: 20 },
  full: { width: '100%' },
  boardOuter: { width: '100%', overflow: 'hidden', position: 'relative' },
  pill: { alignSelf: 'center', paddingHorizontal: 30, paddingVertical: 9, borderRadius: 999 },
  pillPhone: { paddingHorizontal: 16, paddingVertical: 6 },
  center: { textAlign: 'center' },
  white: { color: CAMP.white },
  orange: { height: 76, paddingHorizontal: 36, borderRadius: 999, alignItems: 'center', justifyContent: 'center', alignSelf: 'center', backgroundColor: CAMP.orangeBottom },
  orangePhone: { height: 56, paddingHorizontal: 24, alignSelf: 'stretch' },
  pressed: { opacity: 0.85 },
});
