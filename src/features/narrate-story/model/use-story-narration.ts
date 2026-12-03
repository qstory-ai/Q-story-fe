import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import type { AudioSource } from '@/entities/story';
import type { StoryId } from '@/entities/story-runtime';

import {
  useDeviceSpeechNarration,
  type NarrationRequest,
} from './use-device-speech-narration';
import { exposedNarrationProgress } from './narration-progress';
import { getLineNarration } from './line-narration';
import { isQdoriSpeaker } from './qdori-voice';
import { playResponseAudio, pauseActivePlayback, resumeActivePlayback } from '@/shared/lib';

/**
 * 녹음된 낭독을 트는 기본 속도. 아이가 따라 듣기에 원본이 빨라서 0.9배로 늦춘다(음높이는 브라우저가 그대로 지킨다).
 * 플레이어 메뉴에서 거북이를 고르면 rate 인자로 더 느린 속도가 들어온다(model/narration-speed).
 * 자막은 재생 위치 비율로 움직여서 속도를 바꿔도 낭독과 어긋나지 않는다.
 */
export const FIXED_NARRATION_RATE = 0.9;

type FixedPlayback = {
  generation: number;
  requestId: string;
  started: boolean;
  timeoutId: ReturnType<typeof setTimeout> | null;
  remainingMillis: number;
  startedAt: number;
  resolve: () => void;
  reject: (error: Error) => void;
};

function interruptedError() {
  const error = new Error('낭독이 중단됐어요.');
  error.name = 'AbortError';
  return error;
}

const preloadCache = new Map<string, Promise<void>>();

export function preloadFixedNarration(
  requestIds: readonly string[],
  fixedNarrationAssets: Readonly<Record<string, AudioSource>>,
) {
  for (const requestId of requestIds) {
    const uri = fixedNarrationAssets[requestId]?.uri;
    if (!uri || preloadCache.has(uri)) {
      continue;
    }
    const pending = fetch(uri, { cache: 'force-cache' })
      .then((response) => {
        if (!response.ok) {
          throw new Error(`preload failed: ${response.status}`);
        }
      })
      .catch(() => {
        preloadCache.delete(uri);
      });
    preloadCache.set(uri, pending);
  }
}

export function useStoryNarration(
  fixedNarrationAssets: Readonly<Record<string, AudioSource>>,
  storyId: StoryId,
  rate: number = FIXED_NARRATION_RATE,
) {
  const {
    speak: speakDevice,
    stop: stopDevice,
    pause: pauseDevice,
    resume: resumeDevice,
    state: deviceState,
  } = useDeviceSpeechNarration();
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const rateRef = useRef(rate);
  const generationRef = useRef(0);
  const pendingRef = useRef<FixedPlayback | null>(null);
  const liveAbortRef = useRef<AbortController | null>(null);
  // 'live' = 고정 오디오가 없어서 그 자리에서 오픈라우터 TTS를 불러 재생 중인 상태.
  const [activeSource, setActiveSource] =
    useState<'fixed' | 'live' | 'device' | null>(null);
  const [fixedPlaying, setFixedPlaying] = useState(false);
  const [fixedPaused, setFixedPaused] = useState(false);
  const [fixedError, setFixedError] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);
  // progress가 어느 대사의 진행률인지 - 다음 대사를 준비하는 동안(재생 전) 자막은 아직 앞 대사인데 진행률만 0으로
  // 돌아가면 앞 대사의 첫 줄이 잠깐 다시 뜬다. 자막 대사와 진행률 주인이 다르면 앞 대사의 끝(1)으로 본다.
  const [progressRequestId, setProgressRequestId] = useState<string | null>(null);
  const [captionRequestId, setCaptionRequestId] = useState<string | null>(null);
  const [liveSpeaking, setLiveSpeaking] = useState(false);
  const [livePaused, setLivePaused] = useState(false);
  const [liveProgress, setLiveProgress] = useState(0);

  const settleFixed = useCallback((error?: Error) => {
    const pending = pendingRef.current;
    if (!pending) {
      return;
    }
    if (pending.timeoutId) {
      clearTimeout(pending.timeoutId);
    }
    pendingRef.current = null;
    setFixedPlaying(false);
    setFixedPaused(false);
    setActiveSource(null);
    if (error) {
      pending.reject(error);
    } else {
      setProgress(1);
      pending.resolve();
    }
  }, []);

  const armTimeout = useCallback(
    (pending: FixedPlayback) => {
      pending.startedAt = Date.now();
      pending.timeoutId = setTimeout(() => {
        if (pendingRef.current?.generation !== pending.generation) {
          return;
        }
        audioRef.current?.pause();
        settleFixed(
          new Error('고정 낭독 완료 신호를 기다리는 시간이 초과됐어요.'),
        );
      }, Math.max(1_000, pending.remainingMillis));
    },
    [settleFixed],
  );

  useEffect(() => {
    const audio = new Audio();
    audio.preload = 'auto';
    audio.setAttribute('playsinline', '');
    // load()는 속도를 defaultPlaybackRate로 되돌리므로 둘 다 맞춰 둔다.
    audio.defaultPlaybackRate = rateRef.current;
    audio.playbackRate = rateRef.current;
    audio.preservesPitch = true;
    audioRef.current = audio;

    const onPlaying = () => {
      const pending = pendingRef.current;
      if (!pending) {
        return;
      }
      pending.started = true;
      setCaptionRequestId(pending.requestId);
      setFixedPlaying(true);
      setFixedPaused(false);
      setFixedError(null);
    };
    const onPause = () => {
      if (pendingRef.current && !audio.ended) {
        setFixedPlaying(false);
      }
    };
    const onTimeUpdate = () => {
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        setProgress(Math.max(0, Math.min(1, audio.currentTime / audio.duration)));
      }
    };
    const onEnded = () => {
      if (pendingRef.current?.started) {
        settleFixed();
      }
    };
    const onError = () => {
      if (!pendingRef.current) {
        return;
      }
      const error = new Error('Safari에서 고정 낭독 음성을 재생하지 못했어요.');
      setFixedError(error.message);
      settleFixed(error);
    };

    audio.addEventListener('playing', onPlaying);
    audio.addEventListener('pause', onPause);
    audio.addEventListener('timeupdate', onTimeUpdate);
    audio.addEventListener('ended', onEnded);
    audio.addEventListener('error', onError);
    return () => {
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
      audio.removeEventListener('playing', onPlaying);
      audio.removeEventListener('pause', onPause);
      audio.removeEventListener('timeupdate', onTimeUpdate);
      audio.removeEventListener('ended', onEnded);
      audio.removeEventListener('error', onError);
      audioRef.current = null;
      settleFixed(interruptedError());
    };
  }, [settleFixed]);

  // 속도를 바꾸면 지금 읽는 대사부터 바로 그 속도로 읽는다. load()가 되돌리지 않게 기본값도 같이 바꾼다.
  useEffect(() => {
    rateRef.current = rate;
    const audio = audioRef.current;
    if (!audio) return;
    audio.defaultPlaybackRate = rate;
    audio.playbackRate = rate;
  }, [rate]);

  const stopFixed = useCallback(() => {
    generationRef.current += 1;
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
      audio.currentTime = 0;
    }
    setProgress(0);
    settleFixed(interruptedError());
  }, [settleFixed]);

  const stop = useCallback(async () => {
    stopFixed();
    setActiveSource(null);
    liveAbortRef.current?.abort(interruptedError());
    liveAbortRef.current = null;
    setLiveSpeaking(false);
    setLiveProgress(0);
    await stopDevice();
  }, [stopDevice, stopFixed]);

  const playFixed = useCallback(
    (request: NarrationRequest, source: AudioSource) => {
      const audio = audioRef.current;
      const uri = source.uri;
      if (!audio || !uri) {
        return Promise.reject(
          new Error('고정 낭독 음성 주소를 준비하지 못했어요.'),
        );
      }

      generationRef.current += 1;
      const generation = generationRef.current;
      audio.pause();
      settleFixed(interruptedError());
      setActiveSource('fixed');
      setFixedPlaying(false);
      setFixedPaused(false);
      setFixedError(null);
      setProgress(0);
      setProgressRequestId(request.id);

      return new Promise<void>((resolve, reject) => {
        const timeoutMillis = Math.min(
          120_000,
          // 느리게 읽으면 그만큼 오래 걸리니 완료 신호를 기다리는 시간도 늘린다.
          Math.max(20_000, (request.text.length * 300 * FIXED_NARRATION_RATE) / rateRef.current),
        );
        const pending: FixedPlayback = {
          generation,
          requestId: request.id,
          started: false,
          timeoutId: null,
          remainingMillis: timeoutMillis,
          startedAt: Date.now(),
          resolve,
          reject,
        };
        pendingRef.current = pending;
        armTimeout(pending);

        audio.src = uri;
        audio.currentTime = 0;
        audio.load();
        audio.playbackRate = rateRef.current;
        audio.play().catch((error: unknown) => {
          if (pendingRef.current?.generation !== generation) {
            return;
          }
          const playbackError =
            error instanceof Error
              ? error
              : new Error('고정 낭독 음성을 시작하지 못했어요.');
          setFixedError(playbackError.message);
          settleFixed(playbackError);
        });
      });
    },
    [armTimeout, settleFixed],
  );

  // 고정 오디오가 없는 대사(주로 아이 이름이 들어간 문장)를 그 자리에서 오픈라우터 TTS로
  // 만들어 재생한다 - 목소리가 고정 낭독과 이어지도록, 기기 TTS보다 먼저 시도한다.
  const speakLive = useCallback(
    async (request: NarrationRequest) => {
      const audio = await getLineNarration({
        storyId,
        speakerId: request.speakerId,
        text: request.text,
      });
      if (!audio) {
        return false;
      }
      const controller = new AbortController();
      liveAbortRef.current = controller;
      setActiveSource('live');
      setCaptionRequestId(request.id);
      setLiveProgress(0);
      setLivePaused(false);
      try {
        return await playResponseAudio(
          audio,
          controller.signal,
          () => setLiveSpeaking(true),
          (value) => setLiveProgress(value),
        );
      } finally {
        setLiveSpeaking(false);
        setLivePaused(false);
        // 0으로 돌리면 다음 대사가 시작되기 전까지 이 대사의 첫 줄 자막이 다시 뜬다 - 끝에 둔다.
        setLiveProgress(1);
        if (liveAbortRef.current === controller) {
          liveAbortRef.current = null;
        }
      }
    },
    [storyId],
  );

  const speakFallback = useCallback(
    async (request: NarrationRequest) => {
      let played = false;
      // 실시간 TTS는 한도(429)로 가끔 실패해서 한 번 더 받아 본다. 그래도 안 되면 기기 음성으로 넘어간다.
      for (let attempt = 0; attempt < 2 && !played; attempt += 1) {
        try {
          played = await speakLive(request);
        } catch (error) {
          if (error instanceof Error && error.name === 'AbortError') {
            throw error;
          }
        }
      }
      if (played || request.noDeviceVoice) {
        setActiveSource(null);
        return;
      }
      if (isQdoriSpeaker(request.speakerId)) {
        setActiveSource(null);
        throw new Error('큐돌이 목소리를 준비하지 못했어요. 다시 재생해 주세요.');
      }
      setActiveSource('device');
      setCaptionRequestId(request.id);
      try {
        await speakDevice(request);
      } finally {
        setActiveSource(null);
      }
    },
    [speakDevice, speakLive],
  );

  const speak = useCallback(
    async (request: NarrationRequest) => {
      await stopDevice();
      liveAbortRef.current?.abort(interruptedError());
      liveAbortRef.current = null;
      const fixedSource = fixedNarrationAssets[request.id];
      if (!fixedSource) {
        if (request.fixedOnly) return;
        await speakFallback(request);
        return;
      }
      try {
        await playFixed(request, fixedSource);
      } catch (error) {
        if (error instanceof Error && error.name === 'AbortError') {
          throw error;
        }
        if (request.fixedOnly) return;
        await speakFallback(request);
      }
    },
    [fixedNarrationAssets, playFixed, speakFallback, stopDevice],
  );

  const pause = useCallback(async () => {
    if (activeSource === 'fixed' && fixedPlaying) {
      const pending = pendingRef.current;
      const audio = audioRef.current;
      if (!pending || !audio) {
        return false;
      }
      if (pending.timeoutId) {
        clearTimeout(pending.timeoutId);
        pending.timeoutId = null;
      }
      pending.remainingMillis = Math.max(
        1_000,
        pending.remainingMillis - (Date.now() - pending.startedAt),
      );
      audio.pause();
      setFixedPaused(true);
      return true;
    }
    // 'live' TTS는 공유 <audio>/AudioContext 재생을 pauseActivePlayback()으로 직접 멈춘다.
    if (activeSource === 'live' && liveSpeaking && !livePaused) {
      const paused = pauseActivePlayback();
      if (paused) {
        setLivePaused(true);
      }
      return paused;
    }
    return activeSource === 'device' ? pauseDevice() : false;
  }, [activeSource, fixedPlaying, liveSpeaking, livePaused, pauseDevice]);

  const resume = useCallback(async () => {
    if (activeSource === 'fixed' && fixedPaused) {
      const pending = pendingRef.current;
      const audio = audioRef.current;
      if (!pending || !audio) {
        return false;
      }
      armTimeout(pending);
      try {
        await audio.play();
        setFixedPaused(false);
        return true;
      } catch {
        return false;
      }
    }
    if (activeSource === 'live' && livePaused) {
      const resumed = resumeActivePlayback();
      if (resumed) {
        setLivePaused(false);
      }
      return resumed;
    }
    return activeSource === 'device' ? resumeDevice() : false;
  }, [activeSource, armTimeout, fixedPaused, livePaused, resumeDevice]);

  const state = useMemo(
    () => ({
      activeRequestId:
        activeSource === 'fixed' || activeSource === 'live'
          ? 'fixed-narration'
          : deviceState.activeRequestId,
      isSpeaking: fixedPlaying || liveSpeaking || deviceState.isSpeaking,
      isPaused: fixedPaused || livePaused || deviceState.isPaused,
      error: fixedError ?? deviceState.error,
      // 실시간 오픈라우터 낭독('live')도 실제 캐릭터 목소리라 기기 TTS보다는 고정 낭독에
      // 더 가깝다 - 바깥에는 'fixed'로 묶어 노출한다.
      source:
        activeSource === 'device' ? ('device' as const) : ('fixed' as const),
      progress: exposedNarrationProgress({
        activeSource,
        fixedProgress: progress,
        fixedProgressRequestId: progressRequestId,
        captionRequestId,
        liveProgress,
        deviceProgress: deviceState.progress,
      }),
      captionRequestId,
    }),
    [
      activeSource,
      captionRequestId,
      deviceState,
      fixedError,
      fixedPaused,
      fixedPlaying,
      progress,
      progressRequestId,
      liveProgress,
      liveSpeaking,
      livePaused,
    ],
  );

  return { speak, stop, pause, resume, state };
}
