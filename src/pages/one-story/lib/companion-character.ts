/**
 * 그레텔 대화(Q-31) 상대 캐릭터. 질문 초대를 그레텔이 하므로 대화 상대도 그레텔로 고정한다
 * (GRETEL_COMPANION). 헨젤 정보는 다른 이야기 친구가 필요해질 때를 위해 남겨 둔다.
 *
 * 아바타는 캐릭터 시트(피그마 「삽화」 등장인물) 정면 얼굴을 잘라 둔 전용 그림(public/avatars)이다. 예전에는
 * 장면 삽화에서 얼굴 위치를 숫자로 잘라 썼는데, 삽화가 스타일 01로 바뀌자 엉뚱한 곳이 잘렸다(10/24 QA).
 */
import { KID_BUDDY_IMAGE } from '@/shared/ui';

export type CompanionCharacter = {
  speakerId: string;
  displayName: string;
  avatarImageUri: string;
};

const avatar = (name: string) => `${import.meta.env.BASE_URL}avatars/${name}.webp`;

const COMPANION_CHARACTERS: readonly CompanionCharacter[] = [
  { speakerId: 'HG-SPK-HANSEL', displayName: '헨젤', avatarImageUri: avatar('hansel') },
  // 화면에 보이는 대화 상대 이름은 이야기와 상관없이 큐돌이다. 서버로 가는 speakerId(말투·목소리)는 그레텔 그대로다.
  { speakerId: 'HG-SPK-GRETEL', displayName: '큐돌이', avatarImageUri: avatar('gretel') },
];

/** Q-31: 그레텔 대화의 상대는 그레텔로 고정한다 - 질문 초대도 그레텔이 하므로 같은 인물이 이어 간다. */
export const GRETEL_COMPANION: CompanionCharacter = COMPANION_CHARACTERS[1];

/** 앱 안내자 큐돌이 그림(shared/ui/kid 의 KID_BUDDY_IMAGE와 같은 파일). */
const BUDDY_AVATAR = KID_BUDDY_IMAGE;

/**
 * 이야기마다 대화 상대가 다르다. 《나 대신 좀 자 줘!》는 이야기 밖 안내자 큐돌이(SLEEP-SPK-GUIDE)와 말한다.
 * 서버는 이 speakerId로 페르소나 시트와 목소리를 고른다. 표에 없는 이야기는 예전처럼 그레텔이다.
 */
const COMPANION_BY_STORY: Record<string, CompanionCharacter> = {
  SLEEP: { speakerId: 'SLEEP-SPK-GUIDE', displayName: '큐돌이', avatarImageUri: BUDDY_AVATAR },
};

export function companionForStory(storyId: string): CompanionCharacter {
  return COMPANION_BY_STORY[storyId] ?? GRETEL_COMPANION;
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
