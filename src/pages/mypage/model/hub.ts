import { hasKoreanBatchim } from '@/shared/lib';

/**
 * 마이페이지 홈(MY-01) 화면 판단. 화면 없이 테스트할 수 있게 따로 둔다.
 */

/**
 * 아이 카드를 눌러 지금 보는 아이를 바꾼 뒤 잠깐 보이는 알림(MY-03A와 같은 문구).
 * 받침이 있으면 부르는 말로 "이"를 붙인다. "민준" → "민준이로 바꿨어요", "판다판다" → "판다판다로 바꿨어요".
 * 한글로 끝나지 않는 이름은 받침을 알 수 없어 "(으)로"로 둔다.
 */
export function childSwitchedMessage(name: string): string {
  const trimmed = name.trim();
  const last = trimmed.at(-1) ?? '';
  const hangul = /[가-힣]/.test(last);
  if (!hangul) return `${trimmed}(으)로 바꿨어요`;
  return `${trimmed}${hasKoreanBatchim(trimmed) ? '이로' : '로'} 바꿨어요`;
}

/**
 * 우리 아이 카드의 한 줄 칸 수. 시안(본문 1150 폭)은 세 칸이다.
 * 폭이 좁으면 두 칸, 폰 폭이면 한 칸으로 줄여 카드가 너무 좁아지지 않게 한다.
 */
export function childTileColumns(width: number): number {
  if (width <= 0) return 3;
  if (width < 480) return 1;
  if (width < 760) return 2;
  return 3;
}

/**
 * 수업 연결 카드 문구. 시안은 반이 없을 때만 그렸다. 반이 있으면 몇 개 반에 있는지 알린다.
 * 반 목록을 아직 못 받았거나 실패했으면(null) 없다고 단정하지 않고 일반 안내를 보인다.
 */
export function classCardMessage(classCount: number | null): string {
  if (classCount === null) return '선생님께 받은 반 코드로 아이를 반에 연결할 수 있어요.';
  if (classCount <= 0) return '아직 들어간 반이 없어요. 선생님께 받은 반 코드로 아이를 연결해 주세요.';
  return `아이가 반 ${classCount}개에 연결돼 있어요. 반 이름과 선생님은 수업 연결에서 볼 수 있어요.`;
}
