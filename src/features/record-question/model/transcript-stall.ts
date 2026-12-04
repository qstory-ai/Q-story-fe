import type { NoSpeechClock } from './no-speech-timer';

const realClock: Pick<NoSpeechClock, 'setTimeout' | 'clearTimeout'> = {
  setTimeout: (fn, ms) => setTimeout(fn, ms),
  clearTimeout: (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>),
};

/**
 * 실시간 받아 적기 글이 이만큼 그대로면 말이 끝난 것으로 본다.
 * 소리 크기 판정(무음 2.5초)이 먼저 끝내는 게 보통이고, 이건 그게 못 끝낼 때의 안전망이다.
 */
export const TRANSCRIPT_STALL_MS = 4_000;

/**
 * 받아 적은 글이 stallMs 동안 바뀌지 않으면 onStall을 한 번 부른다.
 * 방 소음을 말소리로 잘못 세면 소리 크기만으로는 녹음이 끝나지 않는다. 그래도 받아 적는 글은 아이가 말을 멈추면
 * 더 늘지 않으니, 그걸로 끝을 잡는다(QA 12-03 표지 첫 마이크). 빈 글에서는 기다리지 않는다(무응답 처리에 맡긴다).
 */
export function createTranscriptStallTimer(
  onStall: () => void,
  stallMs = TRANSCRIPT_STALL_MS,
  clock: Pick<NoSpeechClock, 'setTimeout' | 'clearTimeout'> = realClock,
) {
  let handle: unknown = null;
  let last = '';
  let fired = false;

  function cancel() {
    if (handle !== null) {
      clock.clearTimeout(handle);
      handle = null;
    }
  }

  return {
    /** 새로 받은 글. 앞뒤 빈칸만 다른 같은 글이면 기다리던 시간을 그대로 이어 간다. */
    update(text: string) {
      const next = text.trim();
      if (fired || next === last) return;
      last = next;
      cancel();
      if (!next) return;
      handle = clock.setTimeout(() => {
        handle = null;
        fired = true;
        onStall();
      }, stallMs);
    },
    cancel,
  };
}
