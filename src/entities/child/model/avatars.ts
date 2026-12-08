/**
 * 아이 프로필 아바타 프리셋 - 커스텀 이미지 업로드는 이번 단계 밖이라 이 표에 있는 키만
 * 유효하다. 새 아바타를 추가할 땐 여기와 (필요 시) 이모지/컬러 매핑을 함께 늘리면 된다.
 * 서버는 avatarKey 문자열만 저장하고 표시는 클라이언트가 담당한다.
 */

export type ChildAvatarKey =
  | 'fox' | 'bear' | 'rabbit' | 'cat' | 'owl' | 'panda' | 'lion' | 'penguin' | 'whale';

export type ChildAvatarPreset = {
  key: ChildAvatarKey;
  label: string;
  emoji: string;
  accent: string;
  /** 웹사이트 개편 시안(PAR-01)의 동물 그림(public/child-avatars). 올빼미는 시안에 없어 이모지로 남는다. */
  image?: string;
  /** 시안 아바타 칸 바탕색. */
  tint?: string;
  /** 새 아이를 만들 때 고를 수 있는지 - 올빼미는 예전 프로필 표시용으로만 남긴다. */
  legacy?: boolean;
};

export const CHILD_AVATARS: readonly ChildAvatarPreset[] = [
  { key: 'fox', label: '여우', emoji: '🦊', accent: '#F59E42', image: '/child-avatars/fox.webp', tint: '#ffe5d4' },
  { key: 'bear', label: '곰', emoji: '🐻', accent: '#B08968', image: '/child-avatars/bear.svg', tint: '#fff6d2' },
  { key: 'rabbit', label: '토끼', emoji: '🐰', accent: '#F1A7B4', image: '/child-avatars/rabbit.webp', tint: '#ffe5d4' },
  { key: 'cat', label: '고양이', emoji: '🐱', accent: '#9979E1', image: '/child-avatars/cat.webp', tint: '#eae2fa' },
  { key: 'owl', label: '올빼미', emoji: '🦉', accent: '#B69C6E', legacy: true },
  { key: 'panda', label: '판다', emoji: '🐼', accent: '#7C8DA0', image: '/child-avatars/panda.webp', tint: '#f3f0f7' },
  { key: 'lion', label: '사자', emoji: '🦁', accent: '#E4B142', image: '/child-avatars/lion.webp', tint: '#ffeea8' },
  { key: 'penguin', label: '펭귄', emoji: '🐧', accent: '#5C81B8', image: '/child-avatars/penguin.webp', tint: '#ddf1ff' },
  { key: 'whale', label: '고래', emoji: '🐳', accent: '#4C8BAA', image: '/child-avatars/whale.svg', tint: '#bfe4ff' },
];

/** 새 프로필에서 고를 수 있는 아바타(시안 4x2 순서). */
export const SELECTABLE_CHILD_AVATARS: readonly ChildAvatarPreset[] = CHILD_AVATARS.filter((preset) => !preset.legacy);

export function findChildAvatar(key: string | null | undefined): ChildAvatarPreset {
  return CHILD_AVATARS.find((preset) => preset.key === key) ?? CHILD_AVATARS[0];
}
