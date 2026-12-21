import { Image, StyleSheet, Text, View } from 'react-native';

import { Icon, storybookTheme } from '@/shared/ui';

import { findChildAvatar } from '../model/avatars';

/**
 * xs: 보호자 상단바 계정 칸 · sm: 목록 한 줄(마이페이지) · md: 리포트 선택 줄 · home: 보호자 홈 아이 선택(시안 72)
 * · lg: 이야기 시작 전 아이 선택 · chip: 서재 머리 카드의 아이 칩(시안 LIB-00 44).
 */
export type ChildAvatarSize = 'xs' | 'chip' | 'sm' | 'md' | 'home' | 'lg';

const DIAMETER: Record<ChildAvatarSize, number> = { xs: 36, chip: 44, sm: 48, md: 60, home: 72, lg: 84 };
const EMOJI: Record<ChildAvatarSize, number> = { xs: 18, chip: 22, sm: 24, md: 28, home: 34, lg: 40 };

/**
 * 아이 아바타 하나 - 아이를 고르는 곳(홈·리포트의 선택 줄, 이야기 시작 전 선택)과 아이 목록이 모두 이걸 쓴다(Q-36).
 * 선택된 아이는 어느 화면에서나 같은 금색 테두리로 보인다.
 */
export function ChildAvatar({
  avatarKey,
  size = 'md',
  selected = false,
  ringColor = storybookTheme.color.gold,
}: {
  avatarKey: string | null | undefined;
  size?: ChildAvatarSize;
  selected?: boolean;
  /** 선택 테두리 색. 기본은 금색, 보호자 홈 시안은 보라(Purple/500). */
  ringColor?: string;
}) {
  const preset = findChildAvatar(avatarKey);
  const diameter = DIAMETER[size];
  return (
    <View
      style={[
        styles.frame,
        {
          width: diameter,
          height: diameter,
          borderColor: selected ? ringColor : 'transparent',
          backgroundColor: preset.tint ?? `${preset.accent}33`,
        },
      ]}
    >
      {preset.image ? (
        // 시안 동물 그림이 있으면 그림을, 없으면(올빼미) 이모지를 쓴다. 이름은 화면이 따로 읽어 주므로 그림은 장식.
        <Image source={{ uri: preset.image }} resizeMode="contain" accessibilityElementsHidden importantForAccessibility="no"
          style={{ width: Math.round(diameter * 0.8), height: Math.round(diameter * 0.8) }} />
      ) : (
        <Text style={{ fontSize: EMOJI[size] }}>{preset.emoji}</Text>
      )}
    </View>
  );
}

/** "아이 추가" 자리 - 아바타와 같은 크기의 점선 원. */
export function AddChildAvatar({ size = 'md' }: { size?: ChildAvatarSize }) {
  const diameter = DIAMETER[size];
  return (
    <View style={[styles.frame, styles.addFrame, { width: diameter, height: diameter }]}>
      <Icon name="plus" size={Math.round(EMOJI[size] * 0.8)} color={storybookTheme.color.onContent} />
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    borderRadius: storybookTheme.radius.pill,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addFrame: {
    borderStyle: 'dashed',
    borderColor: storybookTheme.color.contentPanelBorder,
    backgroundColor: storybookTheme.color.contentPanel,
  },
});
