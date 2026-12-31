/**
 * 개인정보 처리방침 변경 안내 카드를 띄울지 정한다. 브라우저 값만 받는 순수 함수다.
 *
 * 처리방침 제13조는 바꾸기 30일 전에 서비스 화면에 알리기로 했다. 2026-12-22에 그림 업체(Higgsfield)를 추가하고
 * 시행일을 2027-01-21로 잡았다(ADR 2026-12-22-처리방침-변경-공지-배너). 시행일이 지나면 안내도 끝난다.
 * 다음에 처리방침을 또 바꾸면 NOTICE_ID와 NOTICE_UNTIL만 바꾸면 된다. 키가 바뀌므로 전에 닫은 사람도 다시 본다.
 * 2027-01-01에 같은 시행일 개정에 그림책 모험대 내용을 더했다. 문구가 바뀌어서 ID를 v2로 올려 닫은 사람도 다시 보게 했다.
 */
export const POLICY_NOTICE_ID = 'privacy-2027-01-21-v2';
export const POLICY_NOTICE_SEEN_KEY = `qstory.policyNoticeSeen.${POLICY_NOTICE_ID}`;
/** 시행일 당일(한국 시간)까지 보여 주고 다음 날 0시부터 끈다. */
export const POLICY_NOTICE_UNTIL = Date.parse('2027-01-22T00:00:00+09:00');
/**
 * 바뀐 처리방침은 12/22 운영에 나갔고 모험대 내용은 1/1에 더했다. 그 뒤 가입한 회원은 가입할 때 새 방침에 동의했으니 안내하지 않는다.
 * 넉넉히 1/2 0시(한국 시간)부터 가입한 회원을 뺀다. 12/23 이후 가입자도 모험대 내용은 못 봤으니 다시 알린다.
 */
export const POLICY_NOTICE_JOINED_BEFORE = Date.parse('2027-01-02T00:00:00+09:00');

export type PolicyNoticeEnv = {
  /** 로그인하지 않았으면 null. */
  role: string | null;
  pathname: string;
  seen: boolean;
  now: number;
  /** 서버가 주는 가입 시각(UserSummary.joinedAt). 예전 서버는 주지 않아서 없으면 전처럼 띄운다. */
  joinedAt?: string | null;
};

/** 기존 회원에게 알리는 것이라 고객 계정만. 팀 계정(STAFF·QA)은 빼고 로그인 전 방문자도 뺀다. */
const CUSTOMER_ROLES = ['PARENT', 'TUTOR', 'DIRECTOR'];

/** 진입·결제 흐름, 아이가 보는 화면(동화·활동·키오스크·체험), 인쇄, 약관 화면, 팀 내부 화면에서는 띄우지 않는다. */
const QUIET_PATHS = ['/', '/tutorial', '/login', '/signup', '/join', '/reset-password', '/homeroom-invite', '/demo', '/report-access', '/terms', '/privacy', '/marketing', '/winter'];
const QUIET_PREFIXES = ['/onboarding/', '/payment/', '/org-invite/', '/stories/', '/print/', '/qa', '/admin', '/staff', '/internal/'];

export function isPolicyNoticeQuietPath(pathname: string): boolean {
  return (
    QUIET_PATHS.includes(pathname) ||
    QUIET_PREFIXES.some((prefix) => pathname.startsWith(prefix)) ||
    /\/kiosk(\/|$)/.test(pathname)
  );
}

export function shouldShowPolicyNotice(env: PolicyNoticeEnv): boolean {
  if (env.role === null || !CUSTOMER_ROLES.includes(env.role)) return false;
  if (env.seen || env.now >= POLICY_NOTICE_UNTIL) return false;
  // 새 브라우저에서는 기기 저장값이 없어서 이미 새 방침에 동의한 회원에게도 떴다(QA 12-23).
  const joined = env.joinedAt ? Date.parse(env.joinedAt) : NaN;
  if (Number.isFinite(joined) && joined >= POLICY_NOTICE_JOINED_BEFORE) return false;
  return !isPolicyNoticeQuietPath(env.pathname);
}
