/**
 * 메일 사진 표시(BE MailHtml.PHOTO). 본문 칸에 [사진:키] 또는 [사진:키 https://주소]를 쓰면 그 자리에 올린 사진이 들어간다.
 * 키는 사진을 올릴 때 서버가 정한 영문 소문자·숫자 8자다. 모양 검사는 서버가 다시 한다.
 */
export const PHOTO_TYPES = ['image/png', 'image/jpeg', 'image/gif'];
export const MAX_PHOTO_BYTES = 2 * 1024 * 1024;
/** 가입 안내 메일 그림 자리 값. 빈 값은 시안 그림, none은 숨김, 그 밖은 올린 사진 키. */
export const SLOT_DEFAULT = '';
export const SLOT_NONE = 'none';

const PHOTO = /\[사진:([a-z0-9]{8})(?:[ \t]+(https:\/\/[^\s<>"'\]]+))?\]/g;
const PHOTO_MARK = /\[사진:[^\]\n]*\]?/g;
const KEY = /^[a-z0-9]{8}$/;

export const isPhotoKey = (value: string) => KEY.test(value);

export function photoToken(key: string, link = '') {
  const url = link.trim();
  return url ? `[사진:${key} ${url}]` : `[사진:${key}]`;
}

export function photoFileProblem(file: File) {
  if (!PHOTO_TYPES.includes(file.type)) return 'PNG, JPG, GIF 사진만 올릴 수 있어요. WEBP는 메일 앱에서 안 보일 수 있어요.';
  if (file.size > MAX_PHOTO_BYTES) return '사진은 2MB까지 올릴 수 있어요.';
  return '';
}

/** 모양이 틀린 사진 표시. 그대로 두면 메일에 글자로 찍힌다. 없으면 빈 문자열. */
export function photoMarkProblem(text: string) {
  for (const match of text.matchAll(PHOTO_MARK)) {
    const mark = match[0];
    PHOTO.lastIndex = 0;
    const whole = PHOTO.exec(mark);
    if (!whole || whole[0] !== mark) return `사진 표시 ${mark.trim()} 모양이 틀렸어요. [사진:키] 또는 [사진:키 https://주소]로 써 주세요.`;
  }
  return '';
}

export type PhotoPiece = { kind: 'text'; text: string } | { kind: 'photo'; key: string; link: string | null };

/** 문단 하나를 글과 사진 조각으로 나눈다. 미리보기가 서버와 같은 자리에 사진을 그리려고 쓴다. */
export function splitPhotos(block: string): PhotoPiece[] {
  const pieces: PhotoPiece[] = [];
  let at = 0;
  for (const match of block.matchAll(PHOTO)) {
    const start = match.index ?? 0;
    const before = block.slice(at, start).trim();
    if (before) pieces.push({ kind: 'text', text: before });
    pieces.push({ kind: 'photo', key: match[1], link: match[2] ?? null });
    at = start + match[0].length;
  }
  const rest = block.slice(at).trim();
  if (rest) pieces.push({ kind: 'text', text: rest });
  return pieces;
}

export function photoKeysIn(text: string) {
  return [...new Set([...text.matchAll(PHOTO)].map(match => match[1]))];
}

/**
 * 커서 자리에 사진 표시를 넣는다. 사진은 문단 사이에 오는 게 자연스러워서 앞뒤에 줄바꿈을 맞춰 준다.
 * 돌려주는 caret은 넣은 표시 바로 뒤.
 */
export function insertPhoto(text: string, start: number, end: number, token: string) {
  const before = text.slice(0, start);
  const after = text.slice(end);
  const lead = before === '' || before.endsWith('\n') ? '' : '\n';
  const tail = after === '' || after.startsWith('\n') ? '' : '\n';
  const next = `${before}${lead}${token}${tail}${after}`;
  return { text: next, caret: before.length + lead.length + token.length };
}

export function sizeLabel(bytes: number) {
  return bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)}MB` : `${Math.max(1, Math.round(bytes / 1024))}KB`;
}
