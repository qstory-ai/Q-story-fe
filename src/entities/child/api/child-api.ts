import { apiBaseUrl } from '@/shared/config';
import { requestJson, type PublicRequestOptions as RequestOptions } from '@/shared/api';

/** 학부모 한 명이 여러 아이 프로필을 관리하는 REST API. 서버 스키마는 be/parent/child 패키지 참조. */

export type Child = {
  id: string;
  name: string;
  /** 서버가 birthYear로 매번 다시 계산한다(예전 프로필은 저장값). 추천 이야기 필터에 쓴다. */
  ageBand: AgeBand;
  /** ~년생. 예전 프로필은 null. */
  birthYear: number | null;
  /** 출생 월(1~12, be 143). 예전 프로필·예전 서버 응답에는 없다. */
  birthMonth?: number | null;
  avatarKey: string;
  gender: 'FEMALE' | 'MALE' | null;
  createdAt: string;
  updatedAt: string;
  /** 프로필 사진을 넣은 시각(be 114). 사진이 없으면 null. 예전 서버 응답에는 없다. */
  photoUpdatedAt?: string | null;
};

/**
 * IA에서 열거한 대상 연령대(6~9세 근처). 백엔드는 문자열이면 뭐든 받지만, UI에서 만들 수 있는
 * 값은 이 다섯 개로 좁혀 오탈자/변형을 원천 차단한다 - listStories() 필터도 같은 상수 표를 쓴다.
 */
export const AGE_BANDS = ['4-5', '6-7', '8-9', '10-11', '12+'] as const;
export type AgeBand = (typeof AGE_BANDS)[number];

export type CreateChildInput = {
  name: string;
  /** 출생연도. 있으면 서버가 연령대를 계산한다. */
  birthYear?: number;
  /** 예전 클라이언트 호환 - birthYear가 없을 때만 필요. */
  ageBand?: AgeBand;
  /** 출생 월(1~12). 서버가 아직 모르면 무시된다. */
  birthMonth?: number;
  avatarKey: string;
  gender?: 'FEMALE' | 'MALE' | null;
};

export type UpdateChildInput = Partial<CreateChildInput>;

export class ChildApiError extends Error {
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
  return requestJson(ChildApiError, path, init, { baseUrl: apiBaseUrl, ...options, token });
}

export function listChildren(token: string, options?: RequestOptions): Promise<Child[]> {
  return request('/v1/parents/me/children', { method: 'GET' }, token, options);
}

export function createChild(token: string, input: CreateChildInput, options?: RequestOptions): Promise<Child> {
  return request('/v1/parents/me/children', { method: 'POST', body: JSON.stringify(input) }, token, options);
}

export function updateChild(
  token: string,
  childId: string,
  input: UpdateChildInput,
  options?: RequestOptions,
): Promise<Child> {
  return request(`/v1/parents/me/children/${childId}`, { method: 'PATCH', body: JSON.stringify(input) }, token, options);
}

export function deleteChild(token: string, childId: string, options?: RequestOptions): Promise<void> {
  // 서버는 204 No Content로 응답한다 - requestJson()이 204를 자동으로 undefined로 처리한다.
  return request(`/v1/parents/me/children/${childId}`, { method: 'DELETE' }, token, options);
}

/** 아이 프로필 사진(data URL). 사진이 없으면 서버가 204를 주고 null이 된다. */
export async function getChildPhoto(token: string, childId: string, options?: RequestOptions): Promise<string | null> {
  const body = await request<{ dataUrl?: string } | undefined>(
    `/v1/parents/me/children/${childId}/photo`, { method: 'GET' }, token, options,
  );
  return body?.dataUrl ?? null;
}

/** 프로필 사진을 넣거나 바꾼다. dataUrl은 childPhotoFromFile로 줄인 JPEG다. */
export function putChildPhoto(token: string, childId: string, dataUrl: string, options?: RequestOptions): Promise<{ photoUpdatedAt: string }> {
  return request(`/v1/parents/me/children/${childId}/photo`, { method: 'PUT', body: JSON.stringify({ dataUrl }) }, token, options);
}

export function deleteChildPhoto(token: string, childId: string, options?: RequestOptions): Promise<void> {
  return request(`/v1/parents/me/children/${childId}/photo`, { method: 'DELETE' }, token, options);
}
