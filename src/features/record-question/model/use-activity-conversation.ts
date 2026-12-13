import { useTrialSession } from '@/entities/trial-session';
import { useCallback, useEffect, useRef, useState, type Dispatch } from 'react';

import {
  CompanionChatError, PRE_READING_SCENE_ID, sendCompanionChatMessage, startLiveTranscription, transcribeCompanionChatAudio,
  type CompanionChatAttribution, type CompanionDialogueContext, type LiveTranscription,
} from '@/entities/companion-chat';
import { primeRecorderAudio } from './metering-audio-context';
import { useAudioRecorderAdapter } from './use-audio-recorder';
import { useSpeechAutoStop } from './use-speech-auto-stop';
import { createTranscriptStallTimer } from './transcript-stall';
import type { RecordingResult } from './types';
import type { StoryId } from '@/entities/story-runtime';
import { playNarrationInChunks, REPLY_CHUNK_MERGE_CHARS } from '@/features/narrate-story';
import { STT_STREAMING_ENABLED } from '@/shared/config';
import { playResponseAudio, primeResponseAudio } from '@/shared/lib';
import { useQaRuntime } from '@/shared/qa';

/** 독후 활동 대화에서 말이 끝났다고 보는 무음 길이. 기본(1.5초)보다 길게 기다린다. */
export const ACTIVITY_TRAILING_SILENCE_MS = 2_500;

export type ActivityConversationAction =
  | { type: 'request-mic' | 'listening' | 'transcribing' | 'submit' | 'pause' | 'stop' | 'type' }
  | { type: 'failure' | 'transcribed'; text: string }
  | { type: 'reply'; text: string; wantsToEnd?: boolean; asksForHelp?: boolean; redirected?: boolean; imageJobId?: string;
    /** 말로 한 답을 서버가 맞춤법·띄어쓰기·끝 문장부호만 다듬은 글. 있으면 아이 답 자리에 이 글을 쓴다(QA 12-12). */
    childText?: string };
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
  /** 새 음성 받아쓰기만 자동으로 보낸다. 글쓰기·오류 재시도·최종 작품 확인은 직접 보낸다. */
  autoSubmitVoice?: boolean;
};

/** 실제 녹음/STT → 활동 대화. 취소한 결과는 버린다. */
export function useActivityConversation({ storyId, activity, history, robot, workshop, speakerId, canSpeak, attribution, state, dispatch: activityDispatch, sessionId, voiceSpeakerId, autoSubmitVoice = false }: Props) {
  const qaRuntime = useQaRuntime();
  const append = qaRuntime?.append;
  const scenario = qaRuntime?.scenario;
  const dispatch = useCallback((action: ActivityConversationAction) => {
    activityDispatch(action);
    if (action.type === 'failure') append?.({ role: 'ERROR', text: action.text });
  }, [activityDispatch, append]);
  const initialHistory = useRef(history);
  const seededHistory = useRef(false);
  const simulatedOnce = useRef(false);
  useEffect(() => {
    if (!append || seededHistory.current) return;
    seededHistory.current = true;
    initialHistory.current.forEach(message => append({ ...message, sample: true }));
  }, [append]);
  const sceneId = activity === 'PRE_READING' ? PRE_READING_SCENE_ID : activity;
  const recorder = useAudioRecorderAdapter();
  const { requestPermission, startRecording, stopRecording, finishPcmCapture } = recorder;
  const { childId, tutorStudentId, lessonId } = attribution;
  const [ownId] = useState(() => crypto.randomUUID());
  const trial = useTrialSession();
  const conversationId = sessionId ?? trial?.sessionId(activity) ?? ownId;
  const [partial, setPartial] = useState('');
  const [pendingVoice, setPendingVoice] = useState(false);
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
    setPendingVoice(false);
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

  // Only an approved QA route provides a runtime. Exercise the same reducer and recovery controls without recording or calling AI.
  useEffect(() => {
    if (!scenario || scenario === 'normal' || simulatedOnce.current) return;
    const controller = new AbortController();
    let timeout: ReturnType<typeof setTimeout> | undefined;
    const begin = setTimeout(() => {
      simulatedOnce.current = true;
      cancel();
      requestRef.current = controller;
      dispatch({ type: 'request-mic' });
      if (scenario === 'mic-denied') {
        dispatch({ type: 'failure', text: '마이크를 사용할 수 없어. 마이크 권한을 확인하거나 글로 적어 줘.' });
        return;
      }
      dispatch({ type: 'listening' });
      dispatch({ type: 'transcribing' });
      if (scenario === 'stt-failed') {
        dispatch({ type: 'failure', text: '말을 받아 적지 못했어. 다시 말하거나 글로 적어 줄래?' });
        return;
      }
      const text = '친구들이 서로 도와주면 좋겠어요.';
      dispatch({ type: 'transcribed', text });
      dispatch({ type: 'type' });
      dispatch({ type: 'submit' });
      append?.({ role: 'CHILD', text, sample: true });
      busyRef.current = true;
      timeout = setTimeout(() => {
        if (!controller.signal.aborted) { busyRef.current = false; dispatch({ type: 'failure', text: '답을 준비하는 데 오래 걸리고 있어. 잠시 뒤 다시 보내 줘.' }); }
      }, 8000);
    }, 0);
    return () => { clearTimeout(begin); clearTimeout(timeout); controller.abort(); };
  }, [scenario, append, dispatch, cancel]);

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
      if (!controller.signal.aborted) {
        setPendingVoice(autoSubmitVoice && Boolean(transcript.trim()));
        dispatch({ type: 'transcribed', text: transcript });
      }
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
  }, [storyId, state.paused, state.stage, dispatch, finishPcmCapture, stopMic, sceneId, conversationId, childId, tutorStudentId, lessonId, autoSubmitVoice]);

  /**
   * 큐돌이에게 보내고 답을 받아 읽는다. help가 있으면 아이가 누른 도와줘다(QA 12-11).
   * 도와줘가 실패하면 오류 대신 helpFallback 한 줄로 답한다. 화면은 미리 'thinking'으로 옮겨 둔다.
   */
  const send = useCallback(async (transcript: string, inputMode: 'VOICE' | 'TEXT',
    help?: { step: number; total: number; hint: string }, helpFallback?: string) => {
    if (!storyId) return;
    primeResponseAudio();
    const controller = new AbortController();
    requestRef.current = controller;
    busyRef.current = true;
    append?.({ role: 'CHILD', text: transcript });
    let timedOut = false;
    const timer = setTimeout(() => { timedOut = true; controller.abort(); }, 45_000);
    const speak = (text: string, audio: Parameters<typeof playResponseAudio>[0] | null | undefined, voice?: string | null) => {
      if (!audio && !voice) return;
      const audioController = new AbortController();
      audioRef.current = audioController;
      // 음성을 미뤘으면 답 글을 먼저 보여 주고 음성은 문장 조각으로 나눠 받으며 차례로 읽는다(QA 12-07).
      // 음성 재생 실패가 이미 받은 실제 답을 없애거나 다시 전송하게 만들지는 않는다.
      const played = audio
        ? playResponseAudio(audio, audioController.signal)
        : playNarrationInChunks({ storyId: storyId as StoryId, speakerId: voice ?? '', text },
          audioController.signal, { mergeUpTo: REPLY_CHUNK_MERGE_CHARS });
      void played.catch(() => undefined);
    };
    try {
      const reply = await sendCompanionChatMessage({
        activity, robot, workshop, speakerId, storyId, sceneId, conversationId,
        transcript, inputMode, history,
        childId, tutorStudentId, lessonId,
        deferAudio: true,
        ...(help ? { help } : {}),
      }, controller.signal);
      if (controller.signal.aborted) return;
      if (reply.activity !== activity || reply.fallbackCode || !reply.responseText?.trim()) {
        throw new Error('큐돌이의 답을 준비하지 못했어. 잠시 뒤 다시 보내 줘.');
      }
      append?.({ role: 'CHARACTER', text: reply.responseText });
      dispatch({ type: 'reply', text: reply.responseText, wantsToEnd: reply.dialogue.childWantsToEnd,
        asksForHelp: reply.dialogue.asksForHelp, redirected: reply.safetyMode === 'GENTLE_REDIRECT',
        ...(reply.dialogue.imageJobId ? { imageJobId: reply.dialogue.imageJobId } : {}),
        ...(inputMode === 'VOICE' && reply.dialogue.childTextCorrected && reply.dialogue.childTextCorrected !== transcript.trim()
          ? { childText: reply.dialogue.childTextCorrected } : {}) });
      speak(reply.responseText, reply.audio, voiceSpeakerId || reply.deferredSpeakerId);
    } catch (error) {
      if (controller.signal.aborted && !timedOut) return;
      if (helpFallback) {
        append?.({ role: 'CHARACTER', text: helpFallback });
        dispatch({ type: 'reply', text: helpFallback });
        speak(helpFallback, undefined, voiceSpeakerId);
      } else if (!controller.signal.aborted) dispatch({
        type: 'failure', text: error instanceof Error ? error.message : '큐돌이의 답을 준비하지 못했어. 다시 보내 줘.',
      });
    } finally {
      clearTimeout(timer);
      if (requestRef.current === controller) {
        busyRef.current = false;
        if (timedOut && !helpFallback) dispatch({ type: 'failure', text: '답을 준비하는 데 오래 걸리고 있어. 잠시 뒤 다시 보내 줘.' });
      }
    }
  }, [storyId, dispatch, conversationId, activity, history, robot, workshop, speakerId, sceneId, childId, tutorStudentId, lessonId, voiceSpeakerId, append]);

  const submit = useCallback(async () => {
    if (!storyId || busyRef.current || state.paused || !canSpeak || !state.draft.trim() ||
      !['heard', 'error'].includes(state.stage)) return;
    cancel();
    dispatch({ type: 'submit' });
    await send(state.draft.trim(), state.inputMode);
  }, [storyId, state, canSpeak, cancel, dispatch, send]);

  /**
   * 도와줘. 미리 쓴 도움 대사가 없으니 서버가 앞 질문과 아이 답만 보고 돕는다(자유 도움, total 0).
   * 화면 reducer가 먼저 'thinking'으로 옮긴 뒤 부른다. 실패하면 fallback 한 줄로 답한다.
   */
  const help = useCallback(async (step: number, fallback: string, label = '도와줘') => {
    if (!storyId || state.paused || !canSpeak) return;
    cancel();
    await send(label, 'TEXT', { step: Math.min(Math.max(step, 1), 10), total: 0, hint: '' }, fallback);
  }, [storyId, state.paused, canSpeak, cancel, send]);

  // heard 상태만으로 보내면 멈춤·노트에서 돌아온 지난 답도 다시 전송된다.
  // 이번 녹음에서 성공한 받아쓰기에만 예약하고, 취소·전송을 시작하면 예약을 지운다.
  const autoSubmitting = pendingVoice && autoSubmitVoice && !state.paused && canSpeak
    && state.stage === 'heard' && state.inputMode === 'VOICE' && Boolean(state.draft.trim());
  useEffect(() => {
    if (autoSubmitting) void submit();
  }, [autoSubmitting, submit]);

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
  // 소리 크기로 못 끝낼 때의 안전망 - 받아 적는 글이 4초 동안 늘지 않으면 말이 끝난 것으로 본다.
  // 방 소음을 말소리로 세면 무음 판정이 오지 않아, 표지 첫 마이크처럼 버튼을 눌러야만 끝나던 일이 있었다(QA 12-03).
  const finishMicRef = useRef(finishMic);
  useEffect(() => { finishMicRef.current = finishMic; });
  const listeningNow = state.stage === 'listening' && !state.paused;
  const stallRef = useRef<ReturnType<typeof createTranscriptStallTimer> | null>(null);
  useEffect(() => {
    if (!listeningNow) return;
    const timer = createTranscriptStallTimer(() => void finishMicRef.current());
    stallRef.current = timer;
    return () => { timer.cancel(); if (stallRef.current === timer) stallRef.current = null; };
  }, [listeningNow]);
  useEffect(() => { stallRef.current?.update(partial); }, [partial, listeningNow]);
  const pause = () => { cancel(); dispatch({ type: 'pause' }); };
  const stop = () => { cancel(); dispatch({ type: 'stop' }); };
  const type = () => { cancel(); dispatch({ type: 'type' }); };
  /**
   * 화면이 대화를 끊을 때(이야기 노트 열기, 다른 단계로 넘어가기) 쓴다.
   * 받아쓰기나 답을 기다리던 중이면 그 단계에서 빠져나오게 stop도 보낸다.
   * 예전엔 요청만 끊고 단계는 그대로 둬서, 노트를 닫고 돌아오면 "답을 준비하고 있어"에서 멈춰 있었다(QA 12-02 공룡섬).
   */
  const interrupt = () => {
    const waiting = busyRef.current || ['requesting', 'listening', 'transcribing', 'thinking'].includes(state.stage);
    cancel();
    if (waiting) dispatch({ type: 'stop' });
  };
  return { startMic, finishMic, submit, help, pause, stop, type, cancel: interrupt, partial, reprompted, autoSubmitting };
}
