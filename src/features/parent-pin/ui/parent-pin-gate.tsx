import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useNavigate } from 'react-router-dom';

import { useAuth } from '@/entities/auth';
import { qaSandboxParam } from '@/shared/qa';
import { KidPillButton, KidScope, LoadingState, TextField, kidColor, kidWebColor, useKidScale } from '@/shared/ui';

import { ParentPinApiError, clearParentPin, getParentPinStatus, setParentPin, verifyParentPin } from '../api/parent-pin-api';
import { isPinUnlocked, rememberPinUnlock, wrongPinMessage } from '../model/pin-unlock';
import { PinKeypadScreen } from './pin-keypad-screen';

type Step =
  | { kind: 'checking' }
  | { kind: 'open' }
  | { kind: 'failed' }
  | { kind: 'lock' }
  | { kind: 'create'; notice?: string }
  | { kind: 'confirm'; pin: string }
  | { kind: 'forgot' };

const CHIP = '보호자 전용';
const BACK = '← 돌아가기';
const PIN_MISMATCH = '처음 정한 숫자와 달라요. 다시 입력하거나 처음부터 다시 정해 주세요.';

function messageOf(reason: unknown, fallback: string): string {
  return reason instanceof Error && reason.message ? reason.message : fallback;
}

/**
 * 부모 리포트 앞의 비밀번호 화면(12-12 토니 요청). 보호자(PARENT) 계정만 묻는다.
 * - 비밀번호가 없으면 처음 리포트를 열 때 정한다(두 번 입력).
 * - 있으면 숫자 6자리를 맞혀야 연다. 맞히면 이 탭에서 10분 동안 다시 묻지 않는다.
 * - 잊었으면 계정 비밀번호로 지우고 새로 정한다.
 * 서버가 아직 이 API를 모르면(404) 예전처럼 바로 연다.
 */
export function ParentPinGate({ children }: { children: ReactNode }) {
  const { state } = useAuth();
  const navigate = useNavigate();
  const parent = state.status === 'authenticated' && state.user.role === 'PARENT' ? state : null;
  const userId = parent?.user.id ?? null;
  const token = parent?.token ?? null;
  // 서버 확인 결과는 어느 계정 것인지와 같이 둔다. 계정이 바뀌면 다시 확인한다.
  const [checked, setChecked] = useState<{ userId: string; attempt: number; step: Step } | null>(null);
  const [attempt, setAttempt] = useState(0);
  // 유저 플로우 QA(?qaPin=create|confirm)는 계정 PIN과 상관없이 설정 화면(RPT-01·02)을 보여 주고 서버에 저장하지 않는다.
  const [preview, setPreview] = useState<Step | null>(() => {
    const qaPin = qaSandboxParam('qaPin');
    return qaPin === 'create' ? { kind: 'create' } : qaPin === 'confirm' ? { kind: 'confirm', pin: '' } : null;
  });
  const unlocked = userId ? isPinUnlocked(userId) : true;
  const step: Step = preview ?? (!userId || unlocked && checked?.userId !== userId
    ? { kind: 'open' }
    : checked?.userId === userId && checked.attempt === attempt ? checked.step : { kind: 'checking' });

  useEffect(() => {
    if (preview || !token || !userId || isPinUnlocked(userId)) return undefined;
    const controller = new AbortController();
    const settle = (next: Step) => { if (!controller.signal.aborted) setChecked({ userId, attempt, step: next }); };
    getParentPinStatus(token, { signal: controller.signal })
      .then((status) => settle(status.set ? { kind: 'lock' } : { kind: 'create' }))
      .catch((reason) => settle(reason instanceof ParentPinApiError && reason.status === 404 ? { kind: 'open' } : { kind: 'failed' }));
    return () => controller.abort();
  }, [preview, token, userId, attempt]);

  const setStep = (next: Step) => {
    if (preview) setPreview(next);
    else if (userId) setChecked({ userId, attempt, step: next });
  };
  const unlock = () => {
    if (preview) { setPreview({ kind: 'open' }); return; }
    if (userId) rememberPinUnlock(userId);
    setStep({ kind: 'open' });
  };
  const back = { label: BACK, onPress: () => (window.history.length > 1 ? navigate(-1) : navigate('/parent')) };

  if (!parent || step.kind === 'open') return <>{children}</>;
  if (step.kind === 'checking') return <KidScope style={styles.center}><LoadingState /></KidScope>;
  if (step.kind === 'failed') {
    return (
      <KidScope style={styles.center}>
        <Text style={styles.message}>비밀번호 설정을 불러오지 못했어요. 연결을 확인해 주세요.</Text>
        <KidPillButton label="다시 시도하기" tone="purple" onPress={() => setAttempt((n) => n + 1)} />
      </KidScope>
    );
  }

  if (step.kind === 'lock') {
    return (
      <PinKeypadScreen
        key="lock"
        chip={CHIP}
        title="리포트 비밀번호를 입력해 주세요"
        subtitle="아이의 질문과 대화, 독후 활동은 보호자만 볼 수 있어요."
        submitLabel="리포트 열기"
        fieldName="리포트 비밀번호"
        back={back}
        onSubmit={async (pin) => {
          try {
            const result = await verifyParentPin(parent.token, pin);
            if (result.verified) { unlock(); return null; }
            return wrongPinMessage(result.remaining);
          } catch (reason) {
            return messageOf(reason, '비밀번호를 확인하지 못했어요. 연결을 확인하고 다시 시도해 주세요.');
          }
        }}
        footer={<ForgotLink onPress={() => setStep({ kind: 'forgot' })} />}
      />
    );
  }

  if (step.kind === 'create') {
    return (
      <PinKeypadScreen
        key={`create-${step.notice ?? ''}`}
        chip={CHIP}
        title="리포트 비밀번호를 정해 주세요"
        subtitle="아이가 리포트를 혼자 열지 않도록 숫자 6자리를 정해요. 리포트를 열 때마다 이 숫자를 물어요."
        submitLabel="다음"
        fieldName="리포트 비밀번호"
        initialError={step.notice}
        back={back}
        onSubmit={async (pin) => { setStep({ kind: 'confirm', pin }); return null; }}
        footer={<TrialCodeNote />}
      />
    );
  }

  if (step.kind === 'confirm') {
    return (
      <PinKeypadScreen
        key="confirm"
        chip={CHIP}
        title="한 번 더 입력해 주세요"
        subtitle="방금 정한 숫자 6자리를 다시 눌러 주세요."
        submitLabel="비밀번호 정하기"
        fieldName="리포트 비밀번호"
        back={{ label: '← 다시 정하기', onPress: () => setStep({ kind: 'create' }) }}
        onSubmit={async (pin) => {
          // 다르면 이 단계에 남아 점을 채운 채 알려 준다. 처음부터 정하려면 '다시 정하기'를 누른다.
          if (preview) { unlock(); return null; }
          if (pin !== step.pin) return PIN_MISMATCH;
          try {
            await setParentPin(parent.token, pin, null);
            unlock();
            return null;
          } catch (reason) {
            return messageOf(reason, '비밀번호를 저장하지 못했어요. 연결을 확인하고 다시 시도해 주세요.');
          }
        }}
      />
    );
  }

  return <ForgotPin token={parent.token} onCancel={() => setStep({ kind: 'lock' })} onCleared={() => setStep({ kind: 'create', notice: '새 비밀번호를 정해 주세요.' })} />;
}

/** 무료체험 보호자 코드는 가입 뒤로 이어지지 않는다. 처음 정할 때 그걸 알려 준다(QA 12-23). */
export const TRIAL_CODE_NOTE = '무료체험 때 정한 보호자 코드는 이어지지 않아요. 같은 숫자로 다시 정해도 괜찮아요.';
function TrialCodeNote() {
  const { k } = useKidScale();
  return (
    <Text style={[styles.note, { marginTop: k(8), fontSize: Math.max(13, k(18)), lineHeight: Math.max(18, k(26)) }]}>{TRIAL_CODE_NOTE}</Text>
  );
}

function ForgotLink({ onPress }: { onPress: () => void }) {
  const { k } = useKidScale();
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={{ marginTop: k(8), minHeight: 32, justifyContent: 'center' }}>
      <Text style={[styles.link, { fontSize: Math.max(13, k(18)) }]}>비밀번호를 잊었어요</Text>
    </Pressable>
  );
}

/** 잊었을 때: 계정 비밀번호로 확인하고 지운다. 소셜 계정은 비밀번호 칸을 비워 두고 보내면 된다(다시 로그인한 뒤 10분 안). */
function ForgotPin({ token, onCancel, onCleared }: { token: string; onCancel: () => void; onCleared: () => void }) {
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await clearParentPin(token, password || null);
      onCleared();
    } catch (reason) {
      setError(messageOf(reason, '비밀번호를 지우지 못했어요. 연결을 확인하고 다시 시도해 주세요.'));
    } finally {
      setBusy(false);
    }
  };
  return (
    <KidScope style={styles.center}>
      <View style={styles.card}>
        <Text accessibilityRole="header" style={styles.cardTitle}>리포트 비밀번호 다시 정하기</Text>
        <Text style={styles.message}>로그인할 때 쓰는 계정 비밀번호를 넣으면 리포트 비밀번호를 지우고 새로 정할 수 있어요.</Text>
        <TextField
          label="계정 비밀번호"
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          autoComplete="current-password"
          description="카카오·구글로만 가입했다면 비워 두세요. 다시 로그인하고 10분 안에 바로 지울 수 있어요."
          errorText={error ?? undefined}
          onSubmitEditing={() => { void submit(); }}
        />
        <View style={styles.actions}>
          <KidPillButton label="← 돌아가기" tone="white" size="xs" onPress={onCancel} />
          <KidPillButton label="지우고 새로 정하기" tone="purple" disabled={busy} onPress={() => { void submit(); }} />
        </View>
      </View>
    </KidScope>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 20, padding: 24, backgroundColor: kidColor.purple100 },
  message: { textAlign: 'center', color: kidColor.neutral700, fontSize: 16, lineHeight: 24 },
  link: { fontWeight: '700', color: kidWebColor.purple600, textDecorationLine: 'underline' },
  note: { maxWidth: 420, fontWeight: '600', textAlign: 'center', color: kidColor.neutral700 },
  card: { width: '100%', maxWidth: 480, gap: 16, padding: 28, borderRadius: 32, backgroundColor: kidColor.white },
  cardTitle: { fontSize: 22, lineHeight: 30, fontWeight: '700', textAlign: 'center', color: kidColor.neutral900 },
  actions: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
});
