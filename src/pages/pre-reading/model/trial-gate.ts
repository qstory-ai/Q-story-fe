/**
 * 랜딩 무료 체험은 /stories/:storyId/before로 바로 들어온다(예전 /demo가 아니라서 신청 양식이 빠졌었다).
 * 로그인하지 않은 보호자에게만 체험 전 신청 양식을 먼저 보여 준다. 로그인 확인 중이거나 회원, 관리자 QA 화면이면 걸지 않는다.
 */
export function needsTrialGate(authStatus: string, inQa: boolean): boolean {
  return authStatus === 'anonymous' && !inQa;
}
