import { Navigate, useSearchParams } from 'react-router-dom';

const CARRIED_PARAMS = ['session_id', 'traffic_type', 'utm_source', 'utm_medium', 'utm_campaign', 'utm_content'];

/** `/signup?role=organization|parent|tutor` 딥링크(이메일·북마크·외부 링크)를 홈의 회원가입 흐름으로 넘긴다. */
export function SignupPage() {
  const [searchParams] = useSearchParams();
  const roleParam = searchParams.get('role');
  const qs = new URLSearchParams({ flow: 'sign-up' });
  if (roleParam) qs.set('role', roleParam);
  const nextParam = searchParams.get('next');
  if (nextParam) qs.set('next', nextParam);
  // 랜딩이 붙인 통계 세션과 utm도 넘긴다 - 가입 때 첫 유입 경로를 남긴다(Q-120).
  for (const key of CARRIED_PARAMS) {
    const value = searchParams.get(key);
    if (value) qs.set(key, value);
  }
  return <Navigate to={`/?${qs.toString()}`} replace />;
}
