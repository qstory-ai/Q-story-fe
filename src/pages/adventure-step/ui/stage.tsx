import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import { Image, Pressable, StyleSheet, Text, TextInput, View, type ImageStyle, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';

import { kidAsset, kidBuddyJumpStyle, useKidViewport } from '@/shared/ui';

/**
 * 모험 화면 공용 조각. 시안은 1920×1080 한 장이라 그 크기 무대를 화면에 맞춰 줄이고 가운데 둔다.
 * 모든 좌표와 크기는 시안 px로 적고 px()가 지금 화면 크기로 바꾼다.
 */

export const A = {
  purple50: '#f5f1fd',
  purple100: '#eae2fa',
  purple200: '#d5c5f5',
  purple500: '#7550d3',
  purple600: '#6340c0',
  purple700: '#512fa8',
  sky100: '#ddf1ff',
  sky200: '#bfe4ff',
  sky400: '#78c4fa',
  sky500: '#5eb6f6',
  sky700: '#2f7cb0',
  sky800: '#236089',
  yellow50: '#fffcef',
  yellow100: '#fff6d2',
  yellow200: '#ffeea8',
  yellow300: '#ffe37a',
  yellow600: '#e6bb2f',
  sky300: '#97d2fd',
  sky600: '#4299d8',
  green100: '#dcf7e8',
  green200: '#bcefd0',
  green600: '#5fbe8a',
  green700: '#45996c',
  pink100: '#ffe0e8',
  pink500: '#ff6685',
  pink700: '#bc3857',
  pink800: '#922742',
  orange100: '#ffe5d4',
  orange500: '#fd7b26',
  orange700: '#b84e0d',
  orange900: '#632806',
  ivory: '#fffdf8',
  white: '#ffffff',
  neutral50: '#faf8fc',
  neutral100: '#f3f0f7',
  neutral200: '#e8e2ee',
  neutral300: '#d6cedf',
  neutral400: '#b5abbf',
  neutral600: '#766b80',
  neutral700: '#5a5062',
  neutral800: '#3f3846',
  neutral900: '#27222d',
  shadow: 'rgba(0, 0, 0, 0.25)',
} as const;

/** public/kid/adventure 안 파일. PNG는 optimize-kid-images가 WebP로 바꿔 두었다. */
export const adv = (name: string) => kidAsset(`adventure/${name}`);

type Px = (value: number) => number;
const StageContext = createContext<Px>((value) => value);

export function usePx(): Px {
  return useContext(StageContext);
}

/** 안쪽 좌표를 scale배로 줄여 (x, y)에 그린다. 큰 장면을 미리보기로 작게 다시 쓸 때. */
export function Scaled({ x, y, scale, children }: { x: number; y: number; scale: number; children: ReactNode }) {
  const px = usePx();
  const inner = useMemo<Px>(() => (value) => px(value * scale), [px, scale]);
  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', left: px(x), top: px(y) }}>
      <StageContext.Provider value={inner}>{children}</StageContext.Provider>
    </View>
  );
}

export function Stage({ background, children }: { background: string; children: ReactNode }) {
  const { width, height } = useKidViewport();
  const scale = width > 0 && height > 0 ? Math.min(width / 1920, height / 1080) : 1;
  const px = useMemo<Px>(() => (value) => Math.round(value * scale * 100) / 100, [scale]);
  return (
    <View style={[styles.outer, { backgroundColor: background }]}>
      <View style={{ width: 1920 * scale, height: 1080 * scale, overflow: 'hidden', backgroundColor: background }}>
        <StageContext.Provider value={px}>{children}</StageContext.Provider>
      </View>
    </View>
  );
}

/** 시안 좌표 그대로 놓는 상자. */
export function Abs({
  x,
  y,
  w,
  h,
  style,
  children,
  pointerEvents,
}: {
  x: number;
  y: number;
  w?: number;
  h?: number;
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
  pointerEvents?: 'box-none' | 'none' | 'auto';
}) {
  const px = usePx();
  return (
    <View
      pointerEvents={pointerEvents}
      style={[{ position: 'absolute', left: px(x), top: px(y) }, w != null && { width: px(w) }, h != null && { height: px(h) }, style]}
    >
      {children}
    </View>
  );
}

type Weight = 'b' | 'eb';

/** 나눔스퀘어라운드 글자. 줄 높이는 시안처럼 1.5배, 자간 -1%. */
export function T({
  size,
  weight = 'eb',
  color = A.neutral900,
  lh = 1.5,
  align,
  style,
  children,
  lines,
}: {
  size: number;
  weight?: Weight;
  color?: string;
  lh?: number;
  align?: TextStyle['textAlign'];
  style?: StyleProp<TextStyle>;
  children: ReactNode;
  lines?: number;
}) {
  const px = usePx();
  return (
    <Text
      numberOfLines={lines}
      style={[
        {
          fontSize: px(size),
          lineHeight: px(size * lh),
          letterSpacing: px(-size * 0.01),
          fontWeight: weight === 'eb' ? '800' : '700',
          color,
          textAlign: align,
        },
        style,
      ]}
    >
      {children}
    </Text>
  );
}

/** 시안 크기 그대로 그리는 그림. */
export function Img({ src, x, y, w, h, fit = 'cover', style, label }: { src: string; x: number; y: number; w: number; h: number; fit?: 'cover' | 'contain' | 'stretch'; style?: StyleProp<ImageStyle>; label?: string }) {
  const px = usePx();
  return (
    <Image
      source={{ uri: src }}
      resizeMode={fit}
      accessibilityLabel={label}
      accessibilityElementsHidden={!label}
      style={[{ position: 'absolute', left: px(x), top: px(y), width: px(w), height: px(h) }, style]}
    />
  );
}

/** 틀 안에서 그림 일부만 보이게(피그마의 이미지 잘라 넣기). 안쪽 좌표는 틀 기준이다. */
export function Crop({
  src,
  w,
  h,
  inner,
  radius = 0,
  style,
}: {
  src: string;
  w: number;
  h: number;
  inner: { x: number; y: number; w: number; h: number };
  radius?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const px = usePx();
  return (
    <View style={[{ width: px(w), height: px(h), borderRadius: px(radius), overflow: 'hidden' }, style]}>
      <Image
        source={{ uri: src }}
        resizeMode="stretch"
        style={{ position: 'absolute', left: px(inner.x), top: px(inner.y), width: px(inner.w), height: px(inner.h) }}
      />
    </View>
  );
}

/** 흐린 배경(피그마 blur). 가장자리가 비지 않게 시안처럼 조금 크게 깐다. */
export function Background({ src, blur = 0 }: { src: string; blur?: number }) {
  const px = usePx();
  return (
    <Image
      source={{ uri: src }}
      resizeMode="cover"
      accessibilityElementsHidden
      style={[
        { position: 'absolute', left: px(-20), top: px(-11), width: px(1960), height: px(1102) },
        blur > 0 && ({ filter: `blur(${px(blur)}px)` } as never),
      ]}
    />
  );
}

function shadow(px: Px, y = 10, color: string = A.shadow): ViewStyle {
  return { boxShadow: `0px ${px(y)}px 0px ${color}` } as never;
}

/* -------------------------------------------------------------- 상단 바 */

function CircleButton({ icon, label, onPress }: { icon: 'home' | 'pause'; label: string; onPress: () => void }) {
  const px = usePx();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [
        styles.center,
        { width: px(88), height: px(88), borderRadius: px(44), borderWidth: Math.max(1.5, px(3)), borderColor: A.white, backgroundColor: A.purple500 },
        pressed && styles.pressed,
      ]}
    >
      <Image source={{ uri: kidAsset(`${icon}.svg`) }} style={{ width: px(44), height: px(44) }} resizeMode="contain" />
    </Pressable>
  );
}

/** 상단 바(시안 1332:1702). 홈·일시정지 88 동그라미를 x90, y90에 둔다. */
export function TopBar({ onHome, onPause, center }: { onHome: () => void; onPause: () => void; center?: ReactNode }) {
  return (
    <Abs x={90} y={90} w={1740} h={88} pointerEvents="box-none" style={styles.topBar}>
      <CircleButton icon="home" label="홈" onPress={onHome} />
      <View style={styles.topCenter} pointerEvents="box-none">
        {center}
      </View>
      <CircleButton icon="pause" label="일시정지" onPress={onPause} />
    </Abs>
  );
}

/* -------------------------------------------------------------- 버튼 */

/** 큰 보라 알약(h88, Bold 34, 화살표). */
export function PrimaryCta({ label, onPress, arrow = true, disabled }: { label: string; onPress: () => void; arrow?: boolean; disabled?: boolean }) {
  const px = usePx();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        { height: px(88), paddingLeft: px(43), paddingRight: px(arrow ? 36 : 43), gap: px(14), borderRadius: px(999), backgroundColor: A.purple500 },
        disabled && styles.disabled,
        pressed && styles.pressed,
      ]}
    >
      <T size={34} weight="b" color={A.white}>
        {label}
      </T>
      {arrow ? <Image source={{ uri: adv('arrow.svg') }} style={{ width: px(29), height: px(25) }} resizeMode="contain" /> : null}
    </Pressable>
  );
}

type SecondaryTone = 'purple' | 'white' | 'orange' | 'plain' | 'off';

const SECONDARY: Record<SecondaryTone, { bg: string; border: string }> = {
  purple: { bg: A.purple100, border: A.purple500 },
  white: { bg: A.white, border: A.purple200 },
  orange: { bg: A.orange100, border: A.orange500 },
  plain: { bg: A.white, border: A.purple200 },
  off: { bg: A.neutral100, border: A.neutral300 },
};

/** 보조 알약(h72, 테두리 3, 48 아이콘, Bold 36). */
export function SecondaryButton({
  label,
  onPress,
  icon,
  tone = 'white',
  disabled = false,
}: {
  label: string;
  onPress: () => void;
  icon?: string;
  tone?: SecondaryTone;
  /** 잠긴 버튼. 회색(시안 '꺼짐')으로 보이고 눌리지 않는다. */
  disabled?: boolean;
}) {
  const px = usePx();
  const look = SECONDARY[disabled ? 'off' : tone];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        {
          height: px(72),
          paddingLeft: px(icon ? 12 : 32),
          paddingRight: px(32),
          gap: px(14),
          borderRadius: px(36),
          borderWidth: Math.max(1.5, px(3)),
          borderColor: look.border,
          backgroundColor: look.bg,
        },
        pressed && styles.pressed,
      ]}
    >
      {icon ? <Image source={{ uri: icon }} style={{ width: px(48), height: px(48) }} resizeMode="contain" /> : null}
      <T size={36} weight="b" color={disabled ? A.neutral600 : A.neutral900}>
        {label}
      </T>
    </Pressable>
  );
}

/** 글자 꼬리표(배경 알약, ExtraBold). */
export function Tag({ label, bg = A.purple500, size = 32, border }: { label: string; bg?: string; size?: number; border?: boolean }) {
  const px = usePx();
  return (
    <View
      style={[
        styles.center,
        { backgroundColor: bg, paddingHorizontal: px(24), paddingVertical: px(8), borderRadius: px(36) },
        border && { borderWidth: Math.max(1.5, px(3)), borderColor: A.white },
      ]}
    >
      <T size={size} color={A.white}>
        {label}
      </T>
    </View>
  );
}

/** 가로 가운데에 놓는 줄(버튼 묶음 등). */
export function CenterRow({ y, gap = 24, children }: { y: number; gap?: number; children: ReactNode }) {
  const px = usePx();
  return (
    <Abs x={0} y={y} w={1920} pointerEvents="box-none" style={[styles.row, styles.centerRow, { gap: px(gap) }]}>
      {children}
    </Abs>
  );
}

/** 화면 제목(ExtraBold 56, y92)과 안내(Bold 26, y184). */
export function Title({ title, subtitle, y = 92 }: { title: string; subtitle?: string; y?: number }) {
  return (
    <>
      <Abs x={360} y={y} w={1200} pointerEvents="none">
        <T size={56} align="center">
          {title}
        </T>
      </Abs>
      {subtitle ? (
        <Abs x={260} y={y + 92} w={1400} pointerEvents="none">
          <T size={26} weight="b" color={A.neutral800} align="center">
            {subtitle}
          </T>
        </Abs>
      ) : null}
    </>
  );
}

/* -------------------------------------------------------------- 말풍선 */

type Speaker = 'qdori' | 'donggle' | 'me';

const SPEAKER: Record<Speaker, { name: string; border: string; nameColor: string; face?: string; tail: string; tailDown: string }> = {
  qdori: { name: '큐돌이', border: A.purple500, nameColor: A.purple600, face: 'qdori-face.png', tail: 'tail-down-purple.svg', tailDown: 'tail-down-purple.svg' },
  donggle: { name: '동글이', border: A.sky500, nameColor: A.sky700, face: 'donggle-face.png', tail: 'tail-left-sky.svg', tailDown: 'tail-down-sky.svg' },
  me: { name: '나', border: A.purple200, nameColor: A.purple600, tail: '', tailDown: '' },
};

/**
 * 말풍선(흰 바탕, 테두리 6, 둥글기 48, 그림자 0 10 0).
 * 이름 줄은 50 얼굴과 Bold 26 이름, 본문은 ExtraBold 44 · 줄 높이 1.5다.
 * 꼬리는 큐돌이가 아래, 동글이가 왼쪽이다.
 */
export function Bubble({
  speaker,
  text,
  size = 44,
  tail,
  align = 'left',
  noName = false,
  tailX,
  paddingY = 36,
  face = true,
  style,
}: {
  speaker: Speaker;
  text: string;
  size?: number;
  tail?: 'down' | 'left' | 'none';
  align?: 'left' | 'center';
  /** 이름 줄 없이 본문만(MON-02). */
  noName?: boolean;
  /** 아래 꼬리 가로 위치(말풍선 왼쪽 기준). 없으면 가운데. */
  tailX?: number;
  /** 위아래 안쪽 여백. MON-02 표지 질문은 40이다. */
  paddingY?: number;
  /** 이름 줄 50 얼굴. 수요일 동글이 말풍선(WED-04 · 08 · 11)은 이름 글자만이라 false. */
  face?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const px = usePx();
  const look = SPEAKER[speaker];
  const side = tail ?? (speaker === 'donggle' ? 'left' : speaker === 'qdori' ? 'down' : 'none');
  return (
    <View style={style}>
      <View
        style={[
          {
            backgroundColor: speaker === 'me' ? A.purple100 : A.white,
            borderWidth: Math.max(2, px(6)),
            borderColor: look.border,
            borderRadius: px(48),
            paddingHorizontal: px(60),
            paddingVertical: px(paddingY),
            gap: px(8),
          },
          shadow(px),
        ]}
      >
        {speaker !== 'me' && !noName ? (
          <View style={[styles.row, { gap: px(12) }, align === 'center' && styles.selfCenter]}>
            {face && look.face ? <Image source={{ uri: adv(look.face) }} style={{ width: px(50), height: px(50), borderRadius: px(25) }} resizeMode="cover" /> : null}
            <T size={26} weight="b" color={look.nameColor}>
              {look.name}
            </T>
          </View>
        ) : null}
        <T size={size} align={align}>
          {text}
        </T>
      </View>
      {side === 'down' ? (
        <Image source={{ uri: adv(look.tailDown) }} style={[{ position: 'absolute', bottom: px(-34), width: px(68), height: px(40) }, tailX != null ? { left: px(tailX) } : { left: '50%', marginLeft: px(-34) }]} />
      ) : null}
      {side === 'left' ? (
        <Image source={{ uri: adv(look.tail) }} style={{ position: 'absolute', left: px(-34), top: px(60), width: px(40), height: px(68) }} />
      ) : null}
    </View>
  );
}

/** 이야기 상대 카드(480×514, x90 y210)와 아래 이름표(y689). */
export function CharacterCard({ src, inner, tag, tagBg = A.sky700 }: { src: string; inner: { x: number; y: number; w: number; h: number }; tag: string; tagBg?: string }) {
  const px = usePx();
  return (
    <>
      <Abs x={90} y={210} w={480} h={514} style={{ borderRadius: px(48), borderWidth: Math.max(1.5, px(3)), borderColor: A.white, backgroundColor: A.neutral100, overflow: 'hidden' }}>
        <Crop src={src} w={474} h={508} inner={inner} />
      </Abs>
      <Abs x={90} y={689} w={480} pointerEvents="none" style={styles.centerRow}>
        <Tag label={tag} bg={tagBg} border />
      </Abs>
    </>
  );
}

/** 사진 카드(흰 바탕, 둥글기 24, 안쪽 사진, 아래 설명, 위 노란 테이프). */
export function PhotoCard({
  src,
  w,
  h,
  inner,
  caption,
  rotate = 0,
  captionSize = 30,
  padding = 24,
  tape = true,
}: {
  src: string;
  w: number;
  h: number;
  inner?: { x: number; y: number; w: number; h: number };
  caption?: string;
  rotate?: number;
  captionSize?: number;
  padding?: number;
  /** 위 노란 테이프. */
  tape?: boolean;
}) {
  const px = usePx();
  return (
    <View
      style={[
        { backgroundColor: A.white, borderRadius: px(24), padding: px(padding), gap: px(18), alignItems: 'center' },
        { boxShadow: `0px ${px(10)}px ${px(12)}px rgba(38, 33, 46, 0.16)` } as never,
        rotate ? { transform: [{ rotate: `${rotate}deg` }] } : null,
      ]}
    >
      <Crop src={src} w={w} h={h} inner={inner ?? { x: 0, y: 0, w, h }} radius={12} style={{ backgroundColor: A.neutral100 }} />
      {caption ? (
        <T size={captionSize} align="center">
          {caption}
        </T>
      ) : null}
      {tape ? <View style={{ position: 'absolute', top: px(-22), left: '50%', marginLeft: px(-90), width: px(180), height: px(44), backgroundColor: A.yellow300 }} /> : null}
    </View>
  );
}

/**
 * 자막 바(1480×144, 아이보리). y는 바 윗변이다.
 * 말하는 이가 있으면 공용 컴포넌트 3045:23316처럼 얼굴이 바 위로 솟고(196×243 칸), 이름 알약이 바 윗변에 걸친다(left 228, top 85).
 * 화자 없는 해설은 시안 MON-06처럼 얇은 테두리에 글만 둔다.
 * 장면마다 다른 화자(여름이 · 손님 등)는 reading-kit의 SpeakerSubtitle을 쓴다.
 */
/**
 * 글씨 크기 배율(독서 중 메뉴의 글씨 크기)만큼 두 줄이 더 차지하는 높이. 자막 바는 바닥을 그대로 두고 그만큼 위로 늘린다.
 */
export const subtitleGrowth = (size: number, lh: number, scale: number) => Math.max(0, Math.round(2 * size * lh * (scale - 1)));

export function SubtitleBar({
  text,
  speaker = 'donggle',
  y = 811,
  scale = 1,
}: {
  text: string;
  speaker?: 'donggle' | 'qdori' | null;
  y?: number;
  /** 해설 자막 글씨 배율. 독서 중 화면만 메뉴에서 고른 값을 준다. */
  scale?: number;
}) {
  const px = usePx();
  if (!speaker) {
    const grow = subtitleGrowth(45, 1.3, scale);
    return (
      <Abs x={90} y={y - grow} w={1480} h={144 + grow} pointerEvents="none">
        <View style={[styles.row, { flex: 1, backgroundColor: A.ivory, borderWidth: Math.max(2, px(6)), borderColor: A.neutral400, borderRadius: px(48), overflow: 'hidden' }, shadow(px)]}>
          <View style={{ flex: 1, paddingHorizontal: px(61) }}>
            <T size={45 * scale} weight="b" color={A.neutral800} lines={2} lh={1.3}>
              {text}
            </T>
          </View>
        </View>
      </Abs>
    );
  }
  const border = speaker === 'qdori' ? A.purple500 : A.sky700;
  const cell = speaker === 'qdori' ? A.purple100 : A.sky100;
  const face = speaker === 'qdori' ? { src: 'qdori-face.png', left: -9 } : { src: 'donggle-face.png', left: -26.12 };
  return (
    <Abs x={90} y={y - 111} w={1480} h={255} pointerEvents="none">
      <View
        style={[
          { position: 'absolute', left: 0, top: px(111), width: px(1480), height: px(144), backgroundColor: A.ivory, borderWidth: Math.max(2, px(6)), borderColor: border, borderRadius: px(48), overflow: 'hidden' },
          shadow(px),
        ]}
      >
        <View style={{ position: 'absolute', left: px(-6), top: px(-6), width: px(196), height: px(144), backgroundColor: cell }} />
        <View style={{ position: 'absolute', left: px(190), top: px(-6), right: 0, height: px(144), paddingLeft: px(44), paddingRight: px(40), justifyContent: 'center' }}>
          <T size={40} lines={2}>
            {text}
          </T>
        </View>
      </View>
      <View style={{ position: 'absolute', left: px(6), top: px(6), width: px(196), height: px(243), borderBottomLeftRadius: px(42), overflow: 'hidden' }}>
        <Image source={{ uri: adv(face.src) }} resizeMode="cover" style={{ position: 'absolute', left: px(face.left), top: px(29), width: px(214), height: px(214) }} />
      </View>
      <View style={[styles.center, { position: 'absolute', left: px(228), top: px(85), height: px(52), paddingHorizontal: px(26), borderRadius: px(26), backgroundColor: border }]}>
        <T size={30} color={A.white} lh={1.2}>
          {speaker === 'qdori' ? '큐돌이' : '동글이'}
        </T>
      </View>
    </Abs>
  );
}

/** 큐돌이 도와줘 버튼(168 동그라미, 시안 x1662 y799)과 꼬리표. FRI-13처럼 높이가 다른 화면은 y를 준다. */
export function HelpBuddy({
  onPress,
  lab = false,
  glow = false,
  label = '도와줘!',
  y = 799,
}: {
  onPress: () => void;
  lab?: boolean;
  glow?: boolean;
  label?: string | null;
  y?: number;
}) {
  const px = usePx();
  return (
    <>
      <Abs x={1662} y={y} w={168} h={168}>
        {glow ? (
          <>
            <Image source={{ uri: adv('glow-outer.svg') }} style={{ position: 'absolute', left: px(-80), top: px(-80), width: px(328), height: px(328) }} />
            <Image source={{ uri: adv('glow-inner.svg') }} style={{ position: 'absolute', left: px(-30), top: px(-30), width: px(228), height: px(228) }} />
          </>
        ) : null}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={label ?? '큐돌이'}
          onPress={onPress}
          style={({ pressed }) => [
            { width: px(168), height: px(168), borderRadius: px(84), backgroundColor: glow ? A.white : A.ivory, overflow: 'hidden' },
            !glow && { borderWidth: Math.max(1.5, px(3)), borderColor: A.neutral200 },
            pressed && styles.pressed,
          ]}
        >
          <Image source={{ uri: adv(lab ? 'qdori-lab.png' : glow ? 'qdori-plain.png' : 'qdori-face.png') }} style={{ position: 'absolute', left: px(-5), top: px(-5), width: px(171), height: px(171) }} resizeMode={lab ? 'contain' : 'cover'} />
        </Pressable>
      </Abs>
      {label ? (
        <Abs x={1662} y={y + 137} w={168} pointerEvents="none" style={styles.centerRow}>
          <Tag label={label} size={26} />
        </Abs>
      ) : null}
    </>
  );
}

/** 마이크(144)와 "눌러서 말해줘!". 누르면 듣는 중으로 바뀐다. */
export function MicPrompt({
  x,
  y,
  listening,
  onPress,
  label = '눌러서 말해줘!',
  labelColor = A.neutral800,
  busy = false,
}: {
  x: number;
  y: number;
  listening: boolean;
  onPress: () => void;
  /** 안내 글자. null이면 마이크만 둔다. */
  label?: string | null;
  /** 어두운 막 위(MON-07 · 13)에서는 흰 글자. */
  labelColor?: string;
  /** 받아 적거나 답을 기다리는 중. 이때는 눌리지 않는다. */
  busy?: boolean;
}) {
  const px = usePx();
  return (
    <Abs x={x} y={y} w={144} style={{ alignItems: 'center', gap: px(18) }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={listening ? '듣는 중이에요. 다시 누르면 멈춰요' : busy ? '생각하는 중이에요' : (label ?? '눌러서 말해줘!')}
        accessibilityState={{ disabled: busy }}
        disabled={busy}
        onPress={onPress}
        style={({ pressed }) => [{ width: px(144), height: px(144) }, listening && kidBuddyJumpStyle, busy && { opacity: 0.5 }, pressed && styles.pressed]}
      >
        <Image source={{ uri: adv('mic.svg') }} style={{ width: px(144), height: px(144) }} />
      </Pressable>
      {label !== null ? (
        <View style={{ width: px(400), alignItems: 'center' }}>
          <T size={26} weight="b" color={labelColor} align="center">
            {listening ? '응응, 듣고 있어…' : busy ? '음, 생각하고 있어…' : label}
          </T>
        </View>
      ) : null}
    </Abs>
  );
}

/* -------------------------------------------------------------- 글로 쓰기 */

/**
 * 글로 쓰기 덮개. 말하기가 어려운 아이를 위해 같은 대답을 글로 받는다.
 * 시안에는 글쓰기 화면이 따로 없어 큐돌이 말풍선 모양 카드에 입력 칸 하나를 둔다.
 */
export function WriteSheet({ prompt, initial, onDone, onCancel }: { prompt: string; initial?: string; onDone: (value: string) => void; onCancel: () => void }) {
  const px = usePx();
  const [value, setValue] = useState(initial ?? '');
  return (
    <View accessibilityViewIsModal style={[StyleSheet.absoluteFill, styles.dim]}>
      <Abs x={360} y={220} w={1200} style={[{ backgroundColor: A.ivory, borderRadius: px(48), borderWidth: Math.max(2, px(6)), borderColor: A.purple500, padding: px(56), gap: px(28) }, shadow(px)]}>
        <T size={40}>{prompt}</T>
        <TextInput
          autoFocus
          multiline
          value={value}
          onChangeText={setValue}
          placeholder="여기에 써 줘"
          accessibilityLabel={prompt}
          style={{
            minHeight: px(200),
            borderRadius: px(24),
            borderWidth: Math.max(1.5, px(3)),
            borderColor: A.purple200,
            backgroundColor: A.white,
            padding: px(28),
            fontSize: px(40),
            lineHeight: px(56),
            fontWeight: '700',
            color: A.neutral900,
          }}
        />
        <View style={[styles.row, styles.centerRow, { gap: px(24) }]}>
          <SecondaryButton label="닫기" onPress={onCancel} />
          <PrimaryCta label="다 썼어!" arrow={false} disabled={!value.trim()} onPress={() => onDone(value.trim())} />
        </View>
      </Abs>
    </View>
  );
}

/** 아이가 한 말 말풍선(오른쪽, 주황 테두리). */
export function ChildBubble({ text, style }: { text: string; style?: StyleProp<ViewStyle> }) {
  return <Bubble speaker="me" text={text} style={style} />;
}

/** 일시정지 덮개. 이어 하기와 홈으로. */
export function PauseOverlay({ onResume, onHome }: { onResume: () => void; onHome: () => void }) {
  const px = usePx();
  return (
    <View accessibilityViewIsModal style={[StyleSheet.absoluteFill, styles.dim, styles.center, { gap: px(32) }]}>
      <PrimaryCta label="이어 하기" onPress={onResume} />
      <SecondaryButton label="홈으로 가기" onPress={onHome} />
    </View>
  );
}

/** 하다 만 모험을 다시 열었을 때. 이어 하기를 누르는 손짓이 있어야 낭독 소리도 막히지 않고 나온다. */
export function ResumeOverlay({ onContinue, onRestart }: { onContinue: () => void; onRestart: () => void }) {
  const px = usePx();
  return (
    <View accessibilityViewIsModal style={[StyleSheet.absoluteFill, styles.dim, styles.center, { gap: px(32) }]}>
      <T size={44} color={A.white} align="center">
        {'지난번에 하던 곳부터\n이어서 할까?'}
      </T>
      <PrimaryCta label="이어서 하기" onPress={onContinue} />
      <SecondaryButton label="처음부터 하기" onPress={onRestart} />
    </View>
  );
}

export const stageStyles = StyleSheet.create({
  dim: { backgroundColor: 'rgba(39, 34, 45, 0.6)' },
  row: { flexDirection: 'row', alignItems: 'center' },
  center: { alignItems: 'center', justifyContent: 'center' },
});

const styles = StyleSheet.create({
  outer: { flex: 1, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  center: { alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center' },
  centerRow: { justifyContent: 'center', alignItems: 'center' },
  selfCenter: { alignSelf: 'center' },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  topCenter: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.8, transform: [{ scale: 0.97 }] },
  disabled: { opacity: 0.45 },
  dim: { backgroundColor: 'rgba(39, 34, 45, 0.6)' },
});
