import { childCall } from '@/entities/narration';
import { adventureOrdinal, monthDayWeekday, type AdventureFocus, type AdventureStep } from '@/entities/winter-order';
import { childGivenName } from '@/shared/lib';

/**
 * 모험대 홈 큰 카드와 인사·보호자 안내 문구(시안 HOME-08 수요일 대기, HOME-09 수요일 당일, HOME-11 금요일 당일).
 * 시안이 없는 상태(월요일 전·월요일 당일·금요일 대기·주간 완료)는 같은 말투로 채웠다.
 */
export type AdventureArt = 'cover' | 'envelope' | 'friday';

export type AdventureAction =
  | { kind: 'step'; step: AdventureStep }
  | { kind: 'week' }
  /** 그림책 모험록(LIB-16). 한 주를 마친 뒤 「모험록 보기」가 연다. */
  | { kind: 'book' };

export type AdventureCopy = {
  greeting: string;
  greetingSub: string;
  chip: string;
  title: string;
  body: string;
  art: AdventureArt;
  /** 그림 위에 어두운 막과 자물쇠를 얹는다. 아직 열리지 않은 모험이다. */
  locked: boolean;
  primary: { label: string; action: AdventureAction } | null;
  secondary: { label: string; action: AdventureAction } | null;
  noteTitle: string;
  noteBody: string;
};

export function adventureCopy(focus: AdventureFocus, childName: string, week: number, storyTitle: string | null): AdventureCopy {
  const call = childCall(childName);
  const name = childGivenName(childName) || '친구';
  const story = storyTitle ?? '이번 주 그림책';

  if (focus.kind === 'weekDone') {
    const ordinal = adventureOrdinal(week);
    return {
      greeting: `${call}, ${ordinal} 모험 완료!`,
      greetingSub: '이번 주 이야기가 모험록에 모였어요.',
      chip: '모험 완료',
      title: `${ordinal} 모험을 모두 마쳤어요`,
      body: focus.nextWeekOpensOn
        ? `${monthDayWeekday(focus.reportOpensOn)} 오전 9시에 주간 리포트가 열려요.\n다음 모험은 ${monthDayWeekday(focus.nextWeekOpensOn)}에 시작해요.`
        : `${monthDayWeekday(focus.reportOpensOn)} 오전 9시에 주간 리포트가 열려요.\n겨울 모험대를 끝까지 함께했어요.`,
      art: 'friday',
      locked: false,
      primary: { label: '모험록 보기', action: { kind: 'book' } },
      secondary: null,
      noteTitle: '이번 주 모험을 모두 마쳤어요.',
      noteBody: '아이가 만든 선물을 같이 보며 이야기해 주세요.',
    };
  }

  if (focus.kind === 'today') {
    if (focus.step === 'READ') {
      return {
        greeting: `${call}, 그림책 세계로 출발!`,
        greetingSub: '오늘은 그림책 세계가 열리는 날이에요.',
        chip: '오늘의 모험',
        title: story,
        body: '동글이와 함께 그림책을 끝까지 읽어 볼까요?\n다 읽으면 수요일에 편지가 와요.',
        art: 'cover',
        locked: false,
        primary: { label: '그림책 펼치기', action: { kind: 'step', step: 'READ' } },
        secondary: null,
        noteTitle: '오늘은 그림책을 함께 읽는 날이에요.',
        noteBody: '아이가 대답할 때까지 잠시 기다려 주세요. 옆에서 들어 주기만 해도 좋아요.',
      };
    }
    if (focus.step === 'TALK') {
      return {
        greeting: `${name} 대원, 동글이가 편지를 보냈어!`,
        greetingSub: '오늘은 비밀 우체국이 열리는 날이에요.',
        chip: '오늘의 모험',
        title: `${name} 대원에게 온 편지`,
        body: '우편함에 편지가 쏙! 동글이가\n뭘 물어보고 싶었을까?',
        art: 'envelope',
        locked: false,
        primary: { label: '편지 열어 보기', action: { kind: 'step', step: 'TALK' } },
        secondary: null,
        noteTitle: '오늘은 동글이와 이야기하는 날이에요.',
        noteBody: '아이가 말을 꺼내면 잠시 기다려 주세요. 사진만 보며 들어도 괜찮아요.',
      };
    }
    return {
      greeting: '동글이에게 시원한 여름을 보내자!',
      greetingSub: '오늘은 상상력 연구소가 열리는 날이에요.',
      chip: '오늘의 모험',
      title: '어떤 여름을 선물할까?',
      body: '동글이도 여름에 신나게 놀고 싶대.\n우리가 동글이만의 여름을 만들어 주자.',
      art: 'friday',
      locked: false,
      primary: { label: '여름 만들러 가기', action: { kind: 'step', step: 'CREATE' } },
      secondary: null,
      noteTitle: '준비물 없이 아이의 생각으로 시작해요.',
      noteBody: '아이가 고른 놀이를 지켜봐 주세요. 완성한 선물은 모험록에 남아요.',
    };
  }

  // 기다리는 중
  if (focus.step === 'READ') {
    return {
      greeting: `${call}, 곧 모험이 시작돼!`,
      greetingSub: `${monthDayWeekday(focus.opensOn)}에 그림책 세계가 열려요.`,
      chip: '다음 모험',
      title: '월요일에 그림책이 열려요',
      body: `${adventureOrdinal(week)} 그림책은 「${story}」예요.\n월요일 아침부터 함께 읽을 수 있어요.`,
      art: 'cover',
      locked: true,
      primary: null,
      secondary: null,
      noteTitle: '모험은 월요일에 시작해요.',
      noteBody: '월요일 그림책, 수요일 편지, 금요일 상상력 연구소 순서로 열려요.',
    };
  }
  if (focus.step === 'TALK') {
    return {
      greeting: `${call}, 비밀 편지가 오고 있어!`,
      greetingSub: '수요일에 비밀 우체국에서 만나요.',
      chip: '다음 모험',
      title: '수요일에 편지가 도착해요',
      body: '동글이의 편지가 눈길을 달려오고 있어요.\n기다리는 동안 그림책을 다시 읽어 볼까요?',
      art: 'envelope',
      locked: true,
      primary: null,
      secondary: { label: '그림책 다시 읽기', action: { kind: 'step', step: 'READ' } },
      noteTitle: '오늘은 그림책을 끝까지 읽었어요.',
      noteBody: '아이에게 “동글이가 뭘 물어볼까?” 하고 가볍게 건네 보세요.',
    };
  }
  return {
    greeting: `${call}, 상상력 연구소가 곧 열려!`,
    greetingSub: '금요일에 상상력 연구소에서 만나요.',
    chip: '다음 모험',
    title: '금요일에 상상력 연구소가 열려요',
    body: '동글이에게 줄 여름 선물을 만들 거예요.\n기다리는 동안 편지를 다시 볼까요?',
    art: 'friday',
    locked: true,
    primary: null,
    secondary: { label: '편지 다시 보기', action: { kind: 'step', step: 'TALK' } },
    noteTitle: '오늘은 동글이와 이야기를 나눴어요.',
    noteBody: '아이에게 “동글이는 여름에 뭘 하고 싶을까?” 하고 물어 보세요.',
  };
}
