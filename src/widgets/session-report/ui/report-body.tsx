import type { ComponentProps, ReactNode } from 'react';

import type { ReadingActivity } from '../lib/reading-activities';
import { ReadingActivities } from './reading-activities';
import { SessionReport } from './session-report';

/** 즉시 보기·활동 후 돌아오기·저장된 회차 모두 같은 본문 순서를 사용한다. */
export function ReportBody({ activities = [], activityStatus = 'ready', onRetryActivities, activityAction, readAgainSlot, ...props }:
  ComponentProps<typeof SessionReport> & {
    activities?: ReadingActivity[];
    activityStatus?: 'loading' | 'error' | 'ready';
    onRetryActivities?: () => void;
    activityAction?: ReactNode;
  }) {
  return <>
    <SessionReport {...props} />
    <ReadingActivities activities={activities} audience={props.view === 'teacher' ? 'teacher' : 'parent'}
      status={activityStatus} onRetry={onRetryActivities} action={activityAction} />
    {readAgainSlot}
  </>;
}
