import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { semanticColors } from '@/shared/ui';

const L = semanticColors.light;

/**
 * 시안 TUT-S4(2232:1307) "다른 방법으로 연결하기"의 묶음 하나.
 * 20px 굵은 묶음 이름 아래에 흰 상자(테두리 2, 둥글기 24, 안쪽 32)가 놓인다.
 * box를 false로 주면 상자 없이 이름과 내용만 둔다(지금 소속된 기관).
 */
export function JoinGroup({ title, box = true, children }: { title: string; box?: boolean; children: ReactNode }) {
  return (
    <View style={styles.group}>
      <Text style={styles.groupTitle} accessibilityRole="header">
        {title}
      </Text>
      {box ? <View style={styles.box}>{children}</View> : children}
    </View>
  );
}

/** 묶음 안 설명 문구(17px). muted면 더 옅은 회색. */
export function JoinGroupText({ children, muted = false, error = false }: { children: string; muted?: boolean; error?: boolean }) {
  return <Text style={[styles.text, muted && styles.textMuted, error && styles.textError]}>{children}</Text>;
}

/** 묶음 안 꽉 찬 알약 버튼 - 옅은 회색 바탕에 20px 굵은 회색 글씨. */
export function JoinGroupButton({
  label,
  onPress,
  disabled = false,
  loading = false,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
}) {
  const inactive = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: inactive, busy: loading }}
      disabled={inactive}
      onPress={onPress}
      style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
        styles.button,
        !inactive && (pressed || hovered) && styles.buttonActive,
      ]}
    >
      {loading ? <ActivityIndicator color={L.text.secondary} /> : null}
      <Text style={[styles.buttonLabel, disabled && styles.buttonLabelDisabled]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  group: { gap: 12, width: '100%' },
  groupTitle: { fontSize: 20, lineHeight: 30, fontWeight: '700', color: L.text.primary },
  box: {
    width: '100%',
    backgroundColor: L.bg.primary,
    borderWidth: 2,
    borderColor: L.border.secondary,
    borderRadius: 24,
    padding: 32,
    gap: 16,
  },
  text: { fontSize: 17, lineHeight: 26, color: L.text.secondary },
  textMuted: { color: L.text.tertiary },
  textError: { color: L.text.error },
  button: {
    width: '100%',
    minHeight: 62,
    paddingHorizontal: 28,
    paddingVertical: 16,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: L.border.secondary,
    backgroundColor: L.bg.secondary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  buttonActive: { backgroundColor: L.bg.brandSubtle },
  buttonLabel: { fontSize: 20, lineHeight: 30, fontWeight: '700', color: L.text.secondary, textAlign: 'center' },
  buttonLabelDisabled: { color: L.text.disabled },
});
