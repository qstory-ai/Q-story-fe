import { useCallback, useEffect, useRef, useState } from 'react';
import { generateAuthorHints, type AuthorHintInput } from '@/entities/story-activity';

export type AuthorHelpState = { open: boolean; loading: boolean; hints: string[]; error: string };
const CLOSED: AuthorHelpState = { open: false, loading: false, hints: [], error: '' };

/**
 * 동화 작가 도와줘(QA 12-02). 예전에는 다른 질문만 다시 들려줘서 아이가 여전히 무슨 말을 할지 몰랐다.
 * 누를 때마다 지금 질문 · 장면 · 이야기 노트를 보내 서버(POST /v1/stories/{id}/author-hints)에서 대답 후보 세 개를 받는다.
 * 서버는 AI가 실패해도 기본 후보를 주므로 여기 오류는 연결이 끊긴 경우다.
 */
export function useAuthorHelp(storyId: string | undefined, input: AuthorHintInput) {
  const [state, setState] = useState<AuthorHelpState>(CLOSED);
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
    generateAuthorHints(storyId, latest.current, controller.signal)
      .then(hints => { if (request.current === controller) setState({ open: true, loading: false, hints, error: '' }); })
      .catch((failure: unknown) => {
        if (request.current === controller) setState({ open: true, loading: false, hints: [],
          error: failure instanceof Error && !controller.signal.aborted ? failure.message : '후보를 준비하지 못했어. 떠오르는 대로 말해도 좋아.' });
      })
      .finally(() => clearTimeout(timer));
  }, [storyId]);
  const close = useCallback(() => { request.current?.abort(); request.current = null; setState(CLOSED); }, []);
  return { ...state, show, close };
}
