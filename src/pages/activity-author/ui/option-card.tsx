import type { ReactNode } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';

import { kidColor, useKidScale } from '@/shared/ui';

import type { PickOption } from '../model/script';
import { authorAsset, authorColor } from './parts';

/**
 * 고르는 카드(553 너비, radius 48). 골라진 카드는 초록 테두리 6 · 딱딱한 그림자 · 체크 배지가 붙는다.
 * kind activity는 01 활동 카드, scene은 03·06 아이콘 카드, thumb은 11 썸네일 카드다.
 */
export function OptionCard({
  option,
  kind,
  media,
  onPress,
}: {
  option: PickOption;
  kind: 'activity' | 'scene' | 'thumb';
  /** 글 위에 놓는 그림. */
  media: ReactNode;
  /** 없으면 누를 수 없는 카드다. */
  onPress?: () => void;
}) {
  const { k, border } = useKidScale();
  const { selected } = option;
  const activity = kind === 'activity';
  const borderWidth = border(selected ? 6 : 3);
  // 시안 안쪽 여백은 테두리 바깥선 기준이다.
  const pad = (value: number) => Math.max(0, k(value) - borderWidth);
  const padding =
    kind === 'activity'
      ? { padding: pad(30), gap: k(30) }
      : kind === 'thumb'
        ? { paddingTop: pad(30), paddingBottom: pad(34), paddingHorizontal: pad(30), gap: k(20) }
        : { paddingVertical: pad(44), paddingHorizontal: pad(30), gap: k(32) };
  const titleColor = activity ? (selected ? kidColor.neutral900 : kidColor.neutral700) : selected ? authorColor.green600 : kidColor.neutral400;
  const textColor = activity ? kidColor.neutral700 : selected ? kidColor.neutral800 : kidColor.neutral400;
  const titleSize = activity ? 46 : 44;
  const textSize = activity ? 26 : 30;

  const body = (
    <>
      {media}
      <View style={[styles.texts, { gap: k(12) }]}>
        <Text
          numberOfLines={1}
          adjustsFontSizeToFit
          style={[styles.title, { color: titleColor, fontSize: k(titleSize), lineHeight: k(titleSize * 1.5), letterSpacing: k(titleSize * -0.02) }]}
        >
          {option.title}
        </Text>
        <Text style={[styles.text, { color: textColor, fontSize: k(textSize), lineHeight: k(textSize * 1.5), letterSpacing: k(textSize * -0.02) }]}>
          {option.lines.join('\n')}
        </Text>
      </View>
      {selected ? (
        <Image
          source={{ uri: authorAsset('selected-badge.svg') }}
          style={{ position: 'absolute', top: k(-30) - borderWidth, right: k(-18) - borderWidth, width: k(84), height: k(84) }}
        />
      ) : null}
    </>
  );

  const cardStyle = [
    styles.card,
    {
      maxWidth: k(553),
      minHeight: activity ? k(521) : undefined,
      borderRadius: k(48),
      borderWidth,
      borderColor: selected ? authorColor.green600 : kidColor.neutral200,
      backgroundColor: selected ? (kind === 'scene' ? authorColor.green50 : authorColor.green100) : kidColor.white,
      ...padding,
    },
    selected && ({ boxShadow: `0px ${k(10)}px 0px ${kidColor.hardShadow}` } as never),
  ];

  if (!onPress) return <View style={cardStyle}>{body}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${option.title}. ${option.lines.join(' ')}`}
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [...cardStyle, pressed && styles.pressed]}
    >
      {body}
    </Pressable>
  );
}

/** 01 삽화(493×260, radius 36). 카드가 좁아지면 비율대로 따라 줄어든다. */
export function CardArt({ uri, ratio }: { uri?: string; ratio: number }) {
  const { k } = useKidScale();
  return (
    <View style={[styles.art, { aspectRatio: ratio, borderRadius: k(36) }]}>
      {uri ? <Image source={{ uri }} style={styles.full} resizeMode="cover" /> : null}
    </View>
  );
}

/** 03·06 아이콘(120 원 위에 67.2 그림). */
export function CardIcon({ icon, selected }: { icon: string; selected: boolean }) {
  const { k } = useKidScale();
  const box = k(120);
  const glyph = k(67.2);
  return (
    <View style={[styles.icon, { width: box, height: box }]}>
      <Image source={{ uri: authorAsset(selected ? 'circle-green.svg' : 'circle-gray.svg') }} style={[styles.iconCircle, { width: box, height: box }]} />
      <Image source={{ uri: authorAsset(icon) }} style={{ width: glyph, height: glyph }} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { flex: 1, alignItems: 'center' },
  pressed: { opacity: 0.92 },
  full: { width: '100%', height: '100%' },
  texts: { width: '100%', alignItems: 'center' },
  title: { width: '100%', fontWeight: '800', textAlign: 'center' },
  text: { fontWeight: '700', textAlign: 'center' },
  art: { width: '100%', overflow: 'hidden', backgroundColor: kidColor.white },
  icon: { alignItems: 'center', justifyContent: 'center' },
  iconCircle: { position: 'absolute', top: 0, left: 0 },
});
