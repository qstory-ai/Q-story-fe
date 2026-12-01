/**
 * 낭독 속도 - 토끼(지금까지 쓰던 0.9배)와 거북이(0.7배) 두 가지만 둔다.
 * 아이 플레이어 햄버거 메뉴의 속도 버튼이 둘을 오간다. 고른 속도는 이 기기에만 남는다.
 */
export type NarrationSpeedKey = 'rabbit' | 'turtle';

export const NARRATION_SPEEDS: readonly { key: NarrationSpeedKey; label: string; glyph: string; rate: number }[] = [
  { key: 'rabbit', label: '토끼 속도', glyph: '🐰', rate: 0.9 },
  { key: 'turtle', label: '거북이 속도', glyph: '🐢', rate: 0.7 },
];

export const DEFAULT_NARRATION_SPEED: NarrationSpeedKey = 'rabbit';

const STORAGE_KEY = 'qstory.reader.narration-speed.v1';

function speedOf(key: NarrationSpeedKey) {
  return NARRATION_SPEEDS.find((speed) => speed.key === key) ?? NARRATION_SPEEDS[0];
}

export function narrationSpeedRate(key: NarrationSpeedKey): number {
  return speedOf(key).rate;
}

export function narrationSpeedLabel(key: NarrationSpeedKey): string {
  return speedOf(key).label;
}

export function narrationSpeedGlyph(key: NarrationSpeedKey): string {
  return speedOf(key).glyph;
}

export function nextNarrationSpeed(key: NarrationSpeedKey): NarrationSpeedKey {
  return key === 'rabbit' ? 'turtle' : 'rabbit';
}

function isSpeedKey(value: unknown): value is NarrationSpeedKey {
  return NARRATION_SPEEDS.some((speed) => speed.key === value);
}

export function loadNarrationSpeed(): NarrationSpeedKey {
  try {
    if (typeof window !== 'undefined') {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (isSpeedKey(saved)) return saved;
    }
  } catch {
    // 프라이빗 모드 등 - 기본 속도로.
  }
  return DEFAULT_NARRATION_SPEED;
}

export function saveNarrationSpeed(key: NarrationSpeedKey): void {
  try {
    if (typeof window !== 'undefined') window.localStorage.setItem(STORAGE_KEY, key);
  } catch {
    // 저장에 실패해도 지금 낭독 속도는 바뀐다.
  }
}
