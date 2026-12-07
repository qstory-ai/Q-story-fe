import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { ActionButton, StatusBanner, TextField, radius, semanticColors, shadow, storybookTheme } from '@/shared/ui';
import { messageForError } from '@/shared/api';
import { addClassStudent } from '@/entities/auth';

import { canPreRegister, sanitizePhoneLast4 } from '../model/pre-register';

/**
 * 선생님이 반 명단에 아이를 미리 올린다. 이름과 보호자 번호 뒷자리 4자리를 적으면, 반 코드로 들어온 학부모가 명단에서
 * 우리 아이 이름을 눌러 연결한다. 같은 이름이 있으면 뒷자리로 구분한다. 전체 번호는 받지 않는다.
 */
export function PreRegisterStudentForm({
  token,
  classId,
  onAdded,
}: {
  token: string;
  classId: string;
  onAdded: (name: string) => void;
}) {
  const [name, setName] = useState('');
  const [last4, setLast4] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [added, setAdded] = useState<string | null>(null);

  async function submit() {
    if (!canPreRegister(name, last4)) return;
    setSubmitting(true);
    setError(null);
    try {
      const trimmed = name.trim();
      await addClassStudent(token, classId, trimmed, last4 ? { phoneLast4: last4 } : null);
      setAdded(trimmed);
      setName('');
      setLast4('');
      onAdded(trimmed);
    } catch (failure) {
      setError(messageForError(failure, '아이를 명단에 올리지 못했어요. 잠시 후 다시 시도해 주세요.'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <View style={styles.box}>
      <Text style={styles.title}>아이 미리 등록</Text>
      <Text style={styles.body}>
        아이 이름과 보호자 번호 뒷자리를 올려 두면, 반 초대 링크로 들어온 보호자가 명단에서 아이 이름을 눌러 바로 연결해요.
      </Text>
      <TextField
        label="아이 이름"
        value={name}
        onChangeText={setName}
        placeholder="예: 김민서"
        maxLength={20}
        accessibilityLabel="미리 등록할 아이 이름"
      />
      <TextField
        label="보호자 번호 뒷자리 (선택)"
        description="같은 이름의 아이를 구분할 때 보호자에게 보여요. 숫자 4자리만 적어 주세요."
        value={last4}
        onChangeText={(text) => setLast4(sanitizePhoneLast4(text))}
        placeholder="예: 1234"
        keyboardType="number-pad"
        maxLength={4}
        accessibilityLabel="보호자 번호 뒷자리 4자리"
        onSubmitEditing={() => {
          void submit();
        }}
      />
      {error ? <StatusBanner variant="warning" label={error} /> : null}
      {added && !error ? <StatusBanner variant="success" label={`${added} 학생을 명단에 올렸어요.`} /> : null}
      <ActionButton
        variant="gold"
        label={submitting ? '올리는 중…' : '명단에 올리기'}
        loading={submitting}
        disabled={submitting || !canPreRegister(name, last4)}
        onPress={() => {
          void submit();
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    gap: storybookTheme.spacing.sm,
    padding: storybookTheme.spacing.md,
    borderRadius: radius[24],
    borderWidth: 1,
    borderColor: semanticColors.light.border.secondary,
    backgroundColor: semanticColors.light.bg.primary,
    ...shadow(1),
  },
  title: {
    fontSize: storybookTheme.type.sm,
    fontWeight: storybookTheme.type.weight.bold,
    color: storybookTheme.color.onCardTitle,
  },
  body: {
    fontSize: storybookTheme.type.xs,
    lineHeight: storybookTheme.type.xs * storybookTheme.lineHeight.normal,
    color: storybookTheme.color.onCardBody,
  },
});
