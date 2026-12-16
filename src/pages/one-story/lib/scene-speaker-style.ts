const avatar = (name: string) => `${import.meta.env?.BASE_URL ?? '/'}avatars/${name}.webp`;

/**
 * 자막 바에 말하는 등장인물을 보여 주는 표(민재 시안 B안, 피그마 2367:2665 단이 · 2367:2692 두두).
 * - color: 이름 탭 바탕과 자막 바 테두리. tint: 얼굴 칸 바탕.
 * - faceImageUri가 있으면 자막 바 왼쪽 칸에 얼굴을 넣는다. 얼굴은 바 위로 튀어나온다. 없으면 이름 탭과 테두리 색만 바꾼다.
 * - 해설·큐돌이(-SPK-NARRATOR, -SPK-GUIDE)처럼 표에 없는 화자는 흰 자막 바 그대로다.
 * 단이·두두 색은 시안 값이다. 헨젤과 그레텔 인물 색은 시안이 나오기 전까지 쓰는 임시 값이라 여기만 고치면 된다.
 */
export type SceneSpeakerStyle = {
  displayName: string;
  color: string;
  tint: string;
  faceImageUri?: string;
  /**
   * 얼굴 그림 크기와 바 아랫변에서 띄울 거리(1920 기준). 없으면 206×206 정사각형을 바 아랫변에 붙인다.
   * 단이·두두는 민재가 캐릭터 시트에서 오려 낸 시안 그림 그대로라 시안 치수를 쓴다.
   */
  faceBox?: { width: number; height: number; bottom: number };
};

const SCENE_SPEAKERS: Record<string, SceneSpeakerStyle> = {
  'SLEEP-SPK-DANI': { displayName: '단이', color: '#2f7cb0', tint: '#ddf1ff', faceImageUri: avatar('sleep-dani-face'), faceBox: { width: 225, height: 230, bottom: 6 } },
  'SLEEP-SPK-DUDU': { displayName: '두두', color: '#45996c', tint: '#dcf7e8', faceImageUri: avatar('sleep-dudu-face'), faceBox: { width: 204, height: 231, bottom: 6 } },
  'HG-SPK-HANSEL': { displayName: '헨젤', color: '#2f7cb0', tint: '#ddf1ff', faceImageUri: avatar('hansel-cutout') },
  'HG-SPK-GRETEL': { displayName: '그레텔', color: '#c4507a', tint: '#ffe3ee', faceImageUri: avatar('gretel-cutout') },
  'HG-SPK-WITCH': { displayName: '마녀', color: '#6b4c9a', tint: '#ece4f7' },
  'HG-SPK-OLD_WOMAN': { displayName: '할머니', color: '#6b4c9a', tint: '#ece4f7' },
  'HG-SPK-FATHER': { displayName: '아빠', color: '#8a5a2b', tint: '#f5e8d8' },
  'HG-SPK-STEPMOTHER': { displayName: '새엄마', color: '#b4532f', tint: '#fde4da' },
};

/** 지금 줄을 말하는 화자의 자막 바 꾸밈. 이름은 이야기 데이터에 있는 이름을 먼저 쓴다. */
export function sceneSpeakerStyle(speakerId: string | null | undefined, displayName?: string | null): SceneSpeakerStyle | null {
  const found = speakerId ? SCENE_SPEAKERS[speakerId] : undefined;
  if (!found) return null;
  const name = displayName?.trim();
  return name ? { ...found, displayName: name } : found;
}
