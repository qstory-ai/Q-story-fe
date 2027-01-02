/**
 * 동화·모험 플레이어는 16:9 삽화와 1920 기준 배치라 휴대폰에서는 그림과 자막이 작게 보인다.
 * 패드를 권장한다는 말이 FAQ에만 있어서 폰으로 들어온 보호자가 많았다(지명 01-02).
 * 그래서 플레이어에 들어갈 때 화면이 휴대폰 크기면 안내를 한 번 띄운다. 막지는 않는다.
 */

/**
 * 짧은 변이 이보다 작으면 휴대폰으로 본다. 가로로 돌려도 짧은 변은 그대로라 방향과 상관없이 같다.
 * 휴대폰은 360~440, 아이패드 미니는 744, 갤럭시탭은 800 이상이라 그 사이에서 가른다.
 */
export const PHONE_SHORT_SIDE_MAX = 600;

/** 한 번 "계속 볼게요"를 누르면 이 창(탭)에서는 다시 띄우지 않는다. */
export const PHONE_NOTICE_DISMISS_KEY = 'qstory.phoneScreenNotice.dismissed';

export function isPhoneSized(width: number, height: number): boolean {
  if (width <= 0 || height <= 0) return false;
  return Math.min(width, height) < PHONE_SHORT_SIDE_MAX;
}

export function shouldShowPhoneNotice(input: {
  width: number;
  height: number;
  isNativePlatform: boolean;
  dismissed: boolean;
}): boolean {
  // 태블릿 앱은 패드에서만 깐다. 창 크기를 잘못 재는 순간이 있어도 띄우지 않는다.
  if (input.isNativePlatform || input.dismissed) return false;
  return isPhoneSized(input.width, input.height);
}

export function readPhoneNoticeDismissed(): boolean {
  try {
    return globalThis.sessionStorage?.getItem(PHONE_NOTICE_DISMISS_KEY) === '1';
  } catch {
    return false;
  }
}

export function savePhoneNoticeDismissed(): void {
  try {
    globalThis.sessionStorage?.setItem(PHONE_NOTICE_DISMISS_KEY, '1');
  } catch {
    // 시크릿 창 등에서 저장이 막혀도 이번 화면에서는 닫힌다.
  }
}
