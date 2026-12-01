import { useRef, useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';

import { ActionButton, Icon, radius, semanticColors, storybookTheme } from '@/shared/ui';

import { CHILD_PHOTO_HEIGHT, CHILD_PHOTO_WIDTH, childPhotoFromFile } from '../model/child-photo';

const PREVIEW_WIDTH = 88;
const PREVIEW_HEIGHT = Math.round((PREVIEW_WIDTH * CHILD_PHOTO_HEIGHT) / CHILD_PHOTO_WIDTH);

/**
 * 아이 프로필 사진 칸(선택). 아이 프로필을 만들거나 고칠 때 쓴다.
 * 고른 사진은 자격증 사진 칸 크기로 줄여서 value(data URL)로 넘긴다. 서버에 올리는 건 저장 버튼을 누른 쪽이 한다.
 */
export function ChildPhotoField({
  value,
  onChange,
  loading = false,
  disabled = false,
}: {
  value: string | null;
  onChange: (dataUrl: string | null) => void;
  loading?: boolean;
  disabled?: boolean;
}) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [reading, setReading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function pick(file: File) {
    setReading(true);
    setError(null);
    try {
      onChange(await childPhotoFromFile(file));
    } catch (failure: unknown) {
      setError(failure instanceof Error ? failure.message : '사진을 열지 못했어요. 다른 사진을 골라 주세요.');
    } finally {
      setReading(false);
    }
  }

  return (
    <View style={styles.group}>
      <Text style={styles.label}>아이 사진 (선택)</Text>
      <View style={styles.row}>
        <View style={styles.preview}>
          {value ? (
            <Image source={{ uri: value }} style={StyleSheet.absoluteFill} resizeMode="cover" accessibilityLabel="아이 사진" />
          ) : (
            <Icon name="user" size={32} color={storybookTheme.color.onContentMuted} />
          )}
        </View>
        <View style={styles.side}>
          <Text style={styles.hint}>
            기자증 같은 자격증에 들어가요. 넣지 않으면 활동할 때 카메라로 찍어요. 보호자만 볼 수 있고 언제든 뺄 수 있어요.
          </Text>
          <View style={styles.buttons}>
            <ActionButton
              label={value ? '사진 바꾸기' : '사진 넣기'}
              variant="secondary"
              size="sm"
              onPress={() => inputRef.current?.click()}
              loading={reading || loading}
              disabled={disabled || reading || loading}
            />
            {value ? (
              <ActionButton label="사진 빼기" variant="secondary" size="sm" onPress={() => onChange(null)} disabled={disabled || reading || loading} />
            ) : null}
          </View>
        </View>
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        style={{ display: 'none' }}
        onChange={(event) => {
          const file = event.currentTarget.files?.[0];
          event.currentTarget.value = '';
          if (file) void pick(file);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: 8 },
  label: {
    fontSize: storybookTheme.type.sm,
    fontWeight: storybookTheme.type.weight.bold,
    color: storybookTheme.color.onCardBody,
  },
  row: { flexDirection: 'row', gap: 12, alignItems: 'center' },
  preview: {
    width: PREVIEW_WIDTH,
    height: PREVIEW_HEIGHT,
    borderRadius: radius[16],
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: semanticColors.light.bg.brandSubtle,
    borderWidth: 1,
    borderColor: semanticColors.light.border.secondary,
  },
  side: { flex: 1, gap: 8 },
  hint: {
    fontSize: storybookTheme.type.xs,
    lineHeight: storybookTheme.type.xs * storybookTheme.lineHeight.normal,
    color: storybookTheme.color.onContentMuted,
  },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  error: { fontSize: storybookTheme.type.xs, color: storybookTheme.color.error },
});
