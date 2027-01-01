import {
  ADVENTURE_DAY,
  monthDay,
  readAdventureRecord,
  type AdventureRecord,
  type AdventureReport,
  type AdventureReportDay,
  type AdventureStep,
} from '@/entities/winter-order';

/** 주간 보호자 리포트(시안 RPT-15 · 18 · 22 · 23 · 24 · 27) 문구와 숫자. */

export type ReportDay = AdventureReportDay & { record: AdventureRecord };

export function reportDays(report: Pick<AdventureReport, 'days'>): ReportDay[] {
  return report.days.map((day) => ({ ...day, record: readAdventureRecord(day.done ? day.payload : null) }));
}

const COUNT = ['', '한', '두', '세'];

/** 가정별 마지막 이용일(accessEndsOn)이 지났는지. 날짜를 모르면 안 지난 것으로 본다. 날짜는 둘 다 'YYYY-MM-DD'라 글자로 비교한다. */
export function reportExpired(accessEndsOn: string | null | undefined, today: string | undefined): boolean {
  return !!accessEndsOn && !!today && today > accessEndsOn;
}

/**
 * 02 이번 주 모험 기록 첫 줄. 안 한 모험은 가정별 마지막 이용일까지 이어 할 수 있다고 알려 준다(시안 RPT-18B).
 * 주말 안내는 쓰지 않는다. 날짜를 모르면 "이용 기간 안에"로 쓴다.
 */
export function reportSummaryLine(days: readonly Pick<ReportDay, 'step' | 'done'>[], accessEndsOn?: string | null, today?: string): string {
  const done = days.filter((day) => day.done).length;
  // 이용 기간이 끝난 뒤 다시 열면 참여를 권하지 않고 한 일만 적는다(지명 님 2027-01-01). 기록은 그대로 보인다.
  if (reportExpired(accessEndsOn, today)) {
    if (done === 0) return '이번 주에는 모험을 하지 않았어요.';
    if (done >= days.length) return `${COUNT[done] ?? done} 번의 모험을 모두 마쳤어요.`;
    if (done === 1 && days.find((day) => day.done)?.step === 'READ') return '모험 1을 마쳤어요.';
    return `${COUNT[done] ?? done} 번의 모험을 마쳤어요.`;
  }
  const until = accessEndsOn ? `${monthDay(accessEndsOn)}까지` : '이용 기간 안에';
  if (done === 0) return '이번 주에는 아직 모험을 하지 않았어요. 열린 모험은 이용 기간 안에 언제든 할 수 있어요.';
  if (done >= days.length) return `${COUNT[done] ?? done} 번의 모험을 모두 마쳤어요.`;
  if (done === 1) {
    const first = days.find((day) => day.done)?.step === 'READ' ? '모험 1을 마쳤어요.' : '한 번의 모험을 마쳤어요.';
    return `${first} 남은 모험은 ${until} 이어 할 수 있어요.`;
  }
  const missing = days.filter((day) => !day.done).map((day) => ADVENTURE_DAY[day.step].title);
  const names = missing.map((name, index) => (index < missing.length - 1 ? `${name}${endsWithBatchim(name) ? '과' : '와'}` : name)).join(' ');
  const last = missing[missing.length - 1];
  return `${COUNT[done] ?? done} 번의 모험을 마쳤어요. ${names}${endsWithBatchim(last) ? '은' : '는'} ${until} 이어 할 수 있어요.`;
}

function endsWithBatchim(word: string): boolean {
  const code = word.charCodeAt(word.length - 1) - 0xac00;
  return code >= 0 && code <= 11171 && code % 28 !== 0;
}

export type ReportStat = { key: 'read' | 'questions' | 'talk' | 'gifts' | 'minutes'; label: string; value: string; empty: boolean };

/** 02 타일 다섯 개. 기록이 없는 칸은 empty로 두고 회색으로 그린다. */
export function reportStats(days: readonly ReportDay[]): ReportStat[] {
  const read = days.find((day) => day.step === 'READ')?.done ?? false;
  const talk = days.find((day) => day.step === 'TALK')?.done ?? false;
  const done = days.filter((day) => day.done);
  const questions = done.reduce((sum, day) => sum + day.record.questions.length, 0);
  const giftValues = done.map((day) => day.record.gifts).filter((value): value is number => value !== null);
  const minuteValues = done.map((day) => day.record.minutes).filter((value): value is number => value !== null);
  const gifts = giftValues.reduce((a, b) => a + b, 0);
  const minutes = minuteValues.reduce((a, b) => a + b, 0);
  return [
    { key: 'read', label: '그림책', value: read ? '완독' : '읽기 전', empty: !read },
    { key: 'questions', label: '아이의 질문', value: `${questions}개`, empty: questions === 0 },
    { key: 'talk', label: '비밀 우체국', value: talk ? '참여 완료' : '참여 전', empty: !talk },
    { key: 'gifts', label: '보낸 선물', value: `${gifts}개`, empty: gifts === 0 },
    { key: 'minutes', label: '활동 시간', value: minuteValues.length ? `${minutes}분` : '기록 전', empty: minutes === 0 },
  ];
}

const CONTEXT: Record<AdventureStep, string> = {
  READ: '그림책을 읽으며',
  TALK: '동글이 편지에 답하며',
  CREATE: '완성한 작품',
};

const MISSING: Record<AdventureStep, string> = {
  READ: '주말에 그림책을 펼쳐 볼 수 있어요',
  TALK: '주말에 동글이의 편지를 열어 볼 수 있어요',
  CREATE: '주말에 동글이의 여름을 만들 수 있어요',
};

/** 03 아이의 일주일 한 줄. 안 한 날은 이어 할 수 있다고, 마쳤는데 남긴 말이 없으면 그렇다고 쓴다. */
export function timelineLine(day: ReportDay, expired = false): { context: string; text: string; missing: boolean } {
  if (!day.done && expired) return { context: '참여하지 않았어요', text: '이용 기간 안에 하지 않은 모험이에요', missing: true };
  if (!day.done) return { context: '아직 참여하지 않았어요', text: MISSING[day.step], missing: true };
  const text = day.step === 'CREATE' ? day.record.title ?? day.record.quote : day.record.quote;
  const context = day.record.context ?? (day.step === 'CREATE' && day.record.picked ? '두 그림 중에서 골랐어요' : CONTEXT[day.step]);
  return { context, text: text ?? '모험을 마쳤어요. 남긴 말은 없어요.', missing: false };
}

/** "아름이가", "하루가". 이름 끝 글자에 받침이 있으면 '이'를 붙인다. */
export function childSubject(name: string): string {
  return endsWithBatchim(name) ? `${name}이가` : `${name}가`;
}

/** "아름이의", "하루의". */
export function childOwn(name: string): string {
  return endsWithBatchim(name) ? `${name}이의` : `${name}의`;
}

/** 01 한 장면 아래 그림. 월요일 하나, 그다음은 금요일 작품이고 없으면 수요일 그림이다. 한 날도 안 했으면 빈 목록. */
export type SceneShot = { step: AdventureStep; imageUrl: string | null; title: string };

export function sceneShots(days: readonly ReportDay[], childName: string): SceneShot[] {
  const find = (step: AdventureStep) => days.find((day) => day.step === step && day.done);
  const read = find('READ');
  const talk = find('TALK');
  const create = find('CREATE');
  const shots: SceneShot[] = [];
  if (read) shots.push({ step: 'READ', imageUrl: read.record.imageUrl, title: read.record.caption ?? '동글이가 선물한 겨울' });
  if (create) shots.push({ step: 'CREATE', imageUrl: create.record.imageUrl, title: `${childSubject(childName)} ${create.record.picked ? '고른' : '선물한'} 여름` });
  else if (talk) shots.push({ step: 'TALK', imageUrl: talk.record.imageUrl, title: talk.record.caption ?? '동글이의 여름 사진첩' });
  return shots;
}

/* ------------------------------------------------------------ 펼쳐 보기 */

/** 요일 화면이 아이에게 묻는 말. 대화 기록(turns)이 없을 때 남은 대답 옆에 붙인다. */
const READ_COVER_QUESTION = '눈사람은 왜 빨간 양동이를 쓰고 있을까?';
const TALK_LETTER_QUESTION = '너는 여름에 뭐 하고 노는 게 제일 재미있어?';
export const DESIGN_STEPS = ['무엇을 하고 놀까?', '어떻게 놀 수 있을까?', '어떤 재미가 있을까?'] as const;

export type DialogueScene = { scene: string | null; turns: { from: 'guide' | 'child'; text: string }[] };

/**
 * 월요일 · 수요일을 펼쳤을 때 대화(RPT-15 3144:18324). 장면 이름이 바뀔 때마다 묶는다.
 * 대화 기록이 없으면 요일 화면이 남긴 대답(표지 대답, 여름 이야기, 물어본 말)과 그때 받은 질문으로 채운다.
 * 아이 질문 수는 02 타일이 세고, 여기에는 대화만 둔다(시안의 펼친 모습에 질문 목록이 없다).
 */
export function dialogueScenes(day: ReportDay): DialogueScene[] {
  const r = day.record;
  const flat: { scene: string | null; from: 'guide' | 'child'; text: string }[] = [...r.turns];
  if (!flat.length) {
    if (day.step === 'READ' && r.cover) flat.push({ scene: '그림책 표지를 보며', from: 'guide', text: READ_COVER_QUESTION }, { scene: '그림책 표지를 보며', from: 'child', text: r.cover });
    if (day.step === 'TALK' && r.summer) flat.push({ scene: '동글이의 편지를 읽고', from: 'guide', text: TALK_LETTER_QUESTION }, { scene: '동글이의 편지를 읽고', from: 'child', text: r.summer });
    const asked = day.step === 'TALK' ? r.quote : null;
    if (asked && asked !== r.summer) flat.push({ scene: '여름 사진첩', from: 'child', text: asked });
    if (!flat.length && r.quote) flat.push({ scene: r.context, from: 'child', text: r.quote });
  }
  const scenes: DialogueScene[] = [];
  for (const t of flat) {
    const last = scenes[scenes.length - 1];
    if (last && (t.scene === null || t.scene === last.scene)) last.turns.push({ from: t.from, text: t.text });
    else scenes.push({ scene: t.scene, turns: [{ from: t.from, text: t.text }] });
  }
  return scenes;
}

/** 금요일을 펼쳤을 때(RPT-15 3219:11428) 생각이 작품이 되기까지 세 칸과 작품 정보. */
export function createProcess(day: ReportDay): { steps: { question: string; answer: string }[]; ideas: string[]; added: string[] } {
  const r = day.record;
  const steps = DESIGN_STEPS.flatMap((question, index) => (r.design[index] ? [{ question, answer: `“${r.design[index]}”` }] : []));
  const ideas = r.ideas.length ? r.ideas : r.design.filter(Boolean);
  return { steps, ideas, added: r.added };
}

/** 01 한 장면. 정리 글이 없으면 아이가 마지막으로 남긴 말을 쓴다. 아무 말도 없으면 null. */
export function fallbackHighlight(days: readonly ReportDay[]): { context: string; quote: string } | null {
  const day = [...days].reverse().find((item) => item.done && item.record.quote);
  if (!day || !day.record.quote) return null;
  return { context: day.record.context ?? `${ADVENTURE_DAY[day.step].weekday}, ${ADVENTURE_DAY[day.step].title}에서`, quote: day.record.quote };
}

/** 06 상태. 금요일 작품이 담겼는지, 마쳤는데 그림이 없는지, 아직 안 했는지. */
export type BookState = { kind: 'filled'; title: string; leftImage: string | null; rightImage: string } | { kind: 'notSaved'; title: string | null } | { kind: 'filling'; next: AdventureStep };

export function reportBookState(days: readonly ReportDay[]): BookState {
  const create = days.find((day) => day.step === 'CREATE');
  if (create?.done) {
    if (create.record.imageUrl) {
      const read = days.find((day) => day.step === 'READ');
      return { kind: 'filled', title: create.record.title ?? '내가 더한 이야기', leftImage: read?.record.imageUrl ?? null, rightImage: create.record.imageUrl };
    }
    return { kind: 'notSaved', title: create.record.title };
  }
  return { kind: 'filling', next: days.find((day) => !day.done)?.step ?? 'CREATE' };
}
