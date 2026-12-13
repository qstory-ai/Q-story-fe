export type QaActivity = 'before' | 'reading' | 'after' | 'author' | 'reporter' | 'robot' | 'account' | 'pages' | 'trial';
export type QaCheckpoint = { id: string; label: string; sample?: boolean; requires?: 'AUTHOR' | 'REPORTER' | 'ROBOT' };
export const QA_ACTIVITIES: { id: QaActivity; label: string; description: string; checkpoints: QaCheckpoint[] }[] = [
  { id: 'before', label: '독서 전 활동', description: '표지 보고 상상하기', checkpoints: [
    { id: 'intro', label: '활동 소개' }, { id: 'prompt', label: '첫 질문' },
    { id: 'heard', label: '글로 대답하기', sample: true }, { id: 'reply', label: '대답을 들은 뒤', sample: true },
    { id: 'closing1', label: '대화 마무리', sample: true }, { id: 'closing2', label: '책 읽기 안내', sample: true },
    { id: 'done', label: '활동 완료', sample: true },
  ] },
  { id: 'reading', label: '독서 중 플레이어', description: '낭독, 질문 개입, 마지막 장면', checkpoints: [
    { id: 'start', label: '읽기 시작 화면' }, { id: 'play', label: '첫 장면 낭독' },
    { id: 'question', label: '첫 질문이 나오는 장면' }, { id: 'last', label: '마지막 장면' },
  ] },
  { id: 'after', label: '독후활동 고르기', description: '책 읽기 완료 인사와 활동 선택 화면', checkpoints: [
    { id: 'done', label: '책 읽기 완료 인사' }, { id: 'pick', label: '독후활동 선택 화면' },
    { id: 'reporter', label: '꼬마 기자단을 고른 화면', requires: 'REPORTER' },
    { id: 'author', label: '동화작가를 고른 화면', requires: 'AUTHOR' },
    { id: 'robot', label: '로봇 만들기를 고른 화면', requires: 'ROBOT' },
  ] },
  { id: 'author', label: '오늘은 내가 동화작가', description: '두 장면으로 만드는 나만의 이야기', checkpoints: [
    { id: 'intro', label: '큐돌이의 특별 부탁' }, { id: 'map', label: '나만의 동화 지도' }, { id: 'overview', label: '두 장면 안내' },
    { id: 'plan', label: '읽을 때 한 생각' }, { id: 'talk', label: '첫 번째 장면 상상하기' },
    { id: 'sceneDone', label: '첫 번째 장면 완성 직후', sample: true },
    { id: 'theme', label: '두 번째 장면 · 모험 고르기', sample: true },
    { id: 'talk2', label: '두 번째 장면 상상하기', sample: true },
    { id: 'ingredients', label: '이야기 재료 모음', sample: true },
    { id: 'scenes', label: '완성한 장면 목록', sample: true }, { id: 'view', label: '그림책 읽기', sample: true },
    { id: 'done', label: '작품 완성', sample: true }, { id: 'credential', label: '작가 자격증', sample: true },
  ] },
  { id: 'reporter', label: '꼬마 기자단', description: '인물 인터뷰부터 신문과 기자증까지', checkpoints: [
    { id: 'request', label: '취재 요청' }, { id: 'who', label: '취재거리 고르기' },
    { id: 'interview', label: '인터뷰 시작', sample: true },
    { id: 'pass', label: '기자증 사진 찍기', sample: true }, { id: 'thought', label: '기자의 생각 한마디', sample: true },
    { id: 'paper', label: '완성한 신문 읽기', sample: true }, { id: 'license', label: '기자 자격증', sample: true },
    { id: 'done', label: '활동 완료', sample: true },
  ] },
  { id: 'robot', label: '로봇 만들기', description: '설계 질문부터 활동지와 자격증까지', checkpoints: [
    { id: 'intro', label: '연구소 소개' }, { id: 'ask', label: '첫 질문 · 생김새' },
    { id: 'ask2', label: '두 번째 질문 · 하는 일', sample: true }, { id: 'ask3', label: '세 번째 질문 · 이유', sample: true },
    { id: 'review', label: '설계 노트 확인', sample: true }, { id: 'sheet', label: '완성한 활동지', sample: true },
    { id: 'confirm', label: '로봇 완성 확인', sample: true }, { id: 'certificate', label: '발명가 자격증', sample: true },
    { id: 'done', label: '활동 완료', sample: true },
  ] },
];

/**
 * 로그인·회원가입은 책과 상관없는 화면이라 책 목록과 따로 둔다.
 * 제보와 확인 상태는 책 화면과 같은 저장소를 쓰려고 storyId 자리에 ACCOUNT를 넣는다.
 */
export const QA_ACCOUNT_STORY_ID = 'ACCOUNT';
export const QA_ACCOUNT_TITLE = '계정 화면';
export const QA_ACCOUNT_ACTIVITY: QaAppActivity = {
  id: 'account', storyId: QA_ACCOUNT_STORY_ID, title: QA_ACCOUNT_TITLE, label: '로그인·회원가입', description: '로그인, 역할 고르기, 역할별 가입, 비밀번호 찾기', checkpoints: [
    { id: 'login', label: '로그인', url: '/login' },
    { id: 'signup', label: '회원가입 · 역할 고르기', url: '/?flow=sign-up' },
    { id: 'signupParent', label: '보호자 가입 1 · 기본 정보', url: '/?flow=sign-up&role=parent' },
    { id: 'signupParentLogin', label: '보호자 가입 2 · 로그인 정보', url: '/?flow=sign-up&role=parent&qaStep=1', hint: '앞 단계를 채우지 않아도 이 단계부터 보여요. 버튼은 실제로 동작해요.' },
    { id: 'signupParentTerms', label: '보호자 가입 3 · 약관 동의', url: '/?flow=sign-up&role=parent&qaStep=2', hint: '앞 단계를 채우지 않아도 이 단계부터 보여요. 가입 완료를 누르려면 앞 단계 칸이 필요해요.' },
    { id: 'onboardingParent', label: '보호자 가입 4 · 아이 등록', url: '/onboarding/parent?qaPreview=1', login: '보호자', hint: '이미 아이를 등록한 계정이면 동의 화면만 보여요. 등록하면 실제 아이 프로필이 만들어져요.' },
    { id: 'signupTutor', label: '선생님 가입', url: '/?flow=sign-up&role=tutor' },
    { id: 'signupOrganization', label: '기관 가입', url: '/?flow=sign-up&role=organization' },
    { id: 'reset', label: '비밀번호 찾기', url: '/reset-password' },
  ],
};

/** url의 :story는 고른 책 ID, :lastScene은 그 책의 마지막 장면 ID로 바꿔 연다. hint는 이 단계를 보기 전에 해 둘 일. */
export type QaAppCheckpoint = QaCheckpoint & { url: string; group?: string; login?: string; hint?: string };
export type QaAppActivity = { id: 'account' | 'pages' | 'trial'; storyId: string; title: string; label: string; description: string; checkpoints: QaAppCheckpoint[] };

/**
 * 책 활동이 아닌 나머지 앱 화면. 계정 화면처럼 iframe 안에서 연다.
 * 로그인이 필요한 화면은 iframe 안에서 그 역할로 로그인한 뒤 본다. 그 로그인은 QA 창을 닫거나 "처음부터 다시"를 누를 때까지 유지된다.
 * BE는 이 활동의 단계 이름을 목록으로 검사하지 않고 영문·숫자 모양만 본다. 단계를 늘려도 BE를 바꿀 필요가 없다.
 */
export const QA_PAGES_STORY_ID = 'APP';
export const QA_PAGES_ACTIVITY: QaAppActivity = {
  id: 'pages', storyId: QA_PAGES_STORY_ID, title: '앱 화면', label: '앱 화면 둘러보기', description: '홈, 서재, 마이페이지, 선생님·기관 화면', checkpoints: [
    { id: 'home', group: '공통', label: '첫 화면', url: '/' },
    { id: 'library', group: '공통', label: '서재', url: '/library' },
    { id: 'demo', group: '공통', label: '체험 동화', url: '/demo' },
    { id: 'tutorial', group: '공통', label: '사용법 안내', url: '/tutorial' },
    { id: 'join', group: '공통', label: '초대 코드로 참여', url: '/join' },
    { id: 'notFound', group: '공통', label: '없는 주소', url: '/qa-not-found' },
    { id: 'parentOnboarding', group: '보호자', label: '보호자 첫 설정', url: '/onboarding/parent', login: '보호자' },
    { id: 'parentHome', group: '보호자', label: '보호자 홈', url: '/parent', login: '보호자' },
    { id: 'reports', group: '보호자', label: '리포트 목록', url: '/reports', login: '보호자' },
    { id: 'saveTrial', group: '보호자', label: '체험 기록 저장', url: '/parent/save-trial', login: '보호자' },
    { id: 'mypage', group: '마이페이지', label: '마이페이지', url: '/mypage', login: '아무 역할' },
    { id: 'mypageAccount', group: '마이페이지', label: '계정 정보', url: '/mypage/account', login: '아무 역할' },
    { id: 'mypageChildren', group: '마이페이지', label: '아이 관리', url: '/mypage/children', login: '보호자' },
    { id: 'mypageClasses', group: '마이페이지', label: '반 관리', url: '/mypage/classes', login: '선생님' },
    { id: 'mypageSubscription', group: '마이페이지', label: '이용권', url: '/mypage/subscription', login: '아무 역할' },
    { id: 'mypageSettings', group: '마이페이지', label: '설정', url: '/mypage/settings', login: '아무 역할' },
    { id: 'mypageSupport', group: '마이페이지', label: '고객 지원', url: '/mypage/support', login: '아무 역할' },
    { id: 'mypageDelete', group: '마이페이지', label: '회원 탈퇴', url: '/mypage/delete-account', login: '아무 역할' },
    { id: 'tutorOnboarding', group: '선생님', label: '선생님 첫 설정', url: '/onboarding/tutor', login: '선생님' },
    { id: 'tutorHome', group: '선생님', label: '선생님 홈', url: '/tutor', login: '선생님' },
    { id: 'tutorLibrary', group: '선생님', label: '선생님 서재', url: '/tutor/library', login: '선생님' },
    { id: 'tutorClasses', group: '선생님', label: '반 목록', url: '/tutor/classes', login: '선생님' },
    { id: 'tutorClassNew', group: '선생님', label: '반 만들기', url: '/tutor/classes/new', login: '선생님' },
    { id: 'tutorLessons', group: '선생님', label: '수업 기록', url: '/tutor/lessons', login: '선생님' },
    { id: 'tutorReports', group: '선생님', label: '선생님 리포트', url: '/tutor/reports', login: '선생님' },
    { id: 'tutorJoinOrganization', group: '선생님', label: '기관 참여', url: '/tutor/join-organization', login: '선생님' },
    { id: 'organizationHome', group: '기관', label: '기관 홈', url: '/organization', login: '기관' },
    { id: 'organizationTutors', group: '기관', label: '소속 선생님', url: '/organization/tutors', login: '기관' },
    { id: 'organizationClasses', group: '기관', label: '기관 반 목록', url: '/organization/classes', login: '기관' },
    { id: 'organizationReports', group: '기관', label: '기관 리포트', url: '/organization/reports', login: '기관' },
    { id: 'organizationSubscription', group: '기관', label: '기관 이용권', url: '/organization/subscription', login: '기관' },
  ],
};

/**
 * 로그인하지 않은 보호자가 무료 체험을 하고 가입해 기록을 옮기기까지. 순서는 보호자 안내 자료(12-12)를 따른다.
 * 책마다 여는 흐름이라 storyId 자리에 실제 책 ID가 들어간다. 여기 storyId는 기본 책이다.
 * 체험 기록, 가입 메모, 후기 보냄 표시, 읽던 위치는 QA 칸 메모리에 남는다. 그래서 단계를 옮겨도 이어지고, 처음부터 다시를 누르면 새 체험이 된다.
 * BE는 pages와 같이 단계 이름 모양만 검사한다.
 */
export const QA_TRIAL_DEFAULT_STORY_ID = 'SLEEP';
export const QA_TRIAL_ACTIVITY: QaAppActivity = {
  id: 'trial', storyId: QA_TRIAL_DEFAULT_STORY_ID, title: '무료 체험', label: '무료 체험 흐름', description: '체험 시작부터 보호자 리포트, 1분 후기, 가입, 체험 기록 저장까지', checkpoints: [
    { id: 'start', group: '아이 체험', label: '체험 시작 · 독서 전 활동', url: '/stories/:story/before', hint: '로그인하지 않은 상태로 시작해요. 처음부터 다시를 누르면 새 체험이 돼요.' },
    { id: 'lastScene', group: '아이 체험', label: '마지막 장면부터 읽기', url: '/stories/:story/play?resume=1&scene=:lastScene', hint: '독서 전 활동을 건너뛰고 마지막 장면부터 읽어요. 마지막 장면을 끝까지 듣고 독후활동으로 넘어가야 리포트가 채워져요. 처음부터 읽으려면 앞 단계에서 이어 가세요.' },
    { id: 'after', group: '아이 체험', label: '독후활동 고르기', url: '/stories/:story/after' },
    { id: 'finish', group: '아이 체험', label: '체험 마무리 · 부모님께 보여드리기', url: '/stories/:story/finish', hint: '독후활동을 하나 끝낸 뒤에 보는 화면이에요. 보호자 코드를 정하는 화면까지 이어져요.' },
    { id: 'report', group: '보호자', label: '보호자 리포트 · 1분 후기', url: '/stories/:story/play?resume=1&report=1', hint: '이 칸에서 이야기를 끝까지 읽은 뒤에 열어야 리포트가 채워져요. 덜 읽었으면 이어서 읽기 안내가 떠요.' },
    { id: 'signup', group: '보호자', label: '회원가입 1 · 기본 정보', url: '/?flow=sign-up&role=parent', hint: '가입하면 실제 계정이 만들어져요. 테스트용 아이디를 써 주세요.' },
    { id: 'signupLogin', group: '보호자', label: '회원가입 2 · 로그인 정보', url: '/?flow=sign-up&role=parent&qaStep=1', hint: '화면만 볼 때는 앞 단계를 채우지 않아도 돼요.' },
    { id: 'signupTerms', group: '보호자', label: '회원가입 3 · 약관 동의', url: '/?flow=sign-up&role=parent&qaStep=2', hint: '화면만 볼 때는 앞 단계를 채우지 않아도 돼요. 가입 완료를 누르려면 1, 2단계 칸이 필요해요.' },
    { id: 'onboardingParent', group: '보호자', label: '회원가입 4 · 아이 등록', url: '/onboarding/parent?qaPreview=1', login: '보호자', hint: '가입하면 이어지는 화면이에요. 등록을 누르면 실제 아이 프로필이 만들어져요.' },
    { id: 'login', group: '보호자', label: '로그인', url: '/login' },
    { id: 'saveTrial', group: '보호자', label: '아이 등록 · 체험 기록 저장', url: '/parent/save-trial', login: '보호자', hint: '이 칸에서 한 체험이 가입한 보호자 계정으로 옮겨져요.' },
    { id: 'saved', group: '보호자', label: '체험 기록 저장 완료', url: '/parent/trial-saved', login: '보호자' },
  ],
};

export const QA_APP_ACTIVITIES = { account: QA_ACCOUNT_ACTIVITY, pages: QA_PAGES_ACTIVITY, trial: QA_TRIAL_ACTIVITY } as const;
export function qaAppActivity(activity: string | undefined): QaAppActivity | null {
  return activity === 'account' || activity === 'pages' || activity === 'trial' ? QA_APP_ACTIVITIES[activity] : null;
}

/** 무료 체험은 아무 책에서나 열고, 계정·앱 화면은 정해진 storyId에서만 연다. */
export function qaAppStoryAllowed(activity: QaAppActivity, storyId: string | undefined) {
  return activity.id === 'trial' ? Boolean(storyId && /^[A-Za-z0-9_-]{1,40}$/.test(storyId)) : storyId === activity.storyId;
}

/** 무료 체험 단계 주소의 :story, :lastScene 자리를 채운다. 마지막 장면을 모르면 처음부터 읽는다. */
export function qaAppUrl(url: string, storyId: string, lastSceneId?: string | null) {
  const withStory = url.replaceAll(':story', encodeURIComponent(storyId));
  if (!withStory.includes(':lastScene')) return withStory;
  return lastSceneId ? withStory.replace(':lastScene', encodeURIComponent(lastSceneId)) : withStory.replace(/[?&]scene=:lastScene/, '');
}

export function qaSelection(activity: string | undefined, step: string | null) {
  const group = qaAppActivity(activity) ?? QA_ACTIVITIES.find(item => item.id === activity);
  const checkpoint = group?.checkpoints.find(item => item.id === (step ?? group.checkpoints[0].id));
  return group && checkpoint ? { group, checkpoint } : null;
}

export function qaPath(storyId: string, activity: QaActivity, step = qaSelection(activity, null)!.checkpoint.id) {
  return `/admin/qa/${encodeURIComponent(storyId)}/${activity}?step=${encodeURIComponent(step)}`;
}

/** Activity context names come from the server. The picker needs at least one after-reading activity. */
export function qaActivityEnabled(activity: QaActivity, enabled: readonly string[]) {
  if (activity === 'after') return ['AUTHOR', 'REPORTER', 'ROBOT'].some(id => enabled.includes(id));
  // Every book has a reader. The server does not list it as an activity.
  if (activity === 'reading') return true;
  // 계정 화면과 앱 화면은 책마다 여는 활동이 아니다.
  if (activity === 'account' || activity === 'pages' || activity === 'trial') return false;
  return enabled.includes(activity === 'before' ? 'PRE_READING' : activity.toUpperCase());
}

export function qaCheckpointEnabled(checkpoint: QaCheckpoint, enabled: readonly string[]) {
  return !checkpoint.requires || enabled.includes(checkpoint.requires);
}

/** Exact hosts only. The build flag separately keeps QA out of production builds. */
export function isAdminHost(hostname: string) {
  return hostname === 'admin.qstory.ai.kr' || hostname === 'qa.qstory.ai.kr';
}

export function qaHostAllowed(hostname: string) {
  return isAdminHost(hostname) || ['dev.qstory.ai.kr', 'localhost', '127.0.0.1', '[::1]'].includes(hostname);
}
