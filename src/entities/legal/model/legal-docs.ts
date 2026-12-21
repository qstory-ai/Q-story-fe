import { MARKETING_MARKDOWN } from '../content/marketing';
import { PRIVACY_MARKDOWN } from '../content/privacy';
import { TERMS_MARKDOWN } from '../content/terms';

export type LegalDocKind = 'service' | 'privacy' | 'marketing';

/** 세 문서의 시행일. 본문을 바꿔 운영에 내보낼 때 같이 고친다(방침 제13조: 바꾸면 7일 전에 알림). */
export const LEGAL_EFFECTIVE_DATE = '2026년 12월 21일';

export type LegalDoc = {
  kind: LegalDocKind;
  title: string;
  path: string;
  markdown: string;
};

function withDate(markdown: string): string {
  return markdown.split('{{EFFECTIVE_DATE}}').join(LEGAL_EFFECTIVE_DATE).trim();
}

export const LEGAL_DOCS: Record<LegalDocKind, LegalDoc> = {
  service: { kind: 'service', title: '서비스 이용약관', path: '/terms', markdown: withDate(TERMS_MARKDOWN) },
  privacy: { kind: 'privacy', title: '개인정보 처리방침', path: '/privacy', markdown: withDate(PRIVACY_MARKDOWN) },
  marketing: {
    kind: 'marketing',
    title: '마케팅 정보 수신 동의',
    path: '/marketing',
    markdown: withDate(MARKETING_MARKDOWN),
  },
};

export const LEGAL_DOC_PATHS: readonly string[] = Object.values(LEGAL_DOCS).map((doc) => doc.path);

export function legalDocForPath(pathname: string): LegalDoc | null {
  return Object.values(LEGAL_DOCS).find((doc) => doc.path === pathname) ?? null;
}
