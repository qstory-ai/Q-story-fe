import { useEffect, useRef } from 'react';

import type { StoryId } from '@/entities/story-runtime';
import { fetchReplyNarration } from '@/features/narrate-story';
import { playResponseAudio } from '@/shared/lib';

/**
 * 표지 질문을 큐돌이 목소리로 한 번 읽는다(QA: 표지 활동에서 목소리도 나왔으면).
 * 큐돌이 답과 같은 실시간 TTS(/v1/narrations/stream)를 쓰고 목소리는 서버가 질문과 함께 알려 준 캐스트다.
 * 같은 질문은 다시 읽지 않는다. active가 꺼지면(마이크를 켜거나 멈추면) 받던 음성과 재생을 함께 멈춘다.
 * 음성을 못 받으면 조용히 글만 남긴다.
 */
export function useQuestionVoice({ storyId, speakerId, question, active }: {
  storyId: string | undefined; speakerId: string | null; question: string; active: boolean;
}) {
  const spoken = useRef('');
  useEffect(() => {
    if (!active || !storyId || !speakerId || !question || spoken.current === question) return;
    spoken.current = question;
    const controller = new AbortController();
    void fetchReplyNarration({ storyId: storyId as StoryId, speakerId, text: question }, controller.signal)
      .then(audio => (audio && !controller.signal.aborted ? playResponseAudio(audio, controller.signal) : false))
      .catch(() => undefined);
    return () => controller.abort();
  }, [active, storyId, speakerId, question]);
}
