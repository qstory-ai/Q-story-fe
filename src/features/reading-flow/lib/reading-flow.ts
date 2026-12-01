type FlowState = {
  scope: string;
  playerPath: string;
  preReadingComplete: boolean;
};

type ReadingNavigation = { to: string; state: Record<string, unknown> & { readingFlow: FlowState } };

function navigationState(state: unknown): Record<string, unknown> {
  return state && typeof state === 'object' && !Array.isArray(state) ? state as Record<string, unknown> : {};
}

/** A completion belongs to one book and participant, never to the next kiosk child. */
export function readingScope(storyId: string, search: string): string {
  const params = new URLSearchParams(search);
  return JSON.stringify([storyId, ...['childId', 'tutorStudentId', 'kiosk', 'lessonId', 'setting', 'rec'].map(key => params.get(key))]);
}

function flowFor(storyId: string, search: string, state: unknown): Partial<FlowState> | null {
  const flow = navigationState(navigationState(state).readingFlow);
  return flow.scope === readingScope(storyId, search) ? flow : null;
}

export function needsPreReading(storyId: string, search: string, state: unknown): boolean {
  return new URLSearchParams(search).get('resume') !== '1' && flowFor(storyId, search, state)?.preReadingComplete !== true;
}

export function readingPlayerPath(storyId: string, search: string, state: unknown): string {
  const standardPath = `/stories/${encodeURIComponent(storyId)}/play`;
  const candidate = flowFor(storyId, search, state)?.playerPath;
  // Only the same book or the demo player may be a return destination.
  return `${candidate === '/demo' || candidate === standardPath ? candidate : standardPath}${search}`;
}

export function beforeReadingNavigation(storyId: string, pathname: string, search: string, state: unknown): ReadingNavigation {
  return {
    to: `/stories/${encodeURIComponent(storyId)}/before${search}`,
    state: { ...navigationState(state), readingFlow: { scope: readingScope(storyId, search), playerPath: pathname, preReadingComplete: false } },
  };
}

export function completedPreReadingNavigation(storyId: string, search: string, state: unknown): ReadingNavigation {
  const to = readingPlayerPath(storyId, search, state);
  return {
    to,
    state: { ...navigationState(state), readingFlow: { scope: readingScope(storyId, search), playerPath: to.split('?')[0], preReadingComplete: true } },
  };
}

export function activityExit(search: string, fallback: string, beforeReading = false) {
  const params = new URLSearchParams(search);
  const classId = params.get('kiosk');
  const studentId = params.get('tutorStudentId');
  if (classId && studentId) {
    const kiosk = `/tutor/classes/${encodeURIComponent(classId)}/kiosk`;
    return beforeReading
      ? { path: kiosk, label: '이름 고르기로' }
      : { path: `${kiosk}/done/${encodeURIComponent(studentId)}`, label: '체험 마치기' };
  }
  return { path: fallback, label: '서재로 가기' };
}
