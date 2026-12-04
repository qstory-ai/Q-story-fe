import type { AuthState } from '@/entities/auth';

import type { StoryCatalogEntry } from '../api/story-api';

export type StoryUnlockState = 'unlocked-free' | 'unlocked-paid' | 'unlocked-class' | 'locked';

/**
 * 이야기 한 편이 지금 이 호출자에게 열려 있는지 판단하는 순수 함수 - 홈 서재 그리드가
 * 카탈로그 응답과 auth 상태만으로 카드마다 잠금 상태를 계산한다.
 *
 * 전체 이용권과 수업에서 받은 작품별 가정 체험권을 구분한다. 체험권은 로그인한 보호자의
 * 카탈로그 응답만 신뢰하며, 다른 작품의 잠금이나 이용권 상태에는 영향을 주지 않는다.
 */
export function unlockStateFor(story: StoryCatalogEntry, auth: AuthState): StoryUnlockState {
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
