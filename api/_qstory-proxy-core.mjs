const ALLOWED_ROUTES = new Map([
  ['GET health', true],
  ['POST v1/narrations', true],
  ['POST v1/narrations/stream', true],
  ['POST v1/beta-events', true],
  // 브라우저 에러 보고(entities/analytics/model/client-errors.ts) - 서버가 로그로만 남긴다.
  ['POST v1/client-errors', true],
  // 화면 사용 기록(누른 곳·스크롤·머뭇거림)과 화면 녹화 조각 - 로그인 없이도 betaSessionId로 받는다.
  ['POST v1/interactions', true],
  ['POST v1/session-recordings/chunks', true],
  // 화면 녹화·사용 기록 동의 - 통계 세션 단위(로그인 없이도)와 계정 단위. 본문은 동의 여부 한 줄뿐이다.
  ['POST v1/recording-consents', true],
  ['GET v1/me/recording-consent', true],
  ['POST v1/me/recording-consent', true],
  ['GET v1/me/usage-tracking', true],
  ['POST v1/me/usage-tracking', true],
  // 팀 내부 화면 녹화 다시 보기(STAFF) - 코드는 쿼리(?code=)로 넘어간다.
  ['GET v1/admin/session-recordings', true],
  // 체험 보호자 문자 연락처(STAFF) - 목록과 보냄 표시.
  ['GET v1/admin/trial-guardian-contacts', true],
  ['POST v1/admin/trial-guardian-contacts/sent', true],
  ['POST v1/voice-research', true],
  ['POST v1/voice-research/withdraw', true],
  // 마이페이지 계정 단위 음성 연구 동의(조회/동의/철회) - 본문은 약관 버전 한 줄뿐이다.
  ['GET v1/me/voice-research-consent', true],
  ['POST v1/me/voice-research-consent', true],
  ['POST v1/me/voice-research-consent/withdraw', true],
  // 개인정보·약관 동의 기록(보호자 계정) - 가입/온보딩에서 한 번에 보낸다.
  ['POST v1/me/consents', true],
  // 가입 직후 첫 유입 경로(utm) 한 번 - 본문은 utm 네 값과 통계 세션 id, 처음 본 시각뿐이다.
  ['POST v1/me/acquisition', true],
  ['POST v1/companion-chat/messages', true],
  ['POST v1/companion-chat/transcriptions/base64', true],
  // 실시간 받아 적기 표(1회용) - 소켓(wss /v1/stt/stream)은 프록시가 들지 못해 브라우저가 백엔드에 직접 붙는다.
  ['POST v1/stt/stream-tickets', true],
  ['POST v1/auth/signup/organization', true],
  ['POST v1/auth/signup/parent', true],
  ['POST v1/auth/signup/tutor', true],
  ['POST v1/auth/signup/qa', true],
  // 가입 이메일 인증(BE 150) - 켜져 있는지, 코드 받기, 코드 확인.
  ['GET v1/auth/email-verification', true],
  ['POST v1/auth/email-verification', true],
  ['POST v1/auth/email-verification/confirm', true],
  // 겨울방학 사전신청(BE winter-prereg) - 열림 상태(공개), 내 신청 조회·신청·취소·안내 메일 설정, 비회원 신청(이메일 인증 토큰).
  ['GET v1/winter-prereg/status', true],
  ['GET v1/winter-prereg/me', true],
  ['DELETE v1/winter-prereg/me', true],
  ['PATCH v1/winter-prereg/me', true],
  ['POST v1/winter-prereg', true],
  ['POST v1/winter-prereg/guest', true],
  // 비회원 신청 내역 찾기(PRE-15). 이메일 인증 토큰을 확인해야 신청 여부를 알려 준다.
  ['POST v1/winter-prereg/guest/lookup', true],
  // 비회원 조회 뒤 그 신청 전용 열쇠(guestKey)로 구매 안내 메일 끄기와 신청 취소.
  ['POST v1/winter-prereg/guest/mail', true],
  ['POST v1/winter-prereg/guest/cancel', true],
  // 메일 하단 수신 거부 링크(/mail/unsubscribe). 로그인 없이 서명된 t로 끈다.
  ['POST v1/mail/unsubscribe', true],
  // 모험대 1기 구매(BE winter-order) - 보호자 견적·내 주문·주문·취소·입금 정보·환불 요청·배송지. 12월 28일부터 /winter에서 쓴다.
  ['GET v1/winter-order/quote', true],
  ['GET v1/winter-order/me', true],
  ['POST v1/winter-order', true],
  ['POST v1/winter-order/me/cancel', true],
  ['POST v1/winter-order/me/deposit-check', true],
  ['POST v1/winter-order/me/refund', true],
  // 프리미엄 실물책 배송지 입력·고치기(환불 요청 전까지).
  ['PUT v1/winter-order/me/shipping', true],
  // 프리미엄 모험책 원고 확인(마이페이지 MY-25). 이대로 만들기·고칠 곳 보내기.
  ['POST v1/winter-order/me/book/confirm', true],
  ['POST v1/winter-order/me/book/fix', true],
  // 모험대 진행 기록(BE winteradventure WinterAdventureController). 아이별 경로는 아래 DYNAMIC_ROUTES.
  ['GET v1/winter-adventure/progress', true],
  ['GET v1/qa/access', true],
  ['GET v1/qa/checks', true],
  ['POST v1/qa/checks', true],
  ['GET v1/qa/issues', true],
  ['POST v1/qa/issues', true],
  ['GET v1/qa/screens', true],
  ['POST v1/qa/screens/visit', true],
  ['POST v1/qa/screens/favorite', true],
  ['POST v1/qa/access/request', true],
  ['POST v1/qa/test-session', true],
  ['GET v1/admin/qa/accounts', true],
  // 관리자 회원 메일(BE 166) - 받는 사람 수, 시험 발송, 한 번에 보내기, 보낸 기록, 가입 안내 메일 틀.
  ['GET v1/admin/mail/audience', true],
  ['POST v1/admin/mail/test', true],
  ['GET v1/admin/mail/campaigns', true],
  ['POST v1/admin/mail/campaigns', true],
  // 메일 한 통마다 누구에게 어떤 제목이 갔는지(BE 207). 찾을 이메일은 주소에 남지 않게 본문(q)으로 보낸다.
  ['POST v1/admin/mail/send-log', true],
  // 회원 메일 저장한 템플릿 - 이름·받는 사람·제목·본문만 오간다. 지우기는 아래 UUID 경로.
  ['GET v1/admin/mail/saved-templates', true],
  ['POST v1/admin/mail/saved-templates', true],
  ['GET v1/admin/mail/templates/welcome', true],
  ['PUT v1/admin/mail/templates/welcome', true],
  // 가입 안내 메일 미리보기(그림이 data URL로 든 HTML, 300KB 안팎)와 시험 메일.
  ['POST v1/admin/mail/templates/welcome/preview', true],
  ['POST v1/admin/mail/templates/welcome/test', true],
  // 자동 메일 3종(가입 인증 코드, 비밀번호 재설정, 기사 도착) 문구. 저장·되돌리기·시험은 아래 DYNAMIC_ROUTES의 키 경로.
  ['GET v1/admin/mail/system-templates', true],
  // 1월 4일 할인 구매 안내만 관리자가 한 번에 보낸다. 받는 사람 수와 보내기는 이 키 하나만 연다.
  ['GET v1/admin/mail/system-templates/system-winter-purchase-guide/audience', true],
  ['POST v1/admin/mail/system-templates/system-winter-purchase-guide/send', true],
  // 메일 이벤트(BE 174) - 목록과 만들기. 고치기와 켜고 끄기는 아래 UUID 경로.
  ['GET v1/admin/mail/events', true],
  ['POST v1/admin/mail/events', true],
  // 메일 본문에 넣을 사진 목록과 올리기(entities/admin-mail). 파일은 아래 DYNAMIC_ROUTES의 photos/{key}.
  ['GET v1/admin/mail/photos', true],
  ['POST v1/admin/mail/photos', true],
  // 관리자 앱 알림(BE 173) - 받는 사람 수, 나에게 시험, 보내기와 기록. 제목·본문은 짧은 글자뿐이다.
  ['GET v1/admin/notices/audience', true],
  ['POST v1/admin/notices/test', true],
  ['GET v1/admin/notices/campaigns', true],
  ['POST v1/admin/notices/campaigns', true],
  // 관리자 이용권 관리(BE 168) - 목록·검색, 변경 기록. 바꾸기는 아래 DYNAMIC_ROUTES.
  ['GET v1/admin/subscriptions', true],
  ['GET v1/admin/subscriptions/logs', true],
  // 관리자 사전신청 목록(BE winterorder WinterPreregAdminController) - 승인 관리자만. 쿼리는 includeCanceled 하나.
  ['GET v1/admin/winter-preregs', true],
  // 관리자 모험대 이용권(BE winterorder WinterOrderAdminController) - 보호자 찾기. 주기·바꾸기는 아래 DYNAMIC_ROUTES.
  ['GET v1/admin/winter-passes', true],
  // 관리자 기록 열람(BE adminrecords) - 종류별 목록. 회차 대화·흐름은 아래 DYNAMIC_ROUTES.
  ['GET v1/admin/records/SIGNUPS', true],
  ['GET v1/admin/records/SURVEYS', true],
  ['GET v1/admin/records/TRIAL_SIGNUPS', true],
  ['GET v1/admin/records/LAUNCH_REQUESTS', true],
  ['GET v1/admin/records/PARTNERSHIPS', true],
  ['GET v1/admin/records/REVIEWS', true],
  ['GET v1/admin/records/RESPONSES', true],
  ['GET v1/admin/records/SESSIONS', true],
  ['POST v1/auth/login', true],
  ['POST v1/auth/refresh', true],
  ['POST v1/auth/oauth/google', true],
  ['POST v1/auth/oauth/kakao', true],
  ['GET v1/auth/me', true],
  ['POST v1/auth/me/profile', true],
  ['POST v1/auth/me/password', true],
  ['POST v1/auth/me/delete', true],
  ['POST v1/auth/password-reset/request', true],
  ['POST v1/auth/password-reset/confirm', true],
  ['POST v1/organizations', true],
  ['POST v1/classes/join', true],
  ['POST v1/classes/join-existing', true],
  // 반 연동 - 보호자가 뒷자리 확인이 막힌 뒤 담임에게 보내는 연결 요청(be 149).
  ['POST v1/classes/link-requests', true],
  ['POST v1/launch-notifications', true],
  // 랜딩(qstory.ai.kr) "협업하기" 문의 - 인증 없음, 아래 LANDING_CORS_PATHS로 랜딩 출처만 CORS를 연다.
  ['POST v1/partnership-inquiries', true],
  ['POST v1/completion-surveys', true],
  // 체험 후기 설문 문항(문항 글과 선택지). 인증 없음.
  ['GET v1/completion-surveys/form', true],
  ['GET v1/stories', true],
  ['POST v1/story-completions', true],
  ['GET v1/story-completions', true],
  ['GET v1/story-completions/recent', true],
  ['GET v1/tutor-students', true],
  ['GET v1/tutor-classes', true],
  ['POST v1/tutor-classes', true],
  // 선생님이 예전에 맡았던 반(지난 반).
  ['GET v1/tutor-classes/past', true],
  ['GET v1/parents/me/tutor-reports', true],
  ['POST v1/feedback', true],
  ['GET v1/parents/me/children', true],
  ['POST v1/parents/me/children', true],
  ['GET v1/me/notification-settings', true],
  // 부모 리포트 비밀번호(features/parent-pin) - 숫자 6자리만 오간다. DELETE 본문은 계정 비밀번호.
  ['GET v1/me/parent-pin', true],
  ['PUT v1/me/parent-pin', true],
  ['DELETE v1/me/parent-pin', true],
  ['POST v1/me/parent-pin/verify', true],
  ['PATCH v1/me/notification-settings', true],
  // 안드로이드 앱의 FCM 토큰 등록·해제(features/push-notifications) - 본문은 토큰 한 줄.
  ['POST v1/me/push-tokens', true],
  ['POST v1/me/push-tokens/remove', true],
  ['GET v1/me/bookmarks', true],
  // 서재 자격증 모음(?childId= 또는 ?tutorStudentId=).
  ['GET v1/credentials', true],
  ['POST v1/me/bookmarks', true],
  ['GET v1/tutor-lessons', true],
  ['POST v1/tutor-lessons', true],
  ['GET v1/tutors/me/organizations', true],
  // 공공데이터 유치원·어린이집 검색(원장 가입 화면은 로그인 전에도 부른다)과 선생님 소속 신청(be 083).
  ['GET v1/public-institutions', true],
  ['POST v1/organization-join-requests', true],
  ['GET v1/tutors/me/organization-join-requests', true],
  ['GET v1/notifications', true],
  ['POST v1/notifications/read-all', true],
  ['POST v1/auth/me/profile-image', true],
  ['GET v1/classes/memberships', true],
  ['POST v1/payments/orders', true],
  ['POST v1/payments/confirm', true],
  ['GET v1/payments/organization-quote', true],
  // 마이페이지 결제 내역·영수증.
  ['GET v1/payments/history', true],
]);

// Routes with a path segment (story/org/class/scene/segment id) that can't be listed as a literal above.
const UUID_SEGMENT = '[0-9a-fA-F-]{36}';
const STORY_ID_SEGMENT = '[A-Za-z0-9_-]{1,64}';
// TutorInvite/ClassInvite raw tokens are Base64.getUrlEncoder().withoutPadding() of 24 random
// bytes (ClassService.randomToken()/TutorStudentService.randomToken()) - URL-safe base64, not a UUID.
const INVITE_TOKEN_SEGMENT = '[A-Za-z0-9_-]{16,64}';
// The short, human-typeable code shown alongside the link (JoinCodeGenerator: 8 chars, no
// ambiguous 0/O/1/I/L) - much shorter than the raw token above, so the "by-code" routes use their
// own segment (same 4-16 char rule as shared/lib/invite-code.ts).
const SHORT_CODE_SEGMENT = '[A-Z0-9]{4,16}';
// 체험 회차 코드(ut_sessions.session_code) - 6자리 16진수 대문자.
const UT_SESSION_CODE_SEGMENT = '[0-9A-F]{6}';
const DYNAMIC_ROUTES = [
  { method: 'GET', pattern: new RegExp(`^v1/qa/issues/${UUID_SEGMENT}$`) },
  { method: 'PATCH', pattern: new RegExp(`^v1/qa/issues/${UUID_SEGMENT}$`) },
  // QA 제보에 붙은 화면 캡처(JPEG). QA 계정만 받는다.
  { method: 'GET', pattern: new RegExp(`^v1/qa/issues/${UUID_SEGMENT}/screenshot$`) },
  { method: 'POST', pattern: new RegExp(`^v1/admin/qa/accounts/${UUID_SEGMENT}/review$`) },
  { method: 'DELETE', pattern: new RegExp(`^v1/admin/mail/saved-templates/${UUID_SEGMENT}$`) },
  { method: 'PUT', pattern: new RegExp(`^v1/admin/mail/events/${UUID_SEGMENT}$`) },
  { method: 'PUT', pattern: new RegExp(`^v1/admin/mail/events/${UUID_SEGMENT}/enabled$`) },
  { method: 'PUT', pattern: /^v1\/admin\/mail\/system-templates\/[a-z0-9-]{1,60}$/ },
  { method: 'DELETE', pattern: /^v1\/admin\/mail\/system-templates\/[a-z0-9-]{1,60}$/ },
  { method: 'POST', pattern: /^v1\/admin\/mail\/system-templates\/[a-z0-9-]{1,60}\/test$/ },
  { method: 'POST', pattern: /^v1\/admin\/mail\/system-templates\/[a-z0-9-]{1,60}\/preview$/ },
  { method: 'GET', pattern: /^v1\/admin\/mail\/photos\/[a-z0-9]{8}$/ },
  { method: 'POST', pattern: new RegExp(`^v1/admin/subscriptions/(?:PERSONAL|ORGANIZATION)/${UUID_SEGMENT}/changes$`) },
  { method: 'POST', pattern: new RegExp(`^v1/admin/winter-passes/${UUID_SEGMENT}/grant$`) },
  { method: 'POST', pattern: new RegExp(`^v1/admin/winter-orders/${UUID_SEGMENT}/actions$`) },
  // 모험대 아이 기록·모험 마치기·주간 리포트(BE winteradventure). 주차가 틀리면 BE가 400을 준다.
  // chat은 동글이·큐돌이 대답, work는 금요일 작품 정리와 그림 주문이다. 둘 다 BE가 보호자·주차 열림·하루 횟수를 확인한다.
  { method: 'GET', pattern: new RegExp(`^v1/winter-adventure/children/${UUID_SEGMENT}$`) },
  { method: 'POST', pattern: new RegExp(`^v1/winter-adventure/children/${UUID_SEGMENT}/steps$`) },
  // 하다 만 모험(이어 하기, BE 204). 요일 칸은 READ · TALK · CREATE이고 서버가 다시 확인한다.
  ...['GET', 'PUT', 'DELETE'].map((method) => ({
    method,
    pattern: new RegExp(`^v1/winter-adventure/children/${UUID_SEGMENT}/drafts/[0-9a-fA-F-]{1,36}/[A-Za-z0-9-]{1,36}$`),
  })),
  { method: 'GET', pattern: new RegExp(`^v1/winter-adventure/children/${UUID_SEGMENT}/weeks/[0-9a-fA-F-]{1,36}/report$`) },
  { method: 'POST', pattern: new RegExp(`^v1/winter-adventure/children/${UUID_SEGMENT}/weeks/[0-9a-fA-F-]{1,36}/(?:chat|work)$`) },
  // 관리자 리포트 정리 글 보기·다시 만들기·고치기. BE가 ADMIN 권한을 본다.
  { method: 'GET', pattern: /^v1\/admin\/winter-adventure\/weeks\/[0-9a-fA-F-]{1,36}\/reports$/ },
  { method: 'POST', pattern: new RegExp(`^v1/admin/winter-adventure/children/${UUID_SEGMENT}/weeks/[0-9a-fA-F-]{1,36}/report/generate$`) },
  { method: 'PUT', pattern: new RegExp(`^v1/admin/winter-adventure/children/${UUID_SEGMENT}/weeks/[0-9a-fA-F-]{1,36}/report$`) },
  { method: 'GET', pattern: new RegExp(`^v1/admin/records/sessions/${UT_SESSION_CODE_SEGMENT}/(?:turns|journey)$`) },
  { method: 'GET', pattern: new RegExp(`^v1/stories/${STORY_ID_SEGMENT}/content$`) },
  { method: 'GET', pattern: new RegExp(`^v1/stories/${STORY_ID_SEGMENT}/activity-context$`) },
  { method: 'POST', pattern: new RegExp(`^v1/stories/${STORY_ID_SEGMENT}/activity-results$`) },
  { method: 'POST', pattern: new RegExp(`^v1/stories/${STORY_ID_SEGMENT}/activity-questions$`) },
  { method: 'POST', pattern: new RegExp(`^v1/stories/${STORY_ID_SEGMENT}/activity-hints$`) },
  // 로봇 만들기 도와줘 큐돌이(백엔드 db/schema/119와 같이 들어온 RobotHelpController).
  { method: 'POST', pattern: new RegExp(`^v1/stories/${STORY_ID_SEGMENT}/robot-hints$`) },
  // 동화 작가 도와줘 답 후보 카드와 꼬마 기자단 취재 방향 세 개(백엔드 AuthorHelpController · ActivityWorkController).
  { method: 'POST', pattern: new RegExp(`^v1/stories/${STORY_ID_SEGMENT}/author-hints$`) },
  { method: 'POST', pattern: new RegExp(`^v1/stories/${STORY_ID_SEGMENT}/reporter-angles$`) },
  { method: 'POST', pattern: new RegExp(`^v1/stories/${STORY_ID_SEGMENT}/reporter-topics$`) },
  { method: 'POST', pattern: new RegExp(`^v1/stories/${STORY_ID_SEGMENT}/activity-summaries$`) },
  { method: 'POST', pattern: new RegExp(`^v1/stories/${STORY_ID_SEGMENT}/author-plan$`) },
  { method: 'POST', pattern: new RegExp(`^v1/stories/${STORY_ID_SEGMENT}/author-recap$`) },
  // 활동 세션(백엔드 db/schema/109). 마치기는 꼬마 기자단 기사 PDF를 보호자 메일로 보낸다. 목록 · 상세는 활동별 대화 열람용.
  { method: 'POST', pattern: new RegExp(`^v1/activity-sessions/${UUID_SEGMENT}/finish$`) },
  { method: 'GET', pattern: /^v1\/activity-sessions$/ },
  { method: 'POST', pattern: new RegExp(`^v1/trial-sessions/${UUID_SEGMENT}(?:/checkpoint|/claim)?$`) },
  // 체험 보호자 코드(백엔드 db/schema/140). 정하기 · 필요한지 묻기 · 맞춰 보기.
  { method: 'POST', pattern: new RegExp(`^v1/trial-sessions/${UUID_SEGMENT}/guardian-code(?:/status|/verify)?$`) },
  { method: 'GET', pattern: new RegExp(`^v1/trial-sessions/for-completion/${UUID_SEGMENT}$`) },
  { method: 'GET', pattern: new RegExp(`^v1/activity-sessions/${UUID_SEGMENT}$`) },
  { method: 'GET', pattern: /^v1\/tutor\/story-activities$/ },
  { method: 'POST', pattern: /^v1\/tutor\/story-activities$/ },
  // 종합 리포트가 이야기별 전략 표(strategyByFamily)를 읽는 가벼운 경로(entities/story/api/story-api.ts).
  { method: 'GET', pattern: new RegExp(`^v1/stories/${STORY_ID_SEGMENT}/report-copy$`) },
  { method: 'GET', pattern: new RegExp(`^v1/stories/${STORY_ID_SEGMENT}$`) },
  // 책 상세의 장 목록(entities/story/api/story-api.ts fetchStoryChapters).
  { method: 'GET', pattern: new RegExp(`^v1/stories/${STORY_ID_SEGMENT}/chapters$`) },
  // NEW_CHOICES 실시간 생성 job 폴링(entities/live-branch/api/live-branch-api.ts) - jobId는 UUID.
  { method: 'GET', pattern: new RegExp(`^v1/live-branch/${UUID_SEGMENT}$`) },
  // 그레텔이 제안한 새 계획을 아이가 수락하면 실시간 분기 생성을 큐에 넣는다(같은 파일 enqueueLiveBranch).
  { method: 'POST', pattern: /^v1\/live-branch$/ },
  // 시도 장면 막힌 그림 실시간 생성 상태(entities/realtime-image/api/realtime-image-api.ts) - id는 UUID.
  { method: 'GET', pattern: new RegExp(`^v1/realtime-images/${UUID_SEGMENT}$`) },
  { method: 'GET', pattern: new RegExp(`^v1/story-completions/${UUID_SEGMENT}$`) },
  { method: 'POST', pattern: new RegExp(`^v1/story-completions/${UUID_SEGMENT}/parent-link$`) },
  { method: 'GET', pattern: /^v1\/printed-reports\/[A-Za-z0-9_-]{43}$/ },
  { method: 'POST', pattern: /^v1\/printed-reports\/[A-Za-z0-9_-]{43}\/claim$/ },
  // Q-39: 교사 메모 저장, 분석 다시 시도, 회차 대화 줄 저장(sessionId = conversationId, UUID).
  { method: 'PUT', pattern: new RegExp(`^v1/story-completions/${UUID_SEGMENT}/teacher-note$`) },
  { method: 'POST', pattern: new RegExp(`^v1/story-completions/${UUID_SEGMENT}/analysis/retry$`) },
  { method: 'POST', pattern: new RegExp(`^v1/play-sessions/${UUID_SEGMENT}/turns$`) },
  // 로그인하지 않은 체험 리포트의 아이 생각 분석. 넣기(POST)와 결과 보기(GET, betaSessionId 쿼리)만 연다(QA 12-22).
  { method: 'POST', pattern: new RegExp(`^v1/play-sessions/${UUID_SEGMENT}/demo-analysis$`) },
  { method: 'GET', pattern: new RegExp(`^v1/play-sessions/${UUID_SEGMENT}/demo-analysis$`) },
  { method: 'GET', pattern: new RegExp(`^v1/organizations/${UUID_SEGMENT}/entitlement$`) },
  { method: 'POST', pattern: new RegExp(`^v1/organizations/${UUID_SEGMENT}/guardian-consent-ack$`) },
  { method: 'GET', pattern: new RegExp(`^v1/organizations/${UUID_SEGMENT}/usage$`) },
  { method: 'GET', pattern: new RegExp(`^v1/organizations/${UUID_SEGMENT}/reports$`) },
  { method: 'POST', pattern: new RegExp(`^v1/organizations/${UUID_SEGMENT}/classes$`) },
  { method: 'GET', pattern: new RegExp(`^v1/organizations/${UUID_SEGMENT}/classes$`) },
  { method: 'GET', pattern: new RegExp(`^v1/classes/${UUID_SEGMENT}$`) },
  { method: 'GET', pattern: new RegExp(`^v1/classes/by-code/${SHORT_CODE_SEGMENT}$`) },
  { method: 'GET', pattern: new RegExp(`^v1/classes/by-code/${SHORT_CODE_SEGMENT}/roster$`) },
  { method: 'GET', pattern: new RegExp(`^v1/classes/${UUID_SEGMENT}/students$`) },
  // 반 연동 - 담임·원장이 보는 보호자 연결 요청과 수락·거절(be 149).
  { method: 'GET', pattern: new RegExp(`^v1/classes/${UUID_SEGMENT}/link-requests$`) },
  { method: 'POST', pattern: new RegExp(`^v1/classes/${UUID_SEGMENT}/link-requests/${UUID_SEGMENT}/(accept|reject)$`) },
  // 체험 모드 - 미리 가입하지 않은 아이를 그 자리에서 반 명단에 올린다(be#131).
  { method: 'POST', pattern: new RegExp(`^v1/classes/${UUID_SEGMENT}/students$`) },
  // 원장 반 상세의 최근 리포트·학생별 리포트·담임 변경 이력.
  { method: 'GET', pattern: new RegExp(`^v1/classes/${UUID_SEGMENT}/reports$`) },
  { method: 'GET', pattern: new RegExp(`^v1/classes/${UUID_SEGMENT}/reports/print$`) },
  { method: 'GET', pattern: new RegExp(`^v1/classes/${UUID_SEGMENT}/students/${UUID_SEGMENT}/reports$`) },
  { method: 'GET', pattern: new RegExp(`^v1/classes/${UUID_SEGMENT}/homeroom-history$`) },
  { method: 'PUT', pattern: new RegExp(`^v1/classes/${UUID_SEGMENT}/homeroom$`) },
  // 반 수명주기(관리자) - 이름 바꾸기, 지난 반 보관·다시 열기, 학생 옮기기, 학기 마무리, 학생의 반 이력.
  { method: 'PATCH', pattern: new RegExp(`^v1/classes/${UUID_SEGMENT}$`) },
  { method: 'POST', pattern: new RegExp(`^v1/classes/${UUID_SEGMENT}/archive$`) },
  { method: 'POST', pattern: new RegExp(`^v1/classes/${UUID_SEGMENT}/unarchive$`) },
  { method: 'POST', pattern: new RegExp(`^v1/classes/${UUID_SEGMENT}/students/move$`) },
  { method: 'POST', pattern: new RegExp(`^v1/classes/${UUID_SEGMENT}/term-transition$`) },
  // 담임·원장이 반 학생의 잘못된 보호자 연결을 끊는다(be#43).
  { method: 'DELETE', pattern: new RegExp(`^v1/classes/${UUID_SEGMENT}/students/${UUID_SEGMENT}/parent-link$`) },
  { method: 'POST', pattern: new RegExp(`^v1/classes/${UUID_SEGMENT}/students/${UUID_SEGMENT}/parent-claim-code$`) },
  { method: 'GET', pattern: new RegExp(`^v1/tutor-students/${UUID_SEGMENT}/class-history$`) },
  // 담임 초대 - 관리자가 만들기·지금 코드 보기, 선생님이 코드로 미리 보기(로그인 없이)·수락.
  { method: 'POST', pattern: new RegExp(`^v1/classes/${UUID_SEGMENT}/homeroom-invites$`) },
  { method: 'GET', pattern: new RegExp(`^v1/classes/${UUID_SEGMENT}/homeroom-invites/current$`) },
  { method: 'GET', pattern: new RegExp(`^v1/class-homeroom-invites/by-code/${SHORT_CODE_SEGMENT}$`) },
  { method: 'POST', pattern: new RegExp(`^v1/class-homeroom-invites/by-code/${SHORT_CODE_SEGMENT}/accept$`) },
  { method: 'DELETE', pattern: new RegExp(`^v1/classes/memberships/${UUID_SEGMENT}$`) },
  { method: 'GET', pattern: new RegExp(`^v1/tutor-students/${UUID_SEGMENT}$`) },
  { method: 'PATCH', pattern: new RegExp(`^v1/tutor-students/${UUID_SEGMENT}$`) },
  { method: 'DELETE', pattern: new RegExp(`^v1/tutor-students/${UUID_SEGMENT}$`) },
  { method: 'GET', pattern: new RegExp(`^v1/tutor-students/${UUID_SEGMENT}/photo$`) },
  { method: 'PUT', pattern: new RegExp(`^v1/tutor-students/${UUID_SEGMENT}/photo$`) },
  { method: 'DELETE', pattern: new RegExp(`^v1/tutor-students/${UUID_SEGMENT}/photo$`) },
  { method: 'GET', pattern: new RegExp(`^v1/tutor-students/${UUID_SEGMENT}/completions$`) },
  // ---- tutor lessons(수업 세션)
  { method: 'GET', pattern: new RegExp(`^v1/tutor-lessons/${UUID_SEGMENT}$`) },
  { method: 'PATCH', pattern: new RegExp(`^v1/tutor-lessons/${UUID_SEGMENT}$`) },
  { method: 'DELETE', pattern: new RegExp(`^v1/tutor-lessons/${UUID_SEGMENT}$`) },
  { method: 'POST', pattern: new RegExp(`^v1/tutor-lessons/${UUID_SEGMENT}/start$`) },
  { method: 'POST', pattern: new RegExp(`^v1/tutor-lessons/${UUID_SEGMENT}/complete$`) },
  { method: 'GET', pattern: new RegExp(`^v1/tutor-lessons/${UUID_SEGMENT}/completions$`) },
  // ---- organization ↔ tutor 소속 관리
  // 원장: 우리 기관과 공공 기관 목록 연결, 선생님 소속 신청 수락·거절(be 083).
  { method: 'GET', pattern: new RegExp(`^v1/organizations/${UUID_SEGMENT}/profile$`) },
  { method: 'PUT', pattern: new RegExp(`^v1/organizations/${UUID_SEGMENT}/public-institution$`) },
  { method: 'GET', pattern: new RegExp(`^v1/organizations/${UUID_SEGMENT}/join-requests$`) },
  { method: 'POST', pattern: new RegExp(`^v1/organizations/${UUID_SEGMENT}/join-requests/${UUID_SEGMENT}/(accept|reject)$`) },
  { method: 'POST', pattern: new RegExp(`^v1/organization-join-requests/${UUID_SEGMENT}/cancel$`) },
  { method: 'GET', pattern: new RegExp(`^v1/organizations/${UUID_SEGMENT}/tutors$`) },
  { method: 'GET', pattern: new RegExp(`^v1/organizations/${UUID_SEGMENT}/tutor-invites$`) },
  { method: 'POST', pattern: new RegExp(`^v1/organizations/${UUID_SEGMENT}/tutor-invites$`) },
  { method: 'DELETE', pattern: new RegExp(`^v1/organizations/${UUID_SEGMENT}/tutors/${UUID_SEGMENT}$`) },
  { method: 'GET', pattern: new RegExp(`^v1/organizations/${UUID_SEGMENT}/tutors/${UUID_SEGMENT}/students$`) },
  { method: 'GET', pattern: new RegExp(`^v1/organizations/${UUID_SEGMENT}/tutors/${UUID_SEGMENT}/lessons$`) },
  { method: 'GET', pattern: new RegExp(`^v1/organization-tutor-invites/${INVITE_TOKEN_SEGMENT}$`) },
  { method: 'POST', pattern: new RegExp(`^v1/organization-tutor-invites/${INVITE_TOKEN_SEGMENT}/accept$`) },
  { method: 'GET', pattern: new RegExp(`^v1/organization-tutor-invites/by-code/${SHORT_CODE_SEGMENT}$`) },
  { method: 'POST', pattern: new RegExp(`^v1/organization-tutor-invites/by-code/${SHORT_CODE_SEGMENT}/accept$`) },
  // ---- 아이 프로필(부모)
  { method: 'PATCH', pattern: new RegExp(`^v1/parents/me/children/${UUID_SEGMENT}$`) },
  { method: 'DELETE', pattern: new RegExp(`^v1/parents/me/children/${UUID_SEGMENT}$`) },
  // 아이 프로필 사진(be 114).
  { method: 'GET', pattern: new RegExp(`^v1/parents/me/children/${UUID_SEGMENT}/photo$`) },
  { method: 'PUT', pattern: new RegExp(`^v1/parents/me/children/${UUID_SEGMENT}/photo$`) },
  { method: 'DELETE', pattern: new RegExp(`^v1/parents/me/children/${UUID_SEGMENT}/photo$`) },
  // 아이별 읽기 진행(entities/reading-progress)과 독서 활동 기록(entities/story-activity).
  { method: 'GET', pattern: new RegExp(`^v1/parents/me/children/${UUID_SEGMENT}/reading-progress$`) },
  { method: 'PUT', pattern: new RegExp(`^v1/parents/me/children/${UUID_SEGMENT}/reading-progress/${STORY_ID_SEGMENT}$`) },
  { method: 'POST', pattern: new RegExp(`^v1/parents/me/children/${UUID_SEGMENT}/story-activities$`) },
  { method: 'GET', pattern: new RegExp(`^v1/parents/me/children/${UUID_SEGMENT}/story-activities$`) },
  // ---- 북마크
  { method: 'DELETE', pattern: new RegExp(`^v1/me/bookmarks/${STORY_ID_SEGMENT}$`) },
  // ---- 인앱 알림
  { method: 'POST', pattern: new RegExp(`^v1/notifications/${UUID_SEGMENT}/read$`) },
  { method: 'DELETE', pattern: new RegExp(`^v1/notifications/${UUID_SEGMENT}$`) },
  // Staff CMS (story-admin-api.ts) - storyId/sceneId are content ids, segmentId is a UUID.
  { method: 'GET', pattern: new RegExp(`^v1/admin/session-recordings/${UUID_SEGMENT}/chunks$`) },
  { method: 'GET', pattern: new RegExp(`^v1/admin/stories/${STORY_ID_SEGMENT}/scenes$`) },
  { method: 'PATCH', pattern: new RegExp(`^v1/admin/stories/${STORY_ID_SEGMENT}/scenes/${STORY_ID_SEGMENT}$`) },
  { method: 'GET', pattern: new RegExp(`^v1/admin/stories/${STORY_ID_SEGMENT}/scenes/${STORY_ID_SEGMENT}/segments$`) },
  { method: 'PATCH', pattern: new RegExp(`^v1/admin/stories/${STORY_ID_SEGMENT}/segments/${UUID_SEGMENT}$`) },
  { method: 'GET', pattern: new RegExp(`^v1/admin/stories/${STORY_ID_SEGMENT}/revisions$`) },
  { method: 'POST', pattern: new RegExp(`^v1/admin/stories/${STORY_ID_SEGMENT}/revisions/revert$`) },
  { method: 'GET', pattern: new RegExp(`^v1/admin/stories/${STORY_ID_SEGMENT}/narration/stale$`) },
  // STAFF 공개 설정(공개일과 이용권 잠금)
  { method: 'GET', pattern: new RegExp(`^v1/admin/stories/${STORY_ID_SEGMENT}/access$`) },
  { method: 'PATCH', pattern: new RegExp(`^v1/admin/stories/${STORY_ID_SEGMENT}/access$`) },
  {
    method: 'POST',
    pattern: new RegExp(`^v1/admin/stories/${STORY_ID_SEGMENT}/segments/${UUID_SEGMENT}/narration/rerender$`),
  },
];

export function isAllowedRoute(method, upstreamPath) {
  if (ALLOWED_ROUTES.has(`${method} ${upstreamPath}`)) return true;
  return DYNAMIC_ROUTES.some((route) => route.method === method && route.pattern.test(upstreamPath));
}

// 리소스 컨텍스트(storyId/sceneId/anchorId/questionRound)는 모든 라우트가 JSON body로 받으므로
// 전달할 커스텀 헤더가 없다.
const FORWARDED_HEADERS = ['content-type', 'authorization', 'x-qstory-trial-token'];
const MAX_RAW_AUDIO_BYTES = Math.floor(2.5 * 1024 * 1024);
// Base64 JSON audio upload inflates the raw bytes by ~4/3.
const MAX_TRANSCRIPTION_BODY_BYTES = Math.ceil(MAX_RAW_AUDIO_BYTES / 3) * 4 + 4_096;
// Matches voice-research/index.ts's MAX_REQUEST_BYTES (raw multipart, not base64-inflated).
const MAX_VOICE_RESEARCH_BODY_BYTES = 4 * 1024 * 1024;
// Matches BetaEventController's own payload cap.
const MAX_BETA_EVENT_BODY_BYTES = 8_192;
// 화면 사용 기록은 한 번에 최대 200건 - InteractionController의 본문 상한(512KB)과 같게.
const MAX_INTERACTIONS_BODY_BYTES = 512 * 1024;
// 녹화 조각(data 1,000,000자까지, 프런트는 900,000자로 자른다) - SessionRecordingController의 본문 상한(2MB)과 같게.
const MAX_RECORDING_CHUNK_BODY_BYTES = 2 * 1024 * 1024;
// Auth/org/class bodies are small JSON structs (email/password/names), never audio-sized.
const MAX_AUTH_BODY_BYTES = 8_192;
// Two optional free-text fields (topPriority/oneLineReview, 500 chars each server-side) plus
// checkbox arrays and a contact field can add up past MAX_AUTH_BODY_BYTES in the worst case.
const MAX_COMPLETION_SURVEY_BODY_BYTES = 16_384;
// Matches application.yml's spring.servlet.multipart.max-file-size/max-request-size (4MB); the
// generic AUTH_PATH_PREFIXES cap below (8KB) would 413 every real photo.
const MAX_PROFILE_IMAGE_BODY_BYTES = 4 * 1024 * 1024;
// 관리자 회원 메일은 이미지(2MB까지)와 본문(1만 자)을 multipart로 보낸다. 서버 multipart 상한(4MB)과 같게.
const MAX_ADMIN_MAIL_BODY_BYTES = 4 * 1024 * 1024;
// 아이 프로필 사진은 data URL JSON이다. ChildPhotoService 상한(400KB)을 base64로 늘린 크기에 여유를 둔다.
const MAX_CHILD_PHOTO_BODY_BYTES = Math.ceil((400 * 1024) / 3) * 4 + 4_096;
const CHILD_PHOTO_PATH = /^v1\/(?:parents\/me\/children|tutor-students)\/[^/]+\/photo$/;
const AUTH_PATH_PREFIXES = ['v1/auth/', 'v1/organizations', 'v1/organization-join-requests', 'v1/classes', 'v1/tutor-students', 'v1/tutor-classes', 'v1/parents/', 'v1/payments/', 'v1/printed-reports/'];

function maxBodyBytesFor(upstreamPath) {
  if (upstreamPath === 'v1/voice-research') return MAX_VOICE_RESEARCH_BODY_BYTES;
  if (upstreamPath === 'v1/beta-events') return MAX_BETA_EVENT_BODY_BYTES;
  if (/^v1\/trial-sessions\/[^/]+\/checkpoint$/.test(upstreamPath)) return 132 * 1024;
  if (upstreamPath === 'v1/interactions') return MAX_INTERACTIONS_BODY_BYTES;
  if (upstreamPath === 'v1/session-recordings/chunks') return MAX_RECORDING_CHUNK_BODY_BYTES;
  if (upstreamPath.startsWith('v1/me/voice-research-consent')) return MAX_AUTH_BODY_BYTES;
  if (upstreamPath === 'v1/recording-consents' || upstreamPath === 'v1/me/recording-consent') return MAX_AUTH_BODY_BYTES;
  if (upstreamPath === 'v1/me/usage-tracking') return MAX_AUTH_BODY_BYTES;
  if (upstreamPath.startsWith('v1/me/push-tokens')) return MAX_AUTH_BODY_BYTES;
  if (upstreamPath === 'v1/launch-notifications') return MAX_AUTH_BODY_BYTES;
  if (upstreamPath === 'v1/partnership-inquiries') return MAX_AUTH_BODY_BYTES;
  if (upstreamPath === 'v1/stt/stream-tickets') return MAX_AUTH_BODY_BYTES;
  if (upstreamPath === 'v1/completion-surveys') return MAX_COMPLETION_SURVEY_BODY_BYTES;
  if (upstreamPath === 'v1/auth/me/profile-image') return MAX_PROFILE_IMAGE_BODY_BYTES;
  if (upstreamPath.startsWith('v1/admin/mail/')) return MAX_ADMIN_MAIL_BODY_BYTES;
  if (CHILD_PHOTO_PATH.test(upstreamPath)) return MAX_CHILD_PHOTO_BODY_BYTES;
  if (AUTH_PATH_PREFIXES.some((prefix) => upstreamPath.startsWith(prefix))) return MAX_AUTH_BODY_BYTES;
  return MAX_TRANSCRIPTION_BODY_BYTES;
}

function failureResponse(status, code, safeDetail) {
  return Response.json(
    {
      ok: false,
      failure: {
        code,
        stage: 'upload',
        retryable: status >= 500,
        safeDetail,
      },
    },
    {
      status,
      headers: {
        'cache-control': 'no-store',
        'x-qstory-proxy': 'vercel',
      },
    },
  );
}

// Hostnames that can only ever resolve to something on the same physical machine as this proxy -
// loopback, plus the docker-compose service name the backend container is reachable at
// (docker-compose.yml at the repo root names it "backend"; container-to-container traffic on that
// bridge network never leaves the host, same trust boundary as literal loopback).
const LOOPBACK_HOSTNAMES = new Set(['localhost', '127.0.0.1', '::1', 'backend']);

function normalizedUpstreamUrl(value) {
  const normalized = value?.trim().replace(/\/+$/, '');
  if (!normalized) {
    return null;
  }
  try {
    const url = new URL(normalized);
    if (url.protocol === 'https:') {
      return url;
    }
    // http is only ever safe to forward child voice data to on the local machine itself (e.g. a
    // Docker container or `./gradlew bootRun` backend during local dev) - never over a real network.
    return url.protocol === 'http:' && LOOPBACK_HOSTNAMES.has(url.hostname) ? url : null;
  } catch {
    return null;
  }
}

// ---- 클라이언트 주소 전달(보안 점검 M1/M2) --------------------------------------------------------------
// 백엔드가 보는 연결 주소는 Vercel 쪽 주소 몇 개뿐이라 주소별 요청 상한이 모든 웹 이용자를 한 묶음으로 센다. 그래서 원래
// 주소를 x-qstory-client-ip로 넘기고, 백엔드와 나눠 가진 비밀(QSTORY_PROXY_SHARED_SECRET)로 서명한다 - 백엔드는 서명이
// 맞고 시각이 ±60초 안일 때만 그 주소를 믿는다(be ratelimit/ClientIpResolver.java). 비밀이 없으면 헤더를 붙이지 않는다.
//   x-qstory-proxy-ts:  유닉스 초
//   x-qstory-proxy-sig: hex(HMAC-SHA256(secret, ip + "\n" + ts))
const IP_LIKE = /^[0-9A-Fa-f:.]{2,45}$/;

/**
 * Vercel이 매 요청마다 덮어쓰는 x-real-ip / x-forwarded-for(첫 값)에서 클라이언트 주소를 읽는다. 브라우저가 보낸 같은 이름의
 * 헤더는 Vercel이 지운다. (Docker 진입점 container-server.mjs는 앞단 프록시가 이 헤더를 덮어쓴다고 가정한다.)
 */
export function clientIpOf(request) {
  const realIp = request.headers.get('x-real-ip')?.trim();
  if (realIp && IP_LIKE.test(realIp)) return realIp;
  const forwarded = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  if (forwarded && IP_LIKE.test(forwarded)) return forwarded;
  return null;
}

export async function signClientIp(secret, ip, timestampSeconds) {
  const encoder = new TextEncoder();
  const key = await globalThis.crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const signature = await globalThis.crypto.subtle.sign('HMAC', key, encoder.encode(`${ip}\n${timestampSeconds}`));
  return Array.from(new Uint8Array(signature), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

// ---- 랜딩(qstory.ai.kr) 통계 CORS -----------------------------------------------------------------------
// 랜딩은 다른 출처라 자체 통계(landing_view·landing_cta_click)를 이 프록시로 보내려면 CORS가 필요하다. 백엔드의 운영
// 허용 출처에는 랜딩이 없으므로(직접 부르면 403) 이 프록시가 beta-events와 협업 문의(partnership-inquiries) 두 경로에만
// 랜딩 출처를 허용한다.
// 프록시는 Origin을 백엔드로 넘기지 않으니(FORWARDED_HEADERS) 백엔드 CORS와 부딪히지 않는다.
export const LANDING_CORS_ORIGINS = new Set(['https://qstory.ai.kr', 'https://www.qstory.ai.kr']);
const LANDING_CORS_PATHS = new Set(['v1/beta-events', 'v1/partnership-inquiries']);

export function landingCorsHeaders(request, upstreamPath) {
  const origin = request.headers.get('origin');
  if (!origin || !LANDING_CORS_ORIGINS.has(origin) || !LANDING_CORS_PATHS.has(upstreamPath)) return null;
  return {
    'access-control-allow-origin': origin,
    'access-control-allow-methods': 'POST, OPTIONS',
    'access-control-allow-headers': 'content-type',
    'access-control-max-age': '86400',
    vary: 'Origin',
  };
}

export function createQStoryProxy({
  upstreamUrl = process.env.QSTORY_API_UPSTREAM_URL,
  proxySecret = process.env.QSTORY_PROXY_SHARED_SECRET,
  fetchImpl = fetch,
  logger = console,
  now = () => Date.now(),
} = {}) {
  const upstream = normalizedUpstreamUrl(upstreamUrl);
  const secret = proxySecret?.trim() || null;

  return async function proxyQStoryRequest(request) {
    if (!upstream) {
      return failureResponse(
        503,
        'QSTORY_PROXY_NOT_CONFIGURED',
        '음성 처리 연결을 준비하지 못했어요.',
      );
    }

    const requestUrl = new URL(request.url);
    const startedAt = Date.now();
    const upstreamPath = (requestUrl.searchParams.get('path') ?? '')
      .replace(/^\/+/, '')
      .replace(/\/+$/, '');
    const corsHeaders = landingCorsHeaders(request, upstreamPath);
    if (request.method.toUpperCase() === 'OPTIONS') {
      return new Response(null, {
        status: corsHeaders ? 204 : 404,
        headers: { 'cache-control': 'no-store', 'x-qstory-proxy': 'vercel', ...(corsHeaders ?? {}) },
      });
    }
    if (
      upstreamPath.includes('..') ||
      !isAllowedRoute(request.method.toUpperCase(), upstreamPath)
    ) {
      return failureResponse(
        404,
        'QSTORY_PROXY_ROUTE_NOT_ALLOWED',
        '요청한 API 경로가 프록시 허용 목록에 없어요. (fe/api/_qstory-proxy-core.mjs)',
      );
    }

    const headers = new Headers();
    for (const name of FORWARDED_HEADERS) {
      const value = request.headers.get(name);
      if (value) {
        headers.set(name, value);
      }
    }
    if (secret) {
      const clientIp = clientIpOf(request);
      if (clientIp) {
        const timestamp = Math.floor(now() / 1000);
        headers.set('x-qstory-client-ip', clientIp);
        headers.set('x-qstory-proxy-ts', String(timestamp));
        headers.set('x-qstory-proxy-sig', await signClientIp(secret, clientIp, timestamp));
      }
    }
    const isStreamingAudio = upstreamPath === 'v1/narrations/stream';
    // 상한(429)·프리페치 꺼짐(409) 같은 오류는 JSON으로 온다. audio/pcm만 받겠다고 하면 서버가 오류 본문을 못 써서 500이 된다.
    headers.set('accept', isStreamingAudio ? 'audio/pcm, application/json' : 'application/json');

    const maxBodyBytes = maxBodyBytesFor(upstreamPath);
    const bodyTooLargeDetail =
      upstreamPath === 'v1/voice-research'
        ? '녹음이 30초 한도를 넘었어요. 짧게 다시 말해 주세요.'
        : '요청 데이터가 용량 제한을 넘었어요.';

    let body;
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      const declaredLength = Number.parseInt(
        request.headers.get('content-length') ?? '',
        10,
      );
      if (Number.isFinite(declaredLength) && declaredLength > maxBodyBytes) {
        return failureResponse(413, 'QSTORY_PROXY_BODY_TOO_LARGE', bodyTooLargeDetail);
      }
      body = await request.arrayBuffer();
      if (body.byteLength > maxBodyBytes) {
        return failureResponse(413, 'QSTORY_PROXY_BODY_TOO_LARGE', bodyTooLargeDetail);
      }
    }

    // "path" carries the routed segment; every other query param (status filters, etc. - see
    // entities/lesson/api/lesson-api.ts's listLessons) is the caller's actual query string and
    // must reach the backend, or filters silently no-op instead of erroring.
    const upstreamRequestUrl = new URL(`/${upstreamPath}`, upstream);
    for (const [key, value] of requestUrl.searchParams) {
      if (key === 'path') continue;
      upstreamRequestUrl.searchParams.append(key, value);
    }

    try {
      const response = await fetchImpl(
        upstreamRequestUrl,
        {
          method: request.method,
          headers,
          body,
          signal: request.signal,
        },
      );
      const contentType =
        response.headers.get('content-type') ??
        'application/json; charset=utf-8';
      // 그레텔 답 스트리밍(companion-chat/messages, stream:true)은 답 문장을 먼저 한 줄로 보낸다(NDJSON) -
      // 아래 clone().json()처럼 본문을 다 받을 때까지 기다리면 그 이점이 사라지므로 오디오 스트림처럼 그대로 흘려보낸다.
      const isStreamingBody =
        isStreamingAudio || contentType.includes('application/x-ndjson');
      const responseHeaders = new Headers({
        'cache-control': isStreamingBody
          ? 'no-store, no-transform'
          : 'no-store',
        'content-type': contentType,
        'x-qstory-proxy': 'vercel',
      });
      const requestId = response.headers.get('x-qstory-request-id');
      if (requestId) {
        responseHeaders.set('x-qstory-request-id', requestId);
      }
      // 요청 상한(429)에 걸렸을 때 언제 다시 해 볼지.
      const retryAfter = response.headers.get('retry-after');
      if (retryAfter) {
        responseHeaders.set('retry-after', retryAfter);
      }
      for (const [name, value] of Object.entries(corsHeaders ?? {})) {
        responseHeaders.set(name, value);
      }
      if (isStreamingAudio) {
        for (const name of [
          'x-qstory-audio-sample-rate',
          'x-qstory-audio-channels',
          'x-qstory-audio-bit-depth',
          'x-qstory-generation-id',
        ]) {
          const value = response.headers.get(name);
          if (value) responseHeaders.set(name, value);
        }
      }
      let resultOk = null;
      let failureCode = null;
      if (!isStreamingBody) {
        try {
          const result = await response.clone().json();
          resultOk = typeof result?.ok === 'boolean' ? result.ok : null;
          // Speech routes use {failure:{code}}; beta-events/voice-research use {error} (edge-function shape).
          failureCode = result?.failure?.code ?? result?.error ?? null;
        } catch {
          // 비 JSON 응답도 그대로 전달하되 상태와 지연 시간은 기록한다.
        }
      }
      logger.info?.('[qstory-proxy]', {
        path: upstreamPath,
        status: response.status,
        ok: resultOk,
        failureCode,
        requestId,
        elapsedMs: Date.now() - startedAt,
      });
      return new Response(response.body, {
        status: response.status,
        statusText: response.statusText,
        headers: responseHeaders,
      });
    } catch (error) {
      if (request.signal.aborted) {
        return new Response(null, {
          status: 499,
          headers: {
            'cache-control': 'no-store',
            'x-qstory-proxy': 'vercel',
          },
        });
      }
      return failureResponse(
        502,
        'QSTORY_PROXY_UNREACHABLE',
        '음성 처리 서버에 연결하지 못했어요.',
      );
    }
  };
}
