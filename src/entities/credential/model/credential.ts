/**
 * 직업별 자격증(BE db/schema/110). 템플릿은 activity-context로, 발급한 카드는 작품 생성 응답과 서재 목록으로 온다.
 * 글 안의 {변수}와 {변수:을/를}(받침에 맞춘 조사)는 BE CredentialService.fill과 같은 규칙으로 채운다.
 */

export type CredentialField = { label: string; value: string };
/** 카드 색 묶음. 색 값은 FE 코드(widgets/credential)에 있고 DB에는 이름만 둔다. */
export type CredentialTheme = 'pending' | 'pass' | 'license';
export type CredentialKind = 'PASS' | 'LICENSE';

export type CredentialContent = {
  screenTitle: string;
  cardTitle: string;
  brand: string;
  theme: CredentialTheme;
  /** public/kid 아래 아이콘 경로(확장자 없이). */
  icon: string | null;
  /** 도장 글. 없으면 도장을 찍지 않는다. */
  stamp: string | null;
  photo: 'camera' | 'none';
  fields: CredentialField[];
  guide: string;
  /** 템플릿에만 있다. 채운 guide가 비면 이 글을 쓴다. */
  guideFallback?: string;
  cta: string;
};

/** 발급한 자격증. id가 null이면 익명 체험이라 서버에 남지 않은 카드다. */
export type IssuedCredential = {
  id: string | null;
  job: string;
  kind: CredentialKind;
  storyId: string | null;
  workId: string | null;
  issuedAt: string | null;
  rendered: CredentialContent;
};

/** activity-context의 credentials. {REPORTER: {PASS, LICENSE}, ROBOT: {LICENSE}, …} */
export type CredentialTemplates = Record<string, Partial<Record<CredentialKind, unknown>>>;

const THEMES: CredentialTheme[] = ['pending', 'pass', 'license'];
const MAX_TEXT = 200;
const MAX_FIELDS = 6;

const text = (value: unknown, max = MAX_TEXT) => (typeof value === 'string' && value.length <= max ? value : null);
const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

/**
 * 서버 값을 화면에서 쓸 수 있는 모양으로 확인한다. 카드 이름이나 칸이 없거나 너무 길면 null이고,
 * 그때 화면은 코드의 기본 문구로 그린다. 모르는 테마는 자격증(license) 색으로 그린다.
 * 아이콘은 public/kid 안의 상대 경로만 받는다.
 */
export function parseCredentialContent(value: unknown): CredentialContent | null {
  if (!isRecord(value)) return null;
  const cardTitle = text(value.cardTitle);
  if (!cardTitle?.trim() || !Array.isArray(value.fields) || !value.fields.length || value.fields.length > MAX_FIELDS) return null;
  const fields: CredentialField[] = [];
  for (const field of value.fields) {
    if (!isRecord(field)) return null;
    const label = text(field.label);
    const fieldValue = text(field.value);
    if (label === null || fieldValue === null) return null;
    fields.push({ label, value: fieldValue });
  }
  const icon = text(value.icon, 120);
  const theme = THEMES.includes(value.theme as CredentialTheme) ? (value.theme as CredentialTheme) : 'license';
  const fallback = text(value.guideFallback);
  return {
    screenTitle: text(value.screenTitle) ?? cardTitle,
    cardTitle,
    brand: text(value.brand, 60) ?? '',
    theme,
    icon: icon && /^[a-z0-9-]+(\/[a-z0-9-]+)*$/.test(icon) ? icon : null,
    stamp: text(value.stamp, 12)?.trim() || null,
    photo: value.photo === 'camera' ? 'camera' : 'none',
    fields,
    guide: text(value.guide) ?? '',
    ...(fallback ? { guideFallback: fallback } : {}),
    cta: text(value.cta, 40)?.trim() || '다음',
  };
}

/** 서버가 보낸 발급 카드. 형식이 틀리면 null. */
export function parseIssuedCredential(value: unknown): IssuedCredential | null {
  if (!isRecord(value)) return null;
  const rendered = parseCredentialContent(value.rendered);
  if (!rendered || typeof value.job !== 'string' || (value.kind !== 'PASS' && value.kind !== 'LICENSE')) return null;
  const optional = (item: unknown) => (typeof item === 'string' ? item : null);
  return {
    id: optional(value.id), job: value.job, kind: value.kind, storyId: optional(value.storyId),
    workId: optional(value.workId), issuedAt: optional(value.issuedAt), rendered,
  };
}

/** activity-context 템플릿 묶음에서 하나를 꺼낸다. 없거나 형식이 틀리면 null. */
export function credentialTemplate(templates: unknown, job: string, kind: CredentialKind): CredentialContent | null {
  if (!isRecord(templates) || !isRecord(templates[job])) return null;
  return parseCredentialContent((templates[job] as Record<string, unknown>)[kind]);
}

/** 끝 글자가 받침 있는 한글인지. 한글이 아니면(숫자 · 영어) 받침 없는 쪽 조사를 쓴다. */
export function hasBatchim(word: string) {
  const code = (word.trim().at(-1) ?? '').charCodeAt(0) - 0xac00;
  return code >= 0 && code <= 11171 && code % 28 !== 0;
}

const VARIABLE = /\{([A-Za-z]+)(?::([^/{}]*)\/([^/{}]*))?\}/g;

/** 모르는 변수는 빈 글로 채우고 남는 빈칸은 하나로 줄인다. 채운 값 안의 { }는 다시 풀지 않는다. */
export function fillCredentialText(template: string, vars: Record<string, string | null | undefined>) {
  return template
    .replace(VARIABLE, (_, name: string, batchim?: string, plain?: string) => {
      const value = (vars[name] ?? '').trim();
      if (!value || batchim === undefined) return value;
      return value + (hasBatchim(value) ? batchim : plain ?? '');
    })
    .replace(/ {2,}/g, ' ')
    .trim();
}

/** 템플릿의 글을 모두 채운다. 채운 guide가 비면 guideFallback을 쓴다. */
export function renderCredential(template: CredentialContent, vars: Record<string, string | null | undefined>): CredentialContent {
  const { guideFallback, ...rest } = template;
  const guide = fillCredentialText(template.guide, vars);
  return {
    ...rest,
    screenTitle: fillCredentialText(template.screenTitle, vars),
    cardTitle: fillCredentialText(template.cardTitle, vars),
    brand: fillCredentialText(template.brand, vars),
    fields: template.fields.map((field) => ({ label: fillCredentialText(field.label, vars), value: fillCredentialText(field.value, vars) })),
    guide: guide || (guideFallback ? fillCredentialText(guideFallback, vars) : ''),
    cta: fillCredentialText(template.cta, vars),
  };
}
