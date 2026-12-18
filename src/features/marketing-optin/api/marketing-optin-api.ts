import { apiBaseUrl } from '@/shared/config';
import { requestJson } from '@/shared/api';

/**
 * 동화 완주 뒤 "새 동화 소식 받기" 카드가 쓰는 알림 설정 두 가지. BE /v1/me/notification-settings와 같다.
 * 켤 때 marketingSource=STORY_END를 보내면 서버가 마케팅 동의 이력(user_consent)도 남긴다.
 */
export class MarketingOptInApiError extends Error {
  constructor(
    message: string,
    public readonly code?: string,
    public readonly status?: number,
  ) {
    super(message);
  }
}

type Settings = { marketingEnabled: boolean };

export function fetchMarketingEnabled(token: string): Promise<boolean> {
  return requestJson<Settings, MarketingOptInApiError>(MarketingOptInApiError, '/v1/me/notification-settings', { method: 'GET' }, { baseUrl: apiBaseUrl, token })
    .then((settings) => settings.marketingEnabled);
}

export function enableMarketingFromStoryEnd(token: string): Promise<boolean> {
  return requestJson<Settings, MarketingOptInApiError>(
    MarketingOptInApiError,
    '/v1/me/notification-settings',
    { method: 'PATCH', body: JSON.stringify({ marketingEnabled: true, marketingSource: 'STORY_END' }) },
    { baseUrl: apiBaseUrl, token },
  ).then((settings) => settings.marketingEnabled);
}
