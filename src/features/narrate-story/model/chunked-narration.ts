import { narrationChunks } from '@/entities/narration';
import { playResponseAudio, type ResponseAudio } from '@/shared/lib';
import { fetchReplyNarrationWithRetry, type LineNarrationInput } from './line-narration';

/** 큐돌이 답은 이 길이 안에서만 문장을 붙인다. 두 문장 답이 보통 두 조각이 된다. */
export const REPLY_CHUNK_MERGE_CHARS = 40;

type Fetch = (input: LineNarrationInput, signal: AbortSignal) => Promise<ResponseAudio | null>;
type Play = (audio: ResponseAudio, signal: AbortSignal, onStarted?: () => void) => Promise<boolean>;

/**
 * 글을 문장 조각으로 나눠 차례로 읽는다. 지금 조각을 읽는 동안 다음 조각 음성을 미리 받는다.
 * 한 번에 보내면 두 가지가 깨졌다(QA 12-07).
 * - 120자가 넘는 답은 서버가 400으로 거절해 소리가 아예 나지 않았다.
 * - 긴 스트림은 문장 사이에서 3초 넘게 조각이 멈췄다(dev 실측). 첫 문장만 들리고 소리가 끊긴 것처럼 들렸다.
 * 한 조각을 못 받으면 그 조각만 건너뛰고 다음 조각을 읽는다.
 * 하나라도 끝까지 읽었으면 true. 호출자가 abort하면 남은 조각을 받지도 읽지도 않는다.
 */
export async function playNarrationInChunks(
  input: LineNarrationInput,
  signal: AbortSignal,
  { mergeUpTo, onStarted, fetchChunk = fetchReplyNarrationWithRetry, play = playResponseAudio }:
    { mergeUpTo?: number; onStarted?: () => void; fetchChunk?: Fetch; play?: Play } = {},
): Promise<boolean> {
  const chunks = narrationChunks(input.text, mergeUpTo);
  if (!chunks.length || signal.aborted) return false;
  const request = (text: string) => fetchChunk({ ...input, text }, signal).catch(() => null);
  let next = request(chunks[0]);
  let played = false;
  for (let index = 0; index < chunks.length; index += 1) {
    const audio = await next;
    if (signal.aborted) return played;
    if (index + 1 < chunks.length) next = request(chunks[index + 1]);
    if (!audio) continue;
    const done = await play(audio, signal, onStarted).catch(() => false);
    if (signal.aborted) return played;
    played = played || done;
  }
  return played;
}
