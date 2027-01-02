/**
 * 관리자 QA 화면에서 사전신청 화면을 미리 보는 예시 모드(2027-01-02 지명 요청).
 *
 * - QA iframe(isQaAccountSandbox) 안에서만 켜진다. 실제 사용자 주소에 같은 값을 붙여도 아무 일도 없다.
 * - 폼은 이메일·이용권·동의가 채워진 채로 열린다. ?qaSample=empty면 빈 폼으로 연다.
 * - 인증번호 받기와 인증하기는 서버를 부르지 않고 화면 안에서만 넘어간다. 메일도 가지 않는다.
 *   인증번호 칸에는 123456이 미리 들어간다. 000000을 넣으면 인증번호 오류 카드, 999999면 인증 시간 만료 카드를 볼 수 있다.
 * - 신청하기도 서버에 저장하지 않고 예시 신청으로 완료 화면을 보인다. 메일 설정과 취소도 화면 안에서만 바뀐다.
 * - 신청 내역 찾기는 인증을 마치면 예시 신청 내역을 보인다. ?qaSample=none이면 "신청이 없어요" 안내를 보인다.
 */
import type { WinterPreregApplication } from '@/entities/winter-prereg';

import type { WinterApplyDraft } from './apply-draft';

export type WinterQaSample = {
  /** 칸을 비워 둔 채로 연다(?qaSample=empty). */
  empty: boolean;
  /** 신청 내역 찾기에서 신청이 없는 경우를 본다(?qaSample=none). */
  none: boolean;
};

/** QA iframe 밖이면 null. param은 qaSandboxParam('qaSample')이 돌려준 값이다. */
export function winterQaSample(sandbox: boolean, param: string | null): WinterQaSample | null {
  if (!sandbox) return null;
  return { empty: param === 'empty', none: param === 'none' };
}

export const QA_SAMPLE_GUEST_EMAIL = 'qa-parent@example.com';
export const QA_SAMPLE_CODE = '123456';
export const QA_SAMPLE_WRONG_CODE = '000000';
export const QA_SAMPLE_EXPIRED_CODE = '999999';
export const QA_SAMPLE_TOKEN = 'qa-preview';

/** 예시 폼의 첫 값. 비회원은 인증 전 상태로 두어 인증번호 받기부터 차례로 본다. */
export function qaSampleDraft(sample: WinterQaSample, email: string): WinterApplyDraft {
  return {
    email: sample.empty ? '' : email,
    product: sample.empty ? null : 'BASIC',
    privacy: !sample.empty,
    mail: !sample.empty,
    sentTo: null,
    verifiedEmail: null,
    token: null,
    resendUntil: null,
  };
}

/** 저장하지 않은 예시 신청. 완료 화면과 신청 내역에 그대로 보인다. */
export function qaSampleApplication(input: {
  email: string;
  product: string | null;
  mail: boolean;
  member: boolean;
  now?: Date;
}): WinterPreregApplication {
  return {
    id: 'qa-preview',
    eventCode: 'winter-2027-1',
    email: input.email,
    product: input.product,
    purchaseMailOptIn: input.mail,
    createdAt: (input.now ?? new Date()).toISOString(),
    member: input.member,
  };
}
