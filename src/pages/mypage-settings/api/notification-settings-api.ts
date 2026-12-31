import { apiBaseUrl } from '@/shared/config';
import { requestJson, type PublicRequestOptions as RequestOptions } from '@/shared/api';

/**
 * BE의 /v1/me/notification-settings 두 엔드포인트를 감싼다. 지금은 마케팅 알림 토글
 * 하나뿐이지만, 앞으로 (주간 리포트 알림, 아이 학습 알림 등) 항목이 늘어도 이 파일 하나에만
 * 필드를 추가하면 되도록 shape을 열어 뒀다.
 */

export type NotificationSettings = {
  marketingEnabled: boolean;
  /** 수업 시작 30분 전 알림. */
  lessonReminderEnabled: boolean;
  /** 수업/세션 완료 → 리포트 도착 알림. */
  lessonReportEnabled: boolean;
  /** 그림책 모험대 모험이 열리는 날(월·수·금) 알림. 예전 서버는 보내지 않아 없으면 켜진 것으로 본다. */
  adventureOpenEnabled?: boolean;
  /** 그림책 모험대 주간 리포트(모험 6일 차 오전 9시) 알림. */
  adventureReportEnabled?: boolean;
};

export type UpdateNotificationSettingsInput = Partial<NotificationSettings>;

export class NotificationSettingsApiError extends Error {
  constructor(
    message: string,
    public readonly code?: string,
    public readonly status?: number,
  ) {
    super(message);
  }
}

function request<T>(
  path: string,
  init: RequestInit,
  token: string,
  options: RequestOptions = {},
): Promise<T> {
  return requestJson(NotificationSettingsApiError, path, init, { baseUrl: apiBaseUrl, ...options, token });
}

export function getNotificationSettings(token: string, options?: RequestOptions): Promise<NotificationSettings> {
  return request('/v1/me/notification-settings', { method: 'GET' }, token, options);
}

export function updateNotificationSettings(
  token: string,
  input: UpdateNotificationSettingsInput,
  options?: RequestOptions,
): Promise<NotificationSettings> {
  return request(
    '/v1/me/notification-settings',
    { method: 'PATCH', body: JSON.stringify(input) },
    token,
    options,
  );
}
