import { useCallback, useEffect, useRef, useState } from 'react';
import { generateRobotHints, type ActivityRecordAttribution, type RobotHintInput } from '@/entities/story-activity';

export type RobotHelpState = { open: boolean; loading: boolean; hints: string[]; error: string };
const CLOSED: RobotHelpState = { open: false, loading: false, hints: [], error: '' };

/**
 * 도와줘 큐돌이. 누를 때마다 지금 질문과 설계 노트를 보내 서버(POST /v1/stories/{id}/robot-hints)에서 대답 예시를 받는다.
 * 서버는 AI가 실패해도 주제별 기본 예시를 주므로 여기 오류는 연결이 끊긴 경우다.
 */
export function useRobotHelp(storyId: string | undefined, input: Omit<RobotHintInput, keyof ActivityRecordAttribution> & ActivityRecordAttribution) {
  const [state, setState] = useState<RobotHelpState>(CLOSED);
  const request = useRef<AbortController | null>(null);
  const latest = useRef(input);
  useEffect(() => { latest.current = input; });
  useEffect(() => () => request.current?.abort(), []);
  const show = useCallback(() => {
    if (!storyId) return;
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setState({ open: true, loading: true, hints: [], error: '' });
    const timer = setTimeout(() => controller.abort(), 20_000);
    generateRobotHints(storyId, latest.current, controller.signal)
      .then(hints => { if (request.current === controller) setState({ open: true, loading: false, hints, error: '' }); })
      .catch((failure: unknown) => {
        if (request.current === controller) setState({ open: true, loading: false, hints: [],
          error: failure instanceof Error && !controller.signal.aborted ? failure.message : '힌트를 준비하지 못했어. 떠오르는 대로 말해도 좋아.' });
      })
      .finally(() => clearTimeout(timer));
  }, [storyId]);
  const close = useCallback(() => { request.current?.abort(); request.current = null; setState(CLOSED); }, []);
  return { ...state, show, close };
}
export type RobotHelp = ReturnType<typeof useRobotHelp>;
