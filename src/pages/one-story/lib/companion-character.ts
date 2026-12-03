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

const avatar = (name: string) => `${import.meta.env.BASE_URL}avatars/${name}.webp`;

/**
 * 로드한 책에 GUIDE가 없으면 호출부가 그 책의 내레이터를 넘긴다. 다른 책의 인물로 폴백하지 않는다.
 */
export function companionForStory(storyId: string, speakerId = `${storyId}-SPK-GUIDE`): CompanionCharacter {
  return { speakerId, displayName: '큐돌이', avatarImageUri: KID_BUDDY_IMAGE };
}

/**
 * 읽는 동안 오른쪽 아래 버튼에 띄울 등장인물 얼굴. 지금 줄을 말하는 화자가 여기 있으면 큐돌이 대신 그 얼굴이 나온다.
 * 해설·아빠처럼 표에 없는 화자는 큐돌이 그대로다.
 */
const SCENE_SPEAKER_AVATARS: Record<string, { displayName: string; avatarImageUri: string }> = {
  'SLEEP-SPK-DANI': { displayName: '단이', avatarImageUri: avatar('sleep-dani') },
  'SLEEP-SPK-DUDU': { displayName: '두두', avatarImageUri: avatar('sleep-dudu') },
};

export function sceneSpeakerAvatar(speakerId: string | null | undefined) {
  return speakerId ? (SCENE_SPEAKER_AVATARS[speakerId] ?? null) : null;
}
