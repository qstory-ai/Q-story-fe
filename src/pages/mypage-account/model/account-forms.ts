import { isPasswordLongEnough } from '@/entities/auth';
import { messageForError, type ApiErrorLike } from '@/shared/api';

/**
 * 내 정보·계정(MY-10) 작은 창들의 입력 판단. 화면 없이 테스트할 수 있게 따로 둔다.
 * 비밀번호 규칙은 서버(AuthValidator.validatePassword)와 같은 8자 이상이다.
 */

export type LoginPasswordInput = { current: string; next: string; confirm: string };

export type LoginPasswordCheck = {
  /** 새 비밀번호가 8자 이상이다. 칸 아래 "8자 이상"을 초록으로 바꾼다. */
  lengthOk: boolean;
  /** 확인 칸까지 적었고 두 칸이 같다. "비밀번호가 같아요"를 보인다. */
  matchOk: boolean;
  /** 확인 칸을 적었는데 두 칸이 다르다. "비밀번호가 서로 달라요."를 보인다. */
  mismatch: boolean;
  /** 바꾸기 버튼을 켠다. */
  canSubmit: boolean;
};

export const PASSWORD_MISMATCH_MESSAGE = '비밀번호가 서로 달라요.';
export const WRONG_CURRENT_PASSWORD_MESSAGE = '현재 비밀번호가 맞지 않아요.';

export function checkLoginPassword({ current, next, confirm }: LoginPasswordInput): LoginPasswordCheck {
  const lengthOk = isPasswordLongEnough(next);
  const typedConfirm = confirm.length > 0;
  const same = confirm === next;
  return {
    lengthOk,
    matchOk: typedConfirm && same && next.length > 0,
    mismatch: typedConfirm && !same,
    canSubmit: current.length > 0 && lengthOk && same,
  };
}

/**
 * 비밀번호 변경 실패를 어느 칸에 보일지 고른다. 현재 비밀번호가 틀리면 서버가 401 INVALID_CREDENTIALS를 준다.
 * 그때는 현재 비밀번호 칸 아래에 시안(MY-10B) 문구를 보이고, 나머지는 창 아래 공통 오류로 보인다.
 */
export function loginPasswordFailure(error: unknown): { field: 'current' | 'form'; message: string } {
  const apiError = (error && typeof error === 'object' ? error : {}) as ApiErrorLike;
  if (apiError.code === 'INVALID_CREDENTIALS' || apiError.status === 401) {
    return { field: 'current', message: WRONG_CURRENT_PASSWORD_MESSAGE };
  }
  return { field: 'form', message: messageForError(error, '비밀번호를 바꾸지 못했어요. 잠시 후 다시 시도해 주세요.') };
}

/** 이름 저장 버튼 - 비었거나 지금 이름과 같으면 끈다(공백만 바꾼 것도 같은 이름으로 본다). */
export function canSaveDisplayName(draft: string, current: string): boolean {
  const trimmed = draft.trim();
  return trimmed.length > 0 && trimmed !== current.trim();
}

/**
 * 리포트 비밀번호 줄의 상태. 보호자만 리포트 비밀번호가 있다.
 * - unsupported: 서버가 아직 이 API를 모른다(404). 줄을 숨긴다.
 * - unset: 아직 정하지 않았다. 바꾸기를 누르면 확인 없이 리포트로 가서 새로 정한다.
 * - set: 정해 두었다. 로그인 비밀번호로 확인한 뒤 지우고 리포트에서 새로 정한다.
 */
export type ReportPinRow = 'hidden' | 'loading' | 'unsupported' | 'unset' | 'set' | 'failed';

export function reportPinRowVisible(row: ReportPinRow): boolean {
  return row !== 'hidden' && row !== 'unsupported';
}

/** 리포트 비밀번호 줄의 값 칸 문구. 시안은 정해 둔 상태("숫자 6자리")만 그렸다. */
export function reportPinValueLabel(row: ReportPinRow): string {
  if (row === 'set') return '숫자 6자리';
  if (row === 'unset') return '아직 정하지 않았어요';
  if (row === 'failed') return '상태를 불러오지 못했어요';
  return '불러오는 중이에요';
}
