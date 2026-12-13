import type { OnboardingRole } from './role-cards';

/**
 * 웹사이트 개편 시안(06 · 로그인과 역할별 계정 만들기)의 역할 선택 카드·가입 화면 문구.
 * "/" 비로그인 패널의 짧은 역할 카드(ROLE_CARDS)와는 따로 둔다 - 그 화면은 이번 시안 대상이 아니다.
 */
export type RoleSelectCard = {
  role: OnboardingRole;
  title: string;
  /** 줄바꿈까지 시안 그대로. */
  description: string;
  /** 이런 분께 맞아요 - 카드 아래 작은 칩. */
  situations: readonly string[];
  /** 카드 아래 시작 버튼. */
  cta: string;
  illust: 'guardian' | 'teacher' | 'institution';
  /** 그림 뒤 동그라미 색 이름(Semantic 토큰으로 바꾼다). */
  tint: 'warning' | 'info' | 'success';
};

export const ROLE_SELECT_CARDS: readonly RoleSelectCard[] = [
  {
    role: 'PARENT',
    title: '보호자',
    description: '아이와 함께 동화와\n리포트를 이용해요',
    situations: ['가정에서 이용', '반 초대를 받았어요', '무료 체험 후 가입'],
    cta: '보호자로 시작하기',
    illust: 'guardian',
    tint: 'warning',
  },
  {
    role: 'TUTOR',
    title: '선생님',
    description: '개인 또는 기관에서\n독서 수업을 운영해요',
    situations: ['개인 선생님', '기관 소속 선생님', '담임 초대를 받았어요'],
    cta: '선생님으로 시작하기',
    illust: 'teacher',
    tint: 'info',
  },
  {
    role: 'DIRECTOR',
    title: '기관',
    description: '선생님과 반을\n관리해요',
    situations: ['신규 기관 등록', '기존 기관 관리'],
    cta: '기관 관리자로 시작하기',
    illust: 'institution',
    tint: 'success',
  },
];

export type SignupIntro = {
  /** 왼쪽 위 역할 칩. */
  chip: string;
  lead: string;
  /** 가입 뒤 이어지는 단계 - 첫 단계(계정 만들기)가 지금 화면이다. */
  steps: readonly [string, string, string];
  nameLabel: string;
  emailLabel: string;
  emailPlaceholder: string;
};

export const SIGNUP_INTRO: Record<OnboardingRole, SignupIntro> = {
  PARENT: {
    chip: '보호자',
    lead: '아이의 독서 기록과 리포트를 저장하고 이어서 이용할 수 있어요.',
    steps: ['계정 만들기', '아이 프로필 등록', '보호자 홈으로 이동'],
    nameLabel: '보호자 이름',
    emailLabel: '이메일',
    emailPlaceholder: 'example@email.com',
  },
  TUTOR: {
    chip: '선생님',
    lead: '가입 후 개인으로 시작하거나, 기관·담임 초대 코드로 소속을 연결할 수 있어요.',
    steps: ['계정 만들기', '활동 방식 선택 (개인 / 기관 소속)', '선생님 홈으로 이동'],
    nameLabel: '선생님 이름',
    emailLabel: '이메일',
    emailPlaceholder: 'example@email.com',
  },
  DIRECTOR: {
    chip: '관리자',
    lead: '기관을 등록하고 선생님과 반, 이용권을 관리할 수 있어요.',
    steps: ['계정 만들기', '기관 등록 · 운영자 권한 확인', '관리자 홈으로 이동'],
    nameLabel: '담당자 이름',
    emailLabel: '업무용 이메일',
    emailPlaceholder: 'name@school.kr',
  },
};

/**
 * 기관 관리자 가입의 업무용 전화번호(선택). 서버(AuthValidator.normalizeWorkPhone)와 같은 규칙이다 -
 * 하이픈·공백·괄호를 지운 숫자가 0으로 시작하는 9~11자리여야 한다. 비어 있으면 null(보내지 않음),
 * 형식이 틀리면 undefined를 돌려 화면에서 바로 알린다.
 */
export function normalizeWorkPhone(raw: string): string | null | undefined {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const digits = trimmed.replace(/[\s()-]/g, '');
  return /^0\d{8,10}$/.test(digits) ? digits : undefined;
}
