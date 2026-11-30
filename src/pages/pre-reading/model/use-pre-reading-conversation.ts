import { useCallback, useEffect, useRef, useState, type Dispatch } from 'react';

import {
  CompanionChatError, PRE_READING_SCENE_ID, sendCompanionChatMessage, startLiveTranscription, transcribeCompanionChatAudio,
  type CompanionChatAttribution, type LiveTranscription,
} from '@/entities/companion-chat';
import { primeRecorderAudio, useAudioRecorderAdapter, useSpeechAutoStop, type RecordingResult } from '@/features/record-question';
import { STT_STREAMING_ENABLED } from '@/shared/config';
import { playResponseAudio, primeResponseAudio } from '@/shared/lib';

import { MAX_PRE_READING_TURNS, preReadingHistory, type PreReadingAction, type PreReadingState } from './flow';

type Props = {
  storyId: string | undefined;
  question: string;
  attribution: CompanionChatAttribution;
  state: PreReadingState;
  dispatch: Dispatch<PreReadingAction>;
};

/** 마이크 → 실제 STT → 아이의 확인 → 표지와 이전 대화를 포함한 응답. 취소된 결과는 화면에 적용하지 않는다. */
export function usePreReadingConversation({ storyId, question, attribution, state, dispatch }: Props) {
  const recorder = useAudioRecorderAdapter();
  const { requestPermission, startRecording, stopRecording, finishPcmCapture } = recorder;
  const { childId, tutorStudentId, lessonId } = attribution;
  const [conversationId] = useState(() => crypto.randomUUID());
  const [partial, setPartial] = useState('');
  const requestRef = useRef<AbortController | null>(null);
  const audioRef = useRef<AbortController | null>(null);
  const liveRef = useRef<LiveTranscription | null>(null);
  const busyRef = useRef(false);
  const startingRef = useRef(false);
  const stoppingRef = useRef<Promise<RecordingResult | null> | null>(null);

  const stopMic = useCallback(() => {
    // 무음 감지·버튼·취소가 동시에 와도 MediaRecorder.stop은 한 번만 호출한다.
    if (!stoppingRef.current) {
      stoppingRef.current = stopRecording().finally(() => { stoppingRef.current = null; });
    }
    return stoppingRef.current;
  }, [stopRecording]);
  const cancel = useCallback(() => {
    requestRef.current?.abort();
    requestRef.current = null;
    audioRef.current?.abort();
    audioRef.current = null;
    liveRef.current?.abort();
    liveRef.current = null;
    busyRef.current = false;
    void stopMic();
  }, [stopMic]);
  useEffect(() => cancel, [cancel]);

  const startMic = useCallback(async () => {
    if (!storyId || busyRef.current || startingRef.current || state.paused || state.wantsToEnd ||
      state.turns.length >= MAX_PRE_READING_TURNS ||
      !['ask', 'prompt', 'heard', 'reply', 'error'].includes(state.stage)) return;
    cancel();
    primeRecorderAudio();
    primeResponseAudio();
    const controller = new AbortController();
    requestRef.current = controller;
    busyRef.current = true;
    startingRef.current = true;
    setPartial('');
    dispatch({ type: 'request-mic' });
    try {
      await stopMic();
      if (controller.signal.aborted) return;
      const granted = await requestPermission();
      if (controller.signal.aborted) return;
      if (!granted) throw new Error('마이크를 사용할 수 없어. 마이크 권한을 확인하거나 글로 적어 줘.');
      const live = STT_STREAMING_ENABLED ? startLiveTranscription({
        storyId, sceneId: PRE_READING_SCENE_ID, sessionId: conversationId, childId, tutorStudentId, lessonId,
        onPartial: text => { if (!controller.signal.aborted) setPartial(text); },
      }) : null;
      liveRef.current = live;
      await startRecording(live ? { onPcmFrame: live.push, onPcmUnavailable: live.abort } : undefined);
      if (controller.signal.aborted) { live?.abort(); await stopMic(); return; }
      dispatch({ type: 'listening' });
    } catch (error) {
      liveRef.current?.abort();
      liveRef.current = null;
      if (!controller.signal.aborted) dispatch({
        type: 'failure', text: error instanceof Error ? error.message : '녹음을 시작하지 못했어. 다시 말하거나 글로 적어 줘.',
      });
    } finally {
      startingRef.current = false;
      if (requestRef.current === controller) busyRef.current = false;
    }
  }, [storyId, state.paused, state.stage, state.wantsToEnd, state.turns.length, cancel, requestPermission, startRecording, stopMic, dispatch,
    conversationId, childId, tutorStudentId, lessonId]);

  const finishMic = useCallback(async () => {
    if (!storyId || busyRef.current || state.paused || state.stage !== 'listening') return;
    busyRef.current = true;
    const controller = requestRef.current;
    if (!controller || controller.signal.aborted) { busyRef.current = false; return; }
    const live = liveRef.current;
    liveRef.current = null;
    dispatch({ type: 'transcribing' });
    let timedOut = false;
    const timer = setTimeout(() => { timedOut = true; controller.abort(); live?.abort(); }, 30_000);
    try {
      const liveFinal = live ? finishPcmCapture().then(() => live.finish()) : Promise.resolve(null);
      const recording = await stopMic();
      let transcript = await liveFinal;
      if (controller.signal.aborted) return;
      if (!transcript) {
        if (!recording?.uploadBlob?.size) throw new Error('말소리가 들리지 않았어. 다시 말해 줄래?');
        transcript = await transcribeCompanionChatAudio({
          storyId, sceneId: PRE_READING_SCENE_ID, sessionId: conversationId,
          audioBlob: recording.uploadBlob, mimeType: recording.mimeType, childId, tutorStudentId, lessonId,
        }, controller.signal);
      }
      if (!controller.signal.aborted) dispatch({ type: 'transcribed', text: transcript });
    } catch (error) {
      if (!controller.signal.aborted) dispatch({
        type: 'failure', text: error instanceof CompanionChatError
          ? error.message : '말을 받아 적지 못했어. 다시 말하거나 글로 적어 줄래?',
      });
    } finally {
      clearTimeout(timer);
      live?.abort();
      if (requestRef.current === controller) {
        busyRef.current = false;
        if (timedOut) dispatch({ type: 'failure', text: '받아쓰기가 오래 걸리고 있어. 다시 말하거나 글로 적어 줘.' });
      }
    }
  }, [storyId, state.paused, state.stage, dispatch, finishPcmCapture, stopMic, conversationId, childId, tutorStudentId, lessonId]);

  const submit = useCallback(async () => {
    if (!storyId || busyRef.current || state.paused || !state.draft.trim() ||
      !['heard', 'error'].includes(state.stage)) return;
    cancel();
    primeResponseAudio();
    const controller = new AbortController();
    requestRef.current = controller;
    busyRef.current = true;
    dispatch({ type: 'submit' });
    let timedOut = false;
    const timer = setTimeout(() => { timedOut = true; controller.abort(); }, 45_000);
    try {
      const reply = await sendCompanionChatMessage({
        activity: 'PRE_READING', storyId, sceneId: PRE_READING_SCENE_ID, conversationId,
        transcript: state.draft.trim(), inputMode: state.inputMode, history: preReadingHistory(state, question),
        childId, tutorStudentId, lessonId,
      }, controller.signal);
      if (controller.signal.aborted) return;
      if (reply.activity !== 'PRE_READING' || reply.fallbackCode || !reply.responseText?.trim()) {
        throw new Error('큐돌이의 답을 준비하지 못했어. 잠시 뒤 다시 보내 줘.');
      }
      dispatch({ type: 'reply', text: reply.responseText, wantsToEnd: reply.dialogue.childWantsToEnd });
      if (reply.audio) {
        const audioController = new AbortController();
        audioRef.current = audioController;
        // 음성 재생 실패가 이미 받은 실제 답을 없애거나 다시 전송하게 만들지는 않는다.
        void playResponseAudio(reply.audio, audioController.signal).catch(() => undefined);
      }
    } catch (error) {
      if (!controller.signal.aborted) dispatch({
        type: 'failure', text: error instanceof Error ? error.message : '큐돌이의 답을 준비하지 못했어. 다시 보내 줘.',
      });
    } finally {
      clearTimeout(timer);
      if (requestRef.current === controller) {
        busyRef.current = false;
        if (timedOut) dispatch({ type: 'failure', text: '답을 준비하는 데 오래 걸리고 있어. 잠시 뒤 다시 보내 줘.' });
      }
    }
  }, [storyId, state, cancel, dispatch, conversationId, question, childId, tutorStudentId, lessonId]);

  const giveUp = useCallback(() => {
    cancel();
    dispatch({ type: 'failure', text: '말소리가 들리지 않았어. 준비되면 다시 말하거나 글로 적어 줘.' });
  }, [cancel, dispatch]);
  const { reprompted } = useSpeechAutoStop(recorder, {
    enabled: state.stage === 'listening' && !state.paused,
    onSpeechEnd: () => void finishMic(),
    onGiveUp: giveUp,
  });
  const pause = () => { cancel(); dispatch({ type: 'pause' }); };
  const stop = () => { cancel(); dispatch({ type: 'stop' }); };
  const type = () => { cancel(); dispatch({ type: 'type' }); };
  return { startMic, finishMic, submit, pause, stop, type, cancel, partial, reprompted };
}
