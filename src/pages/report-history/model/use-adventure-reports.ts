import { useEffect, useMemo, useState } from 'react';

import {
  fetchAdventureChild,
  fetchAdventureReport,
  readReportInsights,
  type AdventureDoneStep,
  type WinterSchedule,
} from '@/entities/winter-order';

import { adventureReportList, type AdventureReportList } from './adventure-reports';

export type AdventureReportsLoad =
  | { status: 'loading' }
  | { status: 'error' }
  | {
      status: 'ready';
      done: AdventureDoneStep[];
      list: AdventureReportList;
      /** 맨 위 열린 리포트 카드의 정리 글 한 장면. 아직 정리 전이거나 못 불러오면 null. */
      highlight: { quote: string; body: string | null } | null;
    };

/**
 * 한 아이의 모험 기록(payload 포함)을 읽어 리포트 목록 카드를 정한다.
 * 열린 리포트 카드가 있으면 그 주 리포트를 한 번 더 불러 정리 글 한 장면을 쓴다. 실패해도 카드는 아이 기록으로 채운다.
 */
export function useAdventureReports(token: string | null, childId: string | null, schedule: WinterSchedule | null, attempt = 0): AdventureReportsLoad {
  const key = `${token ?? ''}:${childId ?? ''}:${schedule?.today ?? ''}:${attempt}`;
  const [state, setState] = useState<{ key: string; load: AdventureReportsLoad }>({ key: '', load: { status: 'loading' } });

  useEffect(() => {
    if (!token || !childId) return undefined;
    const controller = new AbortController();
    const signal = controller.signal;
    fetchAdventureChild(token, childId, { signal })
      .then(async (child) => {
        const list = adventureReportList(schedule, child.done);
        let highlight: { quote: string; body: string | null } | null = null;
        if (list.top?.kind === 'featured') {
          const report = await fetchAdventureReport(token, childId, list.top.week.week, { signal }).catch(() => null);
          const insight = report ? readReportInsights(report.insights).highlight : null;
          highlight = insight ? { quote: insight.quote, body: insight.body } : null;
        }
        if (!signal.aborted) setState({ key, load: { status: 'ready', done: child.done, list, highlight } });
      })
      .catch(() => {
        if (!signal.aborted) setState({ key, load: { status: 'error' } });
      });
    return () => controller.abort();
  }, [token, childId, schedule, key]);

  return useMemo(() => (state.key === key ? state.load : { status: 'loading' }), [state, key]);
}
