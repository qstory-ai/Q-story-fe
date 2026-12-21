import { Navigate } from 'react-router-dom';

import { CompletionSurveyModal } from '@/features/completion-survey-modal';
import { isQaAccountSandbox, qaSandboxParam } from '@/shared/qa';

/**
 * 유저 플로우 QA(admin 무료 체험 흐름)에서 1분 후기 화면(REV-01~05)을 리포트 없이 바로 여는 주소.
 * ?qaSurvey=intro|form|saved로 단계를 고른다. saved에 &qaInterview=1을 붙이면 인터뷰 신청 문구로 본다.
 * 제출해도 서버에 저장하지 않는다.
 * QA iframe 밖에서 열면 첫 화면으로 보낸다.
 */
export function QaSurveyPreviewPage() {
  if (!isQaAccountSandbox()) return <Navigate to="/" replace />;
  const step = qaSandboxParam('qaSurvey');
  const preview = step === 'form' || step === 'saved' ? step : 'intro';
  const storyId = qaSandboxParam('story') ?? 'SLEEP';
  const interview = qaSandboxParam('qaInterview') === '1';
  return <CompletionSurveyModal key={preview} visible storyId={storyId} preview={preview} previewInterview={interview} onClose={() => {}} />;
}
