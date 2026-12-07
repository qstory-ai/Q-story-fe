import { useEffect, useState } from 'react';

import { LOADING_VOICE_HOLD_MAX_MS, nextLoadingHold, type LoadingHold } from './loading-hold';
import { useGuideVoice } from './use-guide-voice';

/**
 * "만드는 중" 화면의 안내 한 줄을 읽고, 로딩이 일찍 끝나도 그 줄을 끝까지 들려준다(QA 12-07).
 * 예전에는 로딩이 끝나 화면이 바뀌면 안내 음성도 중간에 끊겼다.
 * showLoading: 로딩 화면을 보여 줄지. 로딩 중이거나, 로딩은 끝났지만 안내를 아직 읽는 중이면 true다.
 * holding: 로딩은 끝났고 안내를 마저 읽느라 붙잡고 있는 중. 붙잡는 시간은 최대 LOADING_VOICE_HOLD_MAX_MS다.
 * 멈추기 등으로 active가 꺼지면 음성이 멈추고 바로 놓는다.
 */
export function useLoadingGuideVoice({ storyId, speakerId, text, lineKey = text, loading, active, maxHoldMs = LOADING_VOICE_HOLD_MAX_MS }: {
  storyId: string | undefined; speakerId: string | null; text: string; lineKey?: string; loading: boolean; active: boolean; maxHoldMs?: number;
}): { showLoading: boolean; holding: boolean } {
  const [hold, setHold] = useState<LoadingHold>({ wasLoading: loading, held: false });
  const { speaking } = useGuideVoice({ storyId, speakerId, text, lineKey: `loading:${lineKey}`, active: active && (loading || hold.held) });
  const next = nextLoadingHold(hold, loading, speaking);
  // 렌더 중에 바로 고친다. 효과에서 고치면 로딩이 끝난 렌더가 한 번 커밋되면서 음성이 먼저 끊긴다.
  if (next !== hold) setHold(next);
  useEffect(() => {
    if (!hold.held) return;
    const timer = setTimeout(() => setHold(current => ({ ...current, held: false })), maxHoldMs);
    return () => clearTimeout(timer);
  }, [hold.held, maxHoldMs]);
  return { showLoading: loading || next.held, holding: next.held };
}
