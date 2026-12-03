import { useCallback, useEffect, useRef, useState, type Dispatch } from 'react';

import {
  CompanionChatError, PRE_READING_SCENE_ID, sendCompanionChatMessage, startLiveTranscription, transcribeCompanionChatAudio,
  type CompanionChatAttribution, type CompanionDialogueContext, type LiveTranscription,
} from '@/entities/companion-chat';
import { primeRecorderAudio } from './metering-audio-context';
import { useAudioRecorderAdapter } from './use-audio-recorder';
import { useSpeechAutoStop } from './use-speech-auto-stop';
import type { RecordingResult } from './types';
import type { StoryId } from '@/entities/story-runtime';
import { fetchReplyNarration } from '@/features/narrate-story';
import { STT_STREAMING_ENABLED } from '@/shared/config';
import { playResponseAudio, primeResponseAudio } from '@/shared/lib';

/** 독후 활동 대화에서 말이 끝났다고 보는 무음 길이. 기본(1.5초)보다 길게 기다린다. */
export const ACTIVITY_TRAILING_SILENCE_MS = 2_500;

export type ActivityConversationAction =
  | { type: 'request-mic' | 'listening' | 'transcribing' | 'submit' | 'pause' | 'stop' | 'type' }
  | { type: 'failure' | 'transcribed'; text: string }
  | { type: 'reply'; text: string; wantsToEnd?: boolean; asksForHelp?: boolean; redirected?: boolean; imageJobId?: string };
export type ActivityConversationState = {
  stage: string; paused: boolean; draft: string; inputMode: 'VOICE' | 'TEXT';
};
type Props = {
  storyId: string | undefined;
  activity: 'PRE_READING' | 'ROBOT' | 'REPORTER' | 'AUTHOR';
  workshop?: CompanionDialogueContext['workshop'];
  speakerId?: string;
  history: NonNullable<CompanionDialogueContext['history']>;
  robot?: CompanionDialogueContext['robot'];
  canSpeak: boolean;
  attribution: CompanionChatAttribution;
  state: ActivityConversationState;
  dispatch: Dispatch<ActivityConversationAction>;
  /** 활동 결과와 같은 세션으로 원장에 남기려면 useActivityWork의 sessionId를 넘긴다. */
  sessionId?: string;
  /**
   * 큐돌이 답을 읽을 목소리(캐스트 speakerId). 서버에는 늘 음성을 미루라고(deferAudio) 해서 답 글을 먼저 받고,
   * 음성은 따로 스트리밍한다. 이 값을 넘기면 이 목소리로, 안 넘기면 서버가 알려 준 목소리(기자는 인터뷰 상대,
   * 나머지는 내레이터)로 읽는다. 예전엔 목소리를 모르면 서버가 음성까지 만든 뒤 한 번에 받아 한 턴이 10초씩 걸렸다.
   */
  voiceSpeakerId?: string | null;
};

/** 실제 녹음/STT → 아이의 확인 → 활동 대화. 취소한 결과는 버린다. */
export function useActivityConversation({ storyId, activity, history, robot, workshop, speakerId, canSpeak, attribution, state, dispatch, sessionId, voiceSpeakerId }: Props) {
  const sceneId = activity === 'PRE_READING' ? PRE_READING_SCENE_ID : activity;
  const recorder = useAudioRecorderAdapter();
  const { requestPermission, startRecording, stopRecording, finishPcmCapture } = recorder;
  const { childId, tutorStudentId, lessonId } = attribution;
  const [ownId] = useState(() => crypto.randomUUID());
  const conversationId = sessionId ?? ownId;
  const [partial, setPartial] = useState('');
  const requestRef = useRef<AbortController | null>(null);
  const audioRef = useRef<AbortController | null>(null);
  const lastAudio = useRef<((signal: AbortSignal, onReady: () => void) => Promise<boolean>) | null>(null);
  const [audioError, setAudioError] = useState(false);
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
    lastAudio.current = null;
    setAudioError(false);
    liveRef.current?.abort();
    liveRef.current = null;
    busyRef.current = false;
    void stopMic();
  }, [stopMic]);
  useEffect(() => cancel, [cancel]);

  const retryAudio = useCallback(async () => {
    if (!lastAudio.current) return;
    primeResponseAudio();
    audioRef.current?.abort();
    const controller = new AbortController();
    audioRef.current = controller;
    setAudioError(false);
    let timedOut = false;
    const timer = setTimeout(() => { timedOut = true; controller.abort(); }, 30_000);
    try {
      const played = await lastAudio.current(controller.signal, () => clearTimeout(timer));
      if (audioRef.current === controller && (!controller.signal.aborted || timedOut)) setAudioError(!played || timedOut);
    } catch {
      if (audioRef.current === controller && (!controller.signal.aborted || timedOut)) setAudioError(true);
    } finally {
      clearTimeout(timer);
      if (audioRef.current === controller) audioRef.current = null;
    }
  }, []);

  const startMic = useCallback(async () => {
    if (!storyId || busyRef.current || startingRef.current || state.paused || !canSpeak ||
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
        storyId, sceneId, sessionId: conversationId, childId, tutorStudentId, lessonId,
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
  }, [storyId, state.paused, state.stage, canSpeak, sceneId, cancel, requestPermission, startRecording, stopMic, dispatch,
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
          storyId, sceneId, sessionId: conversationId,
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
  }, [storyId, state.paused, state.stage, dispatch, finishPcmCapture, stopMic, sceneId, conversationId, childId, tutorStudentId, lessonId]);

  const submit = useCallback(async () => {
    if (!storyId || busyRef.current || state.paused || !canSpeak || !state.draft.trim() ||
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
        activity, robot, workshop, speakerId, storyId, sceneId, conversationId,
        transcript: state.draft.trim(), inputMode: state.inputMode, history,
        childId, tutorStudentId, lessonId,
        deferAudio: true,
      }, controller.signal);
      if (controller.signal.aborted) return;
      if (reply.activity !== activity || reply.fallbackCode || !reply.responseText?.trim()) {
        throw new Error('큐돌이의 답을 준비하지 못했어. 잠시 뒤 다시 보내 줘.');
      }
      dispatch({ type: 'reply', text: reply.responseText, wantsToEnd: reply.dialogue.childWantsToEnd,
        asksForHelp: reply.dialogue.asksForHelp, redirected: reply.safetyMode === 'GENTLE_REDIRECT',
        ...(reply.dialogue.imageJobId ? { imageJobId: reply.dialogue.imageJobId } : {}) });
      const voice = voiceSpeakerId || reply.deferredSpeakerId;
      // Replay fetches fresh audio only. It never re-sends the child's answer or creates another dialogue turn.
      lastAudio.current = async (signal, onReady) => {
        const ready = reply.audio ?? (voice ? await fetchReplyNarration({ storyId: storyId as StoryId, speakerId: voice, text: reply.responseText }, signal) : null);
        onReady(); // The timeout bounds preparation, not the child's time listening to a long answer.
        return ready && !signal.aborted ? playResponseAudio(ready, signal) : false;
      };
      void retryAudio();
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
  }, [storyId, state, canSpeak, cancel, dispatch, conversationId, activity, history, robot, workshop, speakerId, sceneId, childId, tutorStudentId, lessonId, voiceSpeakerId, retryAudio]);

  const giveUp = useCallback(() => {
    cancel();
    dispatch({ type: 'failure', text: '말소리가 들리지 않았어. 준비되면 다시 말하거나 글로 적어 줘.' });
  }, [cancel, dispatch]);
  const { reprompted } = useSpeechAutoStop(recorder, {
    enabled: state.stage === 'listening' && !state.paused,
    // 독후 활동은 아이가 생각하며 말하다 잠깐 멈추는 일이 잦다. 1.5초 무음이면 끊던 것을 2.5초로 늘렸다(QA 12-02).
    trailingSilenceMs: ACTIVITY_TRAILING_SILENCE_MS,
    onSpeechEnd: () => void finishMic(),
    onGiveUp: giveUp,
  });
  const pause = () => { cancel(); dispatch({ type: 'pause' }); };
  const stop = () => { cancel(); dispatch({ type: 'stop' }); };
  const type = () => { cancel(); dispatch({ type: 'type' }); };
  /**
   * 화면이 대화를 끊을 때(이야기 노트 열기, 다른 단계로 넘어가기) 쓴다.
   * 받아쓰기나 답을 기다리던 중이면 그 단계에서 빠져나오게 stop도 보낸다.
   * 예전엔 요청만 끊고 단계는 그대로 둬서, 노트를 닫고 돌아오면 "답을 준비하고 있어"에서 멈춰 있었다(QA 12-02 공룡섬).
   */
  const interrupt = () => {
    const waiting = busyRef.current;
    cancel();
    if (waiting) dispatch({ type: 'stop' });
  };
  return { startMic, finishMic, submit, pause, stop, type, cancel: interrupt, partial, reprompted, audioError, retryAudio };
}
