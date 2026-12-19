import { createContext, useCallback, useContext, useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { AdminMailApiError, fetchMailPhoto, listMailPhotos, uploadMailPhoto, type MailPhoto } from '@/entities/admin-mail';
import { PHOTO_TYPES, SLOT_DEFAULT, SLOT_NONE, photoFileProblem, photoToken, sizeLabel } from '../model/mail-photo';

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

/** 미리보기 안 사진. 서버처럼 칸 폭에 맞춰 줄이고 링크가 있으면 감싼다. */
export function PreviewPhoto({ photoKey, link }: { photoKey: string; link: string | null }) {
  const src = usePhotoUrl(photoKey);
  const known = useMailPhotos().photos?.some(item => item.key === photoKey) ?? true;
  if (!known) return <p className="qa-mail-photo-missing">[없는 사진: {photoKey}]</p>;
  const img = src ? <img src={src} alt="" /> : <span className="qa-mail-muted">사진을 불러오고 있어요…</span>;
  return <div className="qa-mail-photo">{link ? <a href={link} target="_blank" rel="noreferrer">{img}</a> : img}</div>;
}

/**
 * 사진 올리기와 목록. onInsert가 있으면 '본문에 넣기'로 커서 자리에 표시를 넣고, 없으면 표시를 복사해 원하는 칸에 붙여 넣게 한다.
 * 링크 칸을 채우면 [사진:키 https://주소]가 되어 사진을 누르면 그 주소로 간다.
 */
export function PhotoShelf({ onInsert, title = '사진 넣기' }: { onInsert?: (token: string) => void; title?: string }) {
  const { photos, error, upload } = useMailPhotos();
  const linkId = useId();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [link, setLink] = useState('');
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
    const token = photoToken(photo.key, link);
    if (onInsert) { onInsert(token); setNotice(`본문에 ${token}을 넣었어요.`); return; }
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
      한 통에 넣는 사진은 모두 합쳐 6MB를 넘지 않게 해 주세요.
    </p>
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
    {(problem || linkProblem) && <p role="alert">{problem || linkProblem}</p>}
    {error && <p role="alert">{error}</p>}
    <p role="status">{notice}</p>
    {photos && (photos.length
      ? <ul className="qa-photo-list">{photos.map(photo => <li key={photo.key}>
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
