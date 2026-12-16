/**
 * 아이와 책을 읽는 대화 친구는 큐돌이다. 화면 이름·그림뿐 아니라 서버에 보내는 화자도 일치시킨다.
 * 책 속 등장인물의 낭독·인터뷰 화자는 이 설정과 별개다.
 */
import { KID_BUDDY_IMAGE } from '@/shared/ui';

export type CompanionCharacter = {
  speakerId: string;
  displayName: string;
  avatarImageUri: string;
};

/**
 * 로드한 책에 GUIDE가 없으면 호출부가 그 책의 내레이터를 넘긴다. 다른 책의 인물로 폴백하지 않는다.
 */
export function companionForStory(storyId: string, speakerId = `${storyId}-SPK-GUIDE`): CompanionCharacter {
  return { speakerId, displayName: '큐돌이', avatarImageUri: KID_BUDDY_IMAGE };
}
