import { messageForError } from '@/shared/api';

const LOGIN_FALLBACK = '로그인하지 못했어요. 잠시 후 다시 시도해 주세요.';

/**
 * 아이디·비밀번호 로그인 화면 전용 오류 문구.
 *
 * 로그인 요청은 토큰 없이 보내므로 여기서 받는 401은 "세션 만료"가 아니라 아이디·비밀번호 불일치다.
 * BE는 {failure:{code:'INVALID_CREDENTIALS'}}로 보내지만, 프록시 등에서 code가 빠진 401이 오면
 * 공용 상태 fallback("로그인이 필요해요.")이 떠 버린다. 그래서 이 화면에서만 401을 불일치 문구로 묶는다.
 * 다른 화면의 401 문구와 잠금(429)·서버(5xx)·네트워크 오류 문구는 공용 messageForError를 그대로 따른다.
 */
export function loginErrorMessage(error: unknown): string {
  const status = typeof error === 'object' && error !== null ? (error as { status?: unknown }).status : undefined;
  if (status === 401) return messageForError({ code: 'INVALID_CREDENTIALS', status: 401 });
  return messageForError(error, LOGIN_FALLBACK);
}
