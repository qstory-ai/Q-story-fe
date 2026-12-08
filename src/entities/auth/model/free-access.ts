import type { UserSummary } from '../api/auth-api';

/**
 * 지금 전체 무료 개방 중인가 - BE qstory.beta.open-access-all(BETA_OPEN_ACCESS_ALL)과 짝이다. true면 가격·결제 버튼·이용권
 * 구매 안내를 숨기고 무료 안내를 보인다. 값을 보내지 않는 예전 서버에서는 false라 기존 화면이 그대로 나온다.
 */
export function isFreeAccess(user: Pick<UserSummary, 'freeAccess'> | null | undefined): boolean {
  return user?.freeAccess === true;
}
