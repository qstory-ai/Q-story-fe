import { useCallback, useEffect, useRef, useState } from 'react';

import { primeResponseAudio } from '@/shared/lib';
import type { StoryId } from '@/entities/story-runtime';
import { CompanionChatError, transcribeCompanionChatAudio } from '@/entities/companion-chat';
import { playNarrationInChunks, REPLY_CHUNK_MERGE_CHARS } from '@/features/narrate-story';
import { primeRecorderAudio, useAudioRecorderAdapter, useSpeechAutoStop } from '@/features/record-question';

export type VoiceStage = 'idle' | 'listening' | 'transcribing';

const TRANSCRIBE_TIMEOUT_MS = 30_000;

/**
 * 모험 화면의 마이크와 목소리.
 * - toggle(): 한 번 누르면 듣고, 한 번 더 누르면(또는 말이 끝나 조용해지면) 받아 적어 onText로 넘긴다.
 * - 받아쓰기는 독후 활동과 같은 /v1/companion-chat/transcriptions/base64다. 이번 주 동화를 storyId로 보낸다.
 * - 못 듣거나 못 받아 적으면 onError에 아이에게 보일 한 줄을 준다. 화면은 글로 쓰기를 권한다.
 * - speak(): 동글이·큐돌이 답을 그 목소리로 읽는다. 새로 말하거나 마이크를 누르면 읽던 건 멈춘다.
 */
export function useAdventureVoice({
  storyId,
  sceneId,
  enabled,
  onText,
  onError,
}: {
  storyId: string | null;
  sceneId: string;
  enabled: boolean;
  onText: (text: string) => void;
  onError: (message: string) => void;
}) {
  const recorder = useAudioRecorderAdapter();
  const { requestPermission, startRecording, stopRecording, resetRecording } = recorder;
  const [stage, setStage] = useState<VoiceStage>('idle');
  const [speaking, setSpeaking] = useState(false);
  const requestRef = useRef<AbortController | null>(null);
  const speechRef = useRef<AbortController | null>(null);
  const handlers = useRef({ onText, onError });
  useEffect(() => {
    handlers.current = { onText, onError };
  });

  const stopSpeaking = useCallback(() => {
    speechRef.current?.abort();
    speechRef.current = null;
    setSpeaking(false);
  }, []);

  const cancel = useCallback(() => {
    requestRef.current?.abort();
    requestRef.current = null;
    void stopRecording().catch(() => null);
    resetRecording();
    setStage('idle');
  }, [resetRecording, stopRecording]);

  const start = useCallback(async () => {
    if (!storyId) {
      handlers.current.onError('지금은 목소리를 들을 수 없어. 글로 적어 줄래?');
      return;
    }
    stopSpeaking();
    primeRecorderAudio();
    primeResponseAudio();
    const controller = new AbortController();
    requestRef.current = controller;
    setStage('listening');
    try {
      const granted = await requestPermission();
      if (controller.signal.aborted) return;
      if (!granted) throw new Error('마이크를 쓸 수 없어. 마이크 권한을 확인하거나 글로 적어 줘.');
      await startRecording();
      if (controller.signal.aborted) await stopRecording().catch(() => null);
    } catch (error) {
      if (controller.signal.aborted) return;
      requestRef.current = null;
      setStage('idle');
      handlers.current.onError(error instanceof Error ? error.message : '녹음을 시작하지 못했어. 글로 적어 줄래?');
    }
  }, [requestPermission, startRecording, stopRecording, stopSpeaking, storyId]);

  const finish = useCallback(async () => {
    const controller = requestRef.current;
    if (!controller || controller.signal.aborted || !storyId) return;
    setStage('transcribing');
    const timer = setTimeout(() => controller.abort(), TRANSCRIBE_TIMEOUT_MS);
    try {
      const recording = await stopRecording();
      if (!recording?.uploadBlob?.size) throw new CompanionChatError('말소리가 들리지 않았어. 다시 말해 줄래?');
      const text = await transcribeCompanionChatAudio(
        { storyId, sceneId, audioBlob: recording.uploadBlob, mimeType: recording.mimeType },
        controller.signal,
      );
      if (controller.signal.aborted) return;
      handlers.current.onText(text.trim());
    } catch (error) {
      handlers.current.onError(
        controller.signal.aborted
          ? '받아 적는 게 오래 걸렸어. 다시 말하거나 글로 적어 줘.'
          : error instanceof CompanionChatError
            ? error.message
            : '말을 받아 적지 못했어. 다시 말하거나 글로 적어 줄래?',
      );
    } finally {
      clearTimeout(timer);
      if (requestRef.current === controller) requestRef.current = null;
      resetRecording();
      setStage('idle');
    }
  }, [resetRecording, sceneId, stopRecording, storyId]);

  const toggle = useCallback(() => {
    if (stage === 'idle') void start();
    else if (stage === 'listening') void finish();
  }, [finish, stage, start]);

  useSpeechAutoStop(recorder, {
    enabled: enabled && stage === 'listening' && recorder.isRecording,
    trailingSilenceMs: 2_500,
    onSpeechEnd: () => void finish(),
    onGiveUp: () => {
      cancel();
      handlers.current.onError('말소리가 들리지 않았어. 준비되면 다시 눌러 줘.');
    },
  });

  const speak = useCallback(
    async (text: string, speakerId: string) => {
      stopSpeaking();
      if (!storyId || !text.trim()) return;
      const controller = new AbortController();
      speechRef.current = controller;
      setSpeaking(true);
      try {
        await playNarrationInChunks({ storyId: storyId as StoryId, speakerId, text }, controller.signal, { mergeUpTo: REPLY_CHUNK_MERGE_CHARS });
      } catch {
        // 목소리가 안 나와도 말풍선은 보인다.
      } finally {
        if (speechRef.current === controller) {
          speechRef.current = null;
          setSpeaking(false);
        }
      }
    },
    [stopSpeaking, storyId],
  );

  // 화면을 떠나거나 멈추면 듣기와 읽기를 둘 다 접는다.
  // 녹음기(외부 장치)를 끄면서 단계도 idle로 돌린다. 외부 시스템과 맞추는 용도라 이 규칙은 일부러 넘긴다.
  useEffect(() => {
    if (enabled) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    cancel();
    stopSpeaking();
  }, [cancel, enabled, stopSpeaking]);
  useEffect(() => () => {
    requestRef.current?.abort();
    speechRef.current?.abort();
  }, []);

  return { stage, speaking, toggle, cancel, speak, stopSpeaking };
}
