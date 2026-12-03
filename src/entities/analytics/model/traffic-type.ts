/**
 * 통계에서 쓰는 접속 구분. beta만 실제 사용자로 세고 qa·dev는 대시보드와 디스코드 통계에서 뺀다.
 * 주소로 먼저 나누고, 공개 주소라도 QA·STAFF 계정으로 로그인했으면 qa로 바꾼다.
 */
export type TrafficType = 'beta' | 'qa' | 'dev';

const DEV_HOSTS = new Set(['localhost', '127.0.0.1', 'dev.qstory.ai.kr']);
const QA_HOSTS = new Set(['qa.qstory.ai.kr', 'admin.qstory.ai.kr']);

let internalAccount = false;

export function trafficTypeForHost(hostname: string): TrafficType {
  if (DEV_HOSTS.has(hostname)) return 'dev';
  if (QA_HOSTS.has(hostname) || hostname.endsWith('.vercel.app')) return 'qa';
  return 'beta';
}

/** 로그인한 계정이 팀 내부(QA·STAFF)인지. UsageTracking이 로그인 상태가 바뀔 때마다 넣는다. */
export function setInternalAnalyticsAccount(internal: boolean) {
  internalAccount = internal;
}

export function isInternalAnalyticsAccount() {
  return internalAccount;
}

export function isInternalRole(role: string | null | undefined) {
  return role === 'QA' || role === 'STAFF';
}

/** 공개 베타로 판정된 접속도 내부 계정이면 qa로 센다. */
export function withInternalAccount(type: TrafficType): TrafficType {
  return type === 'beta' && internalAccount ? 'qa' : type;
}
