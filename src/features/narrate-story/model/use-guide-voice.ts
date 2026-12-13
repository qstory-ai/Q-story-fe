import { useEffect, useRef, useState } from 'react';

import type { StoryId } from '@/entities/story-runtime';
import { playNarrationInChunks } from './chunked-narration';

/** 음성 받기가 멈춰도 화면이 붙잡히지 않게 기다리는 최대 시간. 지나면 말하기가 끝난 것으로 본다. */
const MAX_HOLD_MS = 15000;

/**
 * 큐돌이 대사 한 줄을 큐돌이 목소리로 한 번 읽는다(시작 안내, 표지 질문, 마무리 두 줄).
 * 큐돌이 답과 같은 실시간 TTS(/v1/narrations/stream)를 쓴다.
 * 같은 줄(lineKey)은 이 화면이 떠 있는 동안 다시 읽지 않는다. 바로 앞 줄만 기억하면 설계 노트를 열었다 닫을 때처럼
 * 다른 줄을 거쳐 돌아온 경우 같은 말을 또 읽었다(QA 12-12). 그래서 읽은 줄을 모두 기억한다. 시작 화면과 완료 화면처럼 글이 같아도 장면이 다르면 lineKey를 달리 줘서 다시 읽는다. active가 꺼지면(마이크를 켜거나 멈추거나 다음 장면으로 가면) 받던 음성과 재생을 함께 멈춘다.
 * 음성을 못 받으면 두 번까지 다시 받아 보고, 그래도 안 되면 조용히 글만 남긴다.
 * speaking은 음성을 받기 시작해 재생이 끝날 때까지 true다. 자동으로 넘어가는 장면은 이 동안 기다린다.
 * finished는 지금 글을 끝까지 읽었을 때 true다. 그러면 글 읽을 시간을 따로 주지 않고 짧게 쉬고 넘어간다.
 */
export function useGuideVoice({ storyId, speakerId, text, lineKey = text, active }: {
  storyId: string | undefined; speakerId: string | null; text: string; lineKey?: string; active: boolean;
}): { speaking: boolean; finished: boolean } {
  const spoken = useRef(new Set<string>());
  const [speaking, setSpeaking] = useState(false);
  const [finishedKeys, setFinishedKeys] = useState<ReadonlySet<string>>(() => new Set());
  useEffect(() => {
    const done = spoken.current;
    if (!active || !storyId || !speakerId || !text || done.has(lineKey)) return;
    done.add(lineKey);
    const controller = new AbortController();
    let started = false;
    setSpeaking(true);
    const release = setTimeout(() => setSpeaking(false), MAX_HOLD_MS);
    // 120자가 넘는 안내(개요 화면 등)는 한 번에 보내면 서버가 거절해 소리가 나지 않았다. 문장 조각으로 나눠 이어 읽는다.
    void playNarrationInChunks({ storyId: storyId as StoryId, speakerId, text }, controller.signal, { onStarted: () => { started = true; } })
      .catch(() => false)
      .then(played => {
        clearTimeout(release);
        if (controller.signal.aborted) return;
        setSpeaking(false);
        if (played) setFinishedKeys(keys => new Set(keys).add(lineKey));
      });
    return () => {
      clearTimeout(release);
      controller.abort();
      setSpeaking(false);
      // 소리가 나기 전에 끊겼으면(개발 모드 이중 실행, 바로 멈춤) 다음에 다시 읽을 수 있게 한다.
      if (!started) done.delete(lineKey);
    };
  }, [active, storyId, speakerId, text, lineKey]);
  return { speaking, finished: !!text && finishedKeys.has(lineKey) };
}
