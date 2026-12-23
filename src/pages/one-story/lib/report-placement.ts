import type { AuthState } from '@/entities/auth';

/**
 * 이야기를 다 읽은 뒤 보호자 리포트를 플레이어 안에서 보여 줄지 정한다.
 *
 * 웹에서는 로그인 여부와 상관없이 다 읽은 뒤 같은 리포트 화면(TRY-03)을 연다(12-23).
 * 로그인한 보호자가 웹에서 읽으면 보호자가 옆에 있는 경우라 리포트 탭까지 가지 않게 한다.
 * 태블릿 앱(isNativeApp)은 아이가 혼자 쓰는 기기라 로그인한 보호자 계정이면 리포트를 열지 않는다.
 * 리포트는 '리포트' 탭에서 보고 플레이어에는 도착 안내만 띄운다.
 * 선생님 세션, 반 수업, 체험 모드(kiosk)는 어디서든 플레이어 안에서 수업 기록을 연다.
 */
export function showsParentReportInPlayer({
  authState,
  isClassLesson,
  isKiosk,
  isNativeApp,
}: {
  authState: AuthState;
  isClassLesson: boolean;
  isKiosk: boolean;
  isNativeApp: boolean;
}): boolean {
  if (authState.status !== 'authenticated' || isClassLesson || isKiosk) return true;
  return authState.user.role === 'TUTOR' || !isNativeApp;
}

/** 체험 뒤 독서 후 활동에서 돌아와 리포트를 바로 여는 주소인지(report=1). 이어 듣기(resume=1)와 함께 쓴다. */
export function wantsReportOnEntry(search: string): boolean {
  return new URLSearchParams(search).get('report') === '1';
}

/**
 * 플레이어에 들어올 때 할 일. 기존 규칙(이어 듣기, 바로 시작)에 리포트로 돌아오는 경우를 더한다.
 * 리포트를 열려고 왔는데 다 읽은 기록이 없으면 새로 시작하지 않고 시작 화면에 둔다.
 */
export function entryAction({
  entry,
  startSceneId,
  candidate,
  openReport,
}: {
  entry?: 'resume' | 'start';
  startSceneId?: string;
  candidate: 'none' | 'in-progress' | 'complete';
  openReport: boolean;
}): 'resume' | 'resume-report' | 'start' | 'none' {
  if (!entry) return 'none';
  if (openReport) return candidate === 'complete' ? 'resume-report' : 'none';
  if ((entry === 'resume' || startSceneId) && candidate !== 'none') return 'resume';
  return candidate === 'none' ? 'start' : 'none';
}

/**
 * 리포트를 열려고 왔는데 아직 끝까지 읽지 않은 기록만 있는 경우(QA 12-12).
 * 이때는 이어 듣기 창 대신 리포트가 아직 없다는 안내를 띄운다.
 */
export function reportWaitsForReading({
  openReport,
  candidate,
}: {
  openReport: boolean;
  candidate: 'none' | 'in-progress' | 'complete';
}): boolean {
  return openReport && candidate === 'in-progress';
}

/**
 * 체험 플레이어 주소를 지금 화면에 맞춘다(QA 12-22). 다 읽은 화면이면 resume=1, 리포트를 열었으면 report=1도 붙인다.
 * 주소에 이 표시가 없으면 새로고침했을 때 시작 화면과 이어 듣기 창부터 다시 떴다.
 * 바꿀 것이 없으면 null을 돌려준다.
 */
export function trialPlayerSearch(search: string, screen: { complete: boolean; report: boolean }): string | null {
  if (!screen.complete) return null;
  const params = new URLSearchParams(search);
  const before = params.toString();
  // 장 선택·회차·처음부터 표시가 남아 있으면 새로고침 때 다 읽은 화면 대신 그 장으로 간다.
  for (const key of ['scene', 'readingSessionId', 'restart']) params.delete(key);
  params.set('resume', '1');
  if (screen.report) params.set('report', '1');
  else params.delete('report');
  const after = params.toString();
  return after === before ? null : `?${after}`;
}
