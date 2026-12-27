/** 이보다 짧은 글은 한 줄에 들어가서 나누지 않는다. */
const ONE_LINE_MAX = 14;
/**
 * 앞 구절이 끝나는 말끝. 여기서 나누면 "너도 자야 하는데 / 더 놀고 싶었던 적 있어?"처럼 뜻이 끊기지 않는다.
 * 앞 묶음이 더 확실한 구절 끝이라 먼저 고른다. "놀고 싶었던"의 '고'처럼 뒤에 '싶'이 오면 구절 끝이 아니다.
 */
const STRONG_ENDINGS = ['는데', '지만', '면서', '니까', ',', '!', '.', '?'];
// '에'는 「남매 앞에 / 다리도 배도 없는 물길이」처럼 자리를 말하는 구절 끝이다(QA 12-15).
const WEAK_ENDINGS = ['데', '고', '서', '면', '에'];

/**
 * 큐돌이 질문 카드 글을 두 줄로 나눈다(QA 12-02). 브라우저에 맡기면 "더 / 놀고"처럼 뜻 중간에서 줄이 바뀌었다.
 * 이미 줄바꿈이 있거나 짧으면 그대로 둔다. 가운데 근처(25~75%)에 구절이 끝나는 자리가 있으면 거기서,
 * 없으면 두 줄 길이가 가장 비슷한 띄어쓰기에서 나눈다.
 * 문장이 둘 이상이면 문장 끝에서 먼저 줄을 바꾸고, 긴 문장만 다시 두 줄로 나눈다(QA 12-11 헨젤과 그레텔 2번째 질문).
 */
export function balanceQuestionLines(text: string): string {
  const trimmed = text.trim();
  if (trimmed.includes('\n') || trimmed.length <= ONE_LINE_MAX) return trimmed;
  const sentences = splitSentences(trimmed);
  if (sentences.length > 1) {
    return sentences
      .map((sentence) => (lineWidth(sentence) <= LINE_WIDTH_MAX ? sentence : splitToFit(sentence)))
      .join('\n');
  }
  return splitToFit(trimmed);
}

/**
 * 넓은 질문 카드(1102) 한 줄에 들어가는 글 너비(한글 한 글자 = 1). 큐돌이 그림을 뺀 글 칸은 약 718이다.
 * 예전에는 글자 수 24로 셌는데, 「“남매 앞에 다리도 배도 없는 물길이 있네.」(한글 18자)도 한 줄을 넘어
 * 브라우저가 「…배도 없는 / 물길이 있네.」로 줄을 바꿨다(QA 12-15). 그래서 한글 글자 너비로 센다.
 * 글자 크기 44에서는 17까지 한 줄에 들어간다. 17을 넘는 줄이 있으면 카드가 글자를 40으로 줄이고(questionCardFontSize),
 * 그러면 19까지 들어간다. 이 문장(18.8)은 44에서 713, 40에서 648로 재서 정했다(QA 12-18, 「남매 앞에 /」로 끊겼다).
 */
const LINE_WIDTH_MAX = 19;
const LINE_WIDTH_AT_44 = 17;

/** 질문 카드 글자 크기(1920 기준). 줄 하나라도 44에서 넘치면 40으로 줄여서 줄바꿈한 대로 보이게 한다. */
export function questionCardFontSize(text: string): 44 | 40 {
  return text.split('\n').some((line) => lineWidth(line) > LINE_WIDTH_AT_44) ? 40 : 44;
}

/**
 * 줄 너비 어림값. 띄어쓰기는 0.3, 문장부호·따옴표는 0.5, 나머지는 1로 센다.
 * 0.3을 여러 번 더하면 소수 오차가 쌓인다. 너비가 딱 19인 줄이 19.000000000000004가 되어
 * 넘친다고 보고 한 번 더 나눴다(QA 12-26 눈사람, 다섯 줄이 여섯 줄로 쪼개짐). 그래서 소수 첫째 자리로 반올림한다.
 */
export function lineWidth(text: string): number {
  let width = 0;
  for (const char of text) width += char === ' ' ? 0.3 : /[.,!?“”"‘’'…~]/.test(char) ? 0.5 : 1;
  return Math.round(width * 10) / 10;
}

/** 두 줄로 나누고, 그래도 넘치는 줄은 한 번 더 나눈다. 브라우저가 구절 가운데서 줄을 바꾸지 않게 하려는 것이다. */
function splitToFit(sentence: string): string {
  return splitInTwo(sentence)
    .split('\n')
    .map((line) => (lineWidth(line) <= LINE_WIDTH_MAX ? line : splitInTwo(line)))
    .join('\n');
}

/** ". ", "? ", "! " 뒤에서 문장을 나눈다. 닫는 따옴표는 앞 문장에 붙인다. */
function splitSentences(text: string): string[] {
  return text.split(/(?<=[.?!][”"’']?)\s+/).filter((sentence) => sentence.length > 0);
}

function splitInTwo(trimmed: string): string {
  if (trimmed.length <= ONE_LINE_MAX) return trimmed;
  const spaces: number[] = [];
  for (let i = 0; i < trimmed.length; i += 1) if (trimmed[i] === ' ') spaces.push(i);
  if (spaces.length === 0) return trimmed;
  const total = trimmed.length;
  const middle = total / 2;
  const nearMiddle = spaces.filter((at) => at >= total * 0.25 && at <= total * 0.75);
  const byMiddle = (a: number, b: number) => Math.abs(a - middle) - Math.abs(b - middle);
  const endsWith = (at: number, endings: string[]) =>
    endings.some((ending) => trimmed.slice(0, at).endsWith(ending)) && !trimmed.slice(at + 1).startsWith('싶');
  const clause = nearMiddle.filter((at) => endsWith(at, STRONG_ENDINGS)).sort(byMiddle)[0]
    ?? nearMiddle.filter((at) => endsWith(at, WEAK_ENDINGS)).sort(byMiddle)[0];
  const at = clause ?? [...spaces].sort(byMiddle)[0];
  return `${trimmed.slice(0, at)}\n${trimmed.slice(at + 1)}`;
}
