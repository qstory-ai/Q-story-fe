import { childGivenName, hasKoreanBatchim } from '@/shared/lib';

export { hasKoreanBatchim };

const DEFAULT_CHILD_NAME = '친구';

function endsWithHangul(text: string): boolean {
  const code = text.at(-1)?.charCodeAt(0);
  return code !== undefined && code >= 0xac00 && code <= 0xd7a3;
}

/** 아이를 부르는 말(민서야). 세 글자 이름은 성을 빼고 부른다(childGivenName). */
export function childCall(childName: string) {
  const name = childGivenName(childName) || DEFAULT_CHILD_NAME;
  if (!endsWithHangul(name)) {
    return name;
  }
  return `${name}${hasKoreanBatchim(name) ? '아' : '야'}`;
}

export function personalizeStoryText(text: string, childName: string) {
  const name = childGivenName(childName) || DEFAULT_CHILD_NAME;
  return text
    .replaceAll('{child_name}', name)
    .replaceAll('{child_call}', childCall(name));
}
