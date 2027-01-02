import type { GeneratedStoryScene } from '@/entities/story';
import type { AdventureChatTurn } from '@/entities/winter-order';

import type { SpeakerVariant } from '../ui/reading-kit';

/**
 * 월요일 독서 중(시안 MON-06 ~ MON-13) 줄 목록.
 * 동화 장면(SN-C01 ~ C13)이 그대로 1장 ~ 13장이다. 한 줄은 그림 하나, 말하는 이 하나, 낭독 녹음 하나다.
 * - GUIDE(큐돌이) 줄은 빼고, 3장 · 8장 끝에서 시안의 큐돌이가 물어보기 카드가 대신한다.
 * - 녹음 id는 동화 플레이어와 같은 규칙(narrationUtteranceSlug)으로 만든다.
 */

export type ReadingLine = {
  /** 1부터 세는 장 번호. */
  chapter: number;
  sceneId: string;
  /** 장면 segments 안 위치. 녹음 id를 만들 때 쓴다. */
  segmentIndex: number;
  /** 지금 보이는 그림 asset id. */
  assetId: string | null;
  speaker: string;
  variant: SpeakerVariant;
  text: string;
};

/** 독서 화면이 맡는 장 범위(1부터, 끝 포함). */
export const READING_CHAPTERS = {
  'mon-06': [1, 3],
  'mon-10': [4, 8],
  'mon-14': [9, 13],
} as const;

export type ReadingScreen = keyof typeof READING_CHAPTERS;

export function isReadingScreen(screen: string): screen is ReadingScreen {
  return screen in READING_CHAPTERS;
}

/**
 * 시안 MON-07 · MON-13 큐돌이가 물어보기. 시안에 없는 장에는 질문을 만들지 않는다.
 * "너는" 대신 아이를 부르는 이름("아름이는", "하루는")을 넣는다(피그마 MON-07 수정, 2027-01-02).
 * nickname은 받침 있는 이름에 '이'를 붙인 부르는 이름(childNickname)이라 늘 '는'이 붙는다.
 */
const READING_QUESTION_TEXT = {
  'mon-07': (nickname: string) => `여름이는 벌써 생일이 기다려지나 봐!\n${nickname}는 생일날 뭐가 제일 기다려져?`,
  'mon-13': (nickname: string) => `우와, 다들 신났네!\n${nickname}는 눈이 오면 뭐 하고 놀아?`,
} as const;

export type QuestionScreen = keyof typeof READING_QUESTION_TEXT;

/** 질문 카드 글. 이름을 모르면 "너는"으로 묻는다. */
export function readingQuestion(screen: QuestionScreen, nickname: string | null | undefined): string {
  const name = nickname?.trim();
  return name ? READING_QUESTION_TEXT[screen](name) : READING_QUESTION_TEXT[screen]('너');
}

/** 장면 id(SN-C04)에서 장 번호(4). 모르는 모양이면 0. */
export function chapterOf(sceneId: string): number {
  const match = /C(\d+)$/i.exec(sceneId);
  return match ? Number(match[1]) : 0;
}

/**
 * 동화 화자 태그를 시안 자막 바 화자 변형으로. 같은 KID라도 장면마다 다른 아이다.
 * 시안 공용 컴포넌트에 있는 변형만 쓰고, 맞는 게 없으면 해설로 보인다.
 */
export function speakerVariant(speaker: string, chapter: number, text: string): SpeakerVariant {
  switch (speaker) {
    case 'DONGGLE':
      if (chapter <= 2) return '동글이 · 목도리 없음';
      if (chapter === 5 || chapter === 6) return '동글이 · 앞치마';
      if (chapter === 12) return '동글이 · 고깔모자';
      return '동글이';
    case 'YEOREUM':
      return chapter <= 3 ? '여름이 · 겨울옷' : '여름이';
    case 'MOM':
      return '엄마';
    case 'DRIVER':
      return '운전사 아저씨';
    case 'KID':
      if (chapter === 4) return '아이스크림 가게 손님';
      if (chapter === 6) return '빙수 가게 아이';
      if (chapter === 8) return text.includes('생일에도 눈이') ? '스케이트장 아이 2' : '스케이트장 아이 1';
      if (chapter === 10) return '친구들';
      return '해설';
    case 'STAFF':
      return chapter === 7 ? '스케이트장 직원' : '빙수 가게 직원';
    case 'CUSTOMER':
      return chapter === 6 ? '빙수 가게 손님 · 할머니' : '빙수 가게 손님 · 아저씨';
    default:
      return '해설';
  }
}

/** from장부터 to장까지 읽을 줄. 그림은 줄의 visualId를 따르고, 없으면 바로 앞 그림을 잇는다. */
export function buildReadingLines(scenes: readonly GeneratedStoryScene[], from: number, to: number): ReadingLine[] {
  const lines: ReadingLine[] = [];
  for (const scene of scenes) {
    const chapter = chapterOf(scene.id);
    if (chapter < from || chapter > to) continue;
    const assetByVisual = new Map(scene.visuals.map((visual) => [visual.id, visual.assetId]));
    let current: string | null = scene.visuals[0]?.assetId ?? null;
    scene.segments.forEach((segment, segmentIndex) => {
      if (segment.kind === 'visual') {
        current = segment.assetId;
        return;
      }
      if (segment.kind !== 'utterance' || segment.speaker === 'GUIDE' || !segment.text.trim()) return;
      const assetId = (segment.visualId && assetByVisual.get(segment.visualId)) || current;
      lines.push({
        chapter,
        sceneId: scene.id,
        segmentIndex,
        assetId,
        speaker: segment.speaker,
        variant: speakerVariant(segment.speaker, chapter, segment.text),
        text: segment.text,
      });
    });
  }
  return lines;
}

/** 녹음이 없거나 재생이 막혔을 때 한 줄을 보여 줄 시간(ms). 글자 수에 맞춰 읽을 만큼. */
export function lineDuration(text: string): number {
  return Math.min(9000, Math.max(2800, 1200 + text.length * 120));
}

/**
 * 질문 하나에 대한 아이 답을 기록(turns)에 넣는다. 같은 질문에 다시 답하면 앞의 답을 지우고 새 답으로 바꾼다.
 * 그래야 다시 말하기나 뒤로 갔다 오기를 해도 보고서 펼쳐 보기에 같은 질문이 두 번 나오지 않는다.
 */
export function withAnswer(turns: AdventureChatTurn[] | undefined, scene: string, question: string, answer: string): AdventureChatTurn[] {
  const kept: AdventureChatTurn[] = [];
  const list = turns ?? [];
  for (let i = 0; i < list.length; i++) {
    const turn = list[i];
    if (turn.from === 'guide' && turn.scene === scene && turn.text === question) {
      if (list[i + 1]?.from === 'child') i++;
      continue;
    }
    kept.push(turn);
  }
  return [...kept, { scene, from: 'guide', text: question }, { scene, from: 'child', text: answer }];
}
