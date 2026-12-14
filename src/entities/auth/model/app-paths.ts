/**
 * 선생님·관리자 화면 경로를 한 곳에 둔다(Q-35). 반(ClassGroup)은 classes, 수업(Lesson)은 lessons다.
 * 예전 경로는 shared/config legacy-redirects가 새 경로로 옮긴다 - 북마크·알림 링크가 계속 열리게.
 */
export const TUTOR_PATHS = {
  /** 반·학생 탭 - 내 반 목록과 반에 들어온 아이. */
  classes: '/tutor/classes',
  newClass: '/tutor/classes/new',
  classDetail: (classId: string) => `/tutor/classes/${classId}`,
  /** 반 만든 뒤 - 반 코드 확인, 아이들 등록, 보호자 안내 보내기(반 연동 시안 CLS-01~04). ?step=로 단계를 고른다. */
  classSetup: (classId: string) => `/tutor/classes/${classId}/setup`,
  /** 체험 모드 - 태블릿마다 띄워 두고 아이가 자기 이름을 눌러 시작한다(도서관 행사 등). */
  classKiosk: (classId: string) => `/tutor/classes/${classId}/kiosk`,
  /** 체험 모드에서 아이가 다 읽은 뒤 - 보호자 QR과 "다음 친구". */
  classKioskDone: (classId: string, studentId: string) => `/tutor/classes/${classId}/kiosk/done/${studentId}`,

  student: (studentId: string) => `/tutor/students/${studentId}`,
  /** 수업 탭 - 예정/진행/완료 수업. */
  lessons: '/tutor/lessons',
  lesson: (lessonId: string) => `/tutor/lessons/${lessonId}`,
  /** 리포트 탭 - 내 수업 리포트 모음. */
  reports: '/tutor/reports',
} as const;

export const ORGANIZATION_PATHS = {
  classes: '/organization/classes',
  classDetail: (classId: string) => `/organization/classes/${classId}`,
  classSetup: (classId: string) => `/organization/classes/${classId}/setup`,
  student: (classId: string, studentId: string) => `/organization/classes/${classId}/students/${studentId}`,
  /** 학기 마무리 - 반의 지금 학생마다 다음 반·그대로·수료를 정한다. */
  termTransition: (classId: string) => `/organization/classes/${classId}/term`,
  /** 리포트 탭 - 이용 현황과 기관 리포트를 합친 화면. */
  reports: '/organization/reports',
} as const;

export function reportDetailPath(completionId: string): string {
  return `/reports/${completionId}`;
}

/**
 * 인쇄용 리포트(A4 한 장씩). ids를 주면 그 기록들을, classId만 있으면 체험 날짜와 학생을 고른다.
 * 개별 수업 리포트에는 가입·로그인 후 해당 회차로 돌아오는 개인 QR을 붙인다.
 */
export function reportPrintPath(input: { ids?: readonly string[]; classId?: string | null; today?: boolean }): string {
  const params = new URLSearchParams();
  if (input.ids && input.ids.length > 0) params.set('ids', input.ids.join(','));
  if (input.classId) params.set('classId', input.classId);
  if (input.today) params.set('today', '1');
  return `/print/reports?${params.toString()}`;
}

/**
 * 무료 체험(리포트·1분 후기)에서 가입하러 갈 때 쓰는 주소. 유저 플로우 시안(2222:7268)대로 역할 선택(COM-05)부터
 * 보여 주고, 보호자로 가입하면 아이 등록 뒤 리포트로 돌아온다. 다른 역할은 next를 쓰지 않는다(after-sign-up).
 */
export const TRIAL_SIGNUP_PATH = '/signup?next=/reports';
/** 무료 체험에서 로그인하러 갈 때 쓰는 주소. 로그인하면 리포트로 돌아온다. */
export const TRIAL_LOGIN_PATH = '/login?next=/reports';
