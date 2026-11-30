import type { ReactNode } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';

import { KID_BUDDY_NAME, KidBuddyImage, KidChoiceButton, KidTag, kidAsset, kidColor, useKidScale } from '@/shared/ui';

/** kidColor에 없는 시안 색. 이 활동에서만 쓴다. */
export const authorColor = {
  green50: '#f1fcf6',
  green100: '#dcf7e8',
  green600: '#5fbe8a',
  skyblue50: '#f1f9ff',
  yellow100: '#fff6d2',
  yellow500: '#ffd447',
  yellow600: '#e6bb2f',
  yellow800: '#967415',
  pink500: '#ff6685',
  neutral600: '#766b80',
  purple700: '#512fa8',
  dim: 'rgba(39, 34, 45, 0.25)',
} as const;

export const authorAsset = (name: string) => kidAsset(`activity-author/${name}`);

export const fill = { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 } as const;

type PillTone = 'purple' | 'orange' | 'white';

const PILL_TONE: Record<PillTone, { bg: string; border: string; circle: string }> = {
  purple: { bg: kidColor.purple100, border: kidColor.purple500, circle: kidColor.purple500 },
  orange: { bg: kidColor.orange100, border: kidColor.orange500, circle: kidColor.orange500 },
  white: { bg: kidColor.white, border: kidColor.purple200, circle: kidColor.orange500 },
};

/**
 * 동그란 아이콘이 앞에 붙는 알약 버튼(높이 72, 테두리 3, Bold 36).
 * 공통 KidChoiceButton은 동그라미까지 그려진 아이콘 파일을 받는데 시안은 색 동그라미와 글리프가 따로라 여기서 만든다.
 */
export function PillButton({
  label,
  glyph,
  tone = 'purple',
  width,
  onPress,
}: {
  label: string;
  /** activity-author 폴더의 글리프 파일 이름. */
  glyph: 'glyph-check.svg' | 'glyph-mic.svg' | 'glyph-note.svg';
  tone?: PillTone;
  /** 시안에서 너비가 고정된 버튼의 값. */
  width?: number;
  onPress: () => void;
}) {
  const { k, border } = useKidScale();
  const colors = PILL_TONE[tone];
  const circle = k(48);
  // 내려받은 글리프의 원래 크기(노트 26.67, 나머지 26.4).
  const glyphSize = k(glyph === 'glyph-note.svg' ? 26.6667 : 26.4);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [
        styles.pill,
        {
          minHeight: k(72),
          minWidth: width ? k(width) : undefined,
          borderRadius: k(36),
          borderWidth: border(3),
          borderColor: colors.border,
          backgroundColor: colors.bg,
          paddingLeft: k(12),
          paddingRight: k(32),
          gap: k(14),
        },
        pressed && styles.pressed,
      ]}
    >
      <View style={[styles.center, { width: circle, height: circle, borderRadius: circle / 2, backgroundColor: colors.circle }]}>
        <Image source={{ uri: authorAsset(glyph) }} style={{ width: glyphSize, height: glyphSize }} />
      </View>
      <Text style={[styles.pillText, { fontSize: k(36), lineHeight: k(54), letterSpacing: k(-0.72) }]}>{label}</Text>
    </Pressable>
  );
}

/** 제목이 위에 있는 화면의 뼈대(01·03·06·10·11·14). 맨 아래 버튼은 footer로 받는다. */
export function TitleScreen({
  backgroundColor,
  title,
  subtitle,
  children,
  footer,
}: {
  /** 비우면 뒤에 깐 바탕이 비친다(10 물결 무늬). */
  backgroundColor?: string;
  title: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  const { k } = useKidScale();
  return (
    <View style={[styles.titleScreen, { backgroundColor, paddingTop: k(92), paddingBottom: k(90) }]}>
      <Text
        accessibilityRole="header"
        style={[styles.title, { fontSize: k(56), lineHeight: k(84), letterSpacing: k(-1.12), paddingHorizontal: k(200) }]}
      >
        {title}
      </Text>
      {subtitle ? (
        <Text style={[styles.subtitle, { marginTop: k(8), fontSize: k(26), lineHeight: k(39), letterSpacing: k(-0.52) }]}>{subtitle}</Text>
      ) : null}
      {children}
      {footer ? (
        <>
          <View style={[styles.spacer, { minHeight: k(24) }]} />
          {footer}
        </>
      ) : null}
    </View>
  );
}

/** 큐돌이가 서 있는 큰 그림과 바닥 그림자(10·14). 그림자는 내려받은 크기 그대로 발밑에 깐다. */
export function BuddyFigure({ art, size, shadowCenterY }: { art: string; size: number; shadowCenterY: number }) {
  const { k } = useKidScale();
  const shadow = { width: 287.656, height: 158.092 };
  return (
    <View style={{ width: k(size), height: k(size) }}>
      <Image
        source={{ uri: authorAsset('floor-shadow.svg') }}
        style={{
          position: 'absolute',
          left: k((size - shadow.width) / 2),
          top: k(shadowCenterY - shadow.height / 2),
          width: k(shadow.width),
          height: k(shadow.height),
        }}
      />
      <Image source={{ uri: authorAsset(art) }} style={styles.full} resizeMode="cover" accessibilityLabel={KID_BUDDY_NAME} />
    </View>
  );
}

/** 오른쪽 아래 큐돌이(168 원). 시안은 태그가 원 아래쪽에 걸쳐 있어 공통 KidBuddyButton과 자리가 다르다. */
export function BuddyHelper({ tag }: { tag?: string }) {
  const { k, border } = useKidScale();
  const box = k(168);
  return (
    <View
      accessibilityRole="image"
      accessibilityLabel={tag ? `${KID_BUDDY_NAME}. ${tag}` : KID_BUDDY_NAME}
      style={{ width: box, height: tag ? k(198) : box, alignItems: 'center' }}
    >
      <View
        style={[
          styles.center,
          {
            width: box,
            height: box,
            borderRadius: box / 2,
            borderWidth: border(2.52),
            borderColor: kidColor.neutral200,
            backgroundColor: kidColor.ivory,
            overflow: 'hidden',
          },
        ]}
      >
        <KidBuddyImage size={k(171.12)} />
      </View>
      {tag ? (
        <View style={{ position: 'absolute', top: k(137) }}>
          <KidTag label={tag} />
        </View>
      ) : null}
    </View>
  );
}

/** 일시정지 덮개. 시안에 따로 없어 공통 지침대로 두 버튼만 둔다. */
export function PauseOverlay({
  resumeLabel,
  libraryLabel,
  onResume,
  onLibrary,
}: {
  resumeLabel: string;
  libraryLabel: string;
  onResume: () => void;
  onLibrary: () => void;
}) {
  const { k } = useKidScale();
  return (
    <View accessibilityViewIsModal style={[fill, styles.pause, { gap: k(32), padding: k(40) }]}>
      <KidChoiceButton label={resumeLabel} tone="purple" onPress={onResume} />
      <KidChoiceButton label={libraryLabel} tone="white" onPress={onLibrary} />
    </View>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center' },
  full: { width: '100%', height: '100%' },
  pressed: { opacity: 0.9, transform: [{ scale: 0.97 }] },
  pill: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  pillText: { fontWeight: '700', color: kidColor.neutral900 },
  titleScreen: { ...fill, alignItems: 'center' },
  title: { fontWeight: '800', textAlign: 'center', color: kidColor.neutral900 },
  subtitle: { fontWeight: '700', textAlign: 'center', color: kidColor.neutral900 },
  spacer: { flex: 1 },
  pause: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
  },
});
