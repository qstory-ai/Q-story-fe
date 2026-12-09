export type QaActivity = 'before' | 'reading' | 'after' | 'author' | 'reporter' | 'robot' | 'account';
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
export const QA_ACCOUNT_ACTIVITY: { id: 'account'; label: string; description: string; checkpoints: (QaCheckpoint & { url: string })[] } = {
  id: 'account', label: '로그인·회원가입', description: '로그인, 역할 고르기, 역할별 가입, 비밀번호 찾기', checkpoints: [
    { id: 'login', label: '로그인', url: '/login' },
    { id: 'signup', label: '회원가입 · 역할 고르기', url: '/?flow=sign-up' },
    { id: 'signupParent', label: '보호자 가입', url: '/?flow=sign-up&role=parent' },
    { id: 'signupTutor', label: '선생님 가입', url: '/?flow=sign-up&role=tutor' },
    { id: 'signupOrganization', label: '기관 가입', url: '/?flow=sign-up&role=organization' },
    { id: 'reset', label: '비밀번호 찾기', url: '/reset-password' },
  ],
};

export function qaSelection(activity: string | undefined, step: string | null) {
  const group = activity === 'account' ? QA_ACCOUNT_ACTIVITY : QA_ACTIVITIES.find(item => item.id === activity);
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
  // 계정 화면은 책마다 여는 활동이 아니다.
  if (activity === 'account') return false;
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
