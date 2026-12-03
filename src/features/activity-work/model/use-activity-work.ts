import { useTrialSession, useTrialCheckpoint } from '@/entities/trial-session';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { activityGuideVoice, activityRequest, finishActivitySession, generateActivityWork, getActivityContext, type ActivityContext, type ActivityWork, type ActivityMailStatus, type ActivityWorkExtra, type WorkActivity } from '@/entities/story-activity';
import { sanitizeNarrationText } from '@/entities/narration';
import { playResponseAudio, primeResponseAudio, type BufferedResponseAudio } from '@/shared/lib';

export type ImageStage = 'QUEUED' | 'PROMPT' | 'DRAWING' | 'SAVING' | 'DONE';
export type ImageProgress = { stage: ImageStage; percent: number | null; failed: boolean };
const IMAGE_STAGES = new Set<string>(['QUEUED', 'PROMPT', 'DRAWING', 'SAVING', 'DONE']);
/** 폴링 응답의 stage · percent. 모르는 값이면 null이라 화면은 예전처럼 그린다. */
export function parseImageProgress(result: { status?: unknown; stage?: unknown; percent?: unknown }): ImageProgress | null {
  const stage = result.status === 'READY' ? 'DONE' : result.stage;
  if (typeof stage !== 'string' || !IMAGE_STAGES.has(stage)) return null;
  const percent = typeof result.percent === 'number' && Number.isFinite(result.percent) ? Math.max(0, Math.min(100, Math.round(result.percent))) : null;
  return { stage: stage as ImageStage, percent, failed: result.status === 'FAILED' };
}

// BE NarrationContractValidator는 UTF-16 기준 120자를 넘는 요청을 거절한다.
const NARRATION_CHUNK = 120;
/**
 * 읽어주기 글을 /v1/narrations 한 번에 보낼 조각으로 나눈다.
 * 줄바꿈과 겹친 공백은 한 칸으로 줄이고 문장 단위로 자른 뒤, 짧은 문장은 서버 제한인 120자 안에서 이어 붙인다.
 * 예전에는 "문장. ⏎" 처럼 마침표 뒤 공백과 줄바꿈이 붙은 자리에서 공백만 남은 조각이 생겼고 서버가 400(INVALID_NARRATION_TEXT)을 돌려 읽기 전체가 멈췄다(QA 12-02).
 */
export function narrationChunks(text: string): string[] {
  const sentences = (sanitizeNarrationText(text).match(/[^.!?。！？]+[.!?。！？]*/g) ?? [])
    .map(sentence => sentence.trim()).filter(sentence => /[\p{L}\p{N}]/u.test(sentence));
  const chunks: string[] = [];
  for (const sentence of sentences) {
    for (let offset = 0; offset < sentence.length; offset += NARRATION_CHUNK) {
      const piece = sentence.slice(offset, offset + NARRATION_CHUNK).trim();
      const last = chunks.length - 1;
      if (last >= 0 && chunks[last].length + 1 + piece.length <= NARRATION_CHUNK) chunks[last] = `${chunks[last]} ${piece}`;
      else if (piece) chunks.push(piece);
    }
  }
  return chunks;
}

/** Real work generation and narration. Pausing invalidates outstanding replies and audio. */
export function useActivityWork(storyId: string | undefined, activity: WorkActivity, initialWork: ActivityWork | null = null) {
  const { search } = useLocation();
  const readingSessionId = new URLSearchParams(search).get('readingSessionId');
  const trial = useTrialSession();
  const restoredWork = trial?.read<ActivityWork | null>(activity, 'work', initialWork) ?? initialWork;
  const [context, setContext] = useState<ActivityContext | null>(null);
  const [contextError, setContextError] = useState('');
  const [reload, setReload] = useState(0);
  const [work, setWork] = useState<ActivityWork | null>(restoredWork);
  const [status, setStatus] = useState<'idle' | 'generating' | 'ready' | 'error'>(restoredWork ? 'ready' : 'idle');
  const [error, setError] = useState('');
  const [imageStatus, setImageStatus] = useState('');
  // 그림 작업의 실제 단계와 진행률(BE 119). 예전 서버는 stage를 주지 않아 null로 남는다.
  const [imageProgress, setImageProgress] = useState<ImageProgress | null>(null);
  const [imageWaiting, setImageWaiting] = useState(false);
  const [reading, setReading] = useState(false);
  const [sessionId] = useState(() => trial?.sessionId(activity) ?? crypto.randomUUID());
  const request = useRef<AbortController | null>(null);
  const audio = useRef<AbortController | null>(null);
  const poll = useRef<AbortController | null>(null);
  const finished = useRef(false);
  useTrialCheckpoint(activity, { work });
  const [mail, setMail] = useState<ActivityMailStatus | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    let mounted = true;
    const timer = setTimeout(() => controller.abort(), 20_000);
    if (storyId) void getActivityContext(storyId, controller.signal).then(setContext).catch(() => {
      if (mounted) setContextError('이야기 정보를 불러오지 못했어. 다시 시도해 줘.');
    });
    return () => { mounted = false; clearTimeout(timer); controller.abort(); };
  }, [storyId, reload]);

  const cancel = useCallback(() => {
    request.current?.abort(); request.current = null;
    audio.current?.abort(); audio.current = null;
    poll.current?.abort(); poll.current = null;
  }, []);
  useEffect(() => cancel, [cancel]);
  const pause = () => {
    cancel(); setReading(false);
    setStatus(previous => previous === 'generating' ? 'error' : previous);
    if (status === 'generating') setError('생성을 멈췄어. 이어서 다시 만들어 줘.');
  };
  const loadImage = useCallback(async (id: string) => {
    poll.current?.abort();
    const controller = new AbortController(); poll.current = controller;
    setImageStatus('그림을 만들고 있어…'); setImageProgress(null); setImageWaiting(true);
    const timer = setTimeout(() => controller.abort(), 180_000);
    try {
      while (!controller.signal.aborted) {
        const result = await activityRequest<{ status: string; imageUrl?: string; stage?: unknown; percent?: unknown }>(`/v1/realtime-images/${encodeURIComponent(id)}`, controller.signal);
        if (poll.current === controller) setImageProgress(parseImageProgress(result));
        if (result.status === 'READY' && result.imageUrl) {
          setWork(previous => previous?.imageJobId === id ? { ...previous, imageUrl: result.imageUrl } : previous);
          setImageStatus(''); return;
        }
        if (result.status === 'FAILED') throw new Error('그림을 만들지 못했어. 글과 생각은 그대로 남아 있어.');
        await new Promise<void>((resolve, reject) => {
          const onAbort = () => { clearTimeout(wait); reject(new Error('취소')); };
          const wait = setTimeout(() => { controller.signal.removeEventListener('abort', onAbort); resolve(); }, 1000);
          controller.signal.addEventListener('abort', onAbort, { once: true });
        });
      }
    } catch (failure) {
      if (poll.current === controller) setImageStatus(controller.signal.aborted ? '그림 확인이 멈췄어. 다시 확인해 줘.' : (failure as Error).message);
    } finally {
      clearTimeout(timer);
      // 새 확인이 이어받았으면 그쪽이 기다림 표시를 맡는다. 멈추기(cancel)로 끝났으면 poll.current가 비어 있다.
      if (poll.current === controller || poll.current === null) setImageWaiting(false);
    }
  }, []);
  useEffect(() => {
    if (!restoredWork?.imageJobId || restoredWork.imageUrl) return;
    const jobId = restoredWork.imageJobId;
    const timer = setTimeout(() => { void loadImage(jobId); }, 0);
    return () => clearTimeout(timer);
  }, [restoredWork?.imageJobId, restoredWork?.imageUrl, loadImage]);
  const generate = useCallback(async (notes: string[], extra?: ActivityWorkExtra) => {
    if (!storyId || request.current) return;
    cancel(); const controller = new AbortController(); request.current = controller;
    setReading(false);
    setStatus('generating'); setError(''); setWork(null); setImageStatus(''); setImageProgress(null);
    const timer = setTimeout(() => controller.abort(), 60_000);
    try {
      const result = await generateActivityWork(storyId, activity, notes, sessionId, controller.signal,
        { ...extra, ...(/^[0-9a-f-]{36}$/i.test(readingSessionId ?? '') ? { readingSessionId: readingSessionId! } : {}) });
      if (controller.signal.aborted) return;
      setWork(result); setStatus('ready');
      if (result.imageJobId) void loadImage(result.imageJobId);
      // 동화작가는 대화 중에 그린 턴 그림이 있으면 서버가 새로 그리지 않고 그중 마지막 그림(imageUrl)을 준다.
      else if (activity !== 'REPORTER' && !result.imageUrl) setImageStatus('지금은 그림을 만들 수 없어. 네 생각으로 만든 글을 먼저 볼 수 있어.');
    } catch (failure) {
      if (request.current === controller) { setStatus('error'); setError(controller.signal.aborted ? '만드는 데 오래 걸리고 있어. 다시 시도해 줘.' : (failure as Error).message); }
    } finally { clearTimeout(timer); if (request.current === controller) request.current = null; }
  }, [storyId, activity, sessionId, readingSessionId, cancel, loadImage]);
  const read = async (text: string) => {
    if (audio.current) { audio.current.abort(); audio.current = null; setReading(false); return; }
    if (!storyId) { setError('이야기를 다시 열고 읽어주기를 눌러 줘.'); return; }
    const chunks = narrationChunks(text);
    if (!chunks.length) return;
    primeResponseAudio(); const controller = new AbortController(); audio.current = controller;
    setReading(true); setError('');
    const timer = setTimeout(() => controller.abort(), 300_000);
    try {
      // 초기 정보 요청이 실패했어도 버튼을 누르면 다시 준비한다. 재생 잠금은 위에서 사용자 동작 안에 푼다.
      const currentContext = context ?? await getActivityContext(storyId, controller.signal);
      if (controller.signal.aborted) return;
      setContext(currentContext); setContextError('');
      const fetchChunk = async (chunk: string): Promise<BufferedResponseAudio> => {
        for (let attempt = 0; ; attempt += 1) {
          try {
            controller.signal.throwIfAborted();
            const reply = await activityRequest<{ audio?: BufferedResponseAudio }>('/v1/narrations', controller.signal,
              { storyId, anchorId: '', speakerId: activityGuideVoice(currentContext), text: chunk });
            if (!reply.audio?.dataBase64 || !reply.audio.mimeType) throw new Error('목소리를 준비하지 못했어. 다시 눌러 줘.');
            return reply.audio;
          } catch (failure) {
            if (controller.signal.aborted || attempt >= 1) throw failure;
            await new Promise(resolve => setTimeout(resolve, 400));
          }
        }
      };
      // 지금 조각을 읽는 동안 다음 조각 음성을 미리 받아 둔다. 조각마다 합성을 기다리면 문장 사이가 몇 초씩 끊겼다.
      let next = fetchChunk(chunks[0]);
      for (let index = 0; index < chunks.length; index += 1) {
        const ready = await next;
        controller.signal.throwIfAborted();
        if (index + 1 < chunks.length) { next = fetchChunk(chunks[index + 1]); next.catch(() => undefined); }
        if (!await playResponseAudio(ready, controller.signal)) throw new Error('소리를 재생하지 못했어. 읽어주기를 다시 눌러 줘.');
      }
    } catch (failure) {
      if (audio.current === controller) setError(controller.signal.aborted ? '읽어주기가 멈췄어. 다시 눌러 줘.' : (failure as Error).message);
      controller.abort();
    }
    finally { clearTimeout(timer); if (audio.current === controller) { audio.current = null; setReading(false); } }
  };
  /**
   * 활동 마치기. 세션마다 한 번만 서버에 알린다(실패하면 다시 부를 수 있다).
   * 꼬마 기자단은 서버가 이때 기사 PDF를 보호자 메일로 보낸다.
   */
  const finish = useCallback(async () => {
    if (finished.current) return;
    finished.current = true;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15_000);
    try { setMail(await finishActivitySession(sessionId, controller.signal)); }
    catch { finished.current = false; }
    finally { clearTimeout(timer); }
  }, [sessionId]);
  return { sessionId, finish, mail, context, contextError, retryContext: () => { setContextError(''); setReload(value => value + 1); }, work, open: (value: ActivityWork) => { setWork(value); if (value.imageJobId && !value.imageUrl) void loadImage(value.imageJobId); },
    status, error, imageStatus, imageProgress, imageWaiting, reading, generate, read, pause, cancel,
    retryImage: () => { if (work?.imageJobId) void loadImage(work.imageJobId); } };
}
