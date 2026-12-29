import { useCallback, useEffect, useState } from 'react';
import { AdminMailApiError, fetchPurchaseGuideAudience, sendPurchaseGuide, type PurchaseGuideAudience } from '@/entities/admin-mail';

/**
 * 1월 4일 할인 구매 안내 한 번에 보내기. 이 메일만 자동으로 안 나가고 여기서 보낸다.
 * 받는 사람은 사전신청 때 구매 안내 받기를 고른 분이다. 서버는 저장된 문구로 보내고,
 * 화면에서 본 받는 사람 수(confirmCount)가 그사이 바뀌었으면 막는다. 그때는 수를 다시 불러온다.
 */
const message = (cause: unknown, fallback: string) => cause instanceof AdminMailApiError && cause.message ? cause.message : fallback;

export function PurchaseGuideSendPanel({ token, dirty }: { token: string; dirty: boolean }) {
  const [audience, setAudience] = useState<PurchaseGuideAudience | null>(null);
  const [loadError, setLoadError] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState<number | null>(null);

  const load = useCallback((signal?: AbortSignal) => fetchPurchaseGuideAudience(token, signal)
    .then(next => { setAudience(next); setLoadError(''); })
    .catch(cause => { if (!signal?.aborted) setLoadError(message(cause, '받는 사람 수를 불러오지 못했어요.')); }), [token]);

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);

  const send = async () => {
    if (!audience) return;
    setBusy(true); setError('');
    try {
      const result = await sendPurchaseGuide(token, audience.total);
      setSent(result.recipientCount);
    } catch (cause) {
      setError(message(cause, '보내지 못했어요.'));
      await load();
    } finally { setBusy(false); setConfirming(false); }
  };

  const total = audience?.total ?? 0;
  const blocked = busy || !audience || total === 0 || dirty;

  return <section className="qa-guide-send" aria-labelledby="qa-guide-send-title">
    <h3 id="qa-guide-send-title">할인 구매 안내 보내기</h3>
    <p className="qa-mail-help">사전신청 때 구매 안내 받기를 고른 분께 저장된 문구로 한 번에 보내요. 고친 문구가 있으면 먼저 저장해 주세요.</p>
    {loadError && <p role="alert">{loadError}</p>}
    {!audience && !loadError && <p role="status">받는 사람 수를 불러오고 있어요…</p>}
    {audience && <>
      <p className="qa-guide-send-count">받는 사람 <strong>{audience.total}</strong>명</p>
      <small className="qa-mail-muted">기본형 {audience.basic}명 · 프리미엄 {audience.premium}명 · 미선택 {audience.undecided}명</small>
    </>}
    {error && <p role="alert">{error}</p>}
    {sent !== null
      ? <p role="status">보냈어요. 단체 메일 목록에서 진행 상황을 볼 수 있어요. (받는 사람 {sent}명)</p>
      : confirming
        ? <div className="qa-guide-send-confirm" role="group" aria-label="보내기 확인">
          <p>{total}명에게 저장된 문구로 보낼까요? 보낸 뒤에는 취소할 수 없어요.</p>
          <div className="qa-mail-actions">
            <button type="button" disabled={busy} onClick={() => setConfirming(false)}>그만두기</button>
            <button type="button" className="qa-primary" disabled={blocked} onClick={() => void send()}>{busy ? '보내고 있어요…' : `${total}명에게 보내기`}</button>
          </div>
        </div>
        : <div className="qa-mail-actions">
          <button type="button" disabled={busy} onClick={() => { setError(''); void load(); }}>수 다시 불러오기</button>
          <button type="button" className="qa-primary" disabled={blocked} onClick={() => { setError(''); setConfirming(true); }}>보내기</button>
        </div>}
    {sent === null && dirty && <small className="qa-mail-muted">저장하지 않은 수정이 있어서 보낼 수 없어요. 저장하거나 고친 것을 취소해 주세요.</small>}
    {sent === null && audience && total === 0 && <small className="qa-mail-muted">지금은 받을 분이 없어요.</small>}
  </section>;
}
