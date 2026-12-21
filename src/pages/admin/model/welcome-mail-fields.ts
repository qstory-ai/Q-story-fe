import type { WelcomeContent } from '@/entities/admin-mail';
import { SLOT_DEFAULT, SLOT_NONE, isPhotoKey, photoMarkProblem } from './mail-photo';

/**
 * 가입 안내 메일 편집 칸. 메일에 나오는 순서대로 섹션을 나눴다.
 * 길이·필수 규칙은 서버 WelcomeContent.validate()와 같다. 서버가 최종으로 다시 검사한다.
 */
export type WelcomeTextKey = keyof WelcomeContent;
/** photos는 사진 표시를 받는 칸. 미리보기에서 사진을 끌어다 놓을 수 있는 칸이기도 하다(서버가 놓을 자리를 그리는 칸과 같다). */
export type WelcomeField = { key: WelcomeTextKey; label: string; kind: 'line' | 'title' | 'body' | 'url' | 'email' | 'image'; required: boolean; hint?: string; photos?: boolean };
export type WelcomeSection = { title: string; help?: string; fields: WelcomeField[] };

export const WELCOME_MAX_LINE = 120;
export const WELCOME_MAX_BODY = 2000;

const line = (key: WelcomeTextKey, label: string, required = true, hint?: string): WelcomeField => ({ key, label, kind: 'line', required, hint });
const body = (key: WelcomeTextKey, label: string, required = true, hint?: string): WelcomeField => ({ key, label, kind: 'body', required, hint, photos: true });
/** 줄을 바꿀 수 있는 짧은 칸(섹션 제목, 맺음말). 메일에서도 그 자리에서 줄이 바뀐다. 길이는 한 줄 칸과 같다. */
const title = (key: WelcomeTextKey, label: string, required = true, hint = '줄을 바꾸면 메일에서도 줄이 바뀌어요.'): WelcomeField => ({ key, label, kind: 'title', required, hint });
/** 사진을 안 받는 여러 줄 칸(작은 설명, 사업자 정보). */
const note = (key: WelcomeTextKey, label: string, required = true, hint?: string): WelcomeField => ({ key, label, kind: 'body', required, hint });
/** 섹션 사이 추가 칸. 비워 두면 메일에 안 나온다. */
const extra = (key: WelcomeTextKey, label = '추가 칸', hint = '글이나 사진을 넣으면 이 자리에 나와요. 비우면 안 나와요.') => body(key, label, false, hint);
/** 그림 자리. 시안 그림, 숨기기, 올린 사진 중 하나를 고른다. */
const image = (key: WelcomeTextKey, label: string, hint?: string): WelcomeField => ({ key, label, kind: 'image', required: false, hint });

export const WELCOME_SECTIONS: WelcomeSection[] = [
  { title: '제목과 인사', help: '맨 위 그림에는 로고와 "Q-Story에 오신 걸 환영해요!" 글자가 같이 그려져 있어 여기서 고칠 수 없어요. 그림을 숨기면 로고도 같이 빠져요.', fields: [
    extra('blockAfterLogo', '로고 아래 추가 칸'),
    image('heroImage', '맨 위 그림', '로고와 환영 글자가 든 시안 그림이에요. 바꿀 사진은 가로 600px 이상이 좋아요.'),
    extra('blockTop', '배너 아래 추가 칸'),
    line('subject', '메일 제목', true, '이벤트 광고판은 앞에 (광고)가 자동으로 붙어요.'),
    line('greetingTitle', '인사 제목'),
    body('intro', '인사 본문', true, '가운데 정렬이에요. 줄마다 **로 감싼 문단은 보라색 큰 글씨, 문단 일부만 감싸면 진한 글씨가 돼요.'),
    image('greetingImage', '인사 그림', '가로 600px 이상인 사진이 좋아요.'),
    body('introAfter', '그림 아래 인사 본문', false),
    extra('blockAfterGreeting', '인사 아래 추가 칸'),
  ] },
  { title: '동화', fields: [
    title('benefitsTitle', '혜택 소개 제목'),
    extra('blockAfterBenefitsTitle', '혜택 소개 제목 아래 추가 칸'),
    title('libraryTitle', '섹션 제목'),
    body('libraryBody', '섹션 본문'),
    line('buttonLabel', '버튼 글자'),
    { key: 'buttonUrl', label: '버튼 링크', kind: 'url', required: true },
    extra('blockAfterLibrary', '동화 섹션 아래 추가 칸'),
  ] },
  { title: '독서 리포트', fields: [
    title('reportTitle', '섹션 제목'),
    body('reportBody', '섹션 본문'),
    image('reportImage', '리포트 예시 그림'),
    note('reportTip', '리포트 예시 아래 설명', false, '문단이 둘 이상이면 마지막 문단이 보호자 말풍선이 돼요.'),
    line('reportCaption', '예시 캡션', false),
    extra('blockAfterReport', '리포트 섹션 아래 추가 칸'),
  ] },
  { title: '독후활동 작품', fields: [
    title('worksTitle', '섹션 제목'),
    body('worksBody', '섹션 본문'),
    image('workImage1', '첫째 그림'),
    line('workLabel1', '첫째 그림 이름', false),
    image('workImage2', '둘째 그림'),
    line('workLabel2', '둘째 그림 이름', false),
    image('workImage3', '셋째 그림'),
    line('workLabel3', '셋째 그림 이름', false),
    line('worksCaption', '예시 캡션', false),
    extra('blockAfterWorks', '작품 섹션 아래 추가 칸'),
    extra('blockAfterEvent', '이벤트 안내 아래 추가 칸', '이벤트 광고판에만 이벤트 안내 바로 아래에 나와요. 기본판에는 안 나와요.'),
  ] },
  { title: '마무리', fields: [
    extra('blockBeforeClosing', '마무리 제목 위 추가 칸'),
    title('closingTitle', '마무리 제목'),
    body('closingBody', '마무리 본문'),
    extra('blockBeforeSignature', '서명 위 추가 칸'),
    title('signOff', '맺음말', false),
    line('signature', '서명'),
    extra('blockAfterClosing', '서명 아래 추가 칸'),
  ] },
  { title: '보낸 곳과 수신 거부', fields: [
    { key: 'replyTo', label: '답장 받을 주소', kind: 'email', required: false, hint: '받는 분이 답장을 누르면 이 주소로 가요.' },
    { key: 'unsubscribeUrl', label: '수신 거부 링크', kind: 'url', required: true, hint: '광고 메일 아래 "광고 메일 수신 거부"에 걸려요.' },
    note('businessInfo', '사업자 정보', true, '메일 맨 아래에 작게 나와요.'),
  ] },
];

/** 사진을 받는 칸들. 미리보기 놓을 자리의 칸 이름(data-qs-gap="칸:번호")과 같다. */
export const WELCOME_PHOTO_KEYS: WelcomeTextKey[] = WELCOME_SECTIONS.flatMap(section => section.fields.filter(field => field.photos).map(field => field.key));

/** 저장·미리보기 전에 화면에서 먼저 막을 문제. 없으면 빈 문자열. */
export function welcomeFieldProblem(field: WelcomeField, content: WelcomeContent): string {
  const value = content[field.key] ?? '';
  if (field.kind === 'image') return value === SLOT_DEFAULT || value === SLOT_NONE || isPhotoKey(value) ? '' : '그림을 다시 골라 주세요.';
  if (field.required && !value.trim()) return '채워 주세요.';
  const max = field.kind === 'body' ? WELCOME_MAX_BODY : WELCOME_MAX_LINE;
  if (field.kind !== 'url' && value.length > max) return `${max}자까지 쓸 수 있어요.`;
  if (field.key === 'subject' && /[\r\n]/.test(value)) return '한 줄로 써 주세요.';
  if (field.kind === 'url' && !/^https:\/\/[^\s<>"']+$/.test(value.trim())) return 'https://로 시작하는 주소로 써 주세요.';
  if (field.kind === 'email' && value.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())) return '이메일 모양이 아니에요.';
  if (field.kind === 'body') return photoMarkProblem(value);
  return '';
}

export function welcomeProblems(content: WelcomeContent): { key: WelcomeTextKey; label: string; problem: string }[] {
  return WELCOME_SECTIONS.flatMap(section => section.fields.flatMap(field => {
    const problem = welcomeFieldProblem(field, content);
    return problem ? [{ key: field.key, label: `${section.title} · ${field.label}`, problem }] : [];
  }));
}

export function sameWelcome(a: WelcomeContent, b: WelcomeContent) {
  return (Object.keys(a) as (keyof WelcomeContent)[]).every(key => (a[key] ?? '') === (b[key] ?? ''));
}
