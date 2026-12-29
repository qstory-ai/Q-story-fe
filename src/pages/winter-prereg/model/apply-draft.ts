/**
 * 사전신청 폼에 적던 값을 이 탭이 열려 있는 동안 남겨 둔다(2026-12-29 검수).
 *
 * - 신청 단계(?step=apply)에서 "프로그램 다시 보기"나 브라우저 뒤로 가기로 상세에 갔다 오면 폼이 새로 그려진다.
 *   그때 이메일·인증 상태·고른 상품·동의 칸이 비지 않게 sessionStorage에 적어 두고 다시 꺼낸다.
 * - sessionStorage라 탭을 닫으면 사라진다. 다른 탭이나 다른 기기와는 섞이지 않는다.
 * - 인증 토큰도 같이 둔다. 서버가 유효 시간을 따로 보므로 오래된 토큰이면 신청할 때 만료 카드가 뜬다.
 * - 신청을 마치면 지운다.
 */
export type WinterApplyDraft = {
  email: string;
  product: 'BASIC' | 'PREMIUM' | null;
  privacy: boolean;
  mail: boolean;
  /** 인증번호를 보낸 주소. 지금 이메일과 같을 때만 코드 칸이 다시 열린다. */
  sentTo: string | null;
  /** 인증을 마친 주소와 토큰. 둘 다 있어야 인증 완료로 본다. */
  verifiedEmail: string | null;
  token: string | null;
  /** 다시 보내기를 막는 시각(ms). */
  resendUntil: number | null;
};

export const GUEST_DRAFT_KEY = 'qstory.winter-prereg.guest-draft.v1';
export const MEMBER_DRAFT_KEY = 'qstory.winter-prereg.member-draft.v1';

export const EMPTY_DRAFT: WinterApplyDraft = {
  email: '',
  product: null,
  privacy: false,
  mail: false,
  sentTo: null,
  verifiedEmail: null,
  token: null,
  resendUntil: null,
};

function str(value: unknown): string | null {
  return typeof value === 'string' && value ? value : null;
}

/** 저장된 글을 읽는다. 모양이 틀린 칸은 빈 값으로 둔다. */
export function parseDraft(raw: string | null | undefined): WinterApplyDraft {
  if (!raw) return EMPTY_DRAFT;
  let parsed: Record<string, unknown>;
  try {
    const value: unknown = JSON.parse(raw);
    if (!value || typeof value !== 'object') return EMPTY_DRAFT;
    parsed = value as Record<string, unknown>;
  } catch {
    return EMPTY_DRAFT;
  }
  const product = parsed.product === 'BASIC' || parsed.product === 'PREMIUM' ? parsed.product : null;
  const resendUntil = typeof parsed.resendUntil === 'number' && Number.isFinite(parsed.resendUntil) ? parsed.resendUntil : null;
  return {
    email: typeof parsed.email === 'string' ? parsed.email.slice(0, 200) : '',
    product,
    privacy: parsed.privacy === true,
    mail: parsed.mail === true,
    sentTo: str(parsed.sentTo),
    verifiedEmail: str(parsed.verifiedEmail),
    token: str(parsed.token),
    resendUntil,
  };
}

export function readDraft(key: string): WinterApplyDraft {
  try {
    return parseDraft(globalThis.sessionStorage?.getItem(key));
  } catch {
    return EMPTY_DRAFT;
  }
}

export function writeDraft(key: string, draft: WinterApplyDraft) {
  try {
    globalThis.sessionStorage?.setItem(key, JSON.stringify(draft));
  } catch {
    // 저장소가 없으면 화면이 떠 있는 동안만 남는다.
  }
}

export function clearDraft(key: string) {
  try {
    globalThis.sessionStorage?.removeItem(key);
  } catch {
    // 지울 저장소가 없으면 그대로 둔다.
  }
}
