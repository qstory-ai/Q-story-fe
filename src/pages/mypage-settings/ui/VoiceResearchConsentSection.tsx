import { useEffect, useState } from 'react';
import { StyleSheet, Text } from 'react-native';

import { ErrorState, LoadingState, Modal, StatusBanner, webColors as C } from '@/shared/ui';
import { messageForError } from '@/shared/api';
import { VOICE_RESEARCH_CONSENT_TERMS, VOICE_RESEARCH_CONSENT_VERSION, getVoiceResearchAccountConsent, grantVoiceResearchAccountConsent, withdrawStoredVoiceResearchConsents, withdrawVoiceResearchAccountConsent, type VoiceResearchAccountConsent } from '@/entities/analytics';
import { formatLongDate } from '@/shared/lib';
import { MT, MyButton, MyCard, MyCardHeading, MyChip, myText } from '@/widgets/mypage-layout';

type LoadState =
  | { status: 'loading' }
  | { status: 'ready'; consent: VoiceResearchAccountConsent }
  | { status: 'error'; message: string };

type Notice = { variant: 'success' | 'warning'; label: string };

/** 상태 칩 아래 설명. 한 번도 동의하지 않았으면 칩("동의 안 함")만으로 충분해 설명을 뺀다(12-27 시안). */
function statusDetail(consent: VoiceResearchAccountConsent): string | null {
  if (consent.enabled) {
    return consent.consentedAt ? `${formatLongDate(consent.consentedAt)}에 동의했어요.` : '동의한 상태예요.';
  }
  // 예전 약관 버전에 동의한 계정은 서버가 enabled=false로 내려 준다 - 새 약관으로 다시 물어본다.
  if (!consent.withdrawnAt && consent.consentVersion && consent.consentVersion !== VOICE_RESEARCH_CONSENT_VERSION) {
    return '약관이 바뀌어 다시 동의가 필요해요. 동의하기 전까지는 녹음을 저장하지 않아요.';
  }
  return consent.withdrawnAt ? `${formatLongDate(consent.withdrawnAt)}에 동의를 철회했어요.` : null;
}

/**
 * 마이페이지 "설정"의 음성 연구 저장 동의 카드(보호자 전용). 현재 상태와 동의/철회
 * 시각을 보여 주고, 철회(저장된 녹음 삭제)와 다시 동의(이야기 화면 체크박스와 같은 문구·버전)를 한다.
 * 철회는 되돌릴 수 없는 삭제라 확인 팝업을 거친다.
 */
export function VoiceResearchConsentSection({ token, userId }: { token: string; userId: string }) {
  const [load, setLoad] = useState<LoadState>({ status: 'loading' });
  const [reloadKey, setReloadKey] = useState(0);
  const [confirmingWithdraw, setConfirmingWithdraw] = useState(false);
  const [saving, setSaving] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);

  useEffect(() => {
    let cancelled = false;
    getVoiceResearchAccountConsent(token)
      .then((consent) => {
        if (cancelled) return;
        setLoad({ status: 'ready', consent });
        // 철회한 계정인데 이 기기에 지우지 못한 세션 동의가 남아 있으면(지난 철회 때 네트워크 오류 등)
        // 조용히 다시 정리한다.
        if (!consent.enabled) void withdrawStoredVoiceResearchConsents(userId);
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setLoad({ status: 'error', message: messageForError(error, '음성 연구 동의 상태를 불러오지 못했어요.') });
      });
    return () => {
      cancelled = true;
    };
  }, [token, userId, reloadKey]);

  async function withdraw() {
    setSaving(true);
    setActionError(null);
    try {
      const consent = await withdrawVoiceResearchAccountConsent(token);
      // 계정에 연결되지 않은 녹음(로그인 전에 올렸거나 예전에 올린 것)은 이 기기의 삭제 토큰으로 지운다.
      const remaining = await withdrawStoredVoiceResearchConsents(userId);
      setLoad({ status: 'ready', consent });
      setConfirmingWithdraw(false);
      setNotice(
        remaining > 0
          ? {
              variant: 'warning',
              label: '동의를 철회했어요. 이 기기에 남은 녹음 일부를 아직 지우지 못해, 다음에 이 화면을 열 때 다시 지울게요.',
            }
          : { variant: 'success', label: '동의를 철회하고 저장된 녹음을 삭제했어요.' },
      );
    } catch (error: unknown) {
      setActionError(messageForError(error, '동의를 철회하지 못했어요. 잠시 후 다시 시도해 주세요.'));
    } finally {
      setSaving(false);
    }
  }

  async function grant() {
    setSaving(true);
    setNotice(null);
    try {
      const consent = await grantVoiceResearchAccountConsent(token, 'MYPAGE');
      setLoad({ status: 'ready', consent });
      setNotice({ variant: 'success', label: '동의했어요. 다음 이야기부터 질문 원음을 저장해요.' });
    } catch (error: unknown) {
      setNotice({ variant: 'warning', label: messageForError(error, '동의를 저장하지 못했어요. 잠시 후 다시 시도해 주세요.') });
    } finally {
      setSaving(false);
    }
  }

  return (
    <MyCard>
      <MyCardHeading title="음성 연구 저장 동의" />
      <Text style={myText.body}>{VOICE_RESEARCH_CONSENT_TERMS}</Text>

      {load.status === 'loading' ? (
        <LoadingState compact label="동의 상태를 불러오는 중이에요…" />
      ) : load.status === 'error' ? (
        <ErrorState message={load.message} onRetry={() => setReloadKey((n) => n + 1)} />
      ) : (
        <>
          <MyChip label={load.consent.enabled ? '동의함 · 저장 중' : '동의 안 함 · 저장 안 함'} tone={load.consent.enabled ? 'solid' : 'neutral'} />
          {statusDetail(load.consent) ? <Text style={styles.detail}>{statusDetail(load.consent)}</Text> : null}
          {load.consent.enabled ? (
            <>
              <Text style={styles.detail}>
                철회하면 지금까지 저장된 아이의 질문 녹음을 바로 삭제하고, 이후로는 저장하지 않아요.
              </Text>
              <MyButton
                variant="outline"
                label="동의 철회하기"
                onPress={() => {
                  setActionError(null);
                  setNotice(null);
                  setConfirmingWithdraw(true);
                }}
                disabled={saving}
              />
            </>
          ) : (
            <MyButton
              label={saving ? '저장 중…' : '위 내용에 동의하기'}
              onPress={() => { void grant(); }}
              disabled={saving}
              loading={saving}
            />
          )}
        </>
      )}

      {notice ? <StatusBanner variant={notice.variant} label={notice.label} /> : null}

      <Modal
        visible={confirmingWithdraw}
        accessibilityLabel="음성 연구 저장 동의 철회 확인"
        title="음성 연구 저장 동의를 철회할까요?"
        positiveAction={{
          label: saving ? '삭제 중…' : '철회하고 녹음 삭제',
          onPress: withdraw,
          disabled: saving,
          loading: saving,
        }}
        negativeAction={{ label: '취소', onPress: () => setConfirmingWithdraw(false), disabled: saving }}
      >
        <Text style={styles.modalBody}>
          이 계정과 이 기기에서 저장된 아이의 질문 녹음을 모두 삭제하고, 앞으로는 저장하지 않아요. 삭제한
          녹음은 되돌릴 수 없어요. 질문 문장으로 이야기를 즐기는 데는 영향이 없어요.
        </Text>
        {actionError ? <Text style={styles.errorText}>{actionError}</Text> : null}
      </Modal>
    </MyCard>
  );
}

const styles = StyleSheet.create({
  detail: { ...MT.caption, fontSize: 14, lineHeight: 21, color: C.neutral500 },
  modalBody: { ...MT.bodyS, color: C.neutral700, textAlign: 'center' },
  errorText: { ...MT.caption, color: C.error, textAlign: 'center' },
});
