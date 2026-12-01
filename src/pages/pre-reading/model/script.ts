/**
 * 독서 전 활동 안내 문구(피그마 「수정안」 독서 전01~10). 대화 내용은 실제 인식·응답으로 채운다.
 * react-native를 import하지 않는다(테스트가 그대로 읽는다).
 */
export const preReadingScript = {
  introTitle: '책 읽기 전 활동',
  introGuide: '표지를 보고 어떤 이야기가 펼쳐질지 상상해 볼까요?',
  startLabel: '활동 시작하기',
  prompt: '표지를 보니 어떤 생각이 들어?',
  micHint: '눌러서 이야기해 줘!',
  listeningHint: '이야기를 듣는 중이야',
  speakLabel: '말하기',
  stopLabel: '그만하기',
  closing1: '동화 속에서는\n어떤 이야기가 펼쳐질까?',
  closing2: '한 번 만나러 가보자!',
  doneTitle: '책 읽기 전 활동 완료',
  // 시안 10번 화면의 안내 글은 1번과 같다.
  doneGuide: '표지를 보고 어떤 이야기가 펼쳐질지 상상해 볼까요?',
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
  const name = childName?.trim();
  if (!name) return '표지를 보니 앞으로\n어떤 이야기가 전개될 것 같아?';
  const code = lastHangulCode(name);
  const call = code === null ? name : `${name}${(code - 0xac00) % 28 === 0 ? '야' : '아'}`;
  return `표지를 보니 ${call}, 앞으로\n어떤 이야기가 전개될 것 같아?`;
}
