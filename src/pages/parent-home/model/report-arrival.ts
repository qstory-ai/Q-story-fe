import { childNickname, withParticle } from '@/shared/lib';

/** 도착 카드가 보는 완주 기록 - StoryCompletionSummary에서 필요한 칸만. */
export type ArrivalCompletion = { id: string; storyId: string; completedAt: string; exited: boolean };

export type ReportArrival = {
  kind: 'trial' | 'single' | 'weekly';
  title: string;
  body: string;
  /** 표지로 쓸 이야기. */
  storyId: string | null;
  /** "리포트 보기"로 열 리포트. null이면 리포트 목록으로 간다. */
  completionId: string | null;
  /** 닫을 때 여기까지 봤다고 남길 시각 - 이보다 새 리포트가 생기면 카드가 다시 뜬다. */
  newestAt: string | null;
};

type Input = {
  childName: string | null;
  /** 방금 옮긴 체험 기록 메모(sessionStorage). 이 아이 것일 때만 넘긴다. */
  trialStoryId: string | null;
  completions: ArrivalCompletion[];
  /** 마지막으로 카드를 닫은 시점까지 본 가장 새 리포트 시각. */
  seenAt: string | null;
  storyTitle: (storyId: string) => string | null;
  now?: Date;
};

/**
 * HOME-00(2784:1192) 맨 위 리포트 도착 카드 문구. 세 가지 상태가 있다.
 * - 체험 직후: 첫 독서 기록을 저장했다고 알리고 체험에서 읽은 이야기의 리포트를 안내한다.
 * - 이번 주 새 리포트가 하나: 그 이야기를 안내한다.
 * - 이번 주 새 리포트가 둘 이상: 이번 주에 읽은 편수를 센다.
 * 읽지 않은 리포트를 서버가 알려 주지 않아서, 닫은 시점(seenAt)보다 새 완주 기록을 새 리포트로 본다.
 * 이번 주는 월요일 0시(기기 시간)부터다. 중간에 멈춘 기록은 세지 않는다.
 */
export function reportArrival({ childName, trialStoryId, completions, seenAt, storyTitle, now = new Date() }: Input): ReportArrival | null {
  const nick = childName ? childNickname(childName) : '';
  const owner = nick ? `${nick}의` : '우리 아이의';
  const title = `${owner} 새 리포트가 도착했어요`;
  const finished = completions.filter((row) => !row.exited).sort((a, b) => b.completedAt.localeCompare(a.completedAt));

  if (trialStoryId) {
    const match = completions.filter((row) => row.storyId === trialStoryId).sort((a, b) => b.completedAt.localeCompare(a.completedAt))[0];
    const name = storyTitle(trialStoryId);
    return {
      kind: 'trial',
      // 시안 HOME-00 저장 안내 제목.
      title: `${owner} 첫 독서 기록을 저장했어요`,
      body: name ? `체험에서 읽은 <${name}>의 리포트를 볼 수 있어요.` : '체험에서 읽은 이야기의 리포트를 볼 수 있어요.',
      storyId: trialStoryId,
      completionId: match?.id ?? null,
      newestAt: finished[0]?.completedAt ?? match?.completedAt ?? null,
    };
  }

  const weekStart = startOfWeek(now).toISOString();
  const thisWeek = finished.filter((row) => row.completedAt >= weekStart);
  const unseen = thisWeek.filter((row) => !seenAt || row.completedAt > seenAt);
  if (!unseen.length) return null;
  const newest = unseen[0];

  if (unseen.length === 1) {
    const name = storyTitle(newest.storyId);
    return {
      kind: 'single',
      title,
      body: name ? `<${name}>${objectParticle(name)} 읽고 나눈 이야기를 담았어요.` : '함께 읽고 나눈 이야기를 담았어요.',
      storyId: newest.storyId,
      completionId: newest.id,
      newestAt: newest.completedAt,
    };
  }

  const subject = nick ? withParticle(nick, '이/가') : '우리 아이가';
  return {
    kind: 'weekly',
    title: `이번 주에 동화 ${thisWeek.length}편을 읽었어요`,
    body: `${subject} 어떤 이야기에 관심을 보였는지 확인해 보세요.`,
    storyId: newest.storyId,
    completionId: null,
    newestAt: newest.completedAt,
  };
}

/** 제목 뒤 을/를 - 꺾쇠(<제목>) 바깥에 붙인다. */
function objectParticle(word: string): string {
  return withParticle(word, '을/를').slice(word.length);
}

function startOfWeek(now: Date): Date {
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const daysFromMonday = (start.getDay() + 6) % 7;
  start.setDate(start.getDate() - daysFromMonday);
  return start;
}
