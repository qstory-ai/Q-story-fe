import { useCallback, useState } from 'react';

import { normalizeEmail, type EmailVerification } from '@/features/onboarding';

import { QA_SAMPLE_CODE, QA_SAMPLE_EXPIRED_CODE, QA_SAMPLE_TOKEN, QA_SAMPLE_WRONG_CODE } from '../model/qa-sample';

/**
 * QA 예시 모드의 이메일 인증(model/qa-sample.ts). 서버에 메일을 보내거나 코드를 묻지 않고 화면 안에서만 넘어간다.
 * - 인증번호 받기: 보낸 상태로 바꾸고 인증번호 칸에 123456을 넣어 둔다.
 * - 인증하기: 000000이면 인증번호 오류(EMAIL_VERIFICATION_CODE_MISMATCH), 999999면 만료(EMAIL_VERIFICATION_EXPIRED), 그 밖의 6자리는 인증 완료.
 * on이 false면 live를 그대로 돌려준다. 훅 순서를 지키려고 늘 부른다.
 */
export function useQaVerification(live: EmailVerification, email: string, on: boolean): EmailVerification {
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [verifiedEmail, setVerifiedEmail] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const current = normalizeEmail(email);
  const { code, setCode } = live;

  const send = useCallback(async () => {
    setSentTo(current);
    setVerifiedEmail(null);
    setErrorCode(null);
    setError(null);
    setCode(QA_SAMPLE_CODE);
  }, [current, setCode]);

  const confirm = useCallback(async () => {
    if (code === QA_SAMPLE_WRONG_CODE) {
      setErrorCode('EMAIL_VERIFICATION_CODE_MISMATCH');
      setError('인증번호가 맞지 않아요.');
      return;
    }
    if (code === QA_SAMPLE_EXPIRED_CODE) {
      setErrorCode('EMAIL_VERIFICATION_EXPIRED');
      setError('인증 시간이 지났어요. 인증번호를 다시 받아 주세요.');
      return;
    }
    setErrorCode(null);
    setError(null);
    setVerifiedEmail(current);
  }, [code, current]);

  const invalidate = useCallback((message: string) => {
    setSentTo(null);
    setVerifiedEmail(null);
    setErrorCode(null);
    setError(message);
  }, []);

  if (!on) return live;
  const verified = verifiedEmail !== null && verifiedEmail === current;
  return {
    ...live,
    enabled: true,
    verified,
    codeSent: sentTo !== null && sentTo === current,
    sending: false,
    confirming: false,
    error,
    errorCode,
    resendIn: 0,
    token: verified ? QA_SAMPLE_TOKEN : null,
    send,
    confirm,
    invalidate,
    snapshot: { sentTo, verifiedEmail, token: verified ? QA_SAMPLE_TOKEN : null, resendUntil: null },
  };
}
