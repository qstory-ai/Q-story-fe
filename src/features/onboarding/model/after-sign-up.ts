type OnboardingRole = 'PARENT' | 'DIRECTOR' | 'TUTOR';

/** 보호자만 여는 화면. 다른 역할로 가입했으면 이 next를 버리고 역할 온보딩으로 간다. */
function isParentOnlyPath(path: string): boolean {
  return /^\/(reports|parent)(\/|\?|$)/.test(path);
}

/**
 * 가입 직후(캐러셀 뒤) 갈 곳. 기관 초대 링크로 가입한 선생님은 소속 설정 온보딩을 건너뛰고 초대 수락
 * 화면으로 돌아간다 - 그 화면이 소속을 완성한다. 보호자의 next(반 연결)는 아이 등록 뒤에 쓴다.
 * 체험에서 역할 선택을 거쳐 선생님으로 가입하면 next(/reports)가 보호자 화면이라 쓰지 않는다.
 */
export function afterSignUpPath(role: OnboardingRole, signUpNext: string | undefined): string {
  if (role === 'TUTOR') return signUpNext && !isParentOnlyPath(signUpNext) ? signUpNext : '/onboarding/tutor';
  if (role === 'PARENT') return '/onboarding/parent';
  return '/organization';
}
