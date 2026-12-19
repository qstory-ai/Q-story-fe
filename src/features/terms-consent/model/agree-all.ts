import type { TermsConsentRole, TermsConsentState } from '../ui/TermsConsent';

/**
 * 가입 화면 아래 보라 버튼(12-19).
 * 아무 항목도 체크하지 않았으면 "전체 동의하고 가입하기"로 보이고, 누르면 모든 약관 항목에 동의한 채로 가입한다.
 * 하나라도 직접 체크하면 그때부터는 "가입하기"이고 고른 항목 그대로 가입한다.
 */
export const AGREE_ALL_SUBMIT_LABEL = '전체 동의하고 가입하기';
export const SUBMIT_LABEL = '가입하기';
/** 전체 동의 버튼 아래 한 줄. 선택 항목인 소식 받기까지 들어간다는 걸 누르기 전에 보여 준다. */
export const AGREE_ALL_SUBMIT_NOTE = '선택 항목인 새 동화·이벤트 소식 받기(광고성 정보)까지 함께 동의돼요.';
/** 보호자·교사 가입처럼 화면 녹화 허용도 묻는 경우. "전체 동의하기" 줄과 같은 범위다. */
export const AGREE_ALL_SUBMIT_NOTE_WITH_RECORDING =
  '선택 항목인 새 동화·이벤트 소식 받기(광고성 정보)와 화면 녹화 허용까지 함께 동의돼요.';

/** 약관 항목과 화면 녹화 허용을 하나도 체크하지 않은 상태인지. */
export function consentUntouched(terms: TermsConsentState, recordingChecked = false): boolean {
  return !terms.service && !terms.privacy && !terms.marketing && !terms.guardian && !terms.overseas && !recordingChecked;
}

/** "전체 동의하기" 줄과 같은 범위로 모두 켠 값. 법정대리인 확인은 보호자 가입에만 있다. */
export function agreeAllTerms(role: TermsConsentRole): TermsConsentState {
  return { service: true, privacy: true, marketing: true, overseas: true, guardian: role === 'PARENT' };
}
