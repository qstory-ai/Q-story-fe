import { useId, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { FIELD_RING_DATASET, Icon, Modal, webColors as C } from '@/shared/ui';
import { changePassword, updateProfile, type AuthResponse, type UserSummary } from '@/entities/auth';
import { messageForError } from '@/shared/api';
import { MT, MyButton, useCompact } from '@/widgets/mypage-layout';

import {
  PASSWORD_MISMATCH_MESSAGE,
  canSaveDisplayName,
  checkLoginPassword,
  loginPasswordFailure,
} from '../model/account-forms';

/**
 * 내 정보·계정(MY-10)의 작은 창 세 개(MY-10D 이름 수정, MY-10E 로그인 비밀번호 바꾸기, MY-10F 리포트 비밀번호 바꾸기).
 * 모두 공용 Modal의 dialog 크기(폭 624)를 쓰고, 버튼은 시안처럼 취소·실행을 한 줄에 나란히 둔다.
 */

/* -------------------------------------------------------------- 입력칸 */

type DialogFieldProps = {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  secure?: boolean;
  errorText?: string | null;
  /** 칸 아래 초록 체크 조건(예: "8자 이상"). ok가 아니면 회색으로 둔다. */
  checks?: { label: string; ok: boolean }[];
  autoFocus?: boolean;
  onSubmitEditing?: () => void;
  autoComplete?: 'current-password' | 'new-password' | 'name';
};

/**
 * WEB/입력칸 - 20 Bold 이름, 64 높이 둥근 칸(옅은 바탕, 1px 테두리), 비밀번호면 오른쪽 보라 눈 버튼.
 * 오류면 분홍 바탕·테두리와 분홍 14 글자(MY-10B).
 */
function DialogField({ label, value, onChangeText, secure = false, errorText, checks, autoFocus, onSubmitEditing, autoComplete }: DialogFieldProps) {
  const id = useId();
  const errorId = `${id}-error`;
  const checksId = `${id}-checks`;
  const [visible, setVisible] = useState(false);
  const [focused, setFocused] = useState(false);
  const invalid = Boolean(errorText);
  const describedBy = [invalid ? errorId : null, checks?.length ? checksId : null].filter(Boolean).join(' ') || undefined;
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <View style={[styles.inputBox, focused && styles.inputBoxFocused, invalid && styles.inputBoxError]}>
        <TextInput
          value={value}
          onChangeText={onChangeText}
          secureTextEntry={secure && !visible}
          autoCapitalize="none"
          autoCorrect={false}
          autoFocus={autoFocus}
          autoComplete={autoComplete}
          accessibilityLabel={label}
          aria-invalid={invalid}
          aria-describedby={describedBy}
          onSubmitEditing={onSubmitEditing}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          style={styles.input}
          // 칸 테두리가 포커스를 보여 주므로 전역 포커스 링(global.css)은 끈다.
          dataSet={FIELD_RING_DATASET}
        />
        {secure ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={visible ? `${label} 가리기` : `${label} 보기`}
            onPress={() => setVisible((current) => !current)}
            hitSlop={8}
            style={styles.eye}
          >
            <Icon name={visible ? 'eyeOff' : 'eye'} size={24} color={C.purple500} />
          </Pressable>
        ) : null}
      </View>
      {invalid ? (
        <Text nativeID={errorId} style={styles.fieldError} accessibilityLiveRegion="polite">{errorText}</Text>
      ) : null}
      {checks?.length ? (
        <View nativeID={checksId} style={styles.checks}>
          {checks.map((check) => (
            <View key={check.label} style={styles.check}>
              <Icon name="check" size={16} color={check.ok ? C.green700 : C.neutral400} strokeWidth={2.4} />
              <Text style={[styles.checkText, check.ok && styles.checkTextOk]}>{check.label}</Text>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

/** 취소(보조)와 실행(주요)을 한 줄에. 리포트 비밀번호 창은 취소를 160 폭으로 고정한다(MY-10F). */
function DialogButtons({
  confirmLabel,
  onConfirm,
  onCancel,
  disabled,
  loading,
  fixedCancel = false,
}: {
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
  disabled: boolean;
  loading: boolean;
  fixedCancel?: boolean;
}) {
  const compact = useCompact();
  return (
    <View style={[styles.buttons, compact && styles.buttonsStack]}>
      <MyButton
        label="취소"
        variant="secondary"
        size="md"
        onPress={onCancel}
        disabled={loading}
        style={[styles.button, fixedCancel && !compact && styles.buttonFixed]}
      />
      <MyButton label={confirmLabel} size="md" onPress={onConfirm} disabled={disabled} loading={loading} style={[styles.button, styles.buttonGrow]} />
    </View>
  );
}

function FormError({ message }: { message: string | null }) {
  if (!message) return null;
  return <Text style={styles.formError} accessibilityLiveRegion="polite">{message}</Text>;
}

/* -------------------------------------------------------------- MY-10D 이름 수정 */

/** 열 때마다 새로 그려서(부모가 key를 바꾼다) 입력이 지금 이름으로 돌아간다. */
export function NameDialog({
  visible,
  user,
  token,
  onClose,
  onSaved,
}: {
  visible: boolean;
  user: UserSummary;
  token: string;
  onClose: () => void;
  onSaved: (updated: UserSummary) => void;
}) {
  const [draft, setDraft] = useState(user.displayName);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const canSave = canSaveDisplayName(draft, user.displayName) && !saving;

  async function save() {
    if (!canSave) return;
    setSaving(true);
    setError(null);
    try {
      onSaved(await updateProfile(token, { displayName: draft.trim() }));
    } catch (err) {
      setError(messageForError(err, '이름을 저장하지 못했어요. 잠시 후 다시 시도해 주세요.'));
      setSaving(false);
    }
  }

  return (
    <Modal visible={visible} size="dialog" title="이름 수정" accessibilityLabel="이름 수정">
      <DialogField label="이름" value={draft} onChangeText={setDraft} autoFocus autoComplete="name" onSubmitEditing={() => { void save(); }} />
      <FormError message={error} />
      <DialogButtons confirmLabel="저장" onConfirm={() => { void save(); }} onCancel={onClose} disabled={!canSave} loading={saving} />
    </Modal>
  );
}

/* -------------------------------------------------------------- MY-10E 로그인 비밀번호 바꾸기 */

export function LoginPasswordDialog({
  visible,
  token,
  onClose,
  onChanged,
}: {
  visible: boolean;
  token: string;
  onClose: () => void;
  /** 서버가 새 토큰을 주면 함께 넘긴다. 옛 토큰은 이제 401이라 화면이 setSession으로 바꿔 끼운다. */
  onChanged: (renewed: AuthResponse | undefined) => void;
}) {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [saving, setSaving] = useState(false);
  const [currentError, setCurrentError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const check = checkLoginPassword({ current, next, confirm });
  const canSubmit = check.canSubmit && !saving;

  async function submit() {
    if (!canSubmit) return;
    setSaving(true);
    setCurrentError(null);
    setFormError(null);
    try {
      onChanged(await changePassword(token, { currentPassword: current, newPassword: next }));
    } catch (err) {
      const failure = loginPasswordFailure(err);
      if (failure.field === 'current') setCurrentError(failure.message);
      else setFormError(failure.message);
      setSaving(false);
    }
  }

  return (
    <Modal visible={visible} size="dialog" title="로그인 비밀번호 바꾸기" accessibilityLabel="로그인 비밀번호 바꾸기">
      <View style={styles.fields}>
        <DialogField
          label="현재 비밀번호"
          value={current}
          onChangeText={(value) => {
            setCurrent(value);
            setCurrentError(null);
          }}
          secure
          autoFocus
          autoComplete="current-password"
          errorText={currentError}
        />
        <DialogField
          label="새 비밀번호"
          value={next}
          onChangeText={setNext}
          secure
          autoComplete="new-password"
          checks={[{ label: '8자 이상', ok: check.lengthOk }]}
        />
        <DialogField
          label="새 비밀번호 확인"
          value={confirm}
          onChangeText={setConfirm}
          secure
          autoComplete="new-password"
          errorText={check.mismatch ? PASSWORD_MISMATCH_MESSAGE : null}
          checks={check.matchOk ? [{ label: '비밀번호가 같아요', ok: true }] : undefined}
          onSubmitEditing={() => { void submit(); }}
        />
      </View>
      <FormError message={formError} />
      <DialogButtons confirmLabel="바꾸기" onConfirm={() => { void submit(); }} onCancel={onClose} disabled={!canSubmit} loading={saving} />
    </Modal>
  );
}

/* -------------------------------------------------------------- MY-10F 리포트 비밀번호 바꾸기 */

/**
 * 로그인 비밀번호로 보호자인지 확인하고 넘긴다. 실제 확인과 지우기는 화면이 onConfirm에서 한다
 * (지금 리포트 비밀번호를 지우고 리포트 화면에서 새로 정하게 한다).
 */
export function ReportPinDialog({
  visible,
  onClose,
  onConfirm,
}: {
  visible: boolean;
  onClose: () => void;
  /** 실패하면 칸 아래에 보일 문구를 던진다(Error.message). */
  onConfirm: (password: string) => Promise<void>;
}) {
  const [password, setPassword] = useState('');
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const canSubmit = password.length > 0 && !working;

  async function submit() {
    if (!canSubmit) return;
    setWorking(true);
    setError(null);
    try {
      await onConfirm(password);
    } catch (err) {
      setError(messageForError(err, '확인하지 못했어요. 잠시 후 다시 시도해 주세요.'));
      setWorking(false);
    }
  }

  return (
    <Modal visible={visible} size="dialog" title="리포트 비밀번호 바꾸기" accessibilityLabel="리포트 비밀번호 바꾸기">
      <Text style={styles.body}>보호자인지 확인하기 위해 로그인 비밀번호를 먼저 넣어 주세요.</Text>
      <DialogField
        label="로그인 비밀번호"
        value={password}
        onChangeText={(value) => {
          setPassword(value);
          setError(null);
        }}
        secure
        autoFocus
        autoComplete="current-password"
        errorText={error}
        onSubmitEditing={() => { void submit(); }}
      />
      <DialogButtons
        confirmLabel="새 리포트 비밀번호 정하기"
        onConfirm={() => { void submit(); }}
        onCancel={onClose}
        disabled={!canSubmit}
        loading={working}
        fixedCancel
      />
    </Modal>
  );
}

const styles = StyleSheet.create({
  fields: { gap: 24 },
  field: { gap: 10 },
  fieldLabel: { ...MT.bodyMBold, color: C.neutral900 },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 64,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: C.neutral200,
    backgroundColor: C.neutral50,
    paddingLeft: 24,
    paddingRight: 20,
    gap: 12,
  },
  inputBoxFocused: { borderColor: C.purple500 },
  inputBoxError: { borderColor: C.pink400, backgroundColor: C.pink50 },
  input: { flex: 1, minWidth: 0, minHeight: 62, fontSize: 20, color: C.neutral900, outlineStyle: 'none' } as object,
  eye: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
  fieldError: { ...MT.caption, lineHeight: 21, color: C.pink600 },
  checks: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  check: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  checkText: { ...MT.caption, lineHeight: 21, color: C.neutral500 },
  checkTextOk: { color: C.green700 },
  formError: { ...MT.caption, lineHeight: 21, color: C.pink600, textAlign: 'center' },
  body: { ...MT.bodyS, color: C.neutral700, textAlign: 'center' },
  buttons: { flexDirection: 'row', gap: 12 },
  buttonsStack: { flexDirection: 'column-reverse' },
  button: { alignSelf: 'stretch', flexBasis: 0, flexGrow: 1 },
  buttonFixed: { flexGrow: 0, flexBasis: 160, width: 160 },
  buttonGrow: { flexGrow: 1 },
});
