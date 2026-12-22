/**
 * 개인정보 국외 이전 고지(개인정보 처리방침 제5조, 공개 전 확인사항 A9). 문구를 바꾸면 entities/legal/content/privacy.ts 제5조와
 * 약관 버전(entities/auth CONSENT_VERSION)도 함께 맞춘다. 범위를 넓히는 변경만 버전을 올린다.
 *
 * 리전 근거(2026-10-12 확인): Supabase DB는 ap-northeast-2(서울), 서버는 Railway 유럽 서부(암스테르담),
 * 서버 기록(Grafana Cloud Loki)은 AWS 도쿄(ap-northeast-1), 웹 프록시(Vercel)는 icn1(서울).
 *
 * 2026-11-09 서버를 국내 (주)가비아로 옮겼다. 2026-12-19 Railway 행을 지웠다. 이전 범위가 줄어드는 변경이라 약관 버전은
 * 올리지 않았다.
 *
 * 2026-12-22 처리방침 제5조와 같게 맞췄다. 그림 생성(Higgsfield), AI 응답 예비 경로(Anthropic), 메일 발송(AWS SES)을 더하고
 * OpenRouter·Gemini 행을 본문과 같은 문구로 고쳤다. 범위가 넓어져 CONSENT_VERSION을 2026-12-v4로 올렸다. 새 가입자부터
 * v4로 기록하고, 기존 회원에게 다시 동의를 받지는 않는다(처리방침 시행일 30일 공지로 갈음, ADR 2026-12-22-처리방침-그림-업체-추가).
 *
 * 2026-10-14 Google Analytics 행 추가 - 약관 버전은 올리지 않았다. 이 행은 필수 동의의 범위를 넓히지 않는 알림이다:
 * "화면 이용 기록 수집"을 끄면 GA를 불러오지 않고(entities/analytics google-analytics.ts), 이름·계정·아이 id·발화 같은
 * 식별 정보는 보내지 않는다. `optional`이 있는 행은 필수 동의와 무관하게 끌 수 있는 항목이라 화면에 그 문구를 함께 보여 준다.
 * 법률 검토에서 별도 동의가 필요하다고 보면 재동의 대신 GA 기본값을 "꺼짐"(옵트인)으로 바꾼다.
 */
export type OverseasTransferRecipient = {
  recipient: string;
  country: string;
  items: string;
  purpose: string;
  retention: string;
  /** 필수 동의와 별개로 끌 수 있는 이전 - 끄는 방법을 함께 보여 준다. */
  optional?: string;
};

export const OVERSEAS_TRANSFER_LABEL = '[필수] 개인정보 국외 이전 동의';

export const OVERSEAS_TRANSFER_SUMMARY =
  '질문에 답하고 캐릭터 목소리와 그림을 만드는 AI 업체 등 해외 업체로 서비스 이용 중 정보가 전송돼요.';

export const OVERSEAS_TRANSFER_RECIPIENTS: readonly OverseasTransferRecipient[] = [
  {
    recipient: 'OpenRouter, Inc.',
    country: '미국',
    items: '질문 문장, 이야기 맥락, 활동에서 아이가 말한 내용',
    purpose: 'AI 응답·그림 생성',
    retention: '응답을 만든 뒤 업체 정책에 따라 삭제',
  },
  {
    recipient: 'Anthropic, PBC',
    country: '미국',
    items: '질문 문장, 이야기 맥락',
    purpose: '기본 모델 장애 때 AI 응답 생성(OpenRouter를 거침)',
    retention: '응답을 만든 뒤 업체 정책에 따라 삭제',
  },
  {
    recipient: 'Google LLC (Gemini API, Vertex AI)',
    country: '미국 등 Google 데이터센터',
    items: '낭독 문장(아이 이름이 들어갈 수 있음), 질문 문장',
    purpose: '캐릭터 음성 합성, AI 응답 생성',
    retention: '처리한 뒤 업체 정책에 따라 삭제',
  },
  {
    recipient: 'Higgsfield AI, Inc.',
    country: '미국',
    items: '그림 설명 문장(아이가 말한 이야기·활동 내용이 들어갈 수 있음), 이야기 맥락, 동화 인물 참고 그림',
    purpose: '이야기·활동 그림 생성',
    retention: '만든 그림은 팀 저장소로 옮기고, 업체에 남은 정보는 업체 정책에 따라 삭제',
  },
  {
    recipient: 'Google LLC (Firebase 푸시 알림)',
    country: '미국',
    items: '기기 알림 토큰, 알림 내용',
    purpose: '앱 푸시 알림 보내기',
    retention: '알림을 보낸 뒤 업체 정책에 따라 삭제, 기기 토큰은 로그아웃·탈퇴 때까지',
  },
  {
    recipient: 'Grafana Labs',
    country: '일본',
    items: '서버 기록(요청·오류 기록)',
    purpose: '서버 기록 보관·분석',
    retention: '서버 기록은 보관 설정 기간 동안',
  },
  {
    recipient: 'Amazon Web Services, Inc. (Amazon SES)',
    country: '호주(시드니)',
    items: '받는 사람 이메일, 메일 내용(인증 코드, 아이 이름과 말이 담긴 꼬마 기자단 기사 등)',
    purpose: '메일 발송',
    retention: '발송 후 업체 정책에 따라 삭제',
  },
  {
    recipient: 'Google LLC (Google Analytics)',
    country: '미국',
    items: '방문 통계(기기·브라우저 종류, 본 화면 종류, 유입 경로, 이야기 시작·완주 같은 이용 횟수, 임의의 방문 식별값). 이름·연락처·아이 정보·대화 내용은 보내지 않아요',
    purpose: '방문·이용 통계로 서비스 개선',
    retention: '업체 보관 설정 기간(최대 14개월) 동안',
    optional: '기록 설정·마이페이지에서 "화면 이용 기록 수집"을 끄면 보내지 않아요',
  },
];

export const OVERSEAS_TRANSFER_TIMING = '서비스를 이용할 때마다 암호화된 네트워크(HTTPS)로 전송해요.';

export const OVERSEAS_TRANSFER_DOMESTIC_NOTE =
  '국내에서 처리해 국외 이전이 아닌 업체: Supabase(데이터 보관, 서울 리전), (주)가비아(서버 운영), Vercel(웹 화면 전달, 서울 리전), (주)리턴제로(음성 인식), (주)토스페이먼츠(결제).';

export const OVERSEAS_TRANSFER_REFUSAL =
  '동의하지 않을 수 있어요. 다만 질문 응답·음성 낭독 같은 핵심 기능에 꼭 필요해서, 동의하지 않으면 서비스를 이용할 수 없어요.';

/** 보호자 가입의 필수 항목 - 만 14세 미만 아이 정보는 법정대리인 동의로 처리한다(개인정보 처리방침 제8조 2항). */
export const GUARDIAN_CONSENT_LABEL = '[필수] 만 14세 미만 아이의 법정대리인(보호자)으로서 아이 정보 처리에 동의해요';

/** 기관 등록의 필수 확인 - 기관 단위로 남긴다(BE Organization.guardianConsentAck*). */
export const ORG_GUARDIAN_ACK_LABEL = '[필수] 원아의 보호자 동의를 받아 이용해요';
export const ORG_GUARDIAN_ACK_DESCRIPTION =
  '기관이 원아 보호자에게 Q-Story 이용과 아이 정보 처리를 안내하고 동의를 받아요. 선생님이 반 명단에 아이를 올릴 때도 이 동의를 전제로 해요.';
