/**
 * 메일 사진 표시(BE MailHtml.PHOTO). 본문 칸에 [사진:키 옵션...]을 쓰면 그 자리에 올린 사진이 들어간다.
 * 옵션은 빈칸으로 나눠 아무 순서로 쓴다. 왼쪽·가운데·오른쪽은 정렬(기본 가운데), 10%~100%는 칸 폭 대비 크기(기본 원래 크기),
 * https 주소는 사진을 누르면 갈 곳이다. 키는 사진을 올릴 때 서버가 정한 영문 소문자·숫자 8자다. 모양 검사는 서버가 다시 한다.
 */
export const PHOTO_TYPES = ['image/png', 'image/jpeg', 'image/gif'];
export const MAX_PHOTO_BYTES = 2 * 1024 * 1024;
/** 가입 안내 메일 그림 자리 값. 빈 값은 시안 그림, none은 숨김, 그 밖은 올린 사진 키. */
export const SLOT_DEFAULT = '';
export const SLOT_NONE = 'none';

export type PhotoAlign = 'left' | 'center' | 'right';
/** width는 칸 폭 대비 %. null이면 원래 크기(칸보다 크면 칸 폭). */
export type PhotoLayout = { align: PhotoAlign; width: number | null; link: string | null };
export type PhotoMark = PhotoLayout & { key: string };

export const PHOTO_ALIGNS: { value: PhotoAlign; label: string }[] = [
  { value: 'left', label: '왼쪽' }, { value: 'center', label: '가운데' }, { value: 'right', label: '오른쪽' },
];
export const PHOTO_WIDTHS: { value: number | null; label: string }[] = [
  { value: null, label: '원래 크기' }, { value: 100, label: '칸 폭 100%' }, { value: 75, label: '75%' }, { value: 50, label: '50%' }, { value: 30, label: '30%' },
];

const PHOTO = /\[사진:([a-z0-9]{8})((?:[ \t]+[^\s\]]+)*)[ \t]*\]/g;
/** 표시 하나가 통째로 맞는지 볼 때 쓴다. g 없이 따로 둬야 PHOTO의 lastIndex를 건드리지 않는다. */
const PHOTO_WHOLE = new RegExp(`^${PHOTO.source}$`);
const PHOTO_MARK = /\[사진:[^\]\n]*\]?/g;
const LINK = /^https:\/\/[^\s<>"'\]]+$/;
const WIDTH = /^([1-9][0-9]?|100)%$/;
const KEY = /^[a-z0-9]{8}$/;
const ALIGN_WORDS: Record<string, PhotoAlign> = { 왼쪽: 'left', 가운데: 'center', 오른쪽: 'right' };
const ALIGN_LABEL: Record<PhotoAlign, string> = { left: '왼쪽', center: '가운데', right: '오른쪽' };

export const isPhotoKey = (value: string) => KEY.test(value);
export const isPhotoLink = (value: string) => LINK.test(value);

/** 옵션 낱말을 읽는다. 모르는 낱말이 있거나 같은 종류를 두 번 쓰면 null. 서버 PhotoMark.parse와 같다. */
export function parsePhotoOptions(options: string): PhotoLayout | null {
  let align: PhotoAlign | null = null;
  let width: number | null = null;
  let link: string | null = null;
  for (const word of options.trim().split(/[ \t]+/).filter(Boolean)) {
    const w = WIDTH.exec(word);
    if (ALIGN_WORDS[word] && !align) align = ALIGN_WORDS[word];
    else if (w && width === null && Number(w[1]) >= 10) width = Number(w[1]);
    else if (LINK.test(word) && !link) link = word;
    else return null;
  }
  return { align: align ?? 'center', width, link };
}

export function photoToken(key: string, layout: Partial<PhotoLayout> | string = {}) {
  const { align = 'center', width = null, link = null } = typeof layout === 'string' ? { link: layout } : layout;
  const url = link?.trim() ?? '';
  const parts = [`사진:${key}`];
  if (align !== 'center') parts.push(ALIGN_LABEL[align]);
  if (width !== null) parts.push(`${width}%`);
  if (url) parts.push(url);
  return `[${parts.join(' ')}]`;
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
    const whole = PHOTO_WHOLE.exec(mark);
    if (!whole || !parsePhotoOptions(whole[2])) {
      return `사진 표시 ${mark.trim()} 모양이 틀렸어요. [사진:키]에 왼쪽·가운데·오른쪽, 10~100%, https 주소 중 필요한 것만 띄어 써 주세요.`;
    }
  }
  return '';
}

/** 틀린 옵션이 와도 기본 모양으로 그린다(서버와 같음). */
const markOf = (key: string, options: string): PhotoMark => ({ key, ...(parsePhotoOptions(options) ?? { align: 'center', width: null, link: null }) });

export type PhotoPiece = { kind: 'text'; text: string } | ({ kind: 'photo' } & PhotoMark);

/** 문단 하나를 글과 사진 조각으로 나눈다. 미리보기가 서버와 같은 자리에 사진을 그리려고 쓴다. */
export function splitPhotos(block: string): PhotoPiece[] {
  const pieces: PhotoPiece[] = [];
  let at = 0;
  for (const match of block.matchAll(PHOTO)) {
    const start = match.index ?? 0;
    const before = block.slice(at, start).trim();
    if (before) pieces.push({ kind: 'text', text: before });
    pieces.push({ kind: 'photo', ...markOf(match[1], match[2]) });
    at = start + match[0].length;
  }
  const rest = block.slice(at).trim();
  if (rest) pieces.push({ kind: 'text', text: rest });
  return pieces;
}

export function photoKeysIn(text: string) {
  return [...new Set([...text.matchAll(PHOTO)].map(match => match[1]))];
}

/** 본문에 든 사진 표시들. 나온 순서대로. n번째 사진을 옮기거나 고칠 때 이 순서를 쓴다. */
export function photoMarksIn(text: string): PhotoMark[] {
  return [...text.matchAll(PHOTO)].map(match => markOf(match[1], match[2]));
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

/** n번째 사진 표시의 자리(글자 위치). */
function nthMark(text: string, n: number) {
  const match = [...text.matchAll(PHOTO)][n];
  return match ? { start: match.index ?? 0, end: (match.index ?? 0) + match[0].length, key: match[1], options: match[2] } : null;
}

/** n번째 사진의 정렬·크기·링크를 바꾼다. */
export function updatePhoto(text: string, n: number, patch: Partial<PhotoLayout>) {
  const mark = nthMark(text, n);
  if (!mark) return text;
  const next = { ...markOf(mark.key, mark.options), ...patch };
  return text.slice(0, mark.start) + photoToken(mark.key, next) + text.slice(mark.end);
}

/** n번째 사진을 뺀다. 표시만 있던 줄은 줄째 지우고 빈 줄이 셋 넘게 겹치지 않게 한다. */
export function removePhoto(text: string, n: number) {
  const mark = nthMark(text, n);
  if (!mark) return text;
  const lineStart = text.lastIndexOf('\n', mark.start - 1) + 1;
  const lineEndAt = text.indexOf('\n', mark.end);
  const lineEnd = lineEndAt < 0 ? text.length : lineEndAt;
  const alone = !text.slice(lineStart, mark.start).trim() && !text.slice(mark.end, lineEnd).trim();
  const next = !alone ? text.slice(0, mark.start) + text.slice(mark.end)
    : lineEndAt >= 0 ? text.slice(0, lineStart) + text.slice(lineEnd + 1)
      : text.slice(0, Math.max(0, lineStart - 1));
  return tidy(next.replace(/[ \t]+\n/g, '\n'));
}

/**
 * n번째 사진을 한 줄 위나 아래로 옮긴다. 글과 같은 줄에 있던 사진은 먼저 제 줄로 떼어 낸다.
 * 빈 줄(문단 나눔)은 건너뛰고 글이 있는 줄 하나를 넘는다. 더 갈 곳이 없으면 글을 그대로 돌려준다.
 */
export function movePhoto(text: string, n: number, direction: -1 | 1) {
  const mark = nthMark(text, n);
  if (!mark) return text;
  const token = text.slice(mark.start, mark.end);
  const lineStart = text.lastIndexOf('\n', mark.start - 1) + 1;
  const lineEndAt = text.indexOf('\n', mark.end);
  const lineEnd = lineEndAt < 0 ? text.length : lineEndAt;
  const before = text.slice(lineStart, mark.start).trim();
  const after = text.slice(mark.end, lineEnd).trim();
  const above = text.slice(0, lineStart).split('\n');
  const below = text.slice(lineEnd + (lineEndAt < 0 ? 0 : 1)).split('\n');
  if (lineStart === 0) above.length = 0; else above.pop();
  if (lineEndAt < 0) below.length = 0;
  // 사진 줄 위아래 줄들. 같은 줄에 있던 글은 제 줄로 남긴다.
  const top = before ? [...above, before] : above;
  const bottom = after ? [after, ...below] : below;
  if (direction < 0) {
    let at = top.length - 1;
    while (at >= 0 && !top[at].trim()) at--;
    if (at < 0) return text;
    return tidy([...top.slice(0, at), token, ...top.slice(at), ...bottom].join('\n'));
  }
  let at = 0;
  while (at < bottom.length && !bottom[at].trim()) at++;
  if (at >= bottom.length) return text;
  return tidy([...top, ...bottom.slice(0, at + 1), token, ...bottom.slice(at + 1)].join('\n'));
}

/** 옮기고 나서 맨 앞 빈 줄과 셋 넘게 겹친 빈 줄을 줄인다. */
const tidy = (text: string) => text.replace(/^\n+/, '').replace(/\n{3,}/g, '\n\n');

export function sizeLabel(bytes: number) {
  return bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)}MB` : `${Math.max(1, Math.round(bytes / 1024))}KB`;
}
