import { useEffect, useState } from 'react';
import {
  AdminWinterPassApiError, actOnWinterOrder, grantWinterPass, listWinterPasses, winterLastDay,
  type WinterOrderItem, type WinterOrderStatus, type WinterPassItem, type WinterPassPage, type WinterProduct, type WinterProductPrice,
} from '@/entities/admin-winter-pass';
import { formatPhone, winterRefundReasonLabel } from '@/entities/winter-order';

/**
 * 이용권 관리의 "모험대 이용권" 탭. 보호자 계정을 찾아 그림책 모험대 이용권(기본형·프리미엄)을 바로 준다.
 * 서버는 결제 완료 주문을 하나 만들고 결제 완료 메일을 보낸다(QA 테스트 계정은 안 보냄). 금액은 정가, 사전신청 계정은 할인가로 남는다.
 * 입금 대기 주문이 있으면 그 주문을 취소하고 준다. 열린 이용권은 1일 차 바꾸기, 상품 바꾸기, 끝내기(환불 처리)를 한다.
 * 입금 대기·확인 중·기한 지난 주문은 통장과 대조한 뒤 입금 확인(같은 주문번호로 이용권이 열림)하거나 취소한다.
 * 입금 확인을 두 번 눌러도 서버가 지금 상태를 보고 막아서 이용권과 결제 완료 메일은 한 번만 생긴다.
 */
const productLabels: Record<WinterProduct, string> = { BASIC: '기본형', PREMIUM: '프리미엄' };
const statusLabels: Record<WinterOrderStatus, string> = {
  PENDING: '입금 대기', CHECKING: '입금 확인 중', PAID: '결제 완료', CANCELED: '취소', EXPIRED: '기한 지남',
  REFUND_REQUESTED: '환불 요청', REFUNDED: '환불·끝냄',
};
const AWAITING: WinterOrderStatus[] = ['PENDING', 'CHECKING'];
/** 입금 확인·취소할 수 있는 주문. 서버 CONFIRM·CANCEL 조건과 같다. */
const depositOrder = (item: WinterPassItem) => item.order && (AWAITING.includes(item.order.status) || item.order.status === 'EXPIRED') ? item.order : null;
const time = (value: string | null | undefined) => {
  if (!value) return '';
  const m = /^\d{4}-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(value);
  return m ? `${Number(m[1])}월 ${Number(m[2])}일 ${m[3]}:${m[4]}` : value;
};
/** 결제 완료나 환불 요청 주문이 있으면 새로 주지 않고 그 주문을 바꾼다. 이용 기간이 지난 주문도 1일 차를 바꾸면 다시 열린다. */
const paidOrder = (item: WinterPassItem) => item.order && (item.order.status === 'PAID' || item.order.status === 'REFUND_REQUESTED') ? item.order : null;
const won = (value: number) => `${value.toLocaleString('ko-KR')}원`;
const day = (value: string) => { const [, m, d] = value.split('-').map(Number); return `${m}월 ${d}일`; };
const message = (cause: unknown, fallback: string) => cause instanceof AdminWinterPassApiError && cause.message ? cause.message : fallback;

type DraftKind = 'GRANT' | 'CONFIRM' | 'CANCEL' | 'SET_START' | 'CHANGE_PRODUCT' | 'REFUND';
type Draft = { item: WinterPassItem; kind: DraftKind };
const draftLabels: Record<DraftKind, string> = { GRANT: '이용권 주기', CONFIRM: '입금 확인', CANCEL: '주문 취소', SET_START: '1일 차 바꾸기', CHANGE_PRODUCT: '상품 바꾸기', REFUND: '이용권 끝내기' };

/** 할인받는 주문이면 할인가, 아니면 정가. 서버 계산과 같다. */
function priceText(price: WinterProductPrice | undefined, applied: boolean) {
  if (!price) return '';
  return applied && price.discount > 0 ? `${won(price.amount)} (정가 ${won(price.listPrice)}, 할인 ${won(price.discount)})` : won(price.listPrice);
}

function ProductChoice({ value, onChange, products, applied, disabled }: {
  value: WinterProduct; onChange: (value: WinterProduct) => void; products: WinterProductPrice[]; applied: boolean; disabled?: WinterProduct;
}) {
  return <fieldset className="qa-winter-products">
    <legend className="qa-field-label">상품</legend>
    {(['BASIC', 'PREMIUM'] as const).map(product => <label key={product}>
      <input type="radio" name="qa-winter-product" value={product} checked={value === product} disabled={disabled === product}
        onChange={() => onChange(product)} />
      <span><strong>{productLabels[product]}</strong> {priceText(products.find(p => p.product === product), applied)}
        {disabled === product && <small> 지금 상품</small>}</span>
    </label>)}
  </fieldset>;
}

function PassForm({ token, draft, products, onDone, onCancel }: {
  token: string; draft: Draft; products: WinterProductPrice[]; onDone: (notice: string, stale: boolean) => void; onCancel: () => void;
}) {
  const { item, kind } = draft;
  const order = item.order;
  const name = item.name || '(이름 없음)';
  const [product, setProduct] = useState<WinterProduct>(kind === 'CHANGE_PRODUCT' && order?.product === 'BASIC' ? 'PREMIUM' : 'BASIC');
  const [startsOn, setStartsOn] = useState(kind === 'SET_START' && order ? order.accessStartsOn : '');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const waiting = kind === 'GRANT' && order && AWAITING.includes(order.status) ? order : null;
  // 상품 바꾸기는 그 주문이 할인을 받았는지로, 주기는 사전 신청 내역이 있는지로 금액을 보여 준다(서버 계산과 같다, 12-29 피그마 기준).
  const applied = kind === 'CHANGE_PRODUCT' ? (order?.discount ?? 0) > 0 || item.prereg : item.prereg;
  const ready = kind === 'GRANT' ? note.trim().length > 0
    : kind === 'SET_START' ? /^\d{4}-\d{2}-\d{2}$/.test(startsOn) && startsOn !== order?.accessStartsOn
      : kind === 'CHANGE_PRODUCT' ? product !== order?.product : true;

  const submit = async () => {
    if (!ready || busy) return;
    if (kind === 'CONFIRM' && !window.confirm(`${name}의 주문 ${order?.orderNo}(${won(order?.amount ?? 0)}) 입금을 확인할까요? 오늘이 1일 차로 이용권이 열리고 결제 완료 메일이 가요.`)) return;
    if (kind === 'REFUND' && !window.confirm(`${name}의 모험대 이용권을 지금 끝낼까요? 주문이 환불 처리로 바뀌고 바로 이용할 수 없게 돼요.`)) return;
    setBusy(true); setError('');
    try {
      let after: WinterOrderItem;
      if (kind === 'GRANT') {
        after = await grantWinterPass(token, item.userId, { product, note: note.trim(), startsOn: startsOn || null, expectedOrderId: order?.id ?? null });
      } else if (!order) {
        return;
      } else if (kind === 'CONFIRM') {
        after = await actOnWinterOrder(token, order, { action: 'CONFIRM', note: note.trim() || null });
      } else if (kind === 'CANCEL') {
        after = await actOnWinterOrder(token, order, { action: 'CANCEL', note: note.trim() || null });
      } else if (kind === 'SET_START') {
        after = await actOnWinterOrder(token, order, { action: 'SET_START', startsOn });
      } else if (kind === 'CHANGE_PRODUCT') {
        after = await actOnWinterOrder(token, order, { action: 'CHANGE_PRODUCT', product });
      } else {
        after = await actOnWinterOrder(token, order, { action: 'REFUND', note: note.trim() || null });
      }
      onDone(`${name}: ${draftLabels[kind]} 완료. ${after.orderNo} ${productLabels[after.product]} ${statusLabels[after.status]}, `
        + `${day(after.accessStartsOn)}부터 ${day(after.accessEndsOn)}까지, ${won(after.amount)}`, false);
    } catch (cause) {
      const stale = cause instanceof AdminWinterPassApiError && cause.status === 409;
      if (stale) onDone(message(cause, '다른 곳에서 먼저 바뀌었어요. 목록을 다시 불러왔어요.'), true);
      else setError(message(cause, '처리하지 못했어요. 잠시 뒤 다시 해 주세요.'));
    } finally { setBusy(false); }
  };

  return <form className="qa-mail-form qa-subs-form" onSubmit={event => { event.preventDefault(); void submit(); }}>
    <h2>{name} {draftLabels[kind]}</h2>
    <p className="qa-mail-help">{item.detail ?? ''}{item.prereg && ' · 사전신청한 계정'}{item.qaTestAccount && ' · QA 테스트 계정'}</p>
    {order && kind !== 'GRANT' && <p className="qa-mail-help">
      {order.orderNo} · {productLabels[order.product]} · {won(order.amount)} · {day(order.accessStartsOn)}부터 {day(order.accessEndsOn)}까지
      {order.bookChildName && ` · 책 만들 아이 ${order.bookChildName}`}
    </p>}
    {order && kind !== 'GRANT' && order.shipping && <p className="qa-mail-help">배송지: {shippingText(order.shipping)}</p>}
    {order && kind !== 'GRANT' && winterRefundReasonLabel(order.refundReason) && <p className="qa-mail-help">취소 이유: {winterRefundReasonLabel(order.refundReason)}</p>}
    {order && (kind === 'CONFIRM' || kind === 'CANCEL') && <p className="qa-mail-help">
      {statusLabels[order.status]}{order.depositDeadlineAt && ` · 입금 기한 ${time(order.depositDeadlineAt)}`}
      {order.depositorName && ` · 보호자가 보낸 입금 정보: ${order.depositorName}`}{order.depositedAt && `, ${order.depositedAt}`}{order.depositedAmount && `, ${order.depositedAmount}`}
    </p>}

    {(kind === 'GRANT' || kind === 'CHANGE_PRODUCT') &&
      <ProductChoice value={product} onChange={setProduct} products={products} applied={applied}
        disabled={kind === 'CHANGE_PRODUCT' ? order?.product : undefined} />}

    {(kind === 'GRANT' || kind === 'SET_START') && <>
      <label className="qa-field-label" htmlFor="qa-winter-start">1일 차{kind === 'GRANT' && ' (비우면 오늘, 1월 4일 전이면 1월 4일)'}</label>
      <input id="qa-winter-start" type="date" value={startsOn} onChange={event => setStartsOn(event.target.value)} />
      {startsOn && <p className="qa-mail-help">{day(startsOn)}부터 {day(winterLastDay(startsOn))}까지 한 달 동안 열려요.</p>}
    </>}

    {kind === 'GRANT' && <>
      <label className="qa-field-label" htmlFor="qa-winter-note">사유 (주문 메모에 남아요, 90자까지)</label>
      <input id="qa-winter-note" maxLength={90} value={note} placeholder="예: 인터뷰 참여 감사, 입금 확인 누락" onChange={event => setNote(event.target.value)} />
    </>}
    {(kind === 'REFUND' || kind === 'CONFIRM' || kind === 'CANCEL') && <>
      <label className="qa-field-label" htmlFor="qa-winter-note">메모 (적으면 주문 메모가 이걸로 바뀌어요)</label>
      <input id="qa-winter-note" maxLength={100} value={note} placeholder="예: 환불 완료 12/28" onChange={event => setNote(event.target.value)} />
    </>}

    {waiting && <p className="qa-mail-warning">{statusLabels[waiting.status]} 주문 {waiting.orderNo}({won(waiting.amount)})이 취소되고 새 주문으로 이용권이 열려요.</p>}
    {kind === 'GRANT' && <p className="qa-mail-help">{item.qaTestAccount
      ? 'QA 테스트 계정이라 결제 완료 메일은 보내지 않아요.'
      : '저장하면 보호자 이메일로 결제 완료 메일(MAIL-05)이 가요.'} 주문 기간과 상관없이 줄 수 있어요.</p>}
    {kind === 'CONFIRM' && <p className="qa-mail-help">통장 입금자와 금액을 이 주문과 대조한 뒤 눌러 주세요. 입금을 확인한 날이 1일 차예요.
      {item.qaTestAccount ? ' QA 테스트 계정이라 결제 완료 메일은 보내지 않아요.' : ' 보호자 이메일로 결제 완료 메일(MAIL-05)이 한 번 가요.'}</p>}
    {kind === 'CANCEL' && <p className="qa-mail-help">입금 전 주문만 취소돼요. 보호자는 다시 주문할 수 있어요. 메일은 보내지 않아요.</p>}
    {kind === 'CHANGE_PRODUCT' && <p className="qa-mail-help">금액만 그 상품 기준으로 다시 적어요. 메일은 보내지 않아요.</p>}
    {kind === 'REFUND' && <p className="qa-mail-help">주문이 환불·끝냄으로 바뀌어요. 돈을 돌려주는 일은 따로 해야 해요.</p>}
    {error && <p role="alert">{error}</p>}
    <div className="qa-mail-actions">
      <button type="button" disabled={busy} onClick={onCancel}>취소</button>
      <button type="submit" className="qa-primary" disabled={busy || !ready}>{draftLabels[kind]}</button>
    </div>
  </form>;
}

export function AdminWinterPassPanel({ token }: { token: string }) {
  const [input, setInput] = useState('');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(0);
  const [result, setResult] = useState<WinterPassPage | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [draft, setDraft] = useState<Draft | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    listWinterPasses(token, query, page, controller.signal).then(value => { setResult(value); setError(''); })
      .catch(cause => { if (!controller.signal.aborted) { setResult(null); setError(message(cause, '보호자 목록을 불러오지 못했어요.')); } });
    return () => controller.abort();
  }, [token, query, page, version]);

  const reload = () => { setResult(null); setVersion(value => value + 1); };
  const done = (text: string, stale: boolean) => {
    setNotice(stale ? '' : text);
    setError(stale ? text : '');
    setDraft(null);
    reload();
  };

  return <>
    <p className="qa-mail-help">보호자 계정에 그림책 모험대 이용권을 줘요. 금액은 정가로, 사전신청한 계정은 할인가로 매출에 잡혀요.</p>
    <form className="qa-subs-search" role="search" onSubmit={event => { event.preventDefault(); setPage(0); setResult(null); setQuery(input.trim()); }}>
      <label className="qa-sr-only" htmlFor="qa-winter-query">검색</label>
      <input id="qa-winter-query" maxLength={100} value={input} placeholder="보호자 이름, 아이디, 이메일" onChange={event => setInput(event.target.value)} />
      <button type="submit">찾기</button>
      <button type="button" onClick={reload}>새로고침</button>
    </form>
    {error && <p role="alert">{error}</p>}
    <p role="status">{notice}</p>
    {draft && result && <PassForm key={`${draft.item.userId}-${draft.kind}`} token={token} draft={draft} products={result.products}
      onDone={done} onCancel={() => setDraft(null)} />}
    {!result && !error && <p role="status">보호자 목록을 불러오고 있어요…</p>}
    {result && <>
      {!result.items.length ? <p>{query ? '찾는 보호자가 없어요.' : '아직 보호자 계정이 없어요.'}</p> : <div className="qa-table-wrap"><table className="qa-accounts-table">
        <caption className="qa-sr-only">모험대 이용권 목록</caption>
        <thead><tr><th scope="col">계정</th><th scope="col">최근 주문</th><th scope="col">이용 기간</th><th scope="col">관리</th></tr></thead>
        <tbody>{result.items.map(item => {
          const order = item.order;
          const paid = paidOrder(item);
          const deposit = depositOrder(item);
          return <tr key={item.userId}>
            <td><strong>{item.name || '(이름 없음)'}</strong>{item.detail && <span>{item.detail}</span>}
              {item.prereg && <small>사전신청</small>}{item.qaTestAccount && <small>QA 테스트 계정</small>}</td>
            <td>{order ? <>{order.orderNo} {productLabels[order.product]}<small>{statusLabels[order.status]} · {won(order.amount)}</small>
              {order.entryFrom === 'admin' && <small>관리자 부여</small>}
              {order.status === 'CHECKING' && order.depositorName && <small>입금자 {order.depositorName}</small>}
              {order.bookChildName && <small>책 만들 아이 {order.bookChildName}</small>}
              {order.product === 'PREMIUM' && <small>{order.shipping ? `배송지 ${shippingText(order.shipping)}` : '배송지 아직 없음'}</small>}
              {winterRefundReasonLabel(order.refundReason) && <small>취소 이유 {winterRefundReasonLabel(order.refundReason)}</small>}</> : '—'}</td>
            <td>{paid
              ? <>{day(paid.accessStartsOn)} ~ {day(paid.accessEndsOn)}<span className={`qa-access-badge ${item.passOpen ? 'qa-subs-active' : 'qa-subs-expired'}`}>{item.passOpen ? '열림' : '끝남'}</span></>
              : '—'}</td>
            <td><div className="qa-account-actions">
              {deposit && <button className="qa-primary" onClick={() => setDraft({ item, kind: 'CONFIRM' })}>입금 확인</button>}
              {deposit && <button onClick={() => setDraft({ item, kind: 'CANCEL' })}>주문 취소</button>}
              {!paid && <button className={deposit ? undefined : 'qa-primary'} onClick={() => setDraft({ item, kind: 'GRANT' })}>이용권 주기</button>}
              {paid && <button onClick={() => setDraft({ item, kind: 'SET_START' })}>1일 차 바꾸기</button>}
              {paid && <button onClick={() => setDraft({ item, kind: 'CHANGE_PRODUCT' })}>상품 바꾸기</button>}
              {paid && <button onClick={() => setDraft({ item, kind: 'REFUND' })}>끝내기</button>}
            </div></td>
          </tr>;
        })}</tbody>
      </table></div>}
      <nav className="qa-pagination" aria-label="모험대 이용권 목록 페이지">
        <button disabled={page === 0} onClick={() => { setResult(null); setPage(value => value - 1); }}>이전</button><span>{page + 1} 페이지</span>
        <button disabled={!result.hasNext} onClick={() => { setResult(null); setPage(value => value + 1); }}>다음</button>
      </nav>
    </>}
  </>;
}

/** 받는 분, 연락처, (우편번호) 주소 상세. 관리자 표에서 한 줄로 본다. */
function shippingText(shipping: NonNullable<WinterOrderItem['shipping']>): string {
  const detail = shipping.addressDetail ? ` ${shipping.addressDetail}` : '';
  return `${shipping.name} · ${formatPhone(shipping.phone)} · (${shipping.zip}) ${shipping.address}${detail}`;
}
