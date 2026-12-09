import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { storybookTheme } from '@/shared/ui';
import { RP, RT } from './report-palette';
import { saveTeacherNote, type TeacherNote } from '@/entities/story-completion';

const MAX_NOTE = 1000;

/**
 * 수업 기록의 교사 메모 두 칸(Q-39) - "나만 보기"는 선생님(과 같은 기관 관리자)만, "부모에게 공유"는 부모 리포트의
 * 선생님 한마디로 간다. 저장 실패는 이 칸에만 알리고 리포트 자체는 그대로 둔다.
 */
export function TeacherNoteEditor({
  token,
  completionId,
  initial,
  onSaved,
}: {
  token: string;
  completionId: string;
  initial: TeacherNote | null | undefined;
  onSaved?: (note: TeacherNote) => void;
}) {
  const [internal, setInternal] = useState(initial?.internal ?? '');
  const [forParents, setForParents] = useState(initial?.forParents ?? '');
  const [state, setState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [focused, setFocused] = useState<'internal' | 'forParents' | null>(null);

  const save = () => {
    setState('saving');
    saveTeacherNote(token, completionId, {
      internal: internal.trim() || null,
      forParents: forParents.trim() || null,
    })
      .then((saved) => {
        setState('saved');
        onSaved?.(saved);
      })
      .catch(() => setState('error'));
  };

  return (
    <View style={note.stack}>
      <View style={note.field}>
        <Text style={note.label}>나만 보기</Text>
        <TextInput
          value={internal}
          onChangeText={(value) => {
            setInternal(value.slice(0, MAX_NOTE));
            setState('idle');
          }}
          placeholder="다음 수업에 참고할 메모(보호자에게 보이지 않아요)"
          placeholderTextColor={RP.neutral500}
          accessibilityLabel="나만 보는 교사 메모"
          multiline
          maxLength={MAX_NOTE}
          onFocus={() => setFocused('internal')}
          onBlur={() => setFocused(null)}
          style={[note.input, focused === 'internal' && note.inputFocused]}
        />
      </View>
      <View style={[note.field, note.fieldShared]}>
        <Text style={[note.label, note.labelShared]}>보호자에게 공유</Text>
        <TextInput
          value={forParents}
          onChangeText={(value) => {
            setForParents(value.slice(0, MAX_NOTE));
            setState('idle');
          }}
          placeholder="오늘 수업에 대해 보호자께 전할 한마디"
          placeholderTextColor={RP.neutral500}
          accessibilityLabel="보호자에게 공유하는 교사 메모"
          multiline
          maxLength={MAX_NOTE}
          onFocus={() => setFocused('forParents')}
          onBlur={() => setFocused(null)}
          style={[note.input, focused === 'forParents' && note.inputFocused]}
        />
      </View>
      <View style={note.row}>
        <Pressable
          accessibilityRole="button"
          onPress={save}
          disabled={state === 'saving'}
          style={({ pressed }) => [note.button, state === 'saving' && note.buttonDisabled, pressed && note.pressed]}
        >
          <Text style={note.buttonText}>{state === 'saving' ? '저장 중…' : '메모 저장'}</Text>
        </Pressable>
        {state === 'saved' && <Text style={note.status}>저장했어요. 보호자 리포트에 공유 칸이 바로 보여요.</Text>}
        {state === 'error' && <Text style={note.error}>저장하지 못했어요. 잠시 뒤 다시 눌러 주세요.</Text>}
      </View>
    </View>
  );
}

// 리포트 문서(PAR-11B)와 같은 팔레트 - 나만 보기는 연회색 칸, 보호자에게 공유는 연보라 칸으로 나눈다.
const note = StyleSheet.create({
  stack: { gap: 16 },
  field: { gap: 10, backgroundColor: RP.neutral50, borderRadius: 20, padding: 20 },
  fieldShared: { backgroundColor: RP.purple50 },
  label: { ...RT.caption, color: RP.neutral700 },
  labelShared: { color: RP.purple500 },
  input: {
    minHeight: 96,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: RP.neutral200,
    backgroundColor: RP.white,
    paddingHorizontal: 16,
    paddingVertical: 14,
    color: RP.neutral900,
    ...RT.bodySRegular,
    fontSize: 16,
    lineHeight: 24,
    textAlignVertical: 'top',
  },
  inputFocused: { borderColor: RP.purple500 },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12 },
  button: { minHeight: 48, justifyContent: 'center', borderRadius: 999, backgroundColor: RP.purple500, paddingHorizontal: 24 },
  buttonDisabled: { opacity: 0.6 },
  pressed: { opacity: 0.85 },
  buttonText: { ...RT.bodyS, fontSize: 16, color: RP.white },
  status: { ...RT.bodySRegular, fontSize: 15, lineHeight: 22, color: RP.neutral500 },
  error: { ...RT.bodySRegular, fontSize: 15, lineHeight: 22, color: storybookTheme.color.error },
});
