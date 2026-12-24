import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { ActionButton, SwitchField, TextField, storybookTheme } from '@/shared/ui';
import { getStoryAccess, StoryAdminApiError, updateStoryAccess, type StoryAccessView } from '@/entities/story-admin';

import { describeStoryAccess, isoToKstInput, kstInputToIso } from '../model/story-access-form';

type Props = { token: string; storyId: string };

/** 이야기 하나의 공개일과 이용권 잠금을 STAFF가 바꾸는 칸. 주차별 공개 시점을 여기서 옮긴다. */
export function StoryAccessPanel({ token, storyId }: Props) {
  const [access, setAccess] = useState<StoryAccessView | null>(null);
  const [locked, setLocked] = useState(false);
  const [opensAtInput, setOpensAtInput] = useState('');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ tone: 'error' | 'ok'; text: string } | null>(null);

  const apply = useCallback((view: StoryAccessView) => {
    setAccess(view);
    setLocked(view.requiresEntitlement);
    setOpensAtInput(isoToKstInput(view.opensAt));
  }, []);

  useEffect(() => {
    let cancelled = false;
    getStoryAccess(token, storyId)
      .then((view) => {
        if (!cancelled) apply(view);
      })
      .catch((failure: unknown) => {
        if (!cancelled)
          setMessage({ tone: 'error', text: failure instanceof StoryAdminApiError ? failure.message : '공개 설정을 불러오지 못했어요.' });
      });
    return () => {
      cancelled = true;
    };
  }, [token, storyId, apply]);

  const save = useCallback(async () => {
    const opensAt = kstInputToIso(opensAtInput);
    if (opensAt === undefined) {
      setMessage({ tone: 'error', text: '공개일은 2027-01-04 00:00처럼 적어 주세요.' });
      return;
    }
    setSaving(true);
    setMessage(null);
    try {
      const view = await updateStoryAccess(token, storyId, { requiresEntitlement: locked, opensAt });
      apply(view);
      setMessage({ tone: 'ok', text: '저장했어요.' });
    } catch (failure) {
      setMessage({ tone: 'error', text: failure instanceof StoryAdminApiError ? failure.message : '공개 설정을 저장하지 못했어요.' });
    } finally {
      setSaving(false);
    }
  }, [token, storyId, locked, opensAtInput, apply]);

  return (
    <View style={styles.card}>
      <Text style={styles.heading}>공개 설정</Text>
      {access === null && !message && <ActivityIndicator />}
      {access && <Text style={styles.summary}>지금: {describeStoryAccess(access)}</Text>}
      {access && (
        <>
          <SwitchField
            label="이용권 전용"
            description="켜면 멤버십 이용권이 있는 사람만 읽을 수 있어요."
            checked={locked}
            onChange={setLocked}
          />
          <TextField
            label="공개일 (한국 시간, 비우면 지금 열림)"
            value={opensAtInput}
            onChangeText={setOpensAtInput}
            placeholder="2027-01-04 00:00"
          />
          <View style={styles.row}>
            <ActionButton variant="secondary" label="지금 열기로 비우기" onPress={() => setOpensAtInput('')} />
            <ActionButton variant="secondary" label="저장" onPress={save} loading={saving} disabled={saving} />
          </View>
          <Text style={styles.note}>story.yaml에 access가 있는 채로 다시 임포트하면 여기서 바꾼 값이 덮어써져요.</Text>
        </>
      )}
      {message && <Text style={message.tone === 'error' ? styles.error : styles.ok}>{message.text}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: 8,
    padding: 14,
    borderRadius: storybookTheme.radius.card,
    backgroundColor: storybookTheme.color.surfaceWhite,
    borderWidth: 1,
    borderColor: storybookTheme.color.lightCardBorder,
  },
  heading: { fontSize: storybookTheme.type.md, fontWeight: '600', color: storybookTheme.color.onCardTitle },
  summary: { fontSize: storybookTheme.type.sm, color: storybookTheme.color.onLightBody },
  row: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  note: { fontSize: storybookTheme.type.xxs, color: storybookTheme.color.onLightMuted },
  error: { fontSize: storybookTheme.type.sm, color: storybookTheme.color.error },
  ok: { fontSize: storybookTheme.type.sm, color: storybookTheme.status.info.text },
});
