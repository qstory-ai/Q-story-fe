import { useEffect, useRef, useState } from 'react';

import type { StoryId } from '@/entities/story-runtime';
import { fetchReplyNarration } from '@/features/narrate-story';
import { playResponseAudio } from '@/shared/lib';

/** 음성 받기가 멈춰도 화면이 붙잡히지 않게 기다리는 최대 시간. 지나면 말하기가 끝난 것으로 본다. */
const MAX_HOLD_MS = 15000;

/**
 * 큐돌이 대사 한 줄을 큐돌이 목소리로 한 번 읽는다(표지 질문, 마무리 두 줄).
 * 큐돌이 답과 같은 실시간 TTS(/v1/narrations/stream)를 쓰고 목소리는 서버가 질문과 함께 알려 준 캐스트다.
 * 같은 글은 다시 읽지 않는다. active가 꺼지면(마이크를 켜거나 멈추거나 다음 장면으로 가면) 받던 음성과 재생을 함께 멈춘다.
 * 음성을 못 받으면 조용히 글만 남긴다.
 * speaking은 음성을 받기 시작해 재생이 끝날 때까지 true다. 자동으로 넘어가는 장면은 이 동안 기다린다.
 * finished는 지금 글을 끝까지 읽었을 때 true다. 그러면 글 읽을 시간을 따로 주지 않고 짧게 쉬고 넘어간다.
 */
export function useGuideVoice({ storyId, speakerId, text, active }: {
  storyId: string | undefined; speakerId: string | null; text: string; active: boolean;
}): { speaking: boolean; finished: boolean } {
  const spoken = useRef('');
  const [speaking, setSpeaking] = useState(false);
  const [finishedText, setFinishedText] = useState('');
  useEffect(() => {
    if (!active || !storyId || !speakerId || !text || spoken.current === text) return;
    spoken.current = text;
    const controller = new AbortController();
    let started = false;
    setSpeaking(true);
    const release = setTimeout(() => setSpeaking(false), MAX_HOLD_MS);
    void fetchReplyNarration({ storyId: storyId as StoryId, speakerId, text }, controller.signal)
      .then(audio => (audio && !controller.signal.aborted ? playResponseAudio(audio, controller.signal, () => { started = true; }) : false))
      .catch(() => false)
      .then(played => {
        clearTimeout(release);
        if (controller.signal.aborted) return;
        setSpeaking(false);
        if (played) setFinishedText(text);
      });
    return () => {
      clearTimeout(release);
      controller.abort();
      setSpeaking(false);
      // 소리가 나기 전에 끊겼으면(개발 모드 이중 실행, 바로 멈춤) 다음에 다시 읽을 수 있게 한다.
      if (!started) spoken.current = '';
    };
  }, [active, storyId, speakerId, text]);
  return { speaking, finished: !!text && finishedText === text };
}

/** 표지 질문 읽기. 예전 이름을 그대로 둔다. */
export function useQuestionVoice({ storyId, speakerId, question, active }: {
  storyId: string | undefined; speakerId: string | null; question: string; active: boolean;
}) {
  useGuideVoice({ storyId, speakerId, text: question, active });
}
