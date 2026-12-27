/**
 * 서재 「내 작품」(피그마 LIB-06 ~ LIB-11). 화면과 떼어 둔 순수 함수라 node 테스트로 확인한다.
 * 자료는 리포트 화면과 같은 활동 기록(GET /v1/parents/me/children/{childId}/story-activities)이다.
 * 기록을 화면 모양으로 바꾸는 toReadingActivity는 위젯에 있어서, 화면이 넘겨 준 결과를 받아 쓴다.
 */

export type WorkKind = 'REPORTER' | 'AUTHOR' | 'ROBOT';
export type LibraryView = 'shelf' | 'works';

const WORK_KINDS: readonly WorkKind[] = ['REPORTER', 'AUTHOR', 'ROBOT'];
const WEEKDAY = ['일', '월', '화', '수', '목', '금', '토'];

const text = (value: unknown) => (typeof value === 'string' ? value.trim() : '');
const record = (value: unknown): Record<string, unknown> =>
  value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);

export const isWorkKind = (value: string): value is WorkKind => (WORK_KINDS as readonly string[]).includes(value);

/** 서재 주소에서 지금 화면을 읽는다. ?view=works 는 내 작품, &work=<기록 id> 는 작품 크게 보기다. */
export function libraryViewFrom(search: string): { view: LibraryView; workId: string | null } {
  const params = new URLSearchParams(search);
  const workId = params.get('work')?.trim() || null;
  const view: LibraryView = params.get('view') === 'works' || workId ? 'works' : 'shelf';
  return { view, workId: view === 'works' ? workId : null };
}

/** 화면 전환 주소. 뒤로 가기가 바로 앞 화면으로 돌아오도록 주소에 싣는다. */
export function libraryPathFor(view: LibraryView, workId?: string | null): string {
  if (view === 'shelf') return '/library';
  return workId ? `/library?view=works&work=${encodeURIComponent(workId)}` : '/library?view=works';
}

/** 작품 칩 색(시안 WEB/칩). 신문은 하늘, 동화는 분홍, 로봇은 주황이다. */
export function workChipTone(kind: WorkKind): 'sky' | 'pink' | 'orange' {
  if (kind === 'REPORTER') return 'sky';
  if (kind === 'AUTHOR') return 'pink';
  return 'orange';
}

const CREDENTIAL_TITLE: Record<WorkKind, string> = {
  REPORTER: '꼬마 기자 자격증',
  AUTHOR: '동화 작가 자격증',
  ROBOT: '로봇 박사 자격증',
};

/** 자격증 칸 제목(시안 LIB-08 ~ 10). 서버 카드 이름이 있으면 그 글을 쓴다. */
export function credentialTitle(kind: WorkKind, cardTitle?: string | null): string {
  return text(cardTitle) || CREDENTIAL_TITLE[kind];
}

/** 자격증 보기 팝업의 설명 줄(시안 LIB-11은 신문만 있다. 동화와 로봇은 같은 틀로 맞췄다). */
export function credentialSubtitle(kind: WorkKind, house = false): string {
  if (kind === 'REPORTER') return '어린이신문을 완성하고 받은 자격증이에요.';
  if (kind === 'AUTHOR') return '동화를 완성하고 받은 자격증이에요.';
  return house ? '집 설계도를 완성하고 받은 자격증이에요.' : '로봇 설계도를 완성하고 받은 자격증이에요.';
}

function validDate(value: string): Date | null {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** 「12월 13일 (일)」. 모르는 날짜면 빈 글이다. */
export function formatWorkDay(value: string): string {
  const date = validDate(value);
  return date ? `${date.getMonth() + 1}월 ${date.getDate()}일 (${WEEKDAY[date.getDay()]})` : '';
}

/** 「2026년 12월 13일 (일)」. */
export function formatWorkDate(value: string): string {
  const date = validDate(value);
  return date ? `${date.getFullYear()}년 ${formatWorkDay(value)}` : '';
}

/** 작품 카드 아래 줄(시안 LIB-07 「<나 대신 좀 자 줘!> · 12월 13일 (일)」). 책을 모르면 날짜만 쓴다. */
export function workCaption(bookTitle: string | null | undefined, createdAt: string): string {
  return [bookTitle ? `<${bookTitle}>` : '', formatWorkDay(createdAt)].filter(Boolean).join(' · ');
}

/** 끝 글자가 받침 있는 한글인지. 한글이 아니면(! · 숫자) 받침 없는 쪽 조사를 쓴다. */
function hasBatchim(word: string): boolean {
  const code = (word.trim().at(-1) ?? '').charCodeAt(0) - 0xac00;
  return code >= 0 && code <= 11171 && code % 28 !== 0;
}

/** 작품 정보 칸 설명(시안 「<나 대신 좀 자 줘!>를 읽고 만들었어요.」). 꺾쇠 안 제목 끝 글자로 을/를을 고른다. */
export function workMadeLine(bookTitle: string | null | undefined): string {
  if (!bookTitle) return '동화를 읽고 만들었어요.';
  return `<${bookTitle}>${hasBatchim(bookTitle) ? '을' : '를'} 읽고 만들었어요.`;
}

const AGAIN_PATH: Record<WorkKind, string> = { REPORTER: 'reporter', AUTHOR: 'author', ROBOT: 'robot' };

/** 「한 번 더 만들기」 주소. 같은 이야기의 같은 활동을 고른 아이 기록으로 다시 연다. */
export function againPathFor(storyId: string, kind: WorkKind, childId: string | null): string {
  const base = `/stories/${encodeURIComponent(storyId)}/activities/${AGAIN_PATH[kind]}`;
  return childId ? `${base}?childId=${encodeURIComponent(childId)}` : base;
}

export type WorkRow = { label: string; value: string };

/** 로봇 설계 답은 생김새 · 하는 일 · 이유 순서로 저장된다(activity-robot STEPS). */
const ROBOT_ROW_LABELS = ['생김새', '하는 일', '만든 이유'];

/**
 * 작품 크게 보기의 줄(시안 LIB-09 장면 1 · 장면 2, LIB-10 생김새 · 하는 일 · 만든 이유).
 * 신문은 지면을 그대로 보여 주므로 줄이 없다.
 */
export function workRows(activity: {
  activityType: string;
  pairs: ReadonlyArray<{ question: string; answer: string }>;
  pages?: ReadonlyArray<{ text: string }>;
  house?: boolean;
}): WorkRow[] {
  if (activity.activityType === 'AUTHOR') {
    return (activity.pages ?? []).filter((page) => page.text).map((page, index) => ({ label: `장면 ${index + 1}`, value: page.text }));
  }
  if (activity.activityType === 'ROBOT') {
    const named = !activity.house && activity.pairs.length <= ROBOT_ROW_LABELS.length;
    return activity.pairs.map((pair, index) => ({ label: named ? ROBOT_ROW_LABELS[index] : pair.question || `답 ${index + 1}`, value: pair.answer }));
  }
  return [];
}

export type WorkPaper = {
  guestName: string;
  caption: string;
  sectionLabel: string;
  interviews: { question: string; answer: string }[];
  thought: string;
  editorComment: string;
};

/** 저장된 신문 지면(payload.work.paper). 인물 이름이 없으면 지면을 그릴 수 없어 null이다. */
export function paperFrom(payload: Record<string, unknown>): WorkPaper | null {
  const paper = record(record(payload.work).paper);
  const guestName = text(paper.guestName);
  if (!guestName) return null;
  return {
    guestName,
    caption: text(paper.caption),
    sectionLabel: text(paper.sectionLabel),
    interviews: list(paper.interviews)
      .map((item) => ({ question: text(record(item).question), answer: text(record(item).answer) }))
      .filter((turn) => turn.question || turn.answer),
    thought: text(paper.thought),
    editorComment: text(paper.editorComment),
  };
}

type CredentialLike = { kind: string; workId: string | null };

/**
 * 이 작품으로 받은 자격증. 기록에 같이 저장된 카드가 먼저고, 없으면 아이 자격증 목록에서 같은 작품 id를 찾는다.
 * 활동 중에 받는 기자증(PASS)은 작품 자격증이 아니라서 뺀다.
 */
export function pickWorkCredential<T extends CredentialLike>(workId: string | null, embedded: T | null, credentials: readonly T[]): T | null {
  if (embedded?.kind === 'LICENSE') return embedded;
  if (!workId) return null;
  return credentials.find((credential) => credential.kind === 'LICENSE' && credential.workId === workId) ?? null;
}

type ActivityLike = {
  id: string;
  activityType: string;
  label: string;
  createdAt: string;
  title: string;
  body: string;
  pairs: ReadonlyArray<{ question: string; answer: string }>;
  pages?: ReadonlyArray<{ text: string; imageUrl: string }>;
  images?: ReadonlyArray<{ url: string }>;
  house?: boolean;
};

export type LibraryWork<C> = {
  id: string;
  storyId: string;
  kind: WorkKind;
  label: string;
  title: string;
  body: string;
  createdAt: string;
  bookTitle: string | null;
  imageUrl: string | null;
  rows: WorkRow[];
  pages: { text: string; imageUrl: string }[];
  paper: WorkPaper | null;
  house: boolean;
  credential: C | null;
};

/**
 * 활동 기록을 내 작품 목록으로. 읽기 전 활동과 보여 줄 내용이 없는 기록은 빼고 최근 것이 앞이다.
 * 리포트 화면의 worksFrom과 같은 규칙이다(같은 활동을 여러 번 했으면 모두 남긴다).
 */
export function collectWorks<R extends { id: string; storyId: string; activityType: string; createdAt: string; payload: unknown }, C extends CredentialLike>(input: {
  records: readonly R[];
  toActivity: (record: R) => ActivityLike | null;
  bookTitles: ReadonlyMap<string, string>;
  embeddedCredential: (record: R) => C | null;
  credentials: readonly C[];
}): LibraryWork<C>[] {
  return input.records
    .filter((item) => isWorkKind(item.activityType))
    .flatMap((item) => {
      const activity = input.toActivity(item);
      if (!activity) return [];
      const payload = record(item.payload);
      const kind = item.activityType as WorkKind;
      const workId = text(record(payload.work).id) || null;
      return [{
        id: item.id,
        storyId: item.storyId,
        kind,
        label: activity.label,
        title: activity.title,
        body: activity.body,
        createdAt: item.createdAt,
        bookTitle: input.bookTitles.get(item.storyId) ?? null,
        imageUrl: activity.images?.find((image) => image.url)?.url ?? null,
        rows: workRows(activity),
        pages: [...(activity.pages ?? [])],
        paper: kind === 'REPORTER' ? paperFrom(payload) : null,
        house: Boolean(activity.house),
        credential: pickWorkCredential(workId, input.embeddedCredential(item), input.credentials),
      }];
    })
    .sort((a, b) => (Date.parse(b.createdAt) || 0) - (Date.parse(a.createdAt) || 0));
}

/** 내려받기 · 인쇄에 넘길 작품(features/activity-work downloadActivityWork 모양). */
export function printableWork<C>(work: LibraryWork<C>) {
  return {
    title: work.title,
    body: work.body || work.rows.map((row) => `${row.label}: ${row.value}`).join('\n\n'),
    imageJobId: null,
    imageUrl: work.imageUrl ?? undefined,
    paper: work.paper
      ? { ...work.paper, articleNumber: 0, articleLabel: '', guestId: '' }
      : undefined,
    panels: work.pages.length ? work.pages.map((page) => ({ turn: null, text: page.text, imageUrl: page.imageUrl || undefined })) : undefined,
  };
}
