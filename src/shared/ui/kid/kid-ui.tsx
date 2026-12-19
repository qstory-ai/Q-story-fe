import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Image, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import type { GestureResponderEvent, LayoutChangeEvent, ViewProps } from 'react-native';

import { primitives } from '../design-tokens';
import { minTouchTarget } from '../tokens';
import { KID_IMAGE_MAP } from './kid-image-map';
import { useKidScale } from './use-kid-scale';

/**
 * 아이 화면 공통 부품(피그마 「수정안」 버튼 & 내비 모음 1190:2456).
 * 치수는 모두 1920×1080 시안 값이고 useKidScale이 화면에 맞게 줄인다.
 * 아이콘·큐돌이 그림은 피그마에서 내려받은 public/kid/* 를 그대로 쓴다.
 */

export const kidColor = {
  white: primitives.base.white,
  ivory: primitives.base.ivory,
  purple50: primitives.purple[50],
  purple100: primitives.purple[100],
  purple200: primitives.purple[200],
  purple300: primitives.purple[300],
  purple500: primitives.purple[500],
  orange50: primitives.orange[50],
  orange100: primitives.orange[100],
  orange300: primitives.orange[300],
  orange500: primitives.orange[500],
  yellow100: primitives.yellow[100],
  yellow300: primitives.yellow[300],
  yellow500: primitives.yellow[500],
  neutral200: primitives.neutral[200],
  neutral400: primitives.neutral[400],
  neutral500: primitives.neutral[500],
  neutral700: primitives.neutral[700],
  neutral800: primitives.neutral[800],
  neutral900: primitives.neutral[900],
  /** 카드·버튼 아래 딱딱한 그림자(시안 0 10 0 25%). */
  hardShadow: 'rgba(0, 0, 0, 0.25)',
} as const;

// PNG는 scripts/optimize-kid-images.mjs가 WebP로 바꿔 public/kid/img에 두었다. 원래 이름으로 부르면 표를 보고 새 파일을 준다.
export const kidAsset = (name: string) => `${import.meta.env.BASE_URL}kid/${KID_IMAGE_MAP[name] ?? name}`;
export const KID_BUDDY_NAME = '큐돌이';
export const KID_BUDDY_IMAGE = kidAsset('qdori.png');

/** 이 안의 글자는 나눔스퀘어라운드로 나온다(global.css의 [data-kid] 규칙). */
export function KidScope({ style, children, ...rest }: ViewProps & { children: ReactNode }) {
  return (
    <View {...rest} style={style} dataSet={{ kid: 'true' }}>
      {children}
    </View>
  );
}

export function KidIcon({ name, size, style }: { name: string; size: number; style?: object }) {
  return <Image source={{ uri: kidAsset(`${name}.svg`) }} style={[{ width: size, height: size }, style]} resizeMode="contain" />;
}

/** 큐돌이 그림. 동그라미 안에서는 시안처럼 살짝 크게(약 1.02~1.1배) 넣는다. */
export function KidBuddyImage({ size }: { size: number }) {
  return <Image source={{ uri: KID_BUDDY_IMAGE }} style={{ width: size, height: size }} resizeMode="cover" accessibilityLabel={KID_BUDDY_NAME} />;
}

const pressedStyle = { opacity: 0.9, transform: [{ scale: 0.97 }] };

/** 상단 바 원형 버튼(88, 아이콘 44). 메뉴가 열리면 흰 테두리 6과 아래 그림자 5를 쓴다. */
export function KidCircleButton({
  icon,
  label,
  onPress,
  tone = 'purple',
  raised = false,
  expanded,
  size = 88,
  children,
  style,
}: {
  icon?: string;
  label: string;
  onPress: () => void;
  tone?: 'purple' | 'neutral';
  raised?: boolean;
  expanded?: boolean;
  size?: number;
  /** 아이콘 파일 대신 직접 그릴 때(장면 목록의 세 줄). */
  children?: ReactNode;
  style?: object;
}) {
  const { k, border } = useKidScale();
  const box = Math.max(minTouchTarget, k(size));
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      aria-expanded={expanded}
      onPress={onPress}
      style={({ pressed }) => [
        styles.center,
        {
          width: box,
          height: box,
          borderRadius: box / 2,
          borderWidth: border(raised ? 6 : 3),
          borderColor: kidColor.white,
          backgroundColor: tone === 'neutral' ? kidColor.neutral500 : kidColor.purple500,
        },
        raised && ({ boxShadow: `0px ${k(5)}px 0px ${kidColor.hardShadow}` } as never),
        pressed && pressedStyle,
        style,
      ]}
    >
      {children ?? (icon ? <KidIcon name={icon} size={k(size / 2)} /> : null)}
    </Pressable>
  );
}

/** 진행 바(400×60 흰 알약, 트랙 332×18). */
/** 흰 알약 안에서 보라 막대가 차지하는 폭 비율(시안 값). 끌 때 손가락 위치를 진행률로 바꾸는 데도 쓴다. */
const PROGRESS_TRACK_RATIO = 0.83;

/**
 * 진행 막대. onSeek을 주면 끌거나 눌러서 자리를 옮길 수 있다.
 * - 끄는 동안에는 손가락 자리를 그대로 따라가고(0~1), 손을 떼는 순간 onSeek(자리)을 한 번 부른다.
 * - 손을 뗀 뒤 바깥 progress가 그 자리로 따라올 때까지 놓은 자리를 잠깐 붙들어 둔다. 안 그러면
 *   막대가 옛 자리로 한 번 튀었다가 돌아온다.
 */
export function KidProgressBar({
  progress,
  label,
  onSeek,
  seekHandle = 'always',
}: {
  progress: number;
  label: string;
  onSeek?: (fraction: number) => void;
  /** 기본 독서 화면은 시안처럼 막대만 보이고, 끄는 동안에만 손잡이를 표시할 수 있다. */
  seekHandle?: 'always' | 'dragging';
}) {
  const { k } = useKidScale();
  const [width, setWidth] = useState(0);
  const [dragging, setDragging] = useState<number | null>(null);
  const [settling, setSettling] = useState<number | null>(null);
  const grab = useRef({ locationX: 0, pageX: 0 });
  const live = Math.max(0, Math.min(1, progress));

  // 실제 진행률이 놓은 자리에 닿으면 임시 위치를 바로 해제한다.
  if (settling !== null && Math.abs(live - settling) < 0.02) {
    setSettling(null);
  }

  useEffect(() => {
    if (settling === null) return;
    const timer = setTimeout(() => setSettling(null), 1500);
    return () => clearTimeout(timer);
  }, [settling]);

  const clamped = dragging ?? settling ?? live;
  const fractionAt = (x: number) => {
    if (width <= 0) return 0;
    const trackWidth = width * PROGRESS_TRACK_RATIO;
    return Math.max(0, Math.min(1, (x - (width - trackWidth) / 2) / trackWidth));
  };
  // 처음 닿은 자리(알약 안 x)에 그 뒤 손가락이 움직인 거리(pageX 차이)를 더한다. 자식은 pointerEvents="none"
  // 이라 locationX가 항상 알약 기준이다.
  const positionOf = (event: GestureResponderEvent) =>
    fractionAt(grab.current.locationX + (event.nativeEvent.pageX - grab.current.pageX));
  const seekHandlers = onSeek
    ? {
        onStartShouldSetResponder: () => true,
        onMoveShouldSetResponder: () => true,
        onResponderTerminationRequest: () => false,
        onResponderGrant: (event: GestureResponderEvent) => {
          grab.current = { locationX: event.nativeEvent.locationX, pageX: event.nativeEvent.pageX };
          setSettling(null);
          setDragging(fractionAt(event.nativeEvent.locationX));
        },
        onResponderMove: (event: GestureResponderEvent) => setDragging(positionOf(event)),
        onResponderRelease: (event: GestureResponderEvent) => {
          const at = positionOf(event);
          setDragging(null);
          setSettling(at);
          onSeek(at);
        },
        onResponderTerminate: () => setDragging(null),
      }
    : null;
  const knob = k(30);

  return (
    <View
      accessibilityRole={onSeek ? 'adjustable' : 'progressbar'}
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(clamped * 100) }}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(clamped * 100)}
      onLayout={(event: LayoutChangeEvent) => setWidth(event.nativeEvent.layout.width)}
      {...seekHandlers}
      style={[
        styles.center,
        { width: k(400), height: k(60), borderRadius: k(30), backgroundColor: kidColor.white, flexShrink: 1 },
        onSeek ? seekable : null,
      ]}
    >
      <View pointerEvents="none" style={{ width: `${PROGRESS_TRACK_RATIO * 100}%`, height: k(18), justifyContent: 'center' }}>
        <View style={{ height: '100%', borderRadius: k(9), backgroundColor: kidColor.purple50, overflow: 'hidden' }}>
          <View
            style={[
              { height: '100%', width: `${clamped * 100}%`, borderRadius: k(9), backgroundColor: kidColor.purple500 },
              dragging === null ? widthTransition : null,
            ]}
          />
        </View>
        {onSeek && (seekHandle === 'always' || dragging !== null) && (
          <View
            style={[
              {
                position: 'absolute',
                left: `${clamped * 100}%`,
                width: knob,
                height: knob,
                marginLeft: -knob / 2,
                borderRadius: knob / 2,
                borderWidth: Math.max(2, k(4)),
                borderColor: kidColor.white,
                backgroundColor: kidColor.purple500,
              },
              knobShadow,
              dragging === null ? leftTransition : knobGrabbed,
            ]}
          />
        )}
      </View>
    </View>
  );
}

const leftTransition = { transitionProperty: 'left', transitionDuration: '280ms', transitionTimingFunction: 'linear' } as never;
const seekable = { cursor: 'pointer', touchAction: 'none', userSelect: 'none' } as never;
const knobShadow = { boxShadow: '0 1px 4px rgba(0, 0, 0, 0.25)' } as never;
const knobGrabbed = { transform: [{ scale: 1.2 }] };
const widthTransition = { transitionProperty: 'width', transitionDuration: '280ms', transitionTimingFunction: 'linear' } as never;

/** 상단 바(화면 x90 · y90). 가운데는 독서 중에만 진행 바를 넣는다. */
export function KidTopBar({ left, center, right, style }: { left?: ReactNode; center?: ReactNode; right?: ReactNode; style?: object }) {
  const { k } = useKidScale();
  const slot = { width: Math.max(minTouchTarget, k(88)), height: Math.max(minTouchTarget, k(88)) };
  return (
    <View
      pointerEvents="box-none"
      style={[styles.topBar, { top: k(90), left: k(90), right: k(90), height: slot.height, gap: k(16) }, style]}
    >
      <View style={slot}>{left}</View>
      {center}
      <View style={slot}>{right}</View>
    </View>
  );
}

type ChoiceTone = 'purple' | 'orange' | 'orangeSoft' | 'white';

// dot은 glyph(흰 선 아이콘)를 얹는 48 동그라미 색이다. 탐험 기자 선택 버튼(2차 수정안)과 같은 짝이다.
const CHOICE_TONE: Record<ChoiceTone, { bg: string; border: string; hoverBg: string; hoverText: string; dot: string }> = {
  purple: { bg: kidColor.purple100, border: kidColor.purple500, hoverBg: kidColor.purple500, hoverText: kidColor.white, dot: kidColor.purple500 },
  orange: { bg: kidColor.orange100, border: kidColor.orange500, hoverBg: kidColor.orange500, hoverText: kidColor.white, dot: kidColor.orange500 },
  orangeSoft: { bg: kidColor.orange50, border: kidColor.orange300, hoverBg: kidColor.orange300, hoverText: kidColor.neutral900, dot: kidColor.orange500 },
  white: { bg: kidColor.white, border: kidColor.purple200, hoverBg: kidColor.purple200, hoverText: kidColor.neutral900, dot: kidColor.orange500 },
};

/**
 * 선택 버튼(높이 72, 테두리 3, 글자 Bold 36). 보라가 주 행동, 주황이 보조 행동이다.
 * 마우스를 올리거나 누르는 동안에는 테두리 색으로 채우고 글자를 흰색으로 바꾼다.
 */
export function KidChoiceButton({
  label,
  icon,
  glyph,
  onPress,
  tone = 'purple',
  disabled = false,
  accessibilityLabel,
}: {
  label: string;
  /** public/kid 의 48 아이콘 이름(동그란 바탕 포함). 없으면 글자만. */
  icon?: string;
  /** 바탕 없이 흰 선만 있는 26.67 아이콘 이름. 동그란 바탕은 tone 색으로 여기서 그린다. icon이 있으면 icon을 쓴다. */
  glyph?: string;
  onPress: () => void;
  tone?: ChoiceTone;
  disabled?: boolean;
  accessibilityLabel?: string;
}) {
  const { k, border } = useKidScale();
  const colors = CHOICE_TONE[tone];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={(state) => {
        const active = (state as { hovered?: boolean }).hovered || state.pressed;
        return [
          styles.row,
          styles.button,
          {
            minHeight: Math.max(minTouchTarget, k(72)),
            borderRadius: k(36),
            borderWidth: border(3),
            borderColor: colors.border,
            backgroundColor: active ? colors.hoverBg : colors.bg,
            paddingLeft: icon || glyph ? k(12) : k(32),
            paddingRight: k(32),
            gap: k(14),
          },
          disabled && styles.disabled,
        ];
      }}
    >
      {(state) => {
        const active = (state as { hovered?: boolean }).hovered || state.pressed;
        return (
          <>
            {icon ? (
              <KidIcon name={icon} size={k(48)} />
            ) : glyph ? (
              <View style={[styles.center, { width: k(48), height: k(48), borderRadius: k(24), backgroundColor: colors.dot }]}>
                <KidIcon name={glyph} size={k(26.67)} />
              </View>
            ) : null}
            <Text
              style={[
                styles.choiceText,
                { fontSize: k(36), lineHeight: k(54), letterSpacing: k(-0.72), color: active ? colors.hoverText : kidColor.neutral900 },
              ]}
            >
              {label}
            </Text>
          </>
        );
      }}
    </Pressable>
  );
}

/** 큰 행동 버튼(높이 88, 흰 글자 Bold 34). 보라는 오른쪽 화살표, 주황은 앞에 스피커를 단다. */
export function KidCtaButton({
  label,
  onPress,
  tone = 'purple',
  disabled = false,
  icon = true,
}: {
  label: string;
  onPress: () => void;
  tone?: 'purple' | 'orange';
  disabled?: boolean;
  /** false면 스피커·화살표 없이 글자만 둔다(체험 완료 화면의 끝내기). */
  icon?: boolean;
}) {
  const { k } = useKidScale();
  const speaker = tone === 'orange' && icon;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        styles.button,
        {
          minHeight: Math.max(minTouchTarget, k(88)),
          borderRadius: 999,
          backgroundColor: tone === 'orange' ? kidColor.orange500 : kidColor.purple500,
          paddingLeft: k(speaker ? 36 : 40),
          paddingRight: k(speaker ? 40 : 36),
          gap: k(14),
        },
        disabled && styles.disabled,
        pressed && pressedStyle,
      ]}
    >
      {speaker ? <KidIcon name="speaker" size={k(30.6)} /> : null}
      <Text style={[styles.choiceText, { fontSize: Math.max(16, k(34)), lineHeight: Math.max(24, k(51)), letterSpacing: k(-0.68), color: kidColor.white }]}>{label}</Text>
      {speaker || !icon ? null : (
        <Image
          source={{ uri: kidAsset('cta-arrow.svg') }}
          // 내려받은 화살표는 왼쪽을 본다. 시안에서도 뒤집어 쓴다.
          style={{ width: k(28.1), height: k(24.5), transform: [{ scaleX: -1 }] }}
          resizeMode="contain"
        />
      )}
    </Pressable>
  );
}

/** 힌트 버튼(높이 80, 연보라 바탕 · 보라 테두리 3 · Bold 32). */
export function KidHintButton({ label, onPress }: { label: string; onPress: () => void }) {
  const { k, border } = useKidScale();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        styles.button,
        {
          minHeight: Math.max(minTouchTarget, k(80)),
          borderRadius: 999,
          borderWidth: border(3),
          borderColor: kidColor.purple500,
          backgroundColor: kidColor.purple50,
          paddingHorizontal: k(32),
        },
        pressed && pressedStyle,
      ]}
    >
      <Text style={[styles.choiceText, { fontSize: Math.max(16, k(32)), lineHeight: Math.max(24, k(48)), letterSpacing: k(-0.64), color: kidColor.neutral900 }]}>{label}</Text>
    </Pressable>
  );
}

/**
 * 원형 말하기 버튼. 기본 144. 듣는 중에는 바깥 후광 두 겹(248·196)과 파형을 보여 준다.
 * size는 버튼 지름(시안 값)이고 후광은 같은 비율로 따라간다.
 */
export function KidMicButton({
  listening = false,
  disabled = false,
  onPress,
  size = 144,
  label,
}: {
  listening?: boolean;
  disabled?: boolean;
  onPress: () => void;
  size?: number;
  label?: string;
}) {
  const { k, border } = useKidScale();
  const button = Math.max(minTouchTarget, k(size));
  const area = listening ? k((size * 248) / 144) : button;
  const inner = k((size * 196) / 144);
  return (
    <View style={[styles.center, { width: area, height: area }]}>
      {listening && (
        <>
          <View style={[styles.halo, { width: area, height: area, borderRadius: area / 2, opacity: 0.3 }]} />
          <View style={[styles.halo, { width: inner, height: inner, borderRadius: inner / 2, opacity: 0.4 }]} />
        </>
      )}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label ?? (listening ? '다 말했어요' : '말하기')}
        accessibilityState={{ disabled }}
        disabled={disabled}
        onPress={onPress}
        style={({ pressed }) => [
          styles.center,
          {
            width: button,
            height: button,
            borderRadius: button / 2,
            borderWidth: border((size * 3) / 144),
            borderColor: kidColor.white,
            backgroundColor: kidColor.purple500,
          },
          disabled && styles.disabled,
          pressed && pressedStyle,
        ]}
      >
        {listening ? (
          <Image
            source={{ uri: kidAsset('wave.svg') }}
            // 파형 원본은 세로로 서 있다. 시안처럼 90도 돌려 쓴다.
            style={{ width: k((size * 63.7) / 144) * 0.68, height: k((size * 65.8) / 144) * 0.68, transform: [{ rotate: '90deg' }] }}
            resizeMode="contain"
          />
        ) : (
          <KidIcon name="mic" size={k((size * 64) / 144)} />
        )}
      </Pressable>
    </View>
  );
}

/** "도와줘!" 같은 보라 태그(높이 61, ExtraBold 26). */
export function KidTag({ label }: { label: string }) {
  const { k } = useKidScale();
  return (
    <View style={[styles.center, { height: k(61), borderRadius: 999, backgroundColor: kidColor.purple500, paddingHorizontal: k(24) }]}>
      <Text style={[styles.tagText, { fontSize: k(26), lineHeight: k(39), letterSpacing: k(-0.52) }]}>{label}</Text>
    </View>
  );
}

/** 큐돌이 버튼 둘레 빛(피그마 「수정화면 3」 btn/큐돌이 (빛) 2413:2710, 빛 고정 2580:2854). */
export type KidBuddyGlow = 'soft' | 'breathe' | 'strong';

/**
 * 큐돌이 버튼(168 원, 아이보리 바탕). tag를 주면 버튼 위에 태그를 얹는다.
 * imageUri를 주면 큐돌이 대신 그 그림(지금 말하는 등장인물 얼굴)을 원에 꽉 채워 보여 준다.
 * beckon이면 버튼 테두리 모양의 흰 고리가 번갈아 밖으로 퍼지며 사라진다(질문 초대 직전, 큐돌이 14 1333:3693).
 * 고리는 웹 CSS 키프레임이라 웹에서만 움직이고, 동작 줄이기 설정이면 global.css가 멈춘다.
 * glow를 주면 흰 바탕(테두리 없음) 버튼 뒤에 보라 빛을 깐다.
 * - soft: 빛 약함 고정(대사 낭독 중). strong: 빛 강함 고정(큐돌이가 먼저 묻는 질문).
 * - breathe: 바깥 빛만 약함에서 강함까지 3초에 한 번 숨 쉬듯 커졌다 작아진다(낭독이 끝난 뒤).
 *   동작 줄이기 설정이면 global.css가 애니메이션을 한 번에 끝내 빛 약함으로 서 있다.
 */
export function KidBuddyButton({ label, onPress, tag, imageUri, disabled = false, beckon = false, glow }: { label: string; onPress: () => void; tag?: string; imageUri?: string | null; disabled?: boolean; beckon?: boolean; glow?: KidBuddyGlow }) {
  const { k, border } = useKidScale();
  const box = k(168);
  const rings = beckon && Platform.OS === 'web' ? ['0ms', '900ms'] : [];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [{ width: box, height: box, alignItems: 'center' }, pressed && pressedStyle, disabled && styles.disabled]}
    >
      {glow ? <BuddyGlow glow={glow} /> : null}
      {rings.map((delay) => (
        <View
          key={delay}
          pointerEvents="none"
          style={[
            buddyRing.ring,
            { width: box, height: box, borderRadius: box / 2, borderWidth: border(6), animationDelay: delay } as never,
          ]}
        />
      ))}
      <View
        style={[
          styles.center,
          {
            width: box,
            height: box,
            borderRadius: box / 2,
            overflow: 'hidden',
          },
          glow
            ? { backgroundColor: kidColor.white }
            : { borderWidth: border(2.52), borderColor: kidColor.neutral200, backgroundColor: kidColor.ivory },
        ]}
      >
        {imageUri ? (
          <Image source={{ uri: imageUri }} style={{ width: box, height: box }} resizeMode="cover" />
        ) : glow ? (
          // 시안 「버튼」: 큐돌이 그림 171을 가운데에서 1.5 오른쪽, 위로 3 올려 둔다.
          <View style={{ position: 'absolute', left: 0, top: k(-3) }}>
            <KidBuddyImage size={k(171)} />
          </View>
        ) : (
          <KidBuddyImage size={k(171.12)} />
        )}
      </View>
      {tag ? (
        <View style={{ position: 'absolute', top: k(-44) }}>
          <KidTag label={tag} />
        </View>
      ) : null}
    </Pressable>
  );
}

/**
 * 버튼 뒤 빛 두 겹. 피그마에서 내보낸 흐린 원 SVG(보라 500, 블러 포함)를 시안 자리에 그대로 둔다.
 * - 안쪽: 지름 204(버튼보다 18씩 밖), 투명도 30%, 블러 12. SVG는 블러가 번지는 자리까지 228이다.
 * - 바깥: 약함은 지름 256·30%, 강함은 287·50%(블러 36). 287은 256의 112%다.
 * 숨 쉬는 빛은 강함 SVG를 0.892배(=256/287)·투명도 60%(=30/50)에서 시작해 원래 크기·100%까지 키웠다 되돌린다.
 */
function BuddyGlow({ glow }: { glow: KidBuddyGlow }) {
  const { k } = useKidScale();
  const square = (size: number) => ({ position: 'absolute' as const, left: k(84 - size / 2), top: k(84 - size / 2), width: k(size), height: k(size) });
  const outerSoft = glow === 'soft';
  return (
    <>
      <Image
        pointerEvents="none"
        source={{ uri: kidAsset(outerSoft ? 'buddy-glow-outer-soft.svg' : 'buddy-glow-outer-strong.svg') }}
        style={[square(outerSoft ? 328 : 359), glow === 'breathe' ? buddyGlowMotion.breathe : null]}
      />
      <Image pointerEvents="none" source={{ uri: kidAsset('buddy-glow-inner.svg') }} style={square(228)} />
    </>
  );
}

const BREATHE_REST = { opacity: 0.6, transform: 'scale(0.892)' };
const buddyGlowMotion = StyleSheet.create({
  breathe: {
    opacity: 0.6,
    transform: [{ scale: 0.892 }],
    ...(Platform.OS === 'web'
      ? {
          animationKeyframes: [{ '0%': BREATHE_REST, '50%': { opacity: 1, transform: 'scale(1)' }, '100%': BREATHE_REST }],
          animationDuration: '3000ms',
          animationIterationCount: 'infinite',
          animationTimingFunction: 'ease-in-out',
        }
      : {}),
  } as object,
});

export type KidNavKey = 'home' | 'library' | 'my';

const NAV_ITEMS: Array<{ key: KidNavKey; label: string; icon: string }> = [
  { key: 'home', label: '홈', icon: 'nav-home' },
  { key: 'library', label: '서재', icon: 'nav-library' },
  { key: 'my', label: '마이', icon: 'nav-my' },
];

/** 하단 내비(546×136, 흰 바탕 · 테두리 3 · radius 44). 고른 탭은 아이콘 자리가 연보라로 채워진다. */
export function KidBottomNav({ active, onSelect }: { active: KidNavKey; onSelect: (key: KidNavKey) => void }) {
  const { k, border } = useKidScale();
  return (
    <View
      accessibilityRole="tablist"
      style={[
        styles.row,
        {
          height: k(136),
          borderRadius: k(44),
          borderWidth: border(3),
          borderColor: kidColor.neutral200,
          backgroundColor: kidColor.white,
          paddingHorizontal: k(56),
          gap: k(64),
        },
      ]}
    >
      {NAV_ITEMS.map((item) => {
        const selected = item.key === active;
        return (
          <Pressable
            key={item.key}
            accessibilityRole="tab"
            accessibilityLabel={item.label}
            accessibilityState={{ selected }}
            onPress={() => onSelect(item.key)}
            style={({ pressed }) => [{ alignItems: 'center', gap: k(8) }, pressed && pressedStyle]}
          >
            <View
              style={[
                styles.center,
                { width: k(100), height: k(64), borderRadius: k(32), backgroundColor: selected ? kidColor.purple100 : 'transparent' },
              ]}
            >
              {/* 내려받은 아이콘은 회색이다. 고른 탭은 CSS 필터 없이 그대로 두고 바탕색과 글자색으로 구분한다. */}
              <KidIcon name={item.icon} size={k(48)} />
            </View>
            <Text style={{ fontSize: k(22), lineHeight: k(26), fontWeight: '400', color: selected ? kidColor.purple500 : kidColor.neutral500 }}>
              {item.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

// 퍼지는 고리 - 버튼 크기에서 1.55배까지 커지며 옅어진다. 두 고리가 반 박자씩 어긋나 끊김 없이 이어진다.
const buddyRing = StyleSheet.create({
  ring: {
    position: 'absolute',
    top: 0,
    left: 0,
    borderColor: primitives.base.white,
    opacity: 0,
    ...(Platform.OS === 'web'
      ? {
          animationKeyframes: [
            {
              '0%': { opacity: 0.95, transform: 'scale(1)' },
              '100%': { opacity: 0, transform: 'scale(1.55)' },
            },
          ],
          animationDuration: '1800ms',
          animationIterationCount: 'infinite',
          animationTimingFunction: 'ease-out',
          animationFillMode: 'backwards',
        }
      : {}),
  } as object,
});

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  disabled: { opacity: 0.45 },
  halo: { position: 'absolute', backgroundColor: kidColor.purple500 },
  topBar: {
    position: 'absolute',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  button: { maxWidth: '100%', flexShrink: 1, paddingVertical: 6 },
  choiceText: { minWidth: 0, flexShrink: 1, fontWeight: '700', textAlign: 'center' },
  tagText: { fontWeight: '800', color: kidColor.white },
});
