import { envFlag, isDevBuild } from '@/shared/config';
import { qaHostAllowed } from './catalog';

/**
 * QA의 로그인·회원가입 화면은 같은 앱을 iframe에 띄워 확인한다.
 * iframe의 name이 이 값이면 그 안의 앱은 로그인 정보를 메모리에만 둔다.
 * 그래서 iframe 안에서 로그인하거나 가입해도 바깥 QA 화면의 로그인은 바뀌지 않는다.
 */
export const QA_ACCOUNT_SANDBOX_NAME = 'qstory-qa-account-sandbox';

type SandboxWindow = Pick<Window, 'name' | 'parent' | 'location'>;

export function isQaAccountSandbox(win: SandboxWindow | undefined = typeof window === 'undefined' ? undefined : window): boolean {
  if (!win) return false;
  try {
    return win.name === QA_ACCOUNT_SANDBOX_NAME && win.parent !== win
      && qaHostAllowed(win.location.hostname) && (isDevBuild() || envFlag('VITE_QSTORY_QA_ENABLED'));
  } catch {
    return false;
  }
}

/**
 * QA iframe 안에서만 읽는 주소 값. 예: 가입 폼을 ?qaStep=2로 열면 약관 동의 단계부터 보인다.
 * QA iframe 밖에서는 늘 null이라 실제 사용자 주소에 붙어도 아무 일도 없다.
 */
export function qaSandboxParam(name: string, win: (SandboxWindow & Pick<Window, 'location'>) | undefined = typeof window === 'undefined' ? undefined : window): string | null {
  if (!win || !isQaAccountSandbox(win)) return null;
  return new URLSearchParams(win.location.search).get(name);
}

/** 가입 폼 안 단계(0 기본 정보, 1 로그인 정보, 2 약관 동의). QA iframe에서 ?qaStep=으로 고른다. */
export function qaSignupFormStep(win?: SandboxWindow): number {
  const value = Number(qaSandboxParam('qaStep', win));
  return Number.isInteger(value) && value >= 0 && value <= 2 ? value : 0;
}

type MemoryStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
type SandboxAuth = { local: Map<string, string>; session: Map<string, string> };

/**
 * iframe 안 로그인 정보는 바깥 QA 창의 메모리에 둔다.
 * 단계를 옮기면 iframe이 새로 뜨는데, 이렇게 해야 한 번 로그인한 상태로 여러 화면을 볼 수 있다.
 * 바깥 창이 Map을 만들어 두므로 iframe이 사라져도 값이 남는다. 새로고침하거나 "처음부터 다시"를 누르면 비워진다.
 */
const SANDBOX_AUTH_KEY = '__qstoryQaSandboxAuth';

/** 바깥 QA 창에서 부른다. iframe을 띄우기 전에 저장소를 만들어 둔다. */
export function qaSandboxAuth(host: Window = window): SandboxAuth {
  const slot = host as unknown as Record<string, SandboxAuth | undefined>;
  return slot[SANDBOX_AUTH_KEY] ??= { local: new Map(), session: new Map() };
}

/** 바깥 QA 창에서 부른다. iframe 안 로그인을 지운다. */
export function resetQaSandboxAuth(host: Window = window) {
  const auth = qaSandboxAuth(host);
  auth.local.clear();
  auth.session.clear();
}

function mapStorage(values: Map<string, string>): MemoryStorage {
  return {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => { values.set(key, String(value)); },
    removeItem: key => { values.delete(key); },
  };
}

let fallback: SandboxAuth | null = null;
function sandboxAuth(): SandboxAuth {
  try {
    const parent = window.parent as unknown as Record<string, SandboxAuth | undefined>;
    const shared = parent[SANDBOX_AUTH_KEY];
    if (shared) return shared;
  } catch {
    // 바깥 창을 읽지 못하면 이 iframe 안에서만 기억한다.
  }
  return fallback ??= { local: new Map(), session: new Map() };
}

/**
 * 로그인 토큰과 사용자 요약, 무료 체험 기록처럼 QA 칸마다 따로 둬야 하는 값을 둘 저장소.
 * QA iframe 안에서는 바깥 창 메모리, 그 밖에서는 브라우저 저장소. "처음부터 다시"를 누르면 함께 비워진다.
 */
export function authStorages(): { local: () => MemoryStorage | undefined; session: () => MemoryStorage | undefined } {
  return isQaAccountSandbox()
    ? { local: () => mapStorage(sandboxAuth().local), session: () => mapStorage(sandboxAuth().session) }
    : { local: () => globalThis.localStorage, session: () => globalThis.sessionStorage };
}

/**
 * 가입 폼 예시 상태(유저 플로우 QA). QA iframe에서 ?qaSample=로 고른다. 밖에서는 늘 null.
 * - code: 기본 정보를 채우고 인증 코드를 보낸 상태(PSU-02)
 * - verified: 이메일 인증을 마친 상태(PSU-03). 로그인 정보도 채워 둔다
 * - agreed: verified에 더해 약관에 모두 동의한 상태(PSU-06)
 * 예시 상태에서는 인증 메일을 보내지 않고 가입 버튼도 계정을 만들지 않는다.
 */
export type QaSignupSample = 'code' | 'verified' | 'agreed';
export function qaSignupSample(win?: SandboxWindow): QaSignupSample | null {
  const value = qaSandboxParam('qaSample', win);
  return value === 'code' || value === 'verified' || value === 'agreed' ? value : null;
}
