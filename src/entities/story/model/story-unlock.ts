import type { AuthState } from '@/entities/auth';

import type { StoryCatalogEntry } from '../api/story-api';
import { isNotYetOpen } from './story-open-date';

/** 이용권 없는 계정에게 모험대 이야기 카드가 띄우는 잠금 문구. */
export const ADVENTURE_LOCK_CAPTION = '모험대 이용권으로 열려요';

export type StoryUnlockState = 'unlocked-free' | 'unlocked-paid' | 'unlocked-class' | 'locked';

/**
 * 이야기 한 편이 지금 이 호출자에게 열려 있는지 판단하는 순수 함수 - 홈 서재 그리드가
 * 카탈로그 응답과 auth 상태만으로 카드마다 잠금 상태를 계산한다.
 *
 * 전체 이용권과 수업에서 받은 작품별 가정 체험권을 구분한다. 체험권은 로그인한 보호자의
 * 카탈로그 응답만 신뢰하며, 다른 작품의 잠금이나 이용권 상태에는 영향을 주지 않는다.
 * 공개일(opensAt) 전인 이야기는 이용권이 있어도 잠긴 것으로 본다. 서버도 그때는 내용을 내주지 않는다.
 * 모험대 이용권 이야기(adventurePass)는 서버가 이 가정의 공개일을 opensAt으로 주므로 그 날이 지나면 열린다.
 * 모험대 이야기인데 이용권이 없으면(adventureLocked) 구독이나 전체 무료 개방과 상관없이 잠근다.
 */
export function unlockStateFor(story: StoryCatalogEntry, auth: AuthState, now: Date = new Date()): StoryUnlockState {
  if (story.adventureLocked || isNotYetOpen(story, now)) {
    return 'locked';
  }
  if (story.adventurePass) {
    return 'unlocked-paid';
  }
  if (!story.requiresEntitlement) {
    return 'unlocked-free';
  }
  if (auth.status === 'authenticated' && auth.user.grantsAccess) {
    return 'unlocked-paid';
  }
  if (auth.status === 'authenticated' && auth.user.role === 'PARENT' && story.homeExperienceAvailable) {
    return 'unlocked-class';
  }
  return 'locked';
}
