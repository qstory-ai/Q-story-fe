/**
 * QA 페이지가 확인하는 서버. 주소로 정해진다.
 * admin.qstory.ai.kr은 develop 빌드라 개발서버를, qa.qstory.ai.kr은 main 빌드라 운영서버를 쓴다.
 * 두 주소 모두 같은 QA 화면(단계 바로가기, 예시 상태, 확인 상태 저장)을 갖고, 저장소도 각 서버에 따로 있다.
 */
export type QaServer = 'dev' | 'prod';

export const QA_SERVERS: Record<QaServer, { label: string; origin: string; host: string }> = {
  dev: { label: '개발서버', origin: 'https://admin.qstory.ai.kr', host: 'admin.qstory.ai.kr' },
  prod: { label: '운영서버', origin: 'https://qa.qstory.ai.kr', host: 'qa.qstory.ai.kr' },
};

export function qaServerForHost(hostname: string): QaServer {
  return hostname === QA_SERVERS.prod.host ? 'prod' : 'dev';
}

/** 다른 서버의 QA 페이지에서 같은 화면을 여는 주소. 책·활동·필터 값을 그대로 넘긴다. */
export function qaServerSwitchUrl(target: QaServer, pathname: string, search = '') {
  const url = new URL(QA_SERVERS[target].origin);
  url.pathname = pathname;
  url.search = search;
  return url.href;
}
