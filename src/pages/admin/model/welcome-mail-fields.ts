import type { WelcomeContent } from '@/entities/admin-mail';

/**
 * 가입 안내 메일 편집 칸. 메일에 나오는 순서대로 섹션을 나눴다.
 * 길이·필수 규칙은 서버 WelcomeContent.validate()와 같다. 서버가 최종으로 다시 검사한다.
 */
export type WelcomeTextKey = Exclude<keyof WelcomeContent, 'promoEnabled'>;
export type WelcomeField = { key: WelcomeTextKey; label: string; kind: 'line' | 'body' | 'url' | 'email'; required: boolean; promo?: boolean; hint?: string };
export type WelcomeSection = { title: string; help?: string; fields: WelcomeField[] };

export const WELCOME_MAX_LINE = 120;
export const WELCOME_MAX_BODY = 2000;

const line = (key: WelcomeTextKey, label: string, required = true, hint?: string): WelcomeField => ({ key, label, kind: 'line', required, hint });
const body = (key: WelcomeTextKey, label: string, required = true, hint?: string): WelcomeField => ({ key, label, kind: 'body', required, hint });

export const WELCOME_SECTIONS: WelcomeSection[] = [
  { title: '제목과 인사', help: '배너 그림 안 글자는 그림이라 여기서 고칠 수 없어요.', fields: [
    line('subject', '메일 제목', true, '마케팅 동의자에게 가는 메일은 앞에 (광고)가 자동으로 붙어요.'),
    line('greetingTitle', '인사 제목'),
    body('intro', '인사 본문'),
  ] },
  { title: '동화', fields: [
    line('benefitsTitle', '혜택 소개 제목'),
    line('libraryTitle', '섹션 제목'),
    body('libraryBody', '섹션 본문'),
    line('buttonLabel', '버튼 글자'),
    { key: 'buttonUrl', label: '버튼 링크', kind: 'url', required: true },
  ] },
  { title: '독서 리포트', fields: [
    line('reportTitle', '섹션 제목'),
    body('reportBody', '섹션 본문'),
    body('reportTip', '리포트 예시 아래 설명', false),
    line('reportCaption', '예시 캡션', false),
  ] },
  { title: '독후활동 작품', fields: [
    line('worksTitle', '섹션 제목'),
    body('worksBody', '섹션 본문'),
    line('workLabel1', '첫째 그림 이름', false),
    line('workLabel2', '둘째 그림 이름', false),
    line('workLabel3', '셋째 그림 이름', false),
    line('worksCaption', '예시 캡션', false),
  ] },
  { title: '할인 안내 (광고)', help: '마케팅 수신 동의한 보호자에게 가는 메일에만 들어가요.', fields: [
    { ...line('promoEyebrow', '머리글'), promo: true },
    { ...line('promoTitle', '제목'), promo: true },
    { ...body('promoBody', '본문'), promo: true },
  ] },
  { title: '마무리', fields: [
    line('closingTitle', '마무리 제목'),
    body('closingBody', '마무리 본문'),
    line('signOff', '맺음말', false),
    line('signature', '서명'),
  ] },
  { title: '보낸 곳과 수신 거부', fields: [
    { key: 'replyTo', label: '답장 받을 주소', kind: 'email', required: false, hint: '받는 분이 답장을 누르면 이 주소로 가요.' },
    { key: 'unsubscribeUrl', label: '수신 거부 링크', kind: 'url', required: true, hint: '광고 메일 아래 "광고 메일 수신 거부"에 걸려요.' },
    body('businessInfo', '사업자 정보', true, '메일 맨 아래에 작게 나와요.'),
  ] },
];

/** 저장·미리보기 전에 화면에서 먼저 막을 문제. 없으면 빈 문자열. */
export function welcomeFieldProblem(field: WelcomeField, content: WelcomeContent): string {
  const value = content[field.key];
  const required = field.promo ? content.promoEnabled && field.required : field.required;
  if (required && !value.trim()) return '채워 주세요.';
  const max = field.kind === 'body' ? WELCOME_MAX_BODY : WELCOME_MAX_LINE;
  if (field.kind !== 'url' && value.length > max) return `${max}자까지 쓸 수 있어요.`;
  if (field.key === 'subject' && /[\r\n]/.test(value)) return '한 줄로 써 주세요.';
  if (field.kind === 'url' && !/^https:\/\/[^\s<>"']+$/.test(value.trim())) return 'https://로 시작하는 주소로 써 주세요.';
  if (field.kind === 'email' && value.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())) return '이메일 모양이 아니에요.';
  return '';
}

export function welcomeProblems(content: WelcomeContent): { key: WelcomeTextKey; label: string; problem: string }[] {
  return WELCOME_SECTIONS.flatMap(section => section.fields.flatMap(field => {
    const problem = welcomeFieldProblem(field, content);
    return problem ? [{ key: field.key, label: `${section.title} · ${field.label}`, problem }] : [];
  }));
}

export function sameWelcome(a: WelcomeContent, b: WelcomeContent) {
  return (Object.keys(a) as (keyof WelcomeContent)[]).every(key => a[key] === b[key]);
}
