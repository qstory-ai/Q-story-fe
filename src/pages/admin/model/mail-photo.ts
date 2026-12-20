/**
 * 메일 사진 표시(BE MailHtml.PHOTO). 본문 칸에 [사진:키 옵션...]을 쓰면 그 자리에 올린 사진이 들어간다.
 * 옵션은 빈칸으로 나눠 아무 순서로 쓴다. 왼쪽·가운데·오른쪽은 정렬(기본 가운데), 10%~100%는 칸 폭 대비 크기(기본 원래 크기),
 * https 주소는 사진을 누르면 갈 곳이다. 글옆을 쓰면 바로 뒤 글 옆에 나란히 놓인다. 같은 줄에 사진 표시를 여럿 쓰면 한 줄에 나란히 놓인다. 키는 사진을 올릴 때 서버가 정한 영문 소문자·숫자 8자다. 모양 검사는 서버가 다시 한다.
 */
export const PHOTO_TYPES = ['image/png', 'image/jpeg', 'image/gif'];
export const MAX_PHOTO_BYTES = 2 * 1024 * 1024;
/** 가입 안내 메일 그림 자리 값. 빈 값은 시안 그림, none은 숨김, 그 밖은 올린 사진 키. */
export const SLOT_DEFAULT = '';
export const SLOT_NONE = 'none';

export type PhotoAlign = 'left' | 'center' | 'right';
/** width는 칸 폭 대비 %. null이면 원래 크기(칸보다 크면 칸 폭). */
/** side는 바로 뒤 글 옆에 두기(서버 글옆). 이때 width는 사진 칸 폭(20~70%, 기본 40%)으로 쓴다. */
export type PhotoLayout = { align: PhotoAlign; width: number | null; link: string | null; side: boolean };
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
const SIDE = '글옆';
const DEFAULT_LAYOUT: PhotoLayout = { align: 'center', width: null, link: null, side: false };

export const isPhotoKey = (value: string) => KEY.test(value);
export const isPhotoLink = (value: string) => LINK.test(value);

/** 옵션 낱말을 읽는다. 모르는 낱말이 있거나 같은 종류를 두 번 쓰면 null. 서버 PhotoMark.parse와 같다. */
export function parsePhotoOptions(options: string): PhotoLayout | null {
  let align: PhotoAlign | null = null;
  let width: number | null = null;
  let link: string | null = null;
  let side = false;
  for (const word of options.trim().split(/[ \t]+/).filter(Boolean)) {
    const w = WIDTH.exec(word);
    if (ALIGN_WORDS[word] && !align) align = ALIGN_WORDS[word];
    else if (w && width === null && Number(w[1]) >= 10) width = Number(w[1]);
    else if (LINK.test(word) && !link) link = word;
    else if (word === SIDE && !side) side = true;
    else return null;
  }
  return { align: align ?? 'center', width, link, side };
}

export function photoToken(key: string, layout: Partial<PhotoLayout> | string = {}) {
  const { align = 'center', width = null, link = null, side = false } = typeof layout === 'string' ? { link: layout } : layout;
  const url = link?.trim() ?? '';
  const parts = [`사진:${key}`];
  if (side) parts.push(SIDE);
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
      return `사진 표시 ${mark.trim()} 모양이 틀렸어요. [사진:키]에 왼쪽·가운데·오른쪽, 10~100%, https 주소, 글옆 중 필요한 것만 띄어 써 주세요.`;
    }
  }
  return '';
}

/** 틀린 옵션이 와도 기본 모양으로 그린다(서버와 같음). */
const markOf = (key: string, options: string): PhotoMark => ({ key, ...(parsePhotoOptions(options) ?? DEFAULT_LAYOUT) });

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

/** 옮기고 나서 맨 앞뒤 빈 줄과 셋 넘게 겹친 빈 줄을 줄인다. */
const tidy = (text: string) => text.replace(/^\n+/, '').replace(/\n+$/, '').replace(/\n{3,}/g, '\n\n');

/**
 * 본문 덩어리. 글 문단, 한 줄에 놓인 사진들(한 장이어도 된다), 글 옆 사진. 서버 MailHtml.units와 같은 규칙이다.
 * start는 원래 본문에서 덩어리가 시작하는 글자 위치, first와 index는 본문 전체에서 몇 번째 사진인지.
 */
export type PhotoUnit =
  | { kind: 'text'; text: string; start: number }
  | { kind: 'photos'; marks: PhotoMark[]; first: number; start: number }
  | { kind: 'side'; mark: PhotoMark; text: string; index: number; start: number };

type Piece = { kind: 'text'; text: string; start: number } | { kind: 'row'; marks: PhotoMark[]; start: number };

/**
 * 본문을 덩어리로 나눈다. 빈 줄로 문단을 나누고, 문단 안에서 사진 표시 앞뒤 글을 따로 둔다.
 * 사진 표시 사이에 빈칸만 있으면(같은 줄) 한 줄 사진으로 묶는다. 혼자 있는 사진에 글옆을 쓰면 바로 뒤 글과 짝을 짓는다.
 * 미리보기의 놓을 자리 번호(data-qs-gap)가 이 순서를 따른다.
 */
export function photoUnits(text: string): PhotoUnit[] {
  const units: PhotoUnit[] = [];
  let photo = 0;
  const blocks: { block: string; offset: number }[] = [];
  let from = 0;
  for (const split of text.matchAll(/\n{2,}/g)) {
    blocks.push({ block: text.slice(from, split.index), offset: from });
    from = (split.index ?? 0) + split[0].length;
  }
  blocks.push({ block: text.slice(from), offset: from });
  const textPiece = (raw: string, start: number): Piece => ({ kind: 'text', text: raw.trim(), start: start + (raw.length - raw.trimStart().length) });
  for (const { block, offset } of blocks) {
    if (!block.trim()) continue;
    const pieces: Piece[] = [];
    let at = 0;
    for (const match of block.matchAll(PHOTO)) {
      const start = match.index ?? 0;
      const between = block.slice(at, start);
      const last = pieces[pieces.length - 1];
      const mark = markOf(match[1], match[2]);
      if (last?.kind === 'row' && /^[ \t]*$/.test(between)) last.marks.push(mark);
      else {
        if (between.trim()) pieces.push(textPiece(between, offset + at));
        pieces.push({ kind: 'row', marks: [mark], start: offset + start });
      }
      at = start + match[0].length;
    }
    const rest = block.slice(at);
    if (rest.trim()) pieces.push(textPiece(rest, offset + at));
    for (let i = 0; i < pieces.length; i++) {
      const piece = pieces[i];
      const next = pieces[i + 1];
      if (piece.kind === 'text') units.push(piece);
      else if (piece.marks.length === 1 && piece.marks[0].side && next?.kind === 'text') {
        units.push({ kind: 'side', mark: piece.marks[0], text: next.text, index: photo++, start: piece.start });
        i++;
      } else {
        units.push({ kind: 'photos', marks: piece.marks, first: photo, start: piece.start });
        photo += piece.marks.length;
      }
    }
  }
  return units;
}

/** n번째 사진이 든 덩어리 번호와 그 덩어리 모양. 한 줄 사진이면 줄 안 사진 수도 준다. */
export function photoPlace(text: string, n: number) {
  const units = photoUnits(text);
  for (let unit = 0; unit < units.length; unit++) {
    const item = units[unit];
    if (item.kind === 'side' && item.index === n) return { unit, row: 1, side: true };
    if (item.kind === 'photos' && n >= item.first && n < item.first + item.marks.length) return { unit, row: item.marks.length, side: false, at: n - item.first };
  }
  return null;
}

/** 놓을 자리 k(k번째 덩어리 앞, 덩어리 수와 같으면 맨 끝)의 글자 위치. */
export function gapOffset(text: string, gap: number) {
  const units = photoUnits(text);
  return gap < units.length ? units[gap].start : text.length;
}

/** 옮기는 동안 목표 자리를 잡아 두는 글자. 본문에 쓸 일이 없는 제어 문자다. */
const MARKER = '\u0001';

function placeAtMarker(text: string, token: string, inline: boolean) {
  const at = text.indexOf(MARKER);
  if (at < 0) return text;
  const clean = text.slice(0, at) + text.slice(at + 1);
  if (inline) return clean.slice(0, at) + ' ' + token + clean.slice(at);
  return tidy(insertPhoto(clean, at, at, token).text);
}

/** n번째 사진 표시 글자 그대로. 다른 칸으로 옮길 때 쓴다. */
export function photoTokenAt(text: string, n: number) {
  const mark = nthMark(text, n);
  return mark ? text.slice(mark.start, mark.end) : null;
}

/** 놓을 자리 k에 사진 표시를 제 줄로 넣는다. 다른 칸에서 가져오거나 보관함에서 끌어온 사진에 쓴다. */
export function putPhotoAtGap(text: string, gap: number, token: string) {
  const at = gapOffset(text, gap);
  return tidy(insertPhoto(text, at, at, token).text);
}

/**
 * n번째 사진을 놓을 자리 k로 옮긴다. 자리에 표시 글자를 박아 두고 사진을 뺀 뒤 그 자리에 넣어서 빼는 동안 위치가 밀려도 맞는다.
 * 제자리(사진 덩어리 바로 앞이나 바로 뒤)에 놓으면 그대로 둔다.
 */
export function movePhotoTo(text: string, n: number, gap: number) {
  const mark = nthMark(text, n);
  const place = photoPlace(text, n);
  if (!mark || !place) return text;
  if (place.row === 1 && (gap === place.unit || (!place.side && gap === place.unit + 1))) return text;
  const at = gapOffset(text, gap);
  const token = text.slice(mark.start, mark.end);
  return placeAtMarker(removePhoto(text.slice(0, at) + MARKER + text.slice(at), n), token, false);
}

/** 사진 표시를 target번째 사진 바로 뒤 같은 줄에 붙인다. 한 줄 사진에서는 글옆이 뜻이 없어 뺀다. */
function rowToken(token: string) {
  const whole = PHOTO_WHOLE.exec(token);
  return whole ? photoToken(whole[1], { ...markOf(whole[1], whole[2]), side: false }) : token;
}

export function putPhotoBeside(text: string, target: number, token: string) {
  const mark = nthMark(text, target);
  if (!mark) return text;
  return text.slice(0, mark.end) + ' ' + rowToken(token) + text.slice(mark.end);
}

/** n번째 사진을 target번째 사진 옆(같은 줄)으로 옮긴다. */
export function joinPhoto(text: string, n: number, target: number) {
  const mark = nthMark(text, n);
  const goal = nthMark(text, target);
  if (!mark || !goal || n === target) return text;
  const marked = text.slice(0, goal.end) + MARKER + text.slice(goal.end);
  return placeAtMarker(removePhoto(marked, n), rowToken(text.slice(mark.start, mark.end)), true);
}

/** n번째 사진을 제 줄로 떼어 낸다. 한 줄 사진이나 글 사이에 있던 사진이 따로 한 덩어리가 된다. */
export function splitPhoto(text: string, n: number) {
  const mark = nthMark(text, n);
  if (!mark) return text;
  const before = text.slice(0, mark.start).replace(/[ \t]+$/, '');
  const after = text.slice(mark.end).replace(/^[ \t]+/, '');
  const lead = before === '' || before.endsWith('\n') ? '' : '\n';
  const tail = after === '' || after.startsWith('\n') ? '' : '\n';
  return before + lead + text.slice(mark.start, mark.end) + tail + after;
}

/**
 * 글옆 켜고 끄기. 켤 때는 사진을 제 줄로 떼고 바로 뒤가 빈 줄 넘어 글이면 빈 줄을 줄여 그 글과 짝이 되게 한다.
 */
export function setPhotoSide(text: string, n: number, side: boolean) {
  if (!side) return updatePhoto(text, n, { side: false });
  const next = updatePhoto(splitPhoto(text, n), n, { side: true });
  const mark = nthMark(next, n);
  if (!mark) return next;
  const rest = next.slice(mark.end);
  const gap = /^[ \t]*\n{2,}/.exec(rest);
  if (!gap || rest.slice(gap[0].length).startsWith('[사진:')) return next;
  return next.slice(0, mark.end) + '\n' + rest.slice(gap[0].length);
}

export function sizeLabel(bytes: number) {
  return bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)}MB` : `${Math.max(1, Math.round(bytes / 1024))}KB`;
}

/** 끌어다 놓기. 끌어온 것은 어느 칸 n번째 사진이거나 보관함 사진 표시, 놓는 곳은 어느 칸의 놓을 자리나 사진 위다. */
export const PHOTO_DRAG_TYPE = 'application/x-qstory-photo';
export type PhotoDragSource = { kind: 'mark'; field: string; n: number } | { kind: 'token'; token: string };
export type PhotoDropTarget = { kind: 'gap'; field: string; gap: number } | { kind: 'photo'; field: string; n: number };

export function readDragSource(raw: string): PhotoDragSource | null {
  try {
    const value = JSON.parse(raw) as PhotoDragSource;
    if (value?.kind === 'mark' && typeof value.field === 'string' && Number.isInteger(value.n)) return value;
    if (value?.kind === 'token' && typeof value.token === 'string' && PHOTO_WHOLE.test(value.token)) return value;
  } catch { /* 다른 곳에서 끌어온 글자 */ }
  return null;
}

/** 'intro:3' 같은 미리보기 표시를 칸과 번호로. */
export function parseSpot(value: string | null | undefined) {
  const match = value ? /^([A-Za-z0-9]+):(\d+)$/.exec(value) : null;
  return match ? { field: match[1], n: Number(match[2]) } : null;
}

/**
 * 놓기를 적용해 바뀐 칸만 돌려준다. 같은 칸 안이면 자리 옮기기나 한 줄로 붙이기, 다른 칸이면 원래 칸에서 빼고 새 칸에 넣는다.
 */
export function applyPhotoDrop(texts: Record<string, string>, source: PhotoDragSource, target: PhotoDropTarget): Record<string, string> {
  const goal = texts[target.field];
  if (goal === undefined) return {};
  const put = (text: string, token: string) => target.kind === 'gap' ? putPhotoAtGap(text, target.gap, token) : putPhotoBeside(text, target.n, token);
  if (source.kind === 'token') return { [target.field]: put(goal, source.token) };
  const from = texts[source.field];
  const token = from === undefined ? null : photoTokenAt(from, source.n);
  if (from === undefined || !token) return {};
  if (source.field === target.field) {
    return { [target.field]: target.kind === 'gap' ? movePhotoTo(from, source.n, target.gap) : joinPhoto(from, source.n, target.n) };
  }
  return { [source.field]: removePhoto(from, source.n), [target.field]: put(goal, token) };
}
