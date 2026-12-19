// Vite는 `import.meta.env.VITE_X`처럼 정적으로 적힌 키만 그 값으로 바꾼다. `import.meta.env[key]`·
// `import.meta.env?.X`처럼 객체 자체를 건드리면 env 객체 전체(VITE_VERCEL_GIT_COMMIT_AUTHOR_LOGIN 같은
// Vercel 시스템 변수까지)가 번들에 통째로 들어간다 - 그래서 키마다 정적 접근을 따로 적는다.
// 순수 Node 실행 환경(예: `tsx --test`)에서는 `import.meta.env`가 `undefined`라 접근이 던지므로 try로 감싼다.
type EnvKey =
  | 'VITE_QSTORY_BUILD_TIME'
  | 'VITE_QSTORY_QA_ENABLED'
  | 'VITE_QSTORY_API_URL'
  | 'VITE_QSTORY_ANALYTICS_URL'
  | 'VITE_QSTORY_VOICE_RESEARCH_URL'
  | 'VITE_QSTORY_WEB_ORIGIN'
  | 'VITE_QSTORY_STT_STREAM_URL'
  | 'VITE_QSTORY_RELEASE'
  | 'VITE_GOOGLE_OAUTH_CLIENT_ID'
  | 'VITE_KAKAO_JS_KEY'
  | 'VITE_TOSS_CLIENT_KEY'
  | 'VITE_GA_MEASUREMENT_ID'
  | 'VITE_QSTORY_STT_STREAMING'
  | 'VITE_QSTORY_DIALOGUE_THINKING_FILLER'
  | 'VITE_QSTORY_GUEST_REPORT_LOCK'
  | 'VITE_FIREBASE_WEB_CONFIG';

const readers: Record<EnvKey, () => string | undefined> = {
  VITE_QSTORY_BUILD_TIME: () => import.meta.env.VITE_QSTORY_BUILD_TIME,
  VITE_QSTORY_QA_ENABLED: () => import.meta.env.VITE_QSTORY_QA_ENABLED,
  VITE_QSTORY_API_URL: () => import.meta.env.VITE_QSTORY_API_URL,
  VITE_QSTORY_ANALYTICS_URL: () => import.meta.env.VITE_QSTORY_ANALYTICS_URL,
  VITE_QSTORY_VOICE_RESEARCH_URL: () => import.meta.env.VITE_QSTORY_VOICE_RESEARCH_URL,
  VITE_QSTORY_WEB_ORIGIN: () => import.meta.env.VITE_QSTORY_WEB_ORIGIN,
  VITE_QSTORY_STT_STREAM_URL: () => import.meta.env.VITE_QSTORY_STT_STREAM_URL,
  VITE_QSTORY_RELEASE: () => import.meta.env.VITE_QSTORY_RELEASE,
  VITE_GOOGLE_OAUTH_CLIENT_ID: () => import.meta.env.VITE_GOOGLE_OAUTH_CLIENT_ID,
  VITE_KAKAO_JS_KEY: () => import.meta.env.VITE_KAKAO_JS_KEY,
  VITE_TOSS_CLIENT_KEY: () => import.meta.env.VITE_TOSS_CLIENT_KEY,
  VITE_GA_MEASUREMENT_ID: () => import.meta.env.VITE_GA_MEASUREMENT_ID,
  VITE_QSTORY_STT_STREAMING: () => import.meta.env.VITE_QSTORY_STT_STREAMING,
  VITE_QSTORY_DIALOGUE_THINKING_FILLER: () => import.meta.env.VITE_QSTORY_DIALOGUE_THINKING_FILLER,
  VITE_QSTORY_GUEST_REPORT_LOCK: () => import.meta.env.VITE_QSTORY_GUEST_REPORT_LOCK,
  VITE_FIREBASE_WEB_CONFIG: () => import.meta.env.VITE_FIREBASE_WEB_CONFIG,
};

export function readEnv(key: EnvKey): string {
  try {
    return readers[key]()?.trim() ?? '';
  } catch {
    return '';
  }
}

/** 기본 켜짐인 스위치 - 'false'라고 적어야만 꺼진다(비어 있으면 켜짐). 문제가 생기면 배포 변수로 바로 끄는 용도. */
export function envSwitch(key: EnvKey): boolean {
  return readEnv(key).toLowerCase() !== 'false';
}

/** 기본 꺼짐인 스위치 - 'true'라고 적어야만 켜진다. */
export function envFlag(key: EnvKey): boolean {
  return readEnv(key).toLowerCase() === 'true';
}

/**
 * 가입 전 체험(데모, 랜딩 무료 체험)의 보호자 리포트 잠금. 켜면 관심과 생각, 대화 카드, 코치 관찰, 장면 대화 전체를
 * 가입하면 볼 수 있다고 잠근다. 꺼 두면 리포트를 모두 보여 준다(2026-12-02 외부 피드백 자리에서는 꺼 둔다).
 * 배포 변수 VITE_QSTORY_GUEST_REPORT_LOCK=true로 켜고, 빌드 때 정해지므로 바꾸면 다시 배포해야 한다.
 */
export const GUEST_REPORT_LOCK = envFlag('VITE_QSTORY_GUEST_REPORT_LOCK');

/** 개발 서버(vite dev)인지 - 빌드·Node 테스트에서는 false. */
export function isDevBuild(): boolean {
  try {
    return import.meta.env.DEV === true;
  } catch {
    return false;
  }
}

/** 백엔드 API 기본 주소 - entities의 api 모듈이 공유한다. */
export const apiBaseUrl = readEnv('VITE_QSTORY_API_URL');

/**
 * 사용자에게 건네는 링크(초대, 결제 복귀)의 출처. 웹에서는 지금 페이지의 출처이지만, 태블릿·폰
 * 네이티브 셸(Capacitor)에서는 페이지 출처가 실제로 열리는 주소가 아니라서(capacitor.config.ts의
 * server.hostname) .env.native의 VITE_QSTORY_WEB_ORIGIN으로 공개 웹 주소를 명시한다.
 */
export function webOrigin(): string {
  const configured = readEnv('VITE_QSTORY_WEB_ORIGIN').replace(/\/+$/, '');
  if (configured) return configured;
  return typeof window === 'undefined' ? '' : window.location.origin;
}
