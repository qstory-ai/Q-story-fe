import { useCallback, useEffect, useState } from 'react';

import {
  confirmEmailVerificationCode,
  fetchEmailVerificationStatus,
  sendEmailVerificationCode,
} from '@/entities/auth';
import { messageForError } from '@/shared/api';

/** 서버와 같은 규칙으로 맞춘다 - 앞뒤 공백을 지우고 소문자로. */
export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

/** 6자리 숫자만 남긴다(붙여 넣은 공백·하이픈 제거). */
export function normalizeCode(code: string): string {
  return code.replace(/\D/g, '').slice(0, 6);
}

/** 인증을 마친 주소와 지금 입력한 주소가 같아야 인증된 것으로 본다. 주소를 고치면 다시 받아야 한다. */
export function isVerifiedFor(verifiedEmail: string | null, token: string | null, email: string): boolean {
  return Boolean(token) && verifiedEmail !== null && verifiedEmail === normalizeEmail(email);
}

/** 다시 받기까지 남은 초. 지나면 0. */
export function secondsLeft(until: number | null, now: number): number {
  if (until === null) return 0;
  return Math.max(0, Math.ceil((until - now) / 1000));
}

/**
 * 가입 요청이 이메일 문제로 막혔는지. 인증 토큰이 없거나 만료됐을 때, 그 사이 같은 이메일로 다른 계정이 생겼을 때다.
 * 그러면 1단계로 돌아가 이메일을 고치거나 코드를 다시 받게 한다.
 */
export function isEmailVerificationFailure(error: unknown): boolean {
  const code = (error as { code?: unknown } | null)?.code;
  return (
    code === 'EMAIL_VERIFICATION_REQUIRED' ||
    code === 'EMAIL_VERIFICATION_EXPIRED' ||
    code === 'EMAIL_ALREADY_REGISTERED'
  );
}

function errorCodeOf(failure: unknown): string | null {
  const code = (failure as { code?: unknown } | null)?.code;
  return typeof code === 'string' ? code : null;
}

export type EmailVerification = {
  /** null이면 아직 서버에 묻는 중. 꺼져 있으면 인증 칸을 보이지 않고 가입을 막지 않는다. */
  enabled: boolean | null;
  /** 가입 1단계를 넘어갈 수 있는지(꺼져 있으면 항상 true). */
  verified: boolean;
  /** 지금 입력한 주소로 코드를 보냈는지 - 코드 칸을 보인다. */
  codeSent: boolean;
  code: string;
  setCode: (value: string) => void;
  sending: boolean;
  confirming: boolean;
  error: string | null;
  /** 마지막 실패의 서버 코드(EMAIL_ALREADY_REGISTERED 등). 화면이 코드별로 다른 안내를 붙일 때 쓴다. */
  errorCode: string | null;
  resendIn: number;
  token: string | null;
  send: () => Promise<void>;
  confirm: () => Promise<void>;
  /** 가입할 때 토큰이 만료됐다고 하면 처음부터 다시 받게 한다. */
  invalidate: (message: string) => void;
  /** 화면이 다시 그려져도 이어 가도록 밖에 적어 둘 값(options.initial로 돌려준다). */
  snapshot: EmailVerificationSnapshot;
};

export type EmailVerificationSnapshot = {
  sentTo: string | null;
  verifiedEmail: string | null;
  token: string | null;
  resendUntil: number | null;
};

export type EmailVerificationOptions = {
  /** 코드 메일 용도. 사전신청은 'winter-prereg'로 보내 서버가 메일 문구와 가입 여부 검사를 바꾼다. 없으면 가입용. */
  purpose?: 'winter-prereg';
  /**
   * 인증을 쓰는지 화면이 이미 안다면 넘긴다(사전신청은 status.guestVerificationAvailable).
   * 넘기면 GET /v1/auth/email-verification을 묻지 않는다.
   */
  enabled?: boolean;
  /** 처음 그릴 때 이어 받을 인증 상태. 사전신청 폼이 상세에 갔다 와도 인증을 다시 받지 않게 한다. */
  initial?: EmailVerificationSnapshot;
};

export function useEmailVerification(email: string, options: EmailVerificationOptions = {}): EmailVerification {
  const { purpose, enabled: enabledOverride, initial } = options;
  const [fetchedEnabled, setEnabled] = useState<boolean | null>(null);
  const enabled = enabledOverride ?? fetchedEnabled;
  const [sentTo, setSentTo] = useState<string | null>(initial?.sentTo ?? null);
  const [code, setCodeRaw] = useState('');
  const [token, setToken] = useState<string | null>(initial?.token ?? null);
  const [verifiedEmail, setVerifiedEmail] = useState<string | null>(initial?.verifiedEmail ?? null);
  const [sending, setSending] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [resendUntil, setResendUntil] = useState<number | null>(initial?.resendUntil ?? null);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (enabledOverride !== undefined) return undefined;
    let alive = true;
    // 묻지 못하면 꺼진 것으로 둔다 - 서버가 인증을 요구하면 가입할 때 알려 준다.
    fetchEmailVerificationStatus()
      .then((status) => alive && setEnabled(Boolean(status.enabled)))
      .catch(() => alive && setEnabled(false));
    return () => {
      alive = false;
    };
  }, [enabledOverride]);

  const resendIn = secondsLeft(resendUntil, now);
  useEffect(() => {
    if (resendIn <= 0) return undefined;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [resendIn]);

  const current = normalizeEmail(email);
  const codeSent = sentTo !== null && sentTo === current;
  const verified = enabled === false || isVerifiedFor(verifiedEmail, token, email);

  const setCode = useCallback((value: string) => setCodeRaw(normalizeCode(value)), []);

  const send = useCallback(async () => {
    setError(null);
    setErrorCode(null);
    setSending(true);
    try {
      const sent = await sendEmailVerificationCode(purpose ? { email: current, purpose } : { email: current });
      setSentTo(current);
      setCodeRaw('');
      setToken(null);
      setVerifiedEmail(null);
      setResendUntil(Date.now() + sent.resendAfterSeconds * 1000);
      setNow(Date.now());
    } catch (failure) {
      setErrorCode(errorCodeOf(failure));
      setError(messageForError(failure, '인증 코드를 보내지 못했어요. 잠시 후 다시 시도해 주세요.'));
    } finally {
      setSending(false);
    }
  }, [current, purpose]);

  const confirm = useCallback(async () => {
    setError(null);
    setErrorCode(null);
    setConfirming(true);
    try {
      const result = await confirmEmailVerificationCode({ email: current, code });
      setToken(result.verificationToken);
      setVerifiedEmail(current);
    } catch (failure) {
      setErrorCode(errorCodeOf(failure));
      setError(messageForError(failure, '인증 코드를 확인하지 못했어요. 다시 시도해 주세요.'));
    } finally {
      setConfirming(false);
    }
  }, [current, code]);

  const invalidate = useCallback((message: string) => {
    setToken(null);
    setVerifiedEmail(null);
    setSentTo(null);
    setCodeRaw('');
    setErrorCode(null);
    setError(message);
  }, []);

  return {
    enabled,
    verified,
    codeSent,
    code,
    setCode,
    sending,
    confirming,
    error,
    errorCode,
    resendIn,
    token: verified && enabled ? token : null,
    send,
    confirm,
    invalidate,
    snapshot: { sentTo, verifiedEmail, token, resendUntil },
  };
}

/**
 * 유저 플로우 QA의 가입 예시 상태(QA iframe의 ?qaSample=)에서 쓰는 인증 상태. 서버에 메일을 보내거나 코드를 묻지 않는다.
 * code는 코드를 보낸 직후(PSU-02), 나머지는 인증을 마친 뒤(PSU-03)다.
 */
export function previewEmailVerification(live: EmailVerification, sample: 'code' | 'verified' | 'agreed'): EmailVerification {
  const verified = sample !== 'code';
  return {
    ...live,
    enabled: true,
    verified,
    codeSent: true,
    sending: false,
    confirming: false,
    error: null,
    errorCode: null,
    resendIn: 0,
    token: verified ? 'qa-preview' : null,
    send: async () => {},
    confirm: async () => {},
  };
}
