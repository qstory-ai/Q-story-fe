import { createContext, useCallback, useContext, useEffect, useId, useMemo, useRef, useState, type DragEvent, type ReactNode } from 'react';
import { AdminMailApiError, fetchMailPhoto, listMailPhotos, uploadMailPhoto, type MailPhoto } from '@/entities/admin-mail';
import {
  PHOTO_ALIGNS, PHOTO_DRAG_TYPE, PHOTO_TYPES, PHOTO_WIDTHS, SLOT_DEFAULT, SLOT_NONE, joinPhoto, movePhoto, photoFileProblem, photoMarksIn, photoPlace, photoToken,
  readDragSource, removePhoto, setPhotoSide, sizeLabel, splitPhoto, updatePhoto,
  type PhotoAlign, type PhotoDragSource, type PhotoMark,
} from '../model/mail-photo';

/**
 * 메일에 넣을 사진 보관함. 홍보 메일, 가입 안내 메일, 이벤트 블록이 같은 목록을 쓴다.
 * 사진 파일은 로그인 토큰이 있어야 열려서 fetch로 받아 blob 주소로 보여 준다. 한 번 받은 사진은 화면을 떠날 때까지 다시 받지 않는다.
 */
type PhotoStore = {
  photos: MailPhoto[] | null;
  error: string;
  upload: (file: File, name: string) => Promise<MailPhoto>;
  url: (key: string) => Promise<string>;
};

const PhotoContext = createContext<PhotoStore | null>(null);

export function MailPhotoProvider({ token, children }: { token: string; children: ReactNode }) {
  const [photos, setPhotos] = useState<MailPhoto[] | null>(null);
  const [error, setError] = useState('');
  const urls = useRef(new Map<string, Promise<string>>());

  useEffect(() => {
    const controller = new AbortController();
    listMailPhotos(token, controller.signal).then(list => { setPhotos(list); setError(''); })
      .catch(cause => { if (!controller.signal.aborted) setError(cause instanceof AdminMailApiError && cause.message ? cause.message : '사진 목록을 불러오지 못했어요.'); });
    return () => controller.abort();
  }, [token]);

  useEffect(() => {
    const cache = urls.current;
    return () => {
      for (const pending of cache.values()) void pending.then(url => URL.revokeObjectURL(url), () => undefined);
      cache.clear();
    };
  }, [token]);

  const url = useCallback((key: string) => {
    let pending = urls.current.get(key);
    if (!pending) {
      pending = fetchMailPhoto(token, key).then(blob => URL.createObjectURL(blob));
      pending.catch(() => urls.current.delete(key));
      urls.current.set(key, pending);
    }
    return pending;
  }, [token]);

  const upload = useCallback(async (file: File, name: string) => {
    const saved = await uploadMailPhoto(token, file, name);
    // 방금 올린 파일은 이미 손에 있으니 다시 받지 않는다.
    urls.current.set(saved.key, Promise.resolve(URL.createObjectURL(file)));
    setPhotos(current => [saved, ...(current ?? []).filter(item => item.key !== saved.key)]);
    return saved;
  }, [token]);

  const value = useMemo(() => ({ photos, error, upload, url }), [photos, error, upload, url]);
  return <PhotoContext.Provider value={value}>{children}</PhotoContext.Provider>;
}

export function useMailPhotos() {
  const store = useContext(PhotoContext);
  if (!store) throw new Error('MailPhotoProvider 밖에서 사진 보관함을 쓸 수 없어요.');
  return store;
}

/** 사진 한 장의 blob 주소. 받는 중이거나 실패하면 null. */
export function usePhotoUrl(key: string | null) {
  const { url } = useMailPhotos();
  const [value, setValue] = useState<{ key: string; url: string | null } | null>(null);
  useEffect(() => {
    if (!key) return;
    let alive = true;
    url(key).then(next => { if (alive) setValue({ key, url: next }); }, () => { if (alive) setValue({ key, url: null }); });
    return () => { alive = false; };
  }, [key, url]);
  return key && value?.key === key ? value.url : null;
}

export function PhotoThumb({ photoKey, alt = '' }: { photoKey: string; alt?: string }) {
  const src = usePhotoUrl(photoKey);
  return src ? <img className="qa-photo-thumb" src={src} alt={alt} /> : <span className="qa-photo-thumb qa-photo-thumb-empty" aria-hidden="true" />;
}

/** 끌기 시작. 보관함 사진은 글자로도 실어 본문 칸에 바로 놓아도 표시가 들어가게 한다. */
export function startPhotoDrag(dataTransfer: DataTransfer, source: PhotoDragSource) {
  dataTransfer.setData(PHOTO_DRAG_TYPE, JSON.stringify(source));
  if (source.kind === 'token') dataTransfer.setData('text/plain', source.token);
  dataTransfer.effectAllowed = source.kind === 'token' ? 'copy' : 'move';
}

/** 끄는 중에는 getData를 못 읽어서 종류(types)로만 우리 사진인지 본다. */
export const isPhotoDrag = (dataTransfer: DataTransfer | null) => !!dataTransfer && Array.from(dataTransfer.types).includes(PHOTO_DRAG_TYPE);
export const dropSource = (dataTransfer: DataTransfer | null) => dataTransfer ? readDragSource(dataTransfer.getData(PHOTO_DRAG_TYPE)) : null;

/** 화면 어디서든 사진을 끄는 중인지. 끄는 동안만 놓을 자리를 보여 준다. */
export function usePhotoDragging() {
  const [dragging, setDragging] = useState(false);
  useEffect(() => {
    const start = (event: globalThis.DragEvent) => { if (isPhotoDrag(event.dataTransfer)) setDragging(true); };
    const stop = () => setDragging(false);
    window.addEventListener('dragstart', start);
    window.addEventListener('dragend', stop);
    window.addEventListener('drop', stop);
    return () => { window.removeEventListener('dragstart', start); window.removeEventListener('dragend', stop); window.removeEventListener('drop', stop); };
  }, []);
  return dragging;
}

/** 놓을 수 있는 곳에 붙이는 끌기 처리. over는 그 위에 끌고 있는지. */
export function useDropZone(onDrop: (source: PhotoDragSource) => void) {
  const [over, setOver] = useState(false);
  const props = {
    onDragOver: (event: DragEvent) => { if (isPhotoDrag(event.dataTransfer)) { event.preventDefault(); setOver(true); } },
    onDragLeave: () => setOver(false),
    onDrop: (event: DragEvent) => {
      setOver(false);
      const source = dropSource(event.dataTransfer);
      if (!source) return;
      event.preventDefault();
      onDrop(source);
    },
  };
  return { over, props };
}

/** 덩어리 사이 놓을 자리. 사진을 끄는 동안만 점선 칸으로 보인다. */
export function DropGap({ active, label, onDrop }: { active: boolean; label: string; onDrop: (source: PhotoDragSource) => void }) {
  const { over, props } = useDropZone(onDrop);
  return <div className={`qa-drop-gap${active ? ' qa-drop-gap-active' : ''}${over ? ' qa-drop-over' : ''}`} aria-hidden="true" title={label} {...props} />;
}

/**
 * 미리보기 안 사진. 서버처럼 정렬하고 크기를 정했으면 칸 폭 대비로, 아니면 원래 크기로 두되 칸보다 크면 줄인다.
 * cell이면 한 줄 사진이나 글 옆 사진 칸이라 칸을 꽉 채운다. drag를 주면 끌어서 옮기고, 다른 사진을 이 위에 놓으면 한 줄로 붙는다.
 * 링크가 있으면 감싼다. children은 사진 아래에 붙는 조정 버튼 자리.
 */
export function PreviewPhoto({ mark, children, cell = false, drag }: {
  mark: PhotoMark; children?: ReactNode; cell?: boolean;
  drag?: { source: PhotoDragSource; onDrop: (source: PhotoDragSource) => void };
}) {
  const src = usePhotoUrl(mark.key);
  const known = useMailPhotos().photos?.some(item => item.key === mark.key) ?? true;
  const { over, props } = useDropZone(source => drag?.onDrop(source));
  if (!known) return <div className="qa-mail-photo"><p className="qa-mail-photo-missing">[없는 사진: {mark.key}]</p>{children}</div>;
  const img = src ? <img src={src} alt="" draggable={false} style={{ width: cell ? '100%' : mark.width ? `${mark.width}%` : 'auto' }} />
    : <span className="qa-mail-muted">사진을 불러오고 있어요…</span>;
  const body = mark.link ? <a href={mark.link} target="_blank" rel="noreferrer" draggable={false} onClick={event => { if (drag) event.preventDefault(); }}>{img}</a> : img;
  return <div className={`qa-mail-photo${cell ? ' qa-mail-photo-cell' : ''}`} style={{ textAlign: cell ? 'center' : mark.align }}>
    {drag
      ? <div className={`qa-mail-photo-drag${over ? ' qa-drop-over' : ''}`} draggable title="끌어서 옮기기. 다른 사진 위에 놓으면 한 줄로 나란히 놓여요."
        onDragStart={event => startPhotoDrag(event.dataTransfer, drag.source)} {...props}>{body}</div>
      : body}
    {children}
  </div>;
}

const SIDE_WIDTHS = [30, 40, 50, 60];

/**
 * 본문 n번째 사진의 자리·정렬·크기 조정. 글을 직접 고치지 않아도 [사진:키 ...] 표시를 바꿔 준다.
 * 위로·아래로는 글이 있는 줄 하나씩 넘는다(빈 줄은 건너뜀). 글 옆은 바로 뒤 글과 나란히 놓고,
 * 앞 사진과 한 줄로는 바로 앞 사진 옆에 붙인다. 한 줄 사진은 줄에서 떼어 따로 놓을 수 있다.
 */
export function PhotoControls({ text, index, mark, onChange, label }: {
  text: string; index: number; mark: PhotoMark; onChange: (next: string) => void; label: string;
}) {
  const up = movePhoto(text, index, -1);
  const down = movePhoto(text, index, 1);
  const place = photoPlace(text, index);
  const before = index > 0 ? photoPlace(text, index - 1) : null;
  const inRow = !!place && place.row > 1;
  const joined = !!before && !!place && before.unit === place.unit;
  const sideOn = mark.side;
  return <div className="qa-photo-controls" role="group" aria-label={`${label} 조정`}>
    <button type="button" disabled={up === text} onClick={() => onChange(up)} aria-label={`${label} 위로`}>↑ 위로</button>
    <button type="button" disabled={down === text} onClick={() => onChange(down)} aria-label={`${label} 아래로`}>↓ 아래로</button>
    {/* 글 옆 사진은 서버가 오른쪽만 따로 보고 나머지는 왼쪽에 둔다. */}
    <select aria-label={`${label} 정렬`} value={sideOn && mark.align !== 'right' ? 'left' : mark.align}
      onChange={event => onChange(updatePhoto(text, index, { align: event.target.value as PhotoAlign }))}>
      {PHOTO_ALIGNS.filter(item => !sideOn || item.value !== 'center').map(item => <option key={item.value} value={item.value}>{sideOn ? `사진 ${item.label}` : item.label}</option>)}
    </select>
    <select aria-label={`${label} 크기`} value={mark.width === null ? '' : String(mark.width)}
      onChange={event => onChange(updatePhoto(text, index, { width: event.target.value ? Number(event.target.value) : null }))}>
      {sideOn
        ? <><option value="">사진 칸 40%</option>{SIDE_WIDTHS.filter(value => value !== 40).map(value => <option key={value} value={String(value)}>사진 칸 {value}%</option>)}</>
        : PHOTO_WIDTHS.map(item => <option key={item.label} value={item.value === null ? '' : String(item.value)}>{item.label}</option>)}
      {mark.width !== null && !(sideOn ? SIDE_WIDTHS : PHOTO_WIDTHS.map(item => item.value)).includes(mark.width) && <option value={String(mark.width)}>{mark.width}%</option>}
    </select>
    <label className="qa-photo-side"><input type="checkbox" checked={sideOn} disabled={inRow}
      onChange={event => onChange(setPhotoSide(text, index, event.target.checked))} aria-label={`${label} 글 옆에 두기`} />글 옆에</label>
    {index > 0 && !joined && <button type="button" onClick={() => onChange(joinPhoto(text, index, index - 1))} aria-label={`${label} 앞 사진과 한 줄로`}>앞 사진과 한 줄로</button>}
    {inRow && <button type="button" onClick={() => onChange(splitPhoto(text, index))} aria-label={`${label} 줄에서 떼기`}>줄에서 떼기</button>}
    <button type="button" onClick={() => onChange(removePhoto(text, index))} aria-label={`${label} 빼기`}>빼기</button>
  </div>;
}

/** 본문 칸 아래에 붙는 사진 목록. 칸에 든 사진마다 작은 그림과 조정 버튼을 보여 준다. 사진이 없으면 아무것도 안 그린다. */
export function PhotoMarkList({ text, onChange, field }: { text: string; onChange: (next: string) => void; field: string }) {
  const marks = photoMarksIn(text);
  const { photos } = useMailPhotos();
  if (!marks.length) return null;
  return <ol className="qa-photo-marks" aria-label={`${field}에 든 사진`}>
    {marks.map((mark, index) => {
      const name = photos?.find(photo => photo.key === mark.key)?.name || mark.key;
      return <li key={`${index}-${mark.key}`}>
        <PhotoThumb photoKey={mark.key} alt={name} />
        <span className="qa-photo-meta"><strong>{index + 1}. {name}</strong>{mark.link && <small>{mark.link}</small>}</span>
        <PhotoControls text={text} index={index} mark={mark} onChange={onChange} label={`${index + 1}번 사진`} />
      </li>;
    })}
  </ol>;
}

/**
 * 사진 올리기와 목록. onInsert가 있으면 '본문에 넣기'로 커서 자리에 표시를 넣고, 없으면 표시를 복사해 원하는 칸에 붙여 넣게 한다.
 * 링크 칸을 채우면 [사진:키 https://주소]가 되어 사진을 누르면 그 주소로 간다.
 */
export function PhotoShelf({ onInsert, title = '사진 넣기', target }: { onInsert?: (token: string) => void; title?: string; target?: string }) {
  const { photos, error, upload } = useMailPhotos();
  const linkId = useId();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [link, setLink] = useState('');
  const [align, setAlign] = useState<PhotoAlign>('center');
  const [width, setWidth] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const [notice, setNotice] = useState('');
  const linkProblem = link.trim() && !/^https:\/\/[^\s<>"'\]]+$/.test(link.trim()) ? '링크는 https://로 시작하는 주소로 써 주세요.' : '';

  const pick = async (file: File | null) => {
    if (!file) return;
    const issue = photoFileProblem(file);
    setProblem(issue); setNotice('');
    if (issue) return;
    setBusy(true);
    try {
      const saved = await upload(file, name || file.name);
      setName('');
      setNotice(`'${saved.name || saved.key}' 사진을 올렸어요. 아래 목록에서 넣을 수 있어요.`);
    } catch (cause) {
      setProblem(cause instanceof AdminMailApiError && cause.message ? cause.message : '사진을 올리지 못했어요.');
    } finally { setBusy(false); }
  };

  const use = async (photo: MailPhoto) => {
    if (linkProblem) { setProblem(linkProblem); return; }
    const token = photoToken(photo.key, { align, width, link });
    if (onInsert) { onInsert(token); setNotice(`${target ?? '본문'}에 ${token}을 넣었어요. 칸 아래 사진 목록에서 자리와 크기를 바꿀 수 있어요.`); return; }
    try {
      await navigator.clipboard.writeText(token);
      setNotice(`${token}을 복사했어요. 사진을 넣을 본문 칸에 붙여 넣어 주세요.`);
    } catch {
      setNotice(`이 표시를 본문 칸에 그대로 써 주세요: ${token}`);
    }
  };

  return <details className="qa-photo-shelf" open={open} onToggle={event => setOpen(event.currentTarget.open)}>
    <summary>{title} {photos ? `(${photos.length}장)` : ''}</summary>
    <p className="qa-mail-help">
      PNG, JPG, GIF를 2MB까지 올릴 수 있어요. 본문 칸에 [사진:키]를 쓰면 그 자리에 사진이 들어가요.
      아래 목록의 사진을 미리보기의 원하는 자리나 본문 칸에 끌어다 놓아도 들어가요.
      미리보기 사진은 끌어서 옮기고, 다른 사진 위에 놓으면 한 줄로 나란히 놓여요. "글 옆에"를 켜면 바로 뒤 글과 나란히 놓여요.
      한 통에 넣는 사진은 모두 합쳐 6MB를 넘지 않게 해 주세요.
    </p>
    {target !== undefined && <p className="qa-mail-help"><strong>넣을 칸: {target || '아직 안 골랐어요. 사진을 넣을 본문 칸을 한 번 눌러 주세요.'}</strong></p>}
    <div className="qa-photo-upload">
      <input aria-label="사진 이름 (선택)" maxLength={60} value={name} onChange={event => setName(event.target.value)} placeholder="사진 이름 (선택, 예: 겨울 포스터)" />
      <label className="qa-photo-file">
        {busy ? '올리는 중…' : '사진 올리기'}
        <input type="file" accept={PHOTO_TYPES.join(',')} disabled={busy} onChange={event => {
          const file = event.target.files?.[0] ?? null;
          event.target.value = '';
          void pick(file);
        }} />
      </label>
    </div>
    <label className="qa-field-label" htmlFor={linkId}>사진을 누르면 갈 링크 (선택)</label>
    <input id={linkId} type="url" value={link} onChange={event => setLink(event.target.value)} placeholder="https://" />
    <div className="qa-photo-layout">
      <label>정렬
        <select value={align} onChange={event => setAlign(event.target.value as PhotoAlign)}>
          {PHOTO_ALIGNS.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}
        </select>
      </label>
      <label>크기
        <select value={width === null ? '' : String(width)} onChange={event => setWidth(event.target.value ? Number(event.target.value) : null)}>
          {PHOTO_WIDTHS.map(item => <option key={item.label} value={item.value === null ? '' : String(item.value)}>{item.label}</option>)}
        </select>
      </label>
    </div>
    {(problem || linkProblem) && <p role="alert">{problem || linkProblem}</p>}
    {error && <p role="alert">{error}</p>}
    <p role="status">{notice}</p>
    {photos && (photos.length
      ? <ul className="qa-photo-list">{photos.map(photo => <li key={photo.key} draggable title="미리보기나 본문 칸으로 끌어다 놓을 수 있어요."
        onDragStart={event => startPhotoDrag(event.dataTransfer, { kind: 'token', token: photoToken(photo.key, { align, width, link: linkProblem ? null : link }) })}>
        <PhotoThumb photoKey={photo.key} alt={photo.name} />
        <span className="qa-photo-meta">
          <strong>{photo.name || '이름 없음'}</strong>
          <small>{photo.key} · {photo.width && photo.height ? `${photo.width}×${photo.height} · ` : ''}{sizeLabel(photo.sizeBytes)}</small>
        </span>
        <button type="button" onClick={() => void use(photo)}>{onInsert ? '본문에 넣기' : '표시 복사'}</button>
      </li>)}</ul>
      : <p className="qa-mail-muted">아직 올린 사진이 없어요.</p>)}
  </details>;
}

/** 그림 자리 고르기. 시안 그림, 숨기기, 올린 사진 중 하나. 고른 사진은 옆에 작게 보여 준다. */
export function PhotoSlotSelect({ id, label, value, onChange, defaultLabel = '시안 그림', extra = [], allowNone = true, note }: {
  id: string; label: string; value: string; onChange: (value: string) => void; defaultLabel?: string;
  extra?: readonly { value: string; label: string }[]; allowNone?: boolean; note?: string;
}) {
  const { photos } = useMailPhotos();
  const isPhoto = value !== SLOT_DEFAULT && value !== SLOT_NONE && !extra.some(item => item.value === value);
  const missing = isPhoto && photos !== null && !photos.some(photo => photo.key === value);
  return <div className="qa-photo-slot">
    <label className="qa-field-label" htmlFor={id}>{label}</label>
    <div className="qa-photo-slot-row">
      <select id={id} value={value} onChange={event => onChange(event.target.value)}>
        <option value={SLOT_DEFAULT}>{defaultLabel}</option>
        {extra.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}
        {allowNone && <option value={SLOT_NONE}>숨기기</option>}
        {missing && <option value={value}>없는 사진 ({value})</option>}
        {photos?.map(photo => <option key={photo.key} value={photo.key}>{`올린 사진: ${photo.name || photo.key}`}</option>)}
      </select>
      {isPhoto && !missing && <PhotoThumb photoKey={value} />}
    </div>
    {missing ? <p role="alert">고른 사진을 찾을 수 없어요. 다른 사진을 골라 주세요.</p> : note && <small className="qa-mail-muted">{note}</small>}
  </div>;
}
