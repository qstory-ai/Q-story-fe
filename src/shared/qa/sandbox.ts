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

type MemoryStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

function memoryStorage(): MemoryStorage {
  const values = new Map<string, string>();
  return {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => { values.set(key, String(value)); },
    removeItem: key => { values.delete(key); },
  };
}

const sandboxLocal = memoryStorage();
const sandboxSession = memoryStorage();

/** 로그인 토큰과 사용자 요약을 둘 저장소. QA 계정 iframe 안에서는 메모리, 그 밖에서는 브라우저 저장소. */
export function authStorages(): { local: () => MemoryStorage | undefined; session: () => MemoryStorage | undefined } {
  return isQaAccountSandbox()
    ? { local: () => sandboxLocal, session: () => sandboxSession }
    : { local: () => globalThis.localStorage, session: () => globalThis.sessionStorage };
}
