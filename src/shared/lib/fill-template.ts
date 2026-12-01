/** 받침이 있는 한글로 끝나면 true. 한글이 아니면(영문 · 숫자) 받침 없는 쪽을 고른다(BE fill과 같은 규칙). */
function endsWithBatchim(word: string) {
  const code = (word.trim().at(-1) ?? '').charCodeAt(0) - 0xac00;
  return code >= 0 && code <= 11171 && code % 28 !== 0;
}

const VARIABLE = /\{([A-Za-z]+)(?::([^/{}]*)\/([^/{}]*))?\}/g;

export type TemplateVars = Record<string, string | number | null | undefined>;

/**
 * DB 문구의 {변수}를 채운다. {name:이/가}처럼 쓰면 앞 낱말 받침에 맞춰 조사를 고른다.
 * 모르는 변수는 빈 글로 채우고 남는 빈칸은 하나로 줄인다. 채운 값 안의 { }는 다시 풀지 않는다.
 */
export function fillTemplate(template: string, vars: TemplateVars) {
  return template
    .replace(VARIABLE, (_, name: string, batchim?: string, plain?: string) => {
      const raw = vars[name];
      const value = (raw === null || raw === undefined ? '' : String(raw)).trim();
      if (!value || batchim === undefined) return value;
      return value + (endsWithBatchim(value) ? batchim : plain ?? '');
    })
    .replace(/ {2,}/g, ' ')
    .trim();
}
