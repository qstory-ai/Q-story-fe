import { useEffect, useRef, type Dispatch } from 'react';
import { activityRequest } from '@/entities/story-activity';
import type { WorkshopAction, WorkshopTurn } from './flow';

const POLL_MS = 2000;
const GIVE_UP_MS = 150_000;

/** 브라우저가 그림을 미리 받아 풀어 둔다. 바꿔 끼울 때 빈 칸이나 위에서부터 그려지는 모습이 보이지 않는다. */
async function preload(url: string) {
  if (typeof window === 'undefined' || typeof window.Image !== 'function') return;
  const image = new window.Image();
  image.decoding = 'async';
  image.src = url;
  await image.decode().catch(() => undefined);
}

/**
 * 동화작가 답마다 서버가 그리기 시작한 그림을 받아 온다. 작업 id마다 2초 간격으로 GET /v1/realtime-images/{id}를 묻고,
 * READY가 되면 그림을 미리 받아 풀어 둔 뒤 그 턴에 붙인다. FAILED거나 오래 걸리면 그 턴은 그림 없이 간다.
 */
export function useTurnImages(turns: WorkshopTurn[], dispatch: Dispatch<WorkshopAction>) {
  const watching = useRef(new Map<string, AbortController>());
  useEffect(() => {
    for (const turn of turns) {
      const jobId = turn.imageJobId;
      if (!jobId || turn.imageUrl || watching.current.has(jobId)) continue;
      const controller = new AbortController();
      watching.current.set(jobId, controller);
      void (async () => {
        const startedAt = Date.now();
        try {
          while (!controller.signal.aborted && Date.now() - startedAt < GIVE_UP_MS) {
            const result = await activityRequest<{ status: string; imageUrl?: string }>(
              `/v1/realtime-images/${encodeURIComponent(jobId)}`, controller.signal).catch(() => null);
            if (result?.status === 'READY' && result.imageUrl) {
              await preload(result.imageUrl);
              if (!controller.signal.aborted) dispatch({ type: 'turn-image', jobId, imageUrl: result.imageUrl });
              return;
            }
            if (result?.status === 'FAILED') break;
            await new Promise(resolve => setTimeout(resolve, POLL_MS));
          }
          if (!controller.signal.aborted) dispatch({ type: 'turn-image', jobId, imageUrl: null });
        } finally {
          watching.current.delete(jobId);
        }
      })();
    }
  }, [turns, dispatch]);
  useEffect(() => {
    const current = watching.current;
    return () => { current.forEach(controller => controller.abort()); current.clear(); };
  }, []);
}
