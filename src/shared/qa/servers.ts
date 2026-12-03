import type { QaActivity } from './catalog';

/**
 * QA 페이지에서 고르는 확인 대상 서버.
 * 관리자 QA 페이지는 개발 빌드라 화면 바로가기와 예시 상태는 개발서버에서만 열린다.
 * 운영서버는 실제 사용자 화면을 새 탭으로 열어 처음부터 진행한다. 운영 빌드에는 QA 화면이 없다.
 */
export type QaServer = 'dev' | 'prod';

export const QA_SERVERS: Record<QaServer, { label: string; origin: string; host: string }> = {
  dev: { label: '개발서버', origin: 'https://dev.qstory.ai.kr', host: 'dev.qstory.ai.kr' },
  prod: { label: '운영서버', origin: 'https://demo.qstory.ai.kr', host: 'demo.qstory.ai.kr' },
};

export function qaServerFrom(value: string | null | undefined): QaServer {
  return value === 'prod' ? 'prod' : 'dev';
}

/** 활동마다 실제 사용자가 들어가는 첫 화면. 앞 단계를 안 거쳤으면 앱이 알아서 앞 화면으로 보낸다. */
export function qaLivePath(storyId: string, activity: QaActivity) {
  const story = `/stories/${encodeURIComponent(storyId)}`;
  if (activity === 'before') return `${story}/before`;
  if (activity === 'after') return `${story}/after`;
  return `${story}/activities/${activity}`;
}

export function qaLiveUrl(server: QaServer, storyId: string, activity: QaActivity) {
  return QA_SERVERS[server].origin + qaLivePath(storyId, activity);
}

/** 확인 상태를 남길 때 어느 서버에서 봤는지 함께 적는다. 상태 옆 배포 정보 자리에 그대로 보인다. */
export function qaCheckRelease(server: QaServer, release: string) {
  return server === 'prod' ? `운영서버 확인 (${QA_SERVERS.prod.host})` : release;
}
