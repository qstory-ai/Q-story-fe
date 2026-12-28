import { apiBaseUrl } from '@/shared/config';
import { currentRequestAuthToken, requestJson, type PublicRequestOptions } from '@/shared/api';
import { createPromiseCache } from '@/shared/lib';

import type { StoryReportCopy } from '../model/story-package-types';

export type StoryCatalogEntry = {
  storyId: string;
  slug: string;
  title: string;
  availability: string;
  contentVersion: string;
  castVersion: string;
  coverImageUrl: string | null;
  description: string | null;
  category: string | null;
  /** 이 이야기가 entitlement로 제한되는지 - false면 (HG처럼) 누구나, 익명이라도 바로 볼 수 있다. */
  requiresEntitlement: boolean;
  /** 연결된 수업 기록으로 이 보호자가 집에서도 무료로 읽을 수 있는 동화. */
  homeExperienceAvailable?: boolean;
  /** 아래 넷은 새 서버만 준다. 옛 서버 응답에는 없을 수 있다. */
  author?: string | null;
  keywords?: string[];
  chapterCount?: number;
  /** 이 이야기에 열린 활동. 없으면 예전처럼 전부 열린 것으로 본다(model/story-activities). */
  activities?: StoryActivities;
  /** 서재 인기순. 이 이야기를 읽기 시작한 아이 수다(BE db/schema/118). 옛 서버나 못 셌을 때는 없다. */
  popularity?: number | null;
  /** 서재 최신순. 서재에 처음 올라온 때(ISO 시각). 옛 서버에는 없다. */
  publishedAt?: string | null;
  /** 내용이 열리는 때(ISO 시각, BE db/schema/185). 이 전에는 목록에만 보이고 내용은 403이다. 없으면 이미 열려 있다. */
  opensAt?: string | null;
  /**
   * 그림책 모험대 이용권으로 여는 이야기(BE WinterAdventureService). 이때 opensAt은 이 가정의 주차 공개일이다.
   * 공개일이 지나면 구독 없이도 열린다. 옛 서버나 이용권이 없으면 없다.
   */
  adventurePass?: boolean;
  /**
   * 그림책 모험대 이야기인데 이 계정에 열린 이용권이 없다(BE EntitlementService.adventureLocked).
   * 전체 무료 개방 중이어도 잠근다. 서버도 이때 내용을 402로 막는다. 옛 서버에는 없다.
   */
  adventureLocked?: boolean;
};

export type StoryActivityKind = 'reporter' | 'author' | 'robot';

export type StoryActivities = {
  preReading: boolean;
  afterReading: StoryActivityKind[];
};

/** 챕터 보기에 쓰는 장 하나. number는 1부터다. */
export type StoryChapter = {
  sceneId: string;
  number: number;
  title: string;
};

export class StoryApiError extends Error {
  constructor(
    message: string,
    public readonly code?: string,
    public readonly status?: number,
  ) {
    super(message);
  }
}

function request<T>(path: string, options: PublicRequestOptions = {}): Promise<T> {
  // 로그인 상태면 토큰을 실어 서버가 이용권이 필요한 이야기를 기관 이용권으로 확인하게 한다(Q-33).
  return requestJson(StoryApiError, path, {}, { baseUrl: apiBaseUrl, token: currentRequestAuthToken(), ...options });
}

/** GET /v1/stories - 홈 라이브러리 그리드용으로, RETIRED가 아닌 모든 스토리의 카탈로그 메타데이터를 가져온다. */
export function listStories(options?: PublicRequestOptions): Promise<StoryCatalogEntry[]> {
  // 옵션(취소 신호 등)을 넘긴 호출은 캐시를 거치지 않는다.
  if (options) return request('/v1/stories', options);
  const token = currentRequestAuthToken();
  // QR 연결·수업 종료로 작품별 권한이 즉시 바뀐다. 로그인한 목록은 진행 중 요청만 함께 쓰고,
  // 다음 화면에 들어갈 때 다시 받는다. 익명 메타데이터만 5분간 재사용한다.
  const cache = token ? authenticatedCatalogRequests : storyCatalogCache;
  return cache.get(token ?? 'anonymous', () => request('/v1/stories'));
}

const STORY_CATALOG_TTL_MS = 5 * 60 * 1000;
const storyCatalogCache = createPromiseCache<StoryCatalogEntry[]>(STORY_CATALOG_TTL_MS);
const authenticatedCatalogRequests = createPromiseCache<StoryCatalogEntry[]>(0);

/**
 * GET /v1/stories/{storyId}/report-copy - 이야기의 리포트 문구 팩(report-copy.yaml)만 가져온다.
 * 여러 이야기의 기록을 모아 보는 종합 리포트가 이야기별 전략 표(strategyByFamily)를 쓰려고 부른다 -
 * 전체 콘텐츠(/content)를 이야기마다 받지 않도록 따로 둔 가벼운 경로다.
 */
export function fetchStoryReportCopy(storyId: string, options?: PublicRequestOptions): Promise<StoryReportCopy> {
  return request(`/v1/stories/${storyId}/report-copy`, options);
}

/** GET /v1/stories/{storyId} - 스토리 상세 페이지용으로, 단일 스토리의 카탈로그 메타데이터를 가져온다. */
export function fetchStoryEntry(storyId: string, options?: PublicRequestOptions): Promise<StoryCatalogEntry> {
  return request(`/v1/stories/${storyId}`, options);
}

/**
 * GET /v1/stories/{storyId}/chapters - 챕터 보기용 장 목록. 본문(/content)을 다 받지 않아도 된다.
 * 인증 없이도 되고, 이야기 단건과 같은 404·402를 준다.
 */
export function fetchStoryChapters(storyId: string, options?: PublicRequestOptions): Promise<StoryChapter[]> {
  return request(`/v1/stories/${encodeURIComponent(storyId)}/chapters`, options);
}
