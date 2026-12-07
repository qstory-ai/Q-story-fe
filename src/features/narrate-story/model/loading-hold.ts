/** 로딩이 끝난 뒤 안내 음성을 마저 들려주려고 로딩 화면을 붙잡아 두는 최대 시간. */
export const LOADING_VOICE_HOLD_MAX_MS = 10_000;

export type LoadingHold = { wasLoading: boolean; held: boolean };

/**
 * 로딩 화면을 더 붙잡을지 정한다.
 * 로딩이 끝나는 순간 안내 음성이 아직 나오고 있으면 붙잡는다. 음성이 끝나면 놓고 다시 붙잡지 않는다.
 * 로딩이 다시 시작되면 처음부터 본다.
 */
export function nextLoadingHold(prev: LoadingHold, loading: boolean, speaking: boolean): LoadingHold {
  if (prev.wasLoading !== loading) return { wasLoading: loading, held: !loading && speaking };
  if (prev.held && !speaking) return { wasLoading: loading, held: false };
  return prev;
}
