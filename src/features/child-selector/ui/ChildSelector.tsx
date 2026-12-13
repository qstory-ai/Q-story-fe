import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Icon, storybookTheme, webColors } from '@/shared/ui';
import { AddChildAvatar, ChildAvatar, useChildren, type Child } from '@/entities/child';
import { AddChildModal } from './AddChildModal';

type Props = {
  /**
   * 아바타 옆의 텍스트 카피를 표시 - 예: "OO님, 오늘 어떤 이야기를 함께 볼까요?".
   * 홈의 브랜딩 문구가 이 컴포넌트 밖(브랜드 로고 헤더)에 이미 있어서 여긴 생략도 가능하다.
   */
  greeting?: string;
  /**
   * 맨 앞의 "전체" 같은 보기 전용 선택지(리포트의 "전체 아이"). 켜져 있으면 어떤 아이도 강조하지 않는다.
   * 전역 선택 아이는 그대로 두므로, 아이를 다시 누르면 그 아이 보기로 돌아온다.
   */
  allOption?: { label: string; selected: boolean; onPress: () => void };
  /** 아이를 누른 뒤 호출 - 전역 선택(selectChild)은 이 컴포넌트가 이미 바꿨다. */
  onSelect?: (childId: string) => void;
  /** "아이 추가" 버튼 노출(기본 true). */
  showAdd?: boolean;
  /**
   * dashboard = 보호자 홈 시안(아바타 72, 보라 선택 테두리, 17 Bold 이름, 실선 "아이 추가" 원).
   * 기본은 리포트 탭 등이 쓰는 작은 줄(60, 금색 테두리).
   */
  variant?: 'default' | 'dashboard';
};

/**
 * 넷플릭스식 아이 선택기 - 가로 스크롤 아바타 리스트 뒤에 "+" 원형 버튼이 붙는다. 이야기 시작 전 선택
 * (ChildPickerModal)과 같은 아바타(ChildAvatar)·같은 금색 선택 표시를 쓴다(Q-36).
 * 각 아바타를
 * 누르면 ChildrenProvider의 selectedChild가 갱신되고, 그 결과 보호자 홈·리포트가
 * 같은 아이 기준으로 리렌더된다 - 아이 선택 상태는 이 전역 선택 하나뿐이다. 아이가 하나도 없을 땐 "아이를 먼저 등록해 주세요" 안내와
 * "+" 버튼만 노출한다.
 */
export function ChildSelector({ greeting, allOption, onSelect, showAdd = true, variant = 'default' }: Props) {
  const { load, children, selectedChild, selectChild } = useChildren();
  const [addOpen, setAddOpen] = useState(false);
  const dash = variant === 'dashboard';

  const isReady = load.status === 'ready';
  const hasChildren = children.length > 0;

  return (
    <View style={styles.container}>
      {greeting ? <Text style={[styles.greeting, dash && styles.greetingDash]}>{greeting}</Text> : null}

      {isReady && !hasChildren ? (
        <View style={styles.emptyRow}>
          <Text style={styles.emptyMessage}>아이 프로필을 먼저 등록해 주세요.</Text>
        </View>
      ) : null}

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={[styles.scroll, dash && styles.scrollDash]}
      >
        {allOption && hasChildren ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${allOption.label} 보기`}
            aria-selected={allOption.selected}
            onPress={allOption.onPress}
            style={({ pressed }) => [styles.avatarButton, pressed && styles.pressed]}
          >
            <View
              style={[
                styles.avatarFrame,
                styles.allFrame,
                allOption.selected && { borderColor: storybookTheme.color.gold },
              ]}
            >
              <Icon name="users" size={24} color={storybookTheme.color.onContent} />
            </View>
            <Text style={[styles.avatarName, allOption.selected && styles.avatarNameSelected]} numberOfLines={1}>
              {allOption.label}
            </Text>
          </Pressable>
        ) : null}
        {children.map((child) => (
          <ChildAvatarButton
            key={child.id}
            child={child}
            selected={!allOption?.selected && child.id === selectedChild?.id}
            dash={dash}
            onPress={() => {
              selectChild(child.id);
              onSelect?.(child.id);
            }}
          />
        ))}
        {showAdd ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="아이 추가"
          onPress={() => setAddOpen(true)}
          style={({ pressed }) => [styles.addButton, dash && styles.avatarButtonDash, pressed && styles.pressed]}
        >
          {dash ? (
            <View style={styles.addFrameDash}>
              <Icon name="plus" size={24} color={webColors.neutral500} />
            </View>
          ) : (
            <AddChildAvatar size="md" />
          )}
          <Text style={[styles.addLabel, dash && styles.nameDash]} numberOfLines={1}>아이 추가</Text>
        </Pressable>
        ) : null}
      </ScrollView>

      {load.status === 'error' ? (
        <Text style={styles.errorText}>{load.message}</Text>
      ) : null}

      <AddChildModal visible={addOpen} onClose={() => setAddOpen(false)} />
    </View>
  );
}

function ChildAvatarButton({
  child,
  selected,
  dash,
  onPress,
}: {
  child: Child;
  selected: boolean;
  dash: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${child.name} 선택`}
      aria-selected={selected}
      onPress={onPress}
      style={({ pressed }) => [styles.avatarButton, dash && styles.avatarButtonDash, pressed && styles.pressed]}
    >
      {dash ? (
        <ChildAvatar avatarKey={child.avatarKey} size="home" selected={selected} ringColor={webColors.purple500} />
      ) : (
        <ChildAvatar avatarKey={child.avatarKey} size="md" selected={selected} />
      )}
      <Text
        style={[
          styles.avatarName,
          selected && styles.avatarNameSelected,
          dash && styles.nameDash,
          dash && selected && styles.nameDashSelected,
        ]}
        numberOfLines={1}
      >
        {child.name}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { width: '100%', gap: 8 },
  greeting: {
    fontSize: storybookTheme.type.sm,
    color: storybookTheme.color.onContentMuted,
    paddingHorizontal: 4,
  },
  emptyRow: {
    paddingHorizontal: 4,
    paddingVertical: 4,
  },
  emptyMessage: {
    fontSize: storybookTheme.type.xs,
    color: storybookTheme.color.onContentMuted,
  },
  scroll: {
    gap: 14,
    paddingHorizontal: 4,
    paddingVertical: 6,
    alignItems: 'flex-start',
  },
  avatarButton: {
    width: 64,
    gap: 4,
    alignItems: 'center',
  },
  avatarFrame: {
    width: 60,
    height: 60,
    borderRadius: storybookTheme.radius.pill,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  allFrame: { borderColor: 'transparent', backgroundColor: storybookTheme.color.contentPanel },
  avatarName: {
    fontSize: storybookTheme.type.xs,
    color: storybookTheme.color.onContentMuted,
    fontWeight: storybookTheme.type.weight.semibold,
    textAlign: 'center',
    maxWidth: 62,
  },
  avatarNameSelected: {
    color: storybookTheme.color.goldText,
    fontWeight: storybookTheme.type.weight.bold,
  },
  addButton: {
    width: 64,
    gap: 4,
    alignItems: 'center',
  },
  pressed: { opacity: 0.8 },
  addLabel: {
    fontSize: storybookTheme.type.xs,
    color: storybookTheme.color.onContentMuted,
    fontWeight: storybookTheme.type.weight.semibold,
    maxWidth: 62,
    textAlign: 'center',
  },
  // 보호자 홈 시안(아이 선택 카드) - 머리 17 Bold neutral700, 아바타 72, 이름 17 Bold.
  greetingDash: { fontSize: 17, lineHeight: 26, fontWeight: '700', color: webColors.neutral700, paddingHorizontal: 0 },
  scrollDash: { gap: 28, paddingHorizontal: 0, paddingTop: 12 },
  avatarButtonDash: { width: 80, gap: 10 },
  nameDash: { fontSize: 17, lineHeight: 26, fontWeight: '700', color: webColors.neutral500, maxWidth: 80 },
  nameDashSelected: { color: webColors.purple600 },
  addFrameDash: {
    width: 72,
    height: 72,
    borderRadius: 36,
    borderWidth: 1,
    borderColor: webColors.neutral200,
    backgroundColor: webColors.neutral50,
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorText: {
    fontSize: storybookTheme.type.xs,
    color: storybookTheme.color.error,
    paddingHorizontal: 4,
  },
});
