import { copyFiller, mergeCopy, type ActivityContent } from '@/entities/story-activity';
import { childGivenName } from '@/shared/lib';

/**
 * 독서 전 활동 안내 문구(피그마 「수정안」 독서 전01~10). 대화 내용은 실제 인식·응답으로 채운다.
 * react-native를 import하지 않는다(테스트가 그대로 읽는다).
 */

/** DB 활동 문구(PRE_READING)로 바꿀 수 있는 글. {title}은 책 제목, {buddy} · {hero}는 이야기 변수다. */
export const PRE_READING_COPY = {
  introTitle: '책 읽기 전 활동',
  introGuide: '표지를 보고 어떤 이야기가 펼쳐질지 상상해 볼까요?',
  closing1: '동화 속에서는\n어떤 이야기가 펼쳐질까?',
  closing2: '한 번 만나러 가보자!',
  doneTitle: '책 읽기 전 활동 완료',
  // 시안 10번은 1번과 같은 글이었는데, 끝난 화면에서 처음 안내가 다시 들려 어색하다는 QA(12-02)로 바꿨다.
  doneGuide: '상상한 이야기가 맞는지 책에서 확인해 볼까요?',
};

export function preReadingCopy(content: ActivityContent | null | undefined, vars: { title?: string | null } = {}) {
  const merged = mergeCopy(PRE_READING_COPY, content?.PRE_READING);
  const fill = copyFiller(content);
  const result = { ...merged };
  for (const key of Object.keys(result) as (keyof typeof PRE_READING_COPY)[]) result[key] = fill(merged[key], { title: vars.title ?? '' });
  return result;
}

/** 버튼과 마이크 안내. DB를 못 읽을 때도 나와야 해서 코드에만 둔다. */
export const preReadingScript = {
  startLabel: '활동 시작하기',
  prompt: '표지를 보니 어떤 생각이 들어?',
  micHint: '눌러서 이야기해 줘!',
  listeningHint: '이야기를 듣는 중이야',
  speakLabel: '말하기',
  stopLabel: '그만하기',
  readLabel: '책 읽기',
  resumeLabel: '이어 하기',
  libraryLabel: '서재로',
} as const;

function lastHangulCode(text: string): number | null {
  const last = text.at(-1);
  if (!last) return null;
  const code = last.charCodeAt(0);
  return code >= 0xac00 && code <= 0xd7a3 ? code : null;
}

/**
 * 첫 질문. 시안의 "00아" 자리에 아이 이름을 넣는다(받침이 없으면 "야").
 * 이름을 모르면 부르는 말을 빼고 묻는다.
 */
export function askLine(childName?: string | null): string {
  const name = childGivenName(childName);
  if (!name) return '표지를 보니 앞으로\n어떤 이야기가 전개될 것 같아?';
  const code = lastHangulCode(name);
  const call = code === null ? name : `${name}${(code - 0xac00) % 28 === 0 ? '야' : '아'}`;
  return `표지를 보니 ${call}, 앞으로\n어떤 이야기가 전개될 것 같아?`;
}
