import type { ReactNode } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';

import { KidCircleButton, KidIcon, KidScope, KidTopBar, kidAsset, kidColor, useKidScale } from '@/shared/ui';

/** 꼬마 기자단 화면들이 같이 쓰는 작은 부품. 치수는 모두 1920×1080 시안 값이다. */

/** kidColor에 없는 시안 색(Pink · Green · Yellow · Blue · Neutral 일부). */
export const reporterColor = {
  pink50: '#fff2f5',
  pink100: '#ffe0e8',
  pink500: '#ff6685',
  pink600: '#e34e6e',
  green100: '#dcf7e8',
  green200: '#bcefd0',
  green300: '#7bd9a6',
  green600: '#45996c',
  yellow50: '#fffcef',
  yellow100: '#fff6d2',
  yellow400: '#ffd447',
  yellow800: '#967415',
  blue50: '#f1f9ff',
  orange700: '#b84e0d',
  neutral100: '#f3f0f7',
  neutral300: '#d6cedf',
  green50: '#f2fbf4',
  /** 2차 수정안 인물 고르기 바탕(23)과 고른 카드 테두리(시안 변수 green/600). */
  mint50: '#f1fcf6',
  greenLine: '#5fbe8a',
  neutral50: '#faf8fc',
  neutral600: '#766b80',
} as const;

export const fill = { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 } as const;

type Scale = (value: number) => number;

/** 시안 글자 값(크기 · 줄 높이 1.5 · 자간 -2%)을 한 번에 만든다. */
export function kidText(k: Scale, size: number, weight: '700' | '800', color: string = kidColor.neutral900, lineHeight = 1.5) {
  return { fontSize: k(size), lineHeight: k(size * lineHeight), letterSpacing: k(size * -0.02), fontWeight: weight, color } as const;
}

export function hardShadow(k: Scale) {
  return { boxShadow: `0px ${k(10)}px 0px ${kidColor.hardShadow}` } as never;
}

/** 화면을 덮는 사진 배경. 흐림 가장자리가 비치지 않게 조금 크게 깐다. */
export function PhotoBackdrop({ uri, blur = 0 }: { uri: string; blur?: number }) {
  const { k } = useKidScale();
  const bleed = blur > 0 ? -k(blur * 2) : 0;
  return (
    <Image
      source={{ uri }}
      resizeMode="cover"
      style={[
        { position: 'absolute', top: bleed, left: bleed, right: bleed, bottom: bleed },
        blur > 0 ? ({ filter: `blur(${k(blur)}px)` } as never) : null,
      ]}
    />
  );
}

/** 화면 가운데에 맞춰 까는 무늬 배경(햇살 · 점 · 물결). 시안 크기 그대로 줄여 쓴다. */
export function PatternBackdrop({ name, width, height }: { name: string; width: number; height: number }) {
  const { k } = useKidScale();
  const w = k(width);
  const h = k(height);
  return (
    <View style={[fill, styles.clip]} pointerEvents="none">
      <Image
        source={{ uri: kidAsset(`activity-reporter/${name}.svg`) }}
        style={{ position: 'absolute', top: '50%', left: '50%', width: w, height: h, marginLeft: -w / 2, marginTop: -h / 2 }}
      />
    </View>
  );
}

const SUNBURST = { purple: 'bg-sunburst', pink: 'bg-sunburst-pink', green: 'bg-sunburst-green' } as const;
export const SunburstBackdrop = ({ tone = 'purple' }: { tone?: keyof typeof SUNBURST }) => (
  <PatternBackdrop name={SUNBURST[tone]} width={4968.56} height={4968.56} />
);

/**
 * 화면 틀. 배경 위에 상단 바(홈 · 일시정지)를 얹고, 제목은 위에, footer는 아래에 붙이고 가운데를 children이 채운다.
 * 제목이 없는 화면(인터뷰, 큐돌이 카드)은 children이 화면 전체를 쓴다.
 */
export function ReporterShell({
  label,
  background,
  backdrop,
  title,
  subtitle,
  footer,
  footerBottom = 90,
  overlay,
  onHome,
  onPause,
  children,
}: {
  /** 상단 바까지 덮는 층(힌트 · 취재 노트 · 취재 마치기). */
  overlay?: ReactNode;
  label: string;
  background: string;
  backdrop?: ReactNode;
  title?: string;
  subtitle?: string;
  footer?: ReactNode;
  /** 아래 묶음과 화면 바닥 사이(시안 값). */
  footerBottom?: number;
  onHome: () => void;
  onPause?: () => void;
  children: ReactNode;
}) {
  const { k } = useKidScale();
  return (
    <KidScope style={[styles.root, { backgroundColor: background }]} accessibilityLabel={label}>
      {backdrop}
      {title ? (
        <View style={[styles.column, { paddingTop: k(92), paddingHorizontal: k(200) }]} pointerEvents="none">
          <Text accessibilityRole="header" style={[kidText(k, 56, '800'), styles.centerText]}>
            {title}
          </Text>
          {subtitle ? <Text style={[kidText(k, 26, '700'), styles.centerText, { marginTop: k(8) }]}>{subtitle}</Text> : null}
        </View>
      ) : null}
      <View style={styles.body} pointerEvents="box-none">
        {children}
      </View>
      {footer ? (
        <View style={[styles.column, { paddingBottom: k(footerBottom), paddingHorizontal: k(90) }]} pointerEvents="box-none">
          {footer}
        </View>
      ) : null}
      <KidTopBar
        left={<KidCircleButton icon="home" label="서재로 가기" onPress={onHome} />}
        right={onPause ? <KidCircleButton icon="pause" label="일시정지" onPress={onPause} /> : undefined}
      />
      {overlay}
    </KidScope>
  );
}

const TONE = {
  purple: { bg: kidColor.purple100, border: kidColor.purple500, dot: kidColor.purple500 },
  orange: { bg: kidColor.orange100, border: kidColor.orange500, dot: kidColor.orange500 },
  orangeSoft: { bg: kidColor.orange50, border: kidColor.orange300, dot: kidColor.orange500 },
  white: { bg: kidColor.white, border: kidColor.purple200, dot: kidColor.orange500 },
} as const;

/**
 * 선택 버튼(높이 72). 공통 KidChoiceButton은 바탕까지 그려진 48 아이콘 파일을 받는데,
 * 이 활동의 시안 아이콘은 26.67짜리 흰 선만 있어서 동그란 바탕을 여기서 그린다.
 */
export function ReporterChoiceButton({
  label,
  icon,
  tone = 'purple',
  onPress,
  disabled = false,
  emphasized = false,
  accessibilityLabel,
}: {
  label: string;
  /** public/kid 아래 아이콘 이름(확장자 없이). */
  icon: string;
  tone?: keyof typeof TONE;
  onPress: () => void;
  disabled?: boolean;
  /** 취재 노트에 새 발견이 적혔을 때의 굵은 보라 테두리. */
  emphasized?: boolean;
  accessibilityLabel?: string;
}) {
  const { k, border } = useKidScale();
  const colors = TONE[tone];
  const dot = k(48);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        {
          minHeight: k(72),
          borderRadius: 999,
          borderWidth: border(emphasized ? 4 : 3),
          borderColor: emphasized ? kidColor.purple500 : colors.border,
          backgroundColor: colors.bg,
          paddingLeft: k(12),
          paddingRight: k(32),
          gap: k(14),
        },
        disabled && styles.disabled,
        pressed && styles.pressed,
      ]}
    >
      <View style={[styles.center, { width: dot, height: dot, borderRadius: dot / 2, backgroundColor: colors.dot }]}>
        <KidIcon name={icon} size={k(26.67)} />
      </View>
      <Text style={[kidText(k, 36, '700'), styles.centerText]}>{label}</Text>
    </Pressable>
  );
}

/** 큰 그림의 한 부분만 잘라 보여 주는 칸. crop은 칸 안에서 그림이 놓이는 자리(시안 값). */
export function CroppedArt({
  uri,
  width,
  height,
  radius,
  crop,
  label,
}: {
  uri: string;
  width: number;
  height: number;
  radius: number;
  crop: { width: number; height: number; left: number; top: number };
  label?: string;
}) {
  const { k } = useKidScale();
  return (
    <View style={[styles.clip, { width: k(width), height: k(height), borderRadius: k(radius), backgroundColor: kidColor.white }]}>
      <Image
        source={{ uri }}
        accessibilityLabel={label}
        resizeMode="cover"
        style={{ position: 'absolute', left: k(crop.left), top: k(crop.top), width: k(crop.width), height: k(crop.height) }}
      />
    </View>
  );
}

/**
 * 인물 · 책 그림 칸. 인물마다 그림이 따로 없어 책 표지를 꽉 채워 보여 주고,
 * 표지도 없으면 보라 바탕에 사람 아이콘을 둔다.
 */
export function CoverArt({ uri, width, height, radius, label, fit = 'cover', background = kidColor.purple50 }: {
  uri: string | null | undefined; width: number; height: number; radius: number; label?: string; fit?: 'cover' | 'contain'; background?: string;
}) {
  const { k } = useKidScale();
  return (
    <View style={[styles.clip, styles.center, { width: k(width), height: k(height), borderRadius: k(radius), backgroundColor: background }]}>
      {uri ? (
        <Image source={{ uri }} accessibilityLabel={label} resizeMode={fit} style={{ width: '100%', height: '100%' }} />
      ) : (
        <KidIcon name="activity-reporter/icon-person-purple" size={k(Math.min(width, height) * 0.4)} />
      )}
    </View>
  );
}

/** 고른 카드 오른쪽 위에 얹는 분홍 체크 배지(84). */
export function SelectedBadge({ tone = 'pink' }: { tone?: 'pink' | 'green' }) {
  const { k, border } = useKidScale();
  return (
    <Image
      source={{ uri: kidAsset(tone === 'green' ? 'activity-reporter/selected-badge-green.svg' : 'activity-reporter/selected-badge.svg') }}
      style={{ position: 'absolute', right: -k(18) - border(6), top: -k(30) - border(6), width: k(84), height: k(84) }}
    />
  );
}

/** 화면을 어둡게 덮는 층(#27222d 50%). 바탕을 누르면 닫힌다. */
export function DimOverlay({ onClose, closeLabel, children }: { onClose?: () => void; closeLabel?: string; children: ReactNode }) {
  return (
    <View style={fill} pointerEvents="box-none">
      {onClose ? (
        <Pressable accessibilityRole="button" accessibilityLabel={closeLabel ?? '닫기'} onPress={onClose} style={[fill, styles.dim]} />
      ) : (
        <View style={[fill, styles.dim]} />
      )}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, overflow: 'hidden' },
  clip: { overflow: 'hidden' },
  column: { alignItems: 'center' },
  body: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  center: { alignItems: 'center', justifyContent: 'center' },
  centerText: { textAlign: 'center' },
  disabled: { opacity: 0.45 },
  pressed: { opacity: 0.9, transform: [{ scale: 0.97 }] },
  dim: { backgroundColor: kidColor.neutral900, opacity: 0.5 },
});
