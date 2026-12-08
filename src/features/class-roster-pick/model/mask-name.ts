/**
 * 보호자 화면 출석표의 이름 가리기 - 가운데 글자를 *로 바꾼다(김서연 → 김*연, 이준 → 이*, 남궁민수 → 남**수).
 * 한 글자 이름은 그대로 둔다. 공백은 무시하고 글자 단위(서로게이트 쌍 포함)로 센다.
 */
export function maskName(name: string): string {
  const chars = Array.from(name.replace(/\s+/g, ''));
  if (chars.length <= 1) return chars.join('');
  if (chars.length === 2) return `${chars[0]}*`;
  return `${chars[0]}${'*'.repeat(chars.length - 2)}${chars[chars.length - 1]}`;
}
