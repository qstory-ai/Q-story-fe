export type QaActivity = 'before' | 'reading' | 'after' | 'author' | 'reporter' | 'robot' | 'account' | 'pages' | 'trial' | 'adventure';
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
  { id: 'reporter', label: '꼬마 기자단', description: '인물 인터뷰부터 신문과 기자 자격증까지', checkpoints: [
    { id: 'request', label: '취재 요청' }, { id: 'who', label: '취재거리 고르기' },
    { id: 'interview', label: '인터뷰 시작', sample: true },
    { id: 'thought', label: '기자의 생각 한마디', sample: true },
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
    { id: 'signupParentLogin', label: '보호자 가입 2 · 로그인 정보', url: '/?flow=sign-up&role=parent&qaStep=1', hint: '칸이 채워진 채로 열려요. 가입 완료를 누르면 새 계정 대신 보호자 테스트 계정으로 들어가요.' },
    { id: 'signupParentTerms', label: '보호자 가입 3 · 약관 동의', url: '/?flow=sign-up&role=parent&qaStep=2', hint: '칸이 채워진 채로 열려요. 가입 완료를 누르면 새 계정 대신 보호자 테스트 계정으로 들어가요.' },
    { id: 'onboardingParent', label: '보호자 가입 4 · 아이 등록', url: '/onboarding/parent?qaPreview=1', login: '보호자', hint: '미리보기라 등록을 눌러도 아이 프로필을 만들지 않아요.' },
    { id: 'signupTutor', label: '선생님 가입', url: '/?flow=sign-up&role=tutor' },
    { id: 'signupOrganization', label: '기관 가입', url: '/?flow=sign-up&role=organization' },
    { id: 'reset', label: '비밀번호 찾기', url: '/reset-password' },
  ],
};

/** url의 :story는 고른 책 ID, :lastScene은 그 책의 마지막 장면 ID로 바꿔 연다. hint는 이 단계를 보기 전에 해 둘 일. */
export type QaAppCheckpoint = QaCheckpoint & { url: string; group?: string; login?: string; hint?: string };
export type QaAppActivity = { id: 'account' | 'pages' | 'trial' | 'adventure'; storyId: string; title: string; label: string; description: string; checkpoints: QaAppCheckpoint[] };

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
 * 무료 체험부터 가입, 리포트까지의 유저 플로우. 순서와 화면 번호는 피그마 웹사이트/PC 페이지(2573:4517)의
 * 2 무료 체험(2573:8213), 3 로그인·회원가입(2573:6075), 4 가입 후 웹 서비스(2639:18383) 섹션을 따른다(12-23 대조).
 * 1 랜딩 웹사이트(2573:4556)는 landing 레포(qstory.ai.kr)를 iframe에 띄운다. 주소는 :website 자리표시이고 qaAppUrl이
 *   ?app=admin(개발 QA 창)·qa(운영 QA 창)를 붙여 채운다. 랜딩은 이 값을 받으면 로그인·가입·체험·사전신청 링크를 그 QA 창 주소로 보낸다.
 *   같은 주소로 돌아오니 iframe 이름이 그대로라 테스트 계정 로그인이 이어진다.
 * 단계는 이전/다음 버튼으로 넘긴다. 앞 단계에서 무언가를 입력해야만 보이는 화면은 QA iframe에서만 읽는 예시 상태로 바로 연다.
 * - qaTrial: 예시 체험(책을 끝까지 읽고 꼬마 기자단·로봇 만들기를 마친 기록). done은 보호자 코드 123456을 정해 둔 체험,
 *   report는 코드 없이 리포트가 바로 열리는 체험. 서버에 체험 회차를 만들지 않고 iframe 메모리에서 끝난다
 * - qaFinish: 마무리 화면의 첫 화면(bye 체험 종료, code 보호자 코드). qaCode=wrong은 코드를 틀린 뒤의 화면
 * - qaSample: 가입 폼(인증 코드 보냄, 인증 완료, 약관 동의). 메일을 보내지 않는다. 고르지 않으면 약관 동의까지 채운 상태, empty면 빈 폼.
 *   비밀번호 재설정은 sent면 메일을 보내지 않고 발송 완료 화면이다
 * - 가입 완료: QA iframe에서는 계정을 만들지 않고 역할별 공용 테스트 계정으로 들어간다
 * - /qa-preview/survey?qaSurvey=: 1분 후기. 리포트 없이 열고, 제출해도 서버에 저장하지 않는다
 * - qaPin: 리포트 비밀번호 설정. 계정 PIN을 바꾸지 않는다
 * - qaTab: 리포트 왼쪽 메뉴 탭
 * - qaPreview: 첫 설정(아이 등록, 첫 반 만들기)은 QA iframe에서 늘 미리보기다. 기관 등록과 체험 기록 저장(TR-S01)은 qaPreview=1일 때 미리보기로 연다
 * 책마다 여는 흐름이라 storyId 자리에 실제 책 ID가 들어간다. 여기 storyId는 기본 책이다.
 * 체험 기록, 로그인, 읽던 위치, 데모 정보 입력 여부는 QA 칸 메모리에 남는다. 그래서 단계를 옮겨도 이어지고, 처음부터 다시를 누르면 새 체험이 된다.
 * BE는 pages와 같이 단계 이름 모양만 검사한다.
 */
export const QA_TRIAL_DEFAULT_STORY_ID = 'SLEEP';
const PARENT_SIGNUP = '/?flow=sign-up&role=parent';
const TUTOR_SIGNUP = '/?flow=sign-up&role=tutor';
const ORG_SIGNUP = '/?flow=sign-up&role=organization';
const SAMPLE_HINT = '예시 값이 채워진 화면이에요. 메일을 보내지 않고, 가입 완료를 누르면 새 계정 대신 테스트 계정으로 들어가요.';
const SAMPLE_TRIAL_HINT = '예시 체험(이야기 끝까지 읽음, 꼬마 기자단·로봇 만들기 완료)으로 바로 열어요. 서버에 체험 기록을 만들지 않아요.';
const FINISH_SAMPLE = '/stories/:story/finish?qaTrial=done';
/** 웹사이트(qstory.ai.kr) 자리표시. qaAppUrl이 QA 창 주소에 맞춘 랜딩 주소로 바꾼다. */
export const QA_WEBSITE = ':website';
const WEBSITE_HINT = '웹사이트(qstory.ai.kr) 화면이에요. 이 QA 창에서 열면 버튼이 운영 대신 이 QA 서버 화면으로 이어져요. 웹사이트 안은 다른 주소라 위 현재 주소 칸이 비어 보여요.';
const TRIAL_FLOW_CHECKPOINTS: QaAppCheckpoint[] = [
    { id: 'lp01', group: '1 랜딩 웹사이트', label: 'LP-01 웹사이트 첫 화면 → 무료 체험 시작', url: QA_WEBSITE, hint: `${WEBSITE_HINT} 무료 체험 버튼을 누르면 2-1 데모 정보 입력으로 가요.` },
    { id: 'start', group: '2-1·2-2 체험 시작과 독서 전', label: '01·02 데모 정보 입력 → 05~11 책 읽기 전 활동', url: '/stories/:story/before', hint: '로그인하지 않은 상태로 시작해요. 정보를 넣고 시작하면 책 읽기 전 활동(05~11)이 이어져요. 처음부터 다시를 누르면 데모 정보 입력부터 다시 보여요. 03 홈 화면 추가 안내는 브라우저가 설치를 지원할 때만 아래에 떠요.' },
    { id: 'read', group: '2-3·2-4 독서 중', label: '12~15 읽기 준비 · 이야기 읽기 · 16~20 큐돌이와 대화', url: '/stories/:story/play?resume=1', hint: '독서 전 활동을 건너뛰고 첫 장면부터 읽어요. 이 칸에서 이미 읽던 체험이면 읽던 장면부터 이어요. 화면 녹화 동의(12)는 기기에서 처음 한 번만 물어요.' },
    { id: 'lastScene', group: '2-3·2-4 독서 중', label: '21 책 읽기 완주 (마지막 장면부터)', url: '/stories/:story/play?resume=1&scene=:lastScene', hint: '마지막 장면을 끝까지 들으면 완주 화면이 나오고 독후활동으로 넘어가요.' },
    { id: 'after', group: '2-5 독서 후 · 활동 고르기', label: '22 책 읽기 완료 · 23 독후 활동 고르기', url: '/stories/:story/after', hint: '첫 화면이 22예요. 다음을 누르면 23 활동 고르기이고, 동화작가 카드를 고르면 TR-02B예요.' },
    { id: 'author', group: '2-5 독서 후 · 활동 고르기', label: 'TR-A02 오늘은 내가 동화작가', url: '/stories/:story/activities/author' },
    { id: 'robot', group: '2-5 독서 후 · 활동 고르기', label: 'TR-A03 나만의 로봇 만들기', url: '/stories/:story/activities/robot', hint: '완성 설계서(TR-03C)는 질문에 다 답해야 나와요. 바로 보려면 책 QA의 로봇 만들기 · 완성한 활동지 단계를 여세요.' },
    { id: 'reporter', group: '2-6·2-7 꼬마 기자단', label: '24~30 특별 취재 요청 · 인터뷰 → 31~37 기사와 자격증', url: '/stories/:story/activities/reporter', hint: '처음부터 진행해요. 기사(35)·자격증(37)을 바로 보려면 책 QA의 꼬마 기자단 · 완성한 신문 읽기와 기자 자격증 단계를 여세요.' },

    { id: 'try01', group: '2-8 체험 종료와 보호자 리포트', label: 'TRY-01 독후활동 완료 (취재 완료)', url: '/stories/:story/activities/reporter?qaTrial=done', hint: `${SAMPLE_TRIAL_HINT} 끝내기를 누르면 TRY-02로 가요.` },
    { id: 'try02', group: '2-8 체험 종료와 보호자 리포트', label: 'TRY-02 아이 완료 [TR-04]', url: FINISH_SAMPLE, hint: `${SAMPLE_TRIAL_HINT} 끝내기는 TR-07, 부모님께 보여드리기는 TR-05로 가요.` },
    { id: 'tr07', group: '2-8 체험 종료와 보호자 리포트', label: 'TR-07 체험 종료', url: `${FINISH_SAMPLE}&qaFinish=bye`, hint: SAMPLE_TRIAL_HINT },
    { id: 'tr05', group: '2-8 체험 종료와 보호자 리포트', label: 'TR-05 보호자 코드 입력', url: `${FINISH_SAMPLE}&qaFinish=code`, hint: '예시 체험의 보호자 코드는 123456이에요. 맞게 넣으면 TRY-03 리포트로 가고, 다른 숫자면 TR-05 오류가 보여요.' },
    { id: 'tr05wrong', group: '2-8 체험 종료와 보호자 리포트', label: 'TR-05 보호자 코드 오류', url: `${FINISH_SAMPLE}&qaFinish=code&qaCode=wrong`, hint: '코드를 틀린 뒤의 안내가 떠 있는 화면이에요. 123456을 넣으면 리포트로 가요.' },
    { id: 'try03', group: '2-8 체험 종료와 보호자 리포트', label: 'TRY-03 체험 독서 리포트 (TR-06A 작품 자세히 보기)', url: '/stories/:story/play?resume=1&report=1&qaTrial=report', hint: `${SAMPLE_TRIAL_HINT} 분석 칸도 예시 문장이에요. 로봇 설계도의 작품 자세히 보기는 TR-06A, 대화 더 보기는 ② 대화 펼친 상태예요.` },

    { id: 'rev01', group: '2-9 1분 후기', label: 'REV-01 후기 · 체험자 선택', url: '/qa-preview/survey?story=:story', hint: '리포트 없이 바로 여는 예시 화면이에요. 제출해도 저장하지 않아요.' },
    { id: 'rev02', group: '2-9 1분 후기', label: 'REV-02~04 후기 설문 · 아이와 함께 (1~7번)', url: '/qa-preview/survey?story=:story&qaSurvey=form', hint: '12-22 시안대로 보호자 성함·아이 연령 다음 1~7번이에요. 불편을 고르면 개선 의견 칸이, 6번 소개를 적으면 공개 동의가, 7번 인터뷰에 "네"를 고르면 번호 칸이 펼쳐져요. 제출해도 저장하지 않아요.' },
    { id: 'rev02g', group: '2-9 1분 후기', label: 'REV-02~04 후기 설문 · 혼자 둘러봄 (1~5번)', url: '/qa-preview/survey?story=:story&qaSurvey=form&qaWho=guardian', hint: '혼자 둘러봤을 때 갈래예요. 성함·연령 다음 관심 기능, 불편, 아이와 이용해 볼 의향, 소개, 인터뷰 순서예요. 제출해도 저장하지 않아요.' },
    { id: 'rev05', group: '2-9 1분 후기', label: 'REV-05 가입 유도 · 동화 한 편 더 선물', url: '/qa-preview/survey?story=:story&qaSurvey=saved', hint: '후기를 보낸 뒤의 화면이에요. 가입 버튼은 COM-05로 가요. 인터뷰를 신청한 경우 문구는 주소 끝에 &qaInterview=1을 붙여 봐요.' },

    { id: 'log02', group: '3-1·3-2 로그인과 계정 복구', label: 'LOG-02 비로그인 홈', url: '/', hint: 'LOG-01 랜딩페이지는 맨 앞 1 랜딩 웹사이트 단계에서 열어요.' },
    { id: 'log03', group: '3-1·3-2 로그인과 계정 복구', label: 'LOG-03 로그인 · COM-04B 입력 중', url: '/login', hint: '칸에 글자를 넣으면 COM-04B 입력 중 색이에요. 비밀번호는 넣지 마세요.' },
    { id: 'reset', group: '3-1·3-2 로그인과 계정 복구', label: '계정 복구 · 비밀번호 재설정 요청', url: '/reset-password' },
    { id: 'resetSent', group: '3-1·3-2 로그인과 계정 복구', label: '계정 복구 · 안내 발송 완료', url: '/reset-password?qaSample=sent', hint: '메일을 보내지 않고 바로 여는 예시 화면이에요.' },
    { id: 'resetNew', group: '3-1·3-2 로그인과 계정 복구', label: '계정 복구 · 새 비밀번호 설정', url: '/reset-password?token=qa-preview', hint: '메일 링크로 여는 화면이에요. 예시 토큰이라 저장을 누르면 실패 안내가 떠요.' },
    { id: 'notFound', group: '3-1·3-2 로그인과 계정 복구', label: '공통 오류 · 페이지 없음', url: '/qa-not-found' },

    { id: 'com05', group: '3-3·3-4 역할 선택과 체험 후 로그인', label: 'COM-05 회원가입 역할 선택', url: '/?flow=sign-up&next=/reports' },
    { id: 'trialSave', group: '3-3·3-4 역할 선택과 체험 후 로그인', label: 'TR-S01 기존 보호자 · 아이 선택 (PAR-01 새 아이 등록)', url: '/parent/save-trial?qaPreview=1', login: '보호자', hint: '미리보기라 아이를 골라도 체험 기록을 옮기지 않고 보호자 홈으로 가요. 새 아이 등록하기를 누르면 PAR-01 창이 떠요. 거기서 등록하면 테스트 계정에 아이가 실제로 생겨요.' },

    { id: 'psu01', group: '3-5 보호자 회원가입', label: 'PSU-01 기본 정보 · 인증 코드 받기', url: `${PARENT_SIGNUP}&qaSample=empty`, hint: '빈 폼이에요. 인증 코드를 받으면 메일이 실제로 가요. 가입 완료를 누르면 새 계정 대신 보호자 테스트 계정으로 들어가요.' },
    { id: 'psu02', group: '3-5 보호자 회원가입', label: 'PSU-02 기본 정보 · 인증 코드 입력', url: `${PARENT_SIGNUP}&qaSample=code`, hint: SAMPLE_HINT },
    { id: 'psu03', group: '3-5 보호자 회원가입', label: 'PSU-03 기본 정보 · 인증 완료', url: `${PARENT_SIGNUP}&qaSample=verified`, hint: SAMPLE_HINT },
    { id: 'psu04', group: '3-5 보호자 회원가입', label: 'PSU-04 로그인 정보', url: `${PARENT_SIGNUP}&qaStep=1&qaSample=verified`, hint: SAMPLE_HINT },
    { id: 'psu05', group: '3-5 보호자 회원가입', label: 'PSU-05 약관 동의', url: `${PARENT_SIGNUP}&qaStep=2&qaSample=verified`, hint: SAMPLE_HINT },
    { id: 'psu06', group: '3-5 보호자 회원가입', label: 'PSU-06 약관 동의 · 동의 완료', url: `${PARENT_SIGNUP}&qaStep=2&qaSample=agreed`, hint: SAMPLE_HINT },
    { id: 'psu07', group: '3-5 보호자 회원가입', label: 'PSU-07 아이 프로필 등록', url: '/onboarding/parent?qaPreview=1', login: '보호자', hint: '미리보기라 예시 값이 채워져 있고 등록을 눌러도 아이 프로필을 만들지 않아요.' },
    { id: 'psu08', group: '3-5 보호자 회원가입', label: 'PSU-08 가입 완료', url: '/onboarding/parent/done', login: '보호자', hint: '홈으로 가기를 누르면 보호자 홈으로 가요. 체험 기록이 있으면 홈 맨 위에 리포트 도착 카드가 보여요.' },

    { id: 'tsu01', group: '3-6 선생님 회원가입', label: 'TSU-01 기본 정보 · 인증 코드 받기', url: TUTOR_SIGNUP },
    { id: 'tsu02', group: '3-6 선생님 회원가입', label: 'TSU-02 기본 정보 · 인증 코드 입력', url: `${TUTOR_SIGNUP}&qaSample=code`, hint: SAMPLE_HINT },
    { id: 'tsu03', group: '3-6 선생님 회원가입', label: 'TSU-03 기본 정보 · 인증 완료', url: `${TUTOR_SIGNUP}&qaSample=verified`, hint: SAMPLE_HINT },
    { id: 'tsu04', group: '3-6 선생님 회원가입', label: 'TSU-04 로그인 정보', url: `${TUTOR_SIGNUP}&qaStep=1&qaSample=verified`, hint: SAMPLE_HINT },
    { id: 'tsu05', group: '3-6 선생님 회원가입', label: 'TSU-05 약관 동의', url: `${TUTOR_SIGNUP}&qaStep=2&qaSample=verified`, hint: SAMPLE_HINT },
    { id: 'tsu06', group: '3-6 선생님 회원가입', label: 'TSU-06 약관 동의 · 동의 완료', url: `${TUTOR_SIGNUP}&qaStep=2&qaSample=agreed`, hint: SAMPLE_HINT },
    { id: 'tsu07', group: '3-6 선생님 회원가입', label: 'TSU-07 활동 방식 선택', url: '/onboarding/tutor?qaPreview=1', login: '선생님' },
    { id: 'tsu08', group: '3-6 선생님 회원가입', label: 'TSU-08 초대 없이 내 반 만들기', url: '/onboarding/tutor?step=create&qaPreview=1', login: '선생님', hint: '미리보기라 반 만들기를 눌러도 반을 만들지 않아요.' },
    { id: 'tsu09', group: '3-6 선생님 회원가입', label: 'TSU-09 내 반 시작 · 수업 준비', url: '/onboarding/tutor?step=ready&qaPreview=1', login: '선생님', hint: '예시 반으로 그린 화면이에요.' },
    { id: 'tsu10', group: '3-6 선생님 회원가입', label: 'TSU-10 서재', url: '/tutor/library', login: '선생님' },
    { id: 'tsu11', group: '3-6 선생님 회원가입', label: 'TSU-11 선생님 홈 · 반 없음', url: '/tutor', login: '선생님', hint: '테스트 선생님 계정에 반이 없을 때의 화면이에요. 다른 사람이 반을 만들었으면 반 목록이 보여요.' },
    { id: 'tsu12', group: '3-6 선생님 회원가입', label: 'TSU-12 기관 소속 연결', url: '/tutor/join-organization', login: '선생님' },
    { id: 'tsu13', group: '3-6 선생님 회원가입', label: 'TSU-13 초대 확인 실패', url: '/org-invite/code/QAWRONG0', login: '선생님', hint: '없는 초대 코드로 연 화면이에요.' },
    { id: 'tsu14', group: '3-6 선생님 회원가입', label: 'TSU-14 기관·담임 초대 코드 입력', url: '/onboarding/tutor?step=code&qaPreview=1', login: '선생님' },
    { id: 'tsu15', group: '3-6 선생님 회원가입', label: 'TSU-15·16 기관 연결 확인 · 완료', url: '/tutor/join-organization', login: '선생님', hint: '실제 기관 초대 코드를 넣어야 연결 확인(TSU-15)과 완료(TSU-16)가 보여요. 연결하면 실제로 소속돼요.' },

    { id: 'org01', group: '3-7 기관 회원가입', label: 'ORG-01 담당자 정보', url: ORG_SIGNUP },
    { id: 'org02', group: '3-7 기관 회원가입', label: 'ORG-02 약관 동의', url: `${ORG_SIGNUP}&qaStep=2&qaSample=agreed`, hint: `${SAMPLE_HINT} 코드에는 ORG-01과 ORG-02 사이에 로그인 정보 단계가 있어요(12-14 결정).` },
    { id: 'org03', group: '3-7 기관 회원가입', label: 'ORG-03~05 기관 정보 · 권한 확인 · 등록 완료', url: '/organization?qaPreview=1', login: '기관', hint: '미리보기라 등록을 눌러도 기관을 만들지 않아요. 완료 화면을 닫으면 관리자 홈이에요.' },

    { id: 'log04', group: '4 가입 후 웹 서비스', label: 'HOME-01~06 보호자 홈', url: '/parent', login: '보호자', hint: '테스트 계정 기록에 따라 상태가 달라요. HOME-00 리포트 도착 카드는 체험 기록을 옮긴 직후에만 보여요.' },
    { id: 'psu09', group: '4 가입 후 웹 서비스', label: 'LIB-01 서재', url: '/library', login: '보호자' },
    { id: 'rpt01', group: '4 가입 후 웹 서비스', label: 'RPT-01 리포트 비밀번호 설정', url: '/reports?qaPin=create', login: '보호자', hint: '예시 화면이라 계정 비밀번호를 바꾸지 않아요.' },
    { id: 'rpt02', group: '4 가입 후 웹 서비스', label: 'RPT-02 리포트 비밀번호 확인', url: '/reports?qaPin=confirm', login: '보호자', hint: '예시 화면이라 계정 비밀번호를 바꾸지 않아요.' },
    { id: 'rpt03', group: '4 가입 후 웹 서비스', label: 'RPT-03·04 리포트 · 독서 기록 · 날짜 선택', url: '/reports', login: '보호자', hint: '비밀번호를 정한 계정이면 먼저 비밀번호를 물어요(RPT-08). 달력에서 날짜를 누르면 RPT-04예요.' },
    { id: 'rpt05', group: '4 가입 후 웹 서비스', label: 'RPT-05·05B 리포트 · 작품별', url: '/reports?qaTab=by-story', login: '보호자' },
    { id: 'rpt06', group: '4 가입 후 웹 서비스', label: 'RPT-07A·07B 리포트 · 종합 리포트', url: '/reports?qaTab=comprehensive', login: '보호자', hint: '기록이 없는 계정이면 RPT-07A "읽은 동화 없음" 화면이에요.' },
    { id: 'org06', group: '4 가입 후 웹 서비스', label: 'ORG-06 관리자 홈', url: '/organization', login: '기관', hint: '테스트 기관(QA 테스트 기관)의 관리자 홈이에요.' },
];

/**
 * 사이드바의 로그인·회원가입, 앱 화면 둘러보기를 유저 플로우 하나로 합쳤다(12-23 윤지 todo).
 * 로그인·회원가입 단계는 모두 3 섹션에 이미 있다. 앱 화면 중 유저 플로우에 없는 주소만 5 섹션으로 붙인다.
 * id는 app + 원래 id라 유저 플로우의 id와 겹치지 않는다. account·pages 활동은 예전 주소와 제보 기록을 열려고 남겨 둔다.
 */
const pathOf = (url: string) => url.split('?')[0];
const TRIAL_FLOW_PATHS = new Set(TRIAL_FLOW_CHECKPOINTS.map(item => pathOf(item.url)));
const TRIAL_EXTRA_PAGES: QaAppCheckpoint[] = QA_PAGES_ACTIVITY.checkpoints
  .filter(item => !TRIAL_FLOW_PATHS.has(pathOf(item.url)))
  .map(item => ({ ...item, id: `app${item.id[0].toUpperCase()}${item.id.slice(1)}`, group: `5 앱 화면 둘러보기 · ${item.group ?? '공통'}` }));

/**
 * 겨울방학 사전신청(/winter). 12-27 지명 요청으로 유저 플로우 끝에 붙였다.
 * 로그인 없는 단계는 비회원, 보호자 단계는 공용 보호자 테스트 계정으로 본다.
 * 그 계정은 팀이 같이 쓰니 누가 신청해 두면 회원 폼 대신 신청 내역이 보인다.
 */
// 사전신청 폼과 신청 내역 찾기는 QA 화면 안에서 예시 모드로 열린다(winter-prereg/model/qa-sample.ts, 2027-01-02 지명 요청).
const WINTER_SAMPLE_HINT = 'QA 화면에서는 칸이 미리 채워져 있고 저장하거나 메일을 보내지 않아요. 기간이 끝나도 폼부터 보여요.';
const WINTER_SAMPLE_CODE_HINT = '인증번호 받기를 누르면 메일 없이 번호 칸에 123456이 들어가요. 000000은 인증번호 오류, 999999는 인증 시간 만료 카드를 보여 줘요.';
const WINTER_ORDER_HINT = '실제 주문이 만들어져요. 운영서버(QA 사이트)에서는 운영 DB에 남으니 보기만 하고, 주문은 개발 서버(dev)에서 만들어 확인해 주세요.';
const WINTER_PREREG_CHECKPOINTS: QaAppCheckpoint[] = [
  { id: 'winterWeb', group: '6 겨울 사전신청', label: '웹사이트 사전신청 버튼 · 비회원 → B 상세', url: `${QA_WEBSITE}?prereg=1`, hint: `${WEBSITE_HINT} 첫 화면 겨울방학 슬라이드의 사전신청 버튼을 누르면 B 상세(비회원)로 가요. prereg=1이라 12-28 전에도 신청 중 모습이에요.` },
  { id: 'winterWebMember', group: '6 겨울 사전신청', label: '웹사이트 사전신청 버튼 · 보호자 로그인 → B 상세', url: `${QA_WEBSITE}?prereg=1`, login: '보호자', hint: `${WEBSITE_HINT} 보호자 테스트 계정으로 로그인해 둔 상태라 사전신청 버튼을 누르면 회원 상세로 가요.` },
  { id: 'winter01', group: '6 겨울 사전신청', label: 'A 보호자 홈 띠 배너', url: '/parent', login: '보호자', hint: '배너 전체가 링크예요. 누르면 상세(B)로 가요. 이미 신청한 계정이면 "내 신청 내역 확인하기"로 내역(F)을 열어요. 웹사이트 버튼은 앞의 웹사이트 단계에서 봐요.' },
  { id: 'winter02', group: '6 겨울 사전신청', label: 'B 프로그램 상세 · 비회원', url: '/winter', hint: '가격, 예시 카드, 자주 묻는 질문을 확인해요. 신청하기를 누르면 비회원 폼(C)으로 가요.' },
  { id: 'winter03', group: '6 겨울 사전신청', label: 'B 프로그램 상세 · 회원', url: '/winter', login: '보호자', hint: '이미 신청한 계정이면 맨 위에 "접수 완료" 배너가 보여요.' },
  { id: 'winter04', group: '6 겨울 사전신청', label: 'B-07 체험 후 돌아온 상세', url: '/winter?from=trial', hint: '체험 끝에서 들어온 경우의 배너예요. 아직 체험 화면에서 이 주소로 보내는 링크는 없어요.' },
  { id: 'winter05', group: '6 겨울 사전신청', label: 'C 신청 폼 · 회원 → D 완료', url: '/winter?step=apply', login: '보호자', hint: `가입 이메일 옆에 "인증 완료"가 보여요. 바로 사전 신청하기를 누르면 D 완료로 가고, 완료 화면의 안내 메일 설정과 취소도 화면에서만 바뀌어요. 동의를 풀면 버튼 아래에 이유가 떠요. ${WINTER_SAMPLE_HINT}` },
  { id: 'winter06', group: '6 겨울 사전신청', label: 'C 신청 폼 · 비회원 이메일 인증 → 오류 카드', url: '/winter?step=apply', hint: `인증 전 → 인증번호 칸 → 인증 완료 → D 완료 순서로 눌러 봐요. ${WINTER_SAMPLE_CODE_HINT} ${WINTER_SAMPLE_HINT}` },
  { id: 'winter07', group: '6 겨울 사전신청', label: 'F 신청 내역 · 안내 메일 설정', url: '/winter?view=me', login: '보호자', hint: '신청하지 않은 계정이면 폼이 보여요. 먼저 C 회원 단계에서 신청해 주세요. 주문이 있어도 여기서는 신청 내역이 보여요. 안내 메일 받지 않기·그대로 받기를 눌러 봐요.' },
  { id: 'winter08', group: '6 겨울 사전신청', label: 'F 사전신청 취소 확인 · 취소 완료', url: '/winter?view=me', login: '보호자', hint: '취소는 한 번 더 물어요. 확인하면 실제로 취소되고 취소 완료 화면이 보여요.' },
  { id: 'winter06b', group: '6 겨울 사전신청', label: 'PRE-09 비회원 인증 시간 만료', url: '/winter?step=apply', hint: `인증번호 받기를 누른 뒤 번호 칸에 999999를 넣고 인증하기를 누르면 만료 카드가 보여요(PRE-08 틀린 번호는 000000). ${WINTER_SAMPLE_HINT}` },
  { id: 'winter10', group: '6 겨울 사전신청', label: 'PAY-01·02 할인가로 구매하기 → 이용권 선택·주문 확인', url: '/winter?step=buy', login: '보호자', hint: `사전 신청 완료 화면(D)의 "할인가로 구매하기"와 같은 화면이에요. 기본형·프리미엄을 고르면 금액과 이용 기간이 바뀌어요. 1월 4일 전 주문은 이용 기간이 1월 4일부터예요. ${WINTER_ORDER_HINT}` },
  { id: 'winter11', group: '6 겨울 사전신청', label: '구매하기 · 비회원 → 로그인 안내', url: '/winter?step=buy', hint: '로그인하거나 가입하면 이 구매 화면으로 돌아와요.' },
  { id: 'winter12', group: '6 겨울 사전신청', label: 'PAY-03 입금 안내 · ORD-03 입금 문의 · ORD-04 입금 정보 보냄 · ORD-01 주문 취소', url: '/winter?step=buy', login: '보호자', hint: `주문하면 계좌, 통장에 적을 주문번호, 입금 기한, 입금 문의, 주문 취소가 보여요. 입금 문의를 보내면 ORD-04로 바뀌어요. 주문 취소는 한 번 더 물어요. ${WINTER_ORDER_HINT}` },
  { id: 'winter13', group: '6 겨울 사전신청', label: 'PAY-04 이용권 개통 · RFD-01·02 환불 요청', url: '/winter?step=buy', login: '보호자', hint: `관리자 화면 겨울 이용권에서 입금 확인을 누르면 개통 카드가 보여요. 환불 요청은 한 번 더 물어요. ${WINTER_ORDER_HINT}` },
  { id: 'winter14', group: '6 겨울 사전신청', label: 'ORD-02 입금 기한 지남', url: '/winter?step=buy', login: '보호자', hint: `입금 기한(24시간)이 지난 주문이 있어야 보여요. 관리자 화면에서 만료 처리한 주문으로 확인해요. 입금 문의하기를 누르면 ORD-03이 열려요. ${WINTER_ORDER_HINT}` },
  { id: 'winter15', group: '6 겨울 사전신청', label: 'PRE-15 신청 내역 찾기 → PRE-04B 신청 내역 · 비회원', url: '/winter?view=find', hint: `이메일이 채워져 있어요. 인증번호 받기 → 인증하기를 누르면 메일 없이 예시 신청 내역(PRE-04B)이 보여요. 안내 메일 받지 않기·그대로 받기와 사전신청 취소도 화면에서만 바뀌어요. 실제 사이트에서는 신청한 이메일로 인증번호를 받고, 30분이 지나면 다시 인증해야 해요. 비회원 사전신청 완료 메일의 신청 내역 보기 링크도 이 화면으로 와요. ${WINTER_SAMPLE_CODE_HINT}` },
  { id: 'winter16', group: '6 겨울 사전신청', label: '메일 수신 거부 링크 · 로그인 없음', url: '/mail/unsubscribe', hint: '구매 안내 메일과 마케팅 메일 맨 아래 수신 거부 링크가 여는 화면이에요. 받는 분마다 서명이 붙은 링크라 QA에서 주소만 열면 "링크를 확인하지 못했어요" 안내가 보여요. 실제로 끄는 모습은 받은 메일의 링크로 확인해요. 사전신청 링크는 구매 안내 메일만 끄고 신청은 남아요.' },
  { id: 'winter09', group: '6 겨울 사전신청', label: 'A 완독 리포트 배너', url: '/reports', login: '보호자', hint: '독서 기록을 하나 열면 리포트 아래에 아이 이름과 책 표지가 들어간 배너가 보여요. 기록이 없는 계정이면 배너를 볼 수 없어요.' },
];

const ADVENTURE_GROUP = '7 그림책 모험대';
const ADVENTURE_HINT = '이용권이 열린 보호자(이용권) 테스트 계정으로 열어요. 서버가 이 계정 이용권을 늘 열어 두고, 요일을 안 기다리고 4주 활동이 모두 열려요. 지금은 1주차만 대화·작품이 있고 2~4주차는 준비 중이라고 떠요.';
const ADVENTURE_CHECKPOINTS: QaAppCheckpoint[] = [
  { id: 'advHome', group: ADVENTURE_GROUP, label: '보호자 홈 모험대 일정 · 4주 카드', url: '/parent', login: '보호자(이용권)', hint: `홈 위쪽에 모험대 일정과 오늘 할 활동이 보여요. ${ADVENTURE_HINT}` },
  { id: 'advWeek', group: ADVENTURE_GROUP, label: 'LIB-13 서재 1주차 화면', url: '/library/adventure/1', login: '보호자(이용권)', hint: ADVENTURE_HINT },
  { id: 'advRead', group: ADVENTURE_GROUP, label: '월요일 그림책 세계 · 읽기와 질문', url: '/adventure/1/read', login: '보호자(이용권)', hint: `아이를 먼저 고르는 화면이 나오면 골라 주세요. ${ADVENTURE_HINT}` },
  { id: 'advTalk', group: ADVENTURE_GROUP, label: '수요일 비밀 우체국 · 동글이와 대화', url: '/adventure/1/talk', login: '보호자(이용권)', hint: `동글이 답은 AI가 만들어요. 마이크 권한을 허용해야 말로 답할 수 있어요. ${ADVENTURE_HINT}` },
  { id: 'advCreate', group: ADVENTURE_GROUP, label: '금요일 상상력 연구소 · 설계 노트와 작품', url: '/adventure/1/create', login: '보호자(이용권)', hint: `"만들어 줘"를 누르면 그림을 실제로 만들어요. 아이·주차마다 두 장까지예요. ${ADVENTURE_HINT}` },
  { id: 'advReport', group: ADVENTURE_GROUP, label: 'RPT 1주차 보호자 리포트', url: '/library/adventure/1/report', login: '보호자(이용권)', hint: `리포트 비밀번호를 물어요. 공용 계정 비밀번호는 000000이에요. 활동 기록이 있어야 내용이 채워져요. ${ADVENTURE_HINT}` },
  { id: 'advBook', group: ADVENTURE_GROUP, label: '모험 그림책 모음', url: '/library/adventure-book', login: '보호자(이용권)', hint: `금요일에 만든 작품이 모여요. ${ADVENTURE_HINT}` },
];

/**
 * 그림책 모험대만 따로 보는 QA 활동. 1/1 지명 요청으로 QA 첫 화면에 모험 전 → 모험 1·2·3 → 리포트 순서로 띄운다.
 * 단계는 위 유저 플로우 7번과 같은 주소다. 묶음 이름만 모험 순서로 바꾼다. 민재 수정 시안이 확정되기 전 화면이다.
 */
export const QA_ADVENTURE_STORY_ID = 'ADVENTURE';
export const QA_ADVENTURE_PHASES: { phase: string; title: string; step: string }[] = [
  { phase: '모험 전', title: '홈 일정과 주차 화면', step: 'advHome' },
  { phase: '모험 1', title: '월요일 그림책 세계', step: 'advRead' },
  { phase: '모험 2', title: '수요일 비밀 우체국', step: 'advTalk' },
  { phase: '모험 3', title: '금요일 상상력 연구소', step: 'advCreate' },
  { phase: '리포트', title: '보호자 리포트와 그림책 모음', step: 'advReport' },
];
const ADVENTURE_PHASE_OF: Record<string, string> = {
  advHome: '모험 전 화면', advWeek: '모험 전 화면',
  advRead: '모험 1 · 월요일 그림책 세계', advTalk: '모험 2 · 수요일 비밀 우체국', advCreate: '모험 3 · 금요일 상상력 연구소',
  advReport: '리포트', advBook: '리포트',
};
export const QA_ADVENTURE_ACTIVITY: QaAppActivity = {
  id: 'adventure', storyId: QA_ADVENTURE_STORY_ID, title: '그림책 모험대', label: '그림책 모험대 (이전 버전)', description: '모험 전 화면, 모험 1 읽기, 모험 2 대화, 모험 3 작품, 보호자 리포트 순서',
  checkpoints: ADVENTURE_CHECKPOINTS.map(item => ({ ...item, group: ADVENTURE_PHASE_OF[item.id] })),
};

export const QA_TRIAL_ACTIVITY: QaAppActivity = {
  id: 'trial', storyId: QA_TRIAL_DEFAULT_STORY_ID, title: '유저 플로우', label: '유저 플로우 (피그마)', description: '피그마 유저 플로우 순서대로: 무료 체험, 체험 종료와 보호자 리포트, 1분 후기, 로그인·회원가입, 가입 후 리포트, 그 밖의 앱 화면, 겨울 사전신청, 그림책 모험대',
  checkpoints: [...TRIAL_FLOW_CHECKPOINTS, ...TRIAL_EXTRA_PAGES, ...WINTER_PREREG_CHECKPOINTS, ...ADVENTURE_CHECKPOINTS],
};

export const QA_APP_ACTIVITIES = { account: QA_ACCOUNT_ACTIVITY, pages: QA_PAGES_ACTIVITY, trial: QA_TRIAL_ACTIVITY, adventure: QA_ADVENTURE_ACTIVITY } as const;
export function qaAppActivity(activity: string | undefined): QaAppActivity | null {
  return activity === 'account' || activity === 'pages' || activity === 'trial' || activity === 'adventure' ? QA_APP_ACTIVITIES[activity] : null;
}

/** 무료 체험은 아무 책에서나 열고, 계정·앱 화면은 정해진 storyId에서만 연다. */
export function qaAppStoryAllowed(activity: QaAppActivity, storyId: string | undefined) {
  return activity.id === 'trial' ? Boolean(storyId && /^[A-Za-z0-9_-]{1,40}$/.test(storyId)) : storyId === activity.storyId;
}

/** 웹사이트 단계 주소. QA 창 주소에 맞춰 랜딩이 링크를 돌려보낼 곳(app)을 붙인다. 운영 QA 창이면 qa, 그 밖에는 개발 QA 창(admin). */
export function qaWebsiteUrl(rest: string, hostname: string) {
  const url = new URL(rest || '/', 'https://qstory.ai.kr');
  url.searchParams.set('app', hostname === 'qa.qstory.ai.kr' ? 'qa' : hostname === 'dev.qstory.ai.kr' ? 'dev' : 'admin');
  return url.href;
}

/** 무료 체험 단계 주소의 :story, :lastScene 자리를 채운다. 마지막 장면을 모르면 처음부터 읽는다. 웹사이트 자리표시는 랜딩 주소로 바꾼다. */
export function qaAppUrl(url: string, storyId: string, lastSceneId?: string | null, hostname = globalThis.location?.hostname ?? '') {
  if (url.startsWith(QA_WEBSITE)) return qaWebsiteUrl(url.slice(QA_WEBSITE.length), hostname);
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
  return `/qa/${encodeURIComponent(storyId)}/${activity}?step=${encodeURIComponent(step)}`;
}

/** Activity context names come from the server. The picker needs at least one after-reading activity. */
export function qaActivityEnabled(activity: QaActivity, enabled: readonly string[]) {
  if (activity === 'after') return ['AUTHOR', 'REPORTER', 'ROBOT'].some(id => enabled.includes(id));
  // Every book has a reader. The server does not list it as an activity.
  if (activity === 'reading') return true;
  // 계정 화면과 앱 화면은 책마다 여는 활동이 아니다.
  if (activity === 'account' || activity === 'pages' || activity === 'trial' || activity === 'adventure') return false;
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
