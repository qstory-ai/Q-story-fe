/** 이보다 짧은 글은 한 줄에 들어가서 나누지 않는다. */
const ONE_LINE_MAX = 14;
/**
 * 앞 구절이 끝나는 말끝. 여기서 나누면 "너도 자야 하는데 / 더 놀고 싶었던 적 있어?"처럼 뜻이 끊기지 않는다.
 * 앞 묶음이 더 확실한 구절 끝이라 먼저 고른다. "놀고 싶었던"의 '고'처럼 뒤에 '싶'이 오면 구절 끝이 아니다.
 */
const STRONG_ENDINGS = ['는데', '지만', '면서', '니까', ',', '!', '.', '?'];
const WEAK_ENDINGS = ['데', '고', '서', '면'];

/**
 * 큐돌이 질문 카드 글을 두 줄로 나눈다(QA 12-02). 브라우저에 맡기면 "더 / 놀고"처럼 뜻 중간에서 줄이 바뀌었다.
 * 이미 줄바꿈이 있거나 짧으면 그대로 둔다. 가운데 근처(30~70%)에 구절이 끝나는 자리가 있으면 거기서,
 * 없으면 두 줄 길이가 가장 비슷한 띄어쓰기에서 나눈다.
 */
export function balanceQuestionLines(text: string): string {
  const trimmed = text.trim();
  if (trimmed.includes('\n') || trimmed.length <= ONE_LINE_MAX) return trimmed;
  const spaces: number[] = [];
  for (let i = 0; i < trimmed.length; i += 1) if (trimmed[i] === ' ') spaces.push(i);
  if (spaces.length === 0) return trimmed;
  const total = trimmed.length;
  const middle = total / 2;
  const nearMiddle = spaces.filter((at) => at >= total * 0.3 && at <= total * 0.7);
  const byMiddle = (a: number, b: number) => Math.abs(a - middle) - Math.abs(b - middle);
  const endsWith = (at: number, endings: string[]) =>
    endings.some((ending) => trimmed.slice(0, at).endsWith(ending)) && !trimmed.slice(at + 1).startsWith('싶');
  const clause = nearMiddle.filter((at) => endsWith(at, STRONG_ENDINGS)).sort(byMiddle)[0]
    ?? nearMiddle.filter((at) => endsWith(at, WEAK_ENDINGS)).sort(byMiddle)[0];
  const at = clause ?? [...spaces].sort(byMiddle)[0];
  return `${trimmed.slice(0, at)}\n${trimmed.slice(at + 1)}`;
}
