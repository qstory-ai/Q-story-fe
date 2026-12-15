import type { ReactNode } from 'react';
import { useActivityExit } from '@/features/reading-flow';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';

import {
  KID_BUDDY_NAME, KidChoiceButton, KidScope, KidTag, KidWebIconButton, KidWebTopBar, kidAsset, kidColor, kidPauseOverlayStyle, useKidScale,
} from '@/shared/ui';

/** kidColor에 없는 시안 색. 동화작가 2차 시안은 분홍이 주색이다. */
export const authorColor = {
  pink50: '#fff2f5',
  pink100: '#ffe0e8',
  pink500: '#ff6685',
  pink600: '#e34e6e',
  purple700: '#512fa8',
  skyblue50: '#f1f9ff',
  yellow50: '#fffcef',
  neutral600: '#766b80',
  yellow100: '#fff6d2',
  yellow500: '#ffd447',
  yellow600: '#e6bb2f',
  yellow800: '#967415',
  dim: 'rgba(39, 34, 45, 0.25)',
} as const;

export const authorAsset = (name: string) => kidAsset(`activity-author/${name}`);
export const authorArt = {
  /** 02 밤 방. */
  room: 'activity-author/room-bg.png',
  /** 06 · 07 · 08 · 21~23 · 27 분홍 책상 방. */
  desk: 'activity-author/bg-desk.png',
  // 꼬마 기자단과 같은 그림이라 그 파일을 그대로 쓴다.
  ripple: 'activity-reporter/bg-ripple.svg',
  sunburst: 'activity-reporter/bg-sunburst.svg',
} as const;

export const fill = { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 } as const;

type Scale = (value: number) => number;
export function aText(k: Scale, size: number, weight: '700' | '800', color: string = kidColor.neutral900) {
  return { fontSize: k(size), lineHeight: k(size * 1.5), letterSpacing: k(size * -0.02), fontWeight: weight, color } as const;
}

/** 그림 배경. 흐리게 하면 가장자리가 비지 않게 조금 키운다. */
export function PhotoBackdrop({ name, blur = 0 }: { name: string; blur?: number }) {
  const { k } = useKidScale();
  const bleed = blur > 0 ? -k(blur * 2) : 0;
  return (
    <Image
      source={{ uri: kidAsset(name) }}
      resizeMode="cover"
      style={[{ position: 'absolute', top: bleed, left: bleed, right: bleed, bottom: bleed }, blur > 0 ? ({ filter: `blur(${k(blur)}px)` } as never) : null]}
    />
  );
}

/** 화면 가운데에 맞춰 까는 무늬(물결 · 햇살). 시안 크기 그대로 줄여 쓴다. */
export function PatternBackdrop({ name, size }: { name: string; size: number }) {
  const { k } = useKidScale();
  const box = k(size);
  return (
    <View style={[fill, styles.clip]} pointerEvents="none">
      <Image source={{ uri: kidAsset(name) }} style={{ position: 'absolute', top: '50%', left: '50%', width: box, height: box, marginLeft: -box / 2, marginTop: -box / 2 }} />
    </View>
  );
}

/**
 * 화면 틀. 배경 위에 상단 바(홈 · 일시정지)와 가운데 칩을 얹고, 제목은 위(92), footer는 아래(90)에 붙인다.
 * children은 화면 전체 위에 겹쳐 그린다. 자리는 각 화면이 시안 값으로 정한다.
 */
export function AuthorShell({
  label, background, backdrop, title, subtitle, chip, footer, overlay, onHome, onPause, children,
}: {
  label: string;
  background: string;
  backdrop?: ReactNode;
  title?: string;
  subtitle?: string;
  /** 상단 가운데 보라 칩(장면 1 · 고치는 중 · 새로운 장면). */
  chip?: string;
  footer?: ReactNode;
  /** 상단 바까지 덮는 층(이야기 노트). */
  overlay?: ReactNode;
  onHome: () => void;
  onPause?: () => void;
  children?: ReactNode;
}) {
  const exit = useActivityExit();
  const { k } = useKidScale();
  return (
    <KidScope style={[styles.root, { backgroundColor: background }]} accessibilityLabel={label}>
      {backdrop}
      {title ? (
        <View style={[styles.column, { paddingTop: k(92), paddingHorizontal: k(200) }]} pointerEvents="none">
          <Text accessibilityRole="header" style={[aText(k, 56, '800'), styles.centerText]}>{title}</Text>
          {subtitle ? <Text style={[aText(k, 26, '700'), styles.centerText, { marginTop: k(8) }]}>{subtitle}</Text> : null}
        </View>
      ) : null}
      {children}
      {footer ? <View pointerEvents="box-none" style={[styles.footer, { bottom: k(90) }]}>{footer}</View> : null}
      <KidWebTopBar
        // 홈 버튼 하나만 둔다. 활동 중에는 onPause로 이어 하기 / 나가기 덮개를 띄우고, 덮개가 없는 화면(onPause 없음)은 바로 나간다.
        // 예전엔 홈(바로 나감)과 일시정지(덮개)가 따로 있어 차이를 알기 어려웠다(QA 12-02).
        left={<KidWebIconButton icon="home" label={exit.home.label} onPress={onPause ?? onHome} />}
        center={chip ? <TopChip label={chip} /> : <View />}
      />
      {overlay}
    </KidScope>
  );
}

/** 상단 가운데 칩(웹 시안 TR-A02: 높이 64.8, 보라 바탕, ExtraBold 25). */
export function TopChip({ label }: { label: string }) {
  const { k, border } = useKidScale();
  return (
    <View style={[styles.chip, { height: k(64.8), marginTop: k(7.2), borderRadius: k(32.4), borderWidth: border(3), paddingHorizontal: k(28.8) }]}>
      <Text style={aText(k, 25, '800', kidColor.white)}>{label}</Text>
    </View>
  );
}

/** 작은 태그(장면 1 · ● 이야기 쓰는 중). 보라 700 바탕에 흰 테두리. */
export function SmallTag({ label, size = 24, tone = 'purple' }: { label: string; size?: number; tone?: 'purple' | 'pink' }) {
  const { k, border } = useKidScale();
  return (
    <View style={[styles.smallTag, { borderWidth: border(3), paddingHorizontal: k(24), paddingVertical: k(8), backgroundColor: tone === 'pink' ? authorColor.pink500 : authorColor.purple700 }]}>
      <Text style={aText(k, size, '800', kidColor.white)}>{label}</Text>
    </View>
  );
}

type PillTone = 'purple' | 'orange';
const PILL_TONE: Record<PillTone, { bg: string; border: string; circle: string }> = {
  purple: { bg: kidColor.purple100, border: kidColor.purple500, circle: kidColor.purple500 },
  orange: { bg: kidColor.orange100, border: kidColor.orange500, circle: kidColor.orange500 },
};

/**
 * 알약 버튼 글리프. 시안에 있는 것은 check · mic · note다.
 * 시안에 없는 버튼(다시 불러오기, 멈추기, 다시 만들기, 이야기 고치기, 결과 내려받기, 글로 쓸래)은
 * 같은 굵기(2)의 흰 선 글리프 refresh · stop · pencil · download를 따로 그려서 쓴다.
 */
export type PillGlyph =
  | 'glyph-check.svg' | 'glyph-mic.svg' | 'glyph-note.svg'
  | 'glyph-refresh.svg' | 'glyph-stop.svg' | 'glyph-pencil.svg' | 'glyph-download.svg';
const PILL_SIZE = {
  // 시안 기본 알약. 높이 72, 동그라미 48, Bold 36.
  regular: { height: 72, circle: 48, glyph: 1, text: 36, left: 12, right: 32, gap: 14 },
  // 마이크 옆 "글로 쓸래"처럼 주 버튼 곁에 붙는 작은 알약.
  small: { height: 56, circle: 36, glyph: 0.75, text: 26, left: 10, right: 24, gap: 10 },
};

/**
 * 동그란 아이콘이 앞에 붙는 알약 버튼(높이 72, 테두리 3, Bold 36).
 * 공통 KidChoiceButton은 동그라미까지 그려진 아이콘 파일을 받는데 시안은 색 동그라미와 글리프가 따로라 여기서 만든다.
 */
export function PillButton({
  label, glyph, tone = 'purple', size = 'regular', width, disabled = false, onPress,
}: {
  label: string;
  glyph: PillGlyph;
  tone?: PillTone;
  size?: keyof typeof PILL_SIZE;
  width?: number;
  disabled?: boolean;
  onPress: () => void;
}) {
  const { k, border } = useKidScale();
  const colors = PILL_TONE[tone];
  const box = PILL_SIZE[size];
  const circle = k(box.circle);
  const glyphSize = k((glyph === 'glyph-check.svg' || glyph === 'glyph-mic.svg' ? 26.4 : 26.6667) * box.glyph);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.pill,
        {
          minHeight: Math.max(44, k(box.height)), minWidth: width ? k(width) : undefined, borderRadius: Math.max(22, k(box.height / 2)), borderWidth: border(3),
          borderColor: colors.border, backgroundColor: colors.bg, paddingLeft: k(box.left), paddingRight: k(box.right), gap: k(box.gap),
        },
        pressed && styles.pressed,
        disabled && styles.disabled,
      ]}
    >
      <View style={[styles.center, { width: circle, height: circle, borderRadius: circle / 2, backgroundColor: colors.circle }]}>
        <Image source={{ uri: authorAsset(glyph) }} style={{ width: glyphSize, height: glyphSize }} />
      </View>
      <Text numberOfLines={1} style={[aText(k, box.text, '700'), { fontSize: Math.max(14, k(box.text)), lineHeight: Math.max(21, k(box.text * 1.5)) }]}>{label}</Text>
    </Pressable>
  );
}

/** 오른쪽 아래 큐돌이(168 원). 시안은 태그가 원 아래쪽(위 137)에 걸쳐 있어 공통 KidBuddyButton과 자리가 다르다. */
export function BuddyHelper({ tag, label, disabled = false, onPress }: { tag?: string; label: string; disabled?: boolean; onPress: () => void }) {
  const { k, border } = useKidScale();
  const box = k(168);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [{ width: box, height: tag ? k(198) : box, alignItems: 'center' }, pressed && styles.pressed, disabled && styles.disabled]}
    >
      <View style={[styles.center, { width: box, height: box, borderRadius: box / 2, borderWidth: border(3), borderColor: kidColor.neutral200, backgroundColor: kidColor.ivory, overflow: 'hidden' }]}>
        <Image source={{ uri: kidAsset('pre-reading/qdori-guide.png') }} style={{ width: k(140), height: k(140) }} resizeMode="contain" accessibilityLabel={KID_BUDDY_NAME} />
      </View>
      {tag ? <View style={{ position: 'absolute', top: k(137) }}><KidTag label={tag} /></View> : null}
    </Pressable>
  );
}

/** 큐돌이가 서 있는 큰 그림과 바닥 그림자(24 · 28). 그림자는 내려받은 크기 그대로 발밑에 깐다. */
export function BuddyFigure({ art, size, shadowCenterY }: { art: string; size: number; shadowCenterY: number }) {
  const { k } = useKidScale();
  const shadow = { width: 287.656, height: 158.092 };
  return (
    <View style={{ width: k(size), height: k(size) }}>
      <Image
        source={{ uri: authorAsset('floor-shadow.svg') }}
        style={{ position: 'absolute', left: k((size - shadow.width) / 2), top: k(shadowCenterY - shadow.height / 2), width: k(shadow.width), height: k(shadow.height) }}
      />
      <Image source={{ uri: authorAsset(art) }} style={styles.full} resizeMode="contain" accessibilityLabel={KID_BUDDY_NAME} />
    </View>
  );
}

/**
 * 분홍 카드(553 너비, radius 48). 03 안내 카드 · 20 모험 카드 · 25 장면 카드가 같은 틀이다.
 * info(03)는 둘 다 진한 글이고 골라진 카드만 분홍 500 테두리, pick(20 · 25)은 골라진 카드가 분홍 600, 나머지는 흐린 글이다.
 */
export function PinkCard({
  title, text, media, selected, kind, tag, onPress,
}: {
  title: string;
  text: string;
  media: ReactNode;
  selected: boolean;
  kind: 'info' | 'pick' | 'thumb';
  /** 카드 왼쪽 위에 걸치는 분홍 태그(03 첫 번째 · 두 번째). */
  tag?: string;
  onPress?: () => void;
}) {
  const { k, border } = useKidScale();
  const info = kind === 'info';
  const borderWidth = border(selected ? 6 : 3);
  const pad = (value: number) => Math.max(0, k(value) - borderWidth);
  const accent = info ? authorColor.pink500 : authorColor.pink600;
  const titleColor = info ? kidColor.neutral900 : selected ? authorColor.pink600 : kidColor.neutral400;
  const textColor = info || selected ? kidColor.neutral800 : kidColor.neutral400;
  const padding = kind === 'thumb'
    ? { paddingTop: pad(30), paddingBottom: pad(34), paddingHorizontal: pad(30), gap: k(20) }
    : { paddingVertical: pad(44), paddingHorizontal: pad(30), gap: k(32) };
  const cardStyle = [
    styles.card,
    { maxWidth: k(553), borderRadius: k(48), borderWidth, borderColor: selected ? accent : kidColor.neutral200, backgroundColor: selected ? authorColor.pink50 : kidColor.white, ...padding },
    selected && ({ boxShadow: `0px ${k(10)}px 0px ${kidColor.hardShadow}` } as never),
  ];
  const body = (
    <>
      {media}
      <View style={[styles.texts, { gap: k(12) }]}>
        <Text numberOfLines={1} style={[aText(k, 44, '800', titleColor), styles.centerText]}>{title}</Text>
        <Text numberOfLines={2} style={[aText(k, 30, '700', textColor), styles.centerText]}>{text}</Text>
      </View>
      {selected && !info ? (
        <Image source={{ uri: authorAsset('selected-badge-pink.svg') }} style={{ position: 'absolute', top: k(-30) - borderWidth, right: k(-18) - borderWidth, width: k(84), height: k(84) }} />
      ) : null}
      {tag ? <View style={{ position: 'absolute', left: k(38) - borderWidth, top: k(-30) - borderWidth }}><SmallTag label={tag} size={26} tone="pink" /></View> : null}
    </>
  );
  if (!onPress) return <View style={cardStyle}>{body}</View>;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${title}. ${text.replace(/\n/g, ' ')}`} accessibilityState={{ selected }} onPress={onPress}
      style={({ pressed }) => [...cardStyle, pressed && styles.pressed]}>
      {body}
    </Pressable>
  );
}

/** 카드 아이콘(120 원 위에 67.2 그림). 03은 분홍 500, 20은 골라진 것만 분홍 600이고 나머지는 회색이다. */
export function CardIcon({ icon, circle }: { icon: string; circle: 'pink' | 'strong' | 'gray' }) {
  const { k } = useKidScale();
  const box = k(120);
  const file = circle === 'pink' ? 'circle-pink.svg' : circle === 'strong' ? 'circle-pink-strong.svg' : 'circle-gray.svg';
  return (
    <View style={[styles.center, { width: box, height: box }]}>
      <Image source={{ uri: authorAsset(file) }} style={{ position: 'absolute', top: 0, left: 0, width: box, height: box }} />
      <Image source={{ uri: authorAsset(icon) }} style={{ width: k(67.2), height: k(67.2) }} />
    </View>
  );
}

/** 25 장면 카드 썸네일(493×176, radius 36). 그림은 작품 데이터라 주소로 받는다. */
export function CardThumb({ uri, drawing }: { uri?: string | null; drawing?: boolean }) {
  const { k } = useKidScale();
  return (
    <View style={[styles.thumb, { borderRadius: k(36) }]}>
      {uri ? <Image source={{ uri }} style={[styles.full, drawing ? styles.faded : null]} resizeMode="cover" /> : null}
      {drawing ? <View style={[fill, styles.center]}><Text style={aText(k, 26, '800', kidColor.purple500)}>큐돌이가 그리는 중…</Text></View> : null}
    </View>
  );
}

/** 일시정지 덮개. 시안에 따로 없어 다른 활동과 같은 두 버튼만 둔다. */
export function PauseOverlay({ onResume, onLibrary }: { onResume: () => void; onLibrary: () => void }) {
  const exit = useActivityExit();
  const { k } = useKidScale();
  return (
    <View accessibilityViewIsModal style={[StyleSheet.absoluteFill, kidPauseOverlayStyle, { gap: k(32), padding: k(40) }]}>
      <KidChoiceButton label="이어 하기" tone="purple" onPress={onResume} />
      <KidChoiceButton label={exit.home.label} tone="white" onPress={onLibrary} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, overflow: 'hidden' },
  clip: { overflow: 'hidden' },
  column: { position: 'absolute', left: 0, right: 0, top: 0, alignItems: 'center' },
  centerText: { textAlign: 'center' },
  footer: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  chip: { alignItems: 'center', justifyContent: 'center', backgroundColor: kidColor.purple500, borderColor: kidColor.purple500 },
  smallTag: { borderRadius: 999, borderColor: kidColor.white },
  center: { alignItems: 'center', justifyContent: 'center' },
  full: { width: '100%', height: '100%' },
  faded: { opacity: 0.3 },
  pressed: { opacity: 0.9, transform: [{ scale: 0.97 }] },
  disabled: { opacity: 0.45 },
  pill: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  card: { flex: 1, alignItems: 'center' },
  texts: { width: '100%', alignItems: 'center' },
  thumb: { width: '100%', aspectRatio: 493 / 176, overflow: 'hidden', backgroundColor: kidColor.purple100 },
});
