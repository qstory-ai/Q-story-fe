import { apiBaseUrl } from '@/shared/config';
import { requestJson } from '@/shared/api';

import { AdminMailApiError, type MailAudience as AnyMailAudience } from './admin-mail-api';

/** 앱 알림 받는 사람. 사전신청 관련 받는 사람(구매 안내, 오픈 안내)은 메일로만 보낸다. */
export type NoticeTarget = Exclude<AnyMailAudience, 'WINTER_PREREG_PURCHASE' | 'MARKETING_NOT_PREREG'>;
type MailAudience = NoticeTarget;

/**
 * 관리자 앱 알림(BE adminnotice, db/schema 173). 모두 승인 관리자만 부를 수 있다.
 * 받는 사람은 메일과 같은 두 갈래지만 이메일과 상관없이 고객 계정 전부에서 고른다.
 * 한 사람마다 벨 알림이 남고, 기기가 등록된 계정은 푸시도 받는다.
 * MARKETING은 서버가 제목 앞에 (광고)를, 본문 끝에 수신 거부 방법을 붙이고 밤 9시부터 아침 8시까지 막는다.
 */
export type NoticeLink = 'NONE' | 'HOME' | 'LIBRARY' | 'MYPAGE' | 'SUBSCRIPTION' | 'SETTINGS';
export type NoticeLinkOption = { key: NoticeLink; label: string };
/** *Push: 그중 기기가 등록돼 푸시까지 받는 사람 수. adQuietNow: 지금 광고 알림을 못 보내는 시간인지. */
export type NoticeAudience = {
  marketing: number; all: number; marketingPush: number; allPush: number;
  pushEnabled: boolean; adQuietNow: boolean; links: NoticeLinkOption[];
};
export type NoticeCampaign = {
  id: string; audience: MailAudience; title: string; body: string; link: NoticeLink; recipientCount: number;
  pushTargetCount: number; storedCount: number; failedCount: number; status: 'SENDING' | 'DONE';
  createdAt: string; finishedAt: string | null;
};
export type NoticeDraft = { title: string; body: string; audience: MailAudience; link: NoticeLink };

export const NOTICE_MAX_TITLE = 60;
export const NOTICE_MAX_BODY = 300;

const options = (token: string) => ({ baseUrl: apiBaseUrl, token });

export function fetchNoticeAudience(token: string, signal?: AbortSignal) {
  return requestJson<NoticeAudience, AdminMailApiError>(AdminMailApiError, '/v1/admin/notices/audience', { method: 'GET', signal, cache: 'no-store' }, options(token));
}

/** 관리자 본인 계정에 한 건. devices가 0이면 벨 알림만 남고 푸시는 가지 않는다. */
export function sendTestNotice(token: string, input: NoticeDraft) {
  return requestJson<{ devices: number; pushEnabled: boolean }, AdminMailApiError>(AdminMailApiError, '/v1/admin/notices/test', {
    method: 'POST', body: JSON.stringify(input),
  }, options(token));
}

export function startNoticeCampaign(token: string, input: NoticeDraft & { confirmCount: number }) {
  return requestJson<{ id: string; recipientCount: number }, AdminMailApiError>(AdminMailApiError, '/v1/admin/notices/campaigns', {
    method: 'POST', body: JSON.stringify(input),
  }, options(token));
}

export function listNoticeCampaigns(token: string, signal?: AbortSignal) {
  return requestJson<NoticeCampaign[], AdminMailApiError>(AdminMailApiError, '/v1/admin/notices/campaigns', { method: 'GET', signal, cache: 'no-store' }, options(token));
}
