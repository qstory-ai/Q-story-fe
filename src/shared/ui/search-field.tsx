import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { fieldBackgroundColor, fieldBorderColor, fieldFocusRing, fieldTextColor, FIELD_RING_DATASET, type FieldState } from './field-primitives';
import { Icon } from './icon';
import { storybookTheme } from './theme';
import { primitives } from './design-tokens';
import { semanticColors } from './tokens';

const L = semanticColors.light;
const neutral = primitives.neutral;

type SearchFieldProps = {
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  disabled?: boolean;
  accessibilityLabel?: string;
  /** lg: 1920 웹 단계 화면의 입력칸(높이 64, 모서리 16, 글자 20, 평소 테두리 Neutral 200)과 맞춘다. */
  size?: 'md' | 'lg';
};

/** 알약형 검색 입력 - 값이 비어있으면 돋보기, 값이 있으면 지우기(X) 아이콘을 보여준다
 * (Figma "Search"). */
export function SearchField({ value, onChangeText, placeholder = '검색', disabled, accessibilityLabel, size = 'md' }: SearchFieldProps) {
  const [isFocused, setIsFocused] = useState(false);
  const state: FieldState = disabled ? 'disabled' : 'default';
  const large = size === 'lg';
  const iconSize = large ? 24 : 16;
  return (
    <View
      style={[
        styles.container,
        { borderColor: fieldBorderColor(state, isFocused), backgroundColor: fieldBackgroundColor(state) },
        large && styles.containerLarge,
        large && !isFocused && state === 'default' && styles.borderIdleLarge,
        isFocused && state === 'default' && fieldFocusRing,
      ]}
    >
      <TextInput
        // global.css outline 대신 컴포넌트 포커스 링(fieldFocusRing)을 쓴다.
        dataSet={FIELD_RING_DATASET}
        value={value}
        onChangeText={disabled ? undefined : onChangeText}
        editable={!disabled}
        placeholder={placeholder}
        placeholderTextColor={disabled ? storybookTheme.color.disabledText : large ? L.text.secondary : storybookTheme.color.onLightMuted}
        style={[styles.input, large && styles.inputLarge, { color: fieldTextColor(state) }]}
        accessibilityLabel={accessibilityLabel ?? placeholder}
        onFocus={() => setIsFocused(true)}
        onBlur={() => setIsFocused(false)}
      />
      {value ? (
        <Pressable
          disabled={disabled}
          onPress={() => onChangeText('')}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="검색어 지우기"
        >
          <Icon name="close" size={iconSize} color={disabled ? storybookTheme.color.disabledText : storybookTheme.color.onLightMuted} />
        </Pressable>
      ) : (
        <Icon name="search" size={iconSize} color={disabled ? storybookTheme.color.disabledText : storybookTheme.color.onLightMuted} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 48,
    borderRadius: storybookTheme.radius.pill,
    borderWidth: 1,
    paddingHorizontal: storybookTheme.spacing.ml,
    gap: storybookTheme.spacing.sm,
  },
  // 테두리는 바깥 칸이 그리고 포커스 링도 바깥 칸에 둔다. 안쪽 입력의 브라우저 기본 outline은 끈다.
  input: { flex: 1, fontSize: storybookTheme.type.md, paddingVertical: 0, outlineStyle: 'none' } as object,
  containerLarge: { minHeight: 64, borderRadius: 16, paddingHorizontal: 20 },
  borderIdleLarge: { borderColor: neutral[200] },
  inputLarge: { fontSize: 20, lineHeight: 30 },
});
