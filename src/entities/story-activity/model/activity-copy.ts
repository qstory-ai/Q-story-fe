import { fillTemplate, type TemplateVars } from '@/shared/lib';

/**
 * 독서 전후 활동 문구(BE db/schema/108 · 111 · 118 activity_content). READING은 독서 중 화면 문구다. activity-context 응답의 content로 온다.
 * 화면마다 코드에 기본 문구를 두고, 서버 문구는 같은 키 · 같은 모양일 때만 그 위에 얹는다.
 * 서버가 없거나 형식이 틀리면 기본 문구가 그대로 나가서 활동이 멈추지 않는다.
 * 버튼 · 로딩 · 오류 같은 공통 UI 글은 DB를 못 읽을 때도 나와야 해서 코드에만 둔다.
 */
export type ActivityCopyScope = 'COMMON' | 'PICK' | 'PRE_READING' | 'READING' | 'REPORTER' | 'AUTHOR' | 'ROBOT';
export type ActivityContent = Partial<Record<ActivityCopyScope, Record<string, unknown>>>;

const SCOPES: ActivityCopyScope[] = ['COMMON', 'PICK', 'PRE_READING', 'READING', 'REPORTER', 'AUTHOR', 'ROBOT'];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function parseActivityContent(raw: unknown): ActivityContent {
  if (!isRecord(raw)) return {};
  const content: ActivityContent = {};
  for (const scope of SCOPES) if (isRecord(raw[scope])) content[scope] = raw[scope];
  return content;
}

/** 이야기마다 바뀌는 이름(로봇 친구, 주인공). 서버 값이 없으면 어느 이야기에나 맞는 말로 둔다. */
export const DEFAULT_STORY_VARS = { buddy: '로봇 친구', hero: '주인공' } as const;

export function storyVars(content: ActivityContent | null | undefined): Record<keyof typeof DEFAULT_STORY_VARS, string> {
  const vars = isRecord(content?.COMMON?.vars) ? content.COMMON.vars : {};
  const pick = (key: keyof typeof DEFAULT_STORY_VARS) =>
    typeof vars[key] === 'string' && vars[key].trim() ? vars[key].trim() : DEFAULT_STORY_VARS[key];
  return { buddy: pick('buddy'), hero: pick('hero') };
}

/** 서버 값이 기본 값과 같은 모양이면 서버 값, 아니면 기본 값. 배열은 길이가 같을 때만 바꾼다(화면 칸 수가 정해져 있다). */
function mergeValue(base: unknown, over: unknown): unknown {
  if (typeof base === 'string') return typeof over === 'string' && over.trim() ? over : base;
  if (Array.isArray(base)) {
    if (!Array.isArray(over) || over.length !== base.length) return base;
    const merged = base.map((item, index) => mergeValue(item, over[index]));
    // 한 칸이라도 모양이 틀리면 섞지 않고 통째로 기본 값을 쓴다.
    return merged.every((item, index) => item === over[index] || (isRecord(item) && isRecord(over[index]))) ? merged : base;
  }
  if (isRecord(base)) {
    if (!isRecord(over)) return base;
    const result: Record<string, unknown> = {};
    for (const key of Object.keys(base)) result[key] = mergeValue(base[key], over[key]);
    return result;
  }
  return base;
}

/** 기본 문구(defaults)에 있는 키만 본다. 서버에만 있는 키는 버린다. */
export function mergeCopy<T extends Record<string, unknown>>(defaults: T, server: unknown): T {
  return mergeValue(defaults, server) as T;
}

/** 문구를 채우는 함수. 이야기 변수(buddy, hero)를 먼저 깔고 화면이 넘긴 변수를 그 위에 얹는다. */
export function copyFiller(content: ActivityContent | null | undefined) {
  const base = storyVars(content);
  return (template: string, vars: TemplateVars = {}) => fillTemplate(template, { ...base, ...vars });
}

/**
 * 로봇 활동(ROBOT)의 겉모습. 헨젤과 그레텔은 같은 활동 흐름으로 로봇 대신 집을 짓는다(HOUSE).
 * 문구는 ROBOT 문구가 바꾸고, 이 값은 그림(큐돌이 모습 · 카드 삽화)만 고른다. 모르는 값이면 ROBOT이다.
 */
export type RobotTheme = 'ROBOT' | 'HOUSE';
export function robotThemeOf(content: ActivityContent | null | undefined): RobotTheme {
  return content?.ROBOT?.theme === 'HOUSE' ? 'HOUSE' : 'ROBOT';
}
