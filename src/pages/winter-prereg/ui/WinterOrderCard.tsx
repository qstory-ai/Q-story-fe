import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { StatusBanner, webColors as C } from '@/shared/ui';
import { messageForError } from '@/shared/api';
import { winterPreregEntryBody } from '@/entities/analytics';
import {
  cancelMyWinterOrder,
  fetchMyWinterOrder,
  fetchWinterOrderQuote,
  formatWinterDate,
  formatWinterDateTime,
  formatWon,
  placeWinterOrder,
  requestWinterRefund,
  selectWinterOrderView,
  sendWinterDepositCheck,
  type WinterOrder,
  type WinterOrderBank,
  type WinterOrderMine,
  type WinterOrderQuote,
  type WinterProduct,
  winterProductName,
  winterProductPrices,
} from '@/entities/winter-order';
import { listChildren, type Child } from '@/entities/child';

import { Card, CardButton, CardTitle, InfoBox, NoticeCard, Row, Rows } from './winter-card';
import { WinterCheck, WinterField, WinterLink, WinterToggle, useWinterText } from './winter-kit';

/**
 * /winter?step=buy(사전 신청 완료 화면의 "할인가로 구매하기")와 주문이 있는 보호자의 신청 단계에 들어가는 구매 카드. 보호자만 주문한다(BE winter-order).
 * - quote로 금액과 판매 기간을, me로 지금 주문 상태를 읽는다. 둘 다 보호자 토큰이 있을 때만 부른다.
 * - 결제는 계좌이체다. 주문하면 입금 대기(PENDING)가 되고, 입금이 확인되면 운영자가 PAID로 바꾼다.
 * - 상품은 기본형과 프리미엄 중에서 고른다. 프리미엄 실물책 배송지는 주문 뒤 따로 받는다.
 * - 주문 본문에 들어온 경로(from, utm)를 싣는다. 전단지 QR로 들어온 주문을 따로 셀 수 있다.
 */

export type WinterOrderState = {
  quote: WinterOrderQuote | null;
  mine: WinterOrderMine | null;
  /** quote를 읽지 못했다. 다시 시도 카드를 보인다. */
  failed: boolean;
  reload: () => void;
  setMine: (next: WinterOrderMine) => void;
};

/** 보호자 토큰이 있으면 quote와 me를 읽는다. 못 읽으면 null로 두고 판매 여부는 기기 시각으로 정한다. */
export function useWinterOrder(token: string | null): WinterOrderState {
  // 읽은 값은 어느 토큰으로 읽었는지와 같이 둔다. 로그아웃하거나 계정을 바꾸면 이전 값을 쓰지 않는다.
  const [quote, setQuote] = useState<{ token: string; value: WinterOrderQuote | null } | null>(null);
  const [mine, setMineState] = useState<{ token: string; value: WinterOrderMine } | null>(null);
  const [round, setRound] = useState(0);
  const reload = useCallback(() => setRound((n) => n + 1), []);

  useEffect(() => {
    if (!token) return undefined;
    let alive = true;
    fetchWinterOrderQuote(token)
      .then((value) => alive && setQuote({ token, value }))
      .catch(() => alive && setQuote({ token, value: null }));
    fetchMyWinterOrder(token)
      .then((value) => alive && setMineState({ token, value }))
      // 못 읽으면 주문이 없는 것으로 그린다. 이미 주문했다면 서버가 created=false로 그 주문을 돌려준다.
      .catch(() => alive && setMineState({ token, value: { order: null, bank: null, passOpen: false, schedule: null } }));
    return () => {
      alive = false;
    };
  }, [token, round]);

  const setMine = useCallback((value: WinterOrderMine) => {
    if (token) setMineState({ token, value });
  }, [token]);

  return {
    quote: token && quote?.token === token ? quote.value : null,
    mine: token && mine?.token === token ? mine.value : null,
    failed: Boolean(token && quote?.token === token && quote.value === null),
    reload,
    setMine,
  };
}

export function WinterOrderArea({
  auth,
  parent,
  token,
  order,
  onLogin,
  onSignup,
  onLogout,
  onHome,
  onLibrary,
  onProgram,
}: {
  auth: 'loading' | 'anonymous' | 'authenticated';
  parent: boolean;
  token: string | null;
  order: WinterOrderState;
  onLogin: () => void;
  onSignup: () => void;
  onLogout: () => void;
  onHome: () => void;
  onLibrary: () => void;
  onProgram: () => void;
}) {
  const { quote, mine, failed, reload, setMine } = order;
  // reorder: 입금 기한이 지난 주문 카드(ORD-02)에서 "다시 주문하기"를 눌렀다.
  const [mode, setMode] = useState<'view' | 'deposit' | 'cancel' | 'refund' | 'reorder'>('view');
  // 방금 취소한 주문. 취소 완료 안내를 한 번 보인다.
  const [cancelled, setCancelled] = useState(false);
  const view = selectWinterOrderView({ auth, parent, mine, quote });

  const update = (next: WinterOrderMine) => {
    setMine(next);
    setMode('view');
  };

  if (view === 'loading' && failed && parent) {
    return (
      <NoticeCard title="구매 정보를 불러오지 못했어요" body="잠시 후 다시 시도해 주세요.">
        <CardButton label="다시 불러오기" onPress={reload} />
      </NoticeCard>
    );
  }
  if (view === 'loading') {
    return (
      <View style={styles.loading}>
        <ActivityIndicator color={C.purple500} />
      </View>
    );
  }
  if (view === 'login') {
    return (
      <NoticeCard
        title="로그인하고 구매해 주세요"
        body="1월 11일까지는 누구나 할인가로 구매할 수 있어요. 로그인하거나 가입하면 이 화면으로 돌아와요."
      >
        <CardButton label="로그인" onPress={onLogin} />
        <CardButton label="회원가입" variant="outline" onPress={onSignup} />
      </NoticeCard>
    );
  }
  if (view === 'not-parent') {
    return (
      <NoticeCard title="보호자 계정에서만 구매할 수 있어요" body="그림책 모험대는 보호자 계정으로 구매해요. 로그아웃하고 보호자 계정으로 로그인해 주세요.">
        <CardButton label="로그아웃하기" onPress={onLogout} />
        <CardButton label="내 홈으로" variant="outline" onPress={onHome} />
      </NoticeCard>
    );
  }
  if (view === 'before') {
    return <NoticeCard title="12월 28일부터 구매할 수 있어요" body="12월 28일 0시에 이 화면에서 4주 이용권을 구매할 수 있어요." />;
  }
  if (view === 'closed') {
    return (
      <NoticeCard chip={{ label: '판매 마감', tone: 'purple' }} title="1기 판매를 마감했어요" body="다음 모험대 소식은 홈 화면에서 알려드릴게요.">
        <CardButton label="내 홈으로" onPress={onHome} />
      </NoticeCard>
    );
  }
  if (!token || !mine || !quote) return null;

  const current = mine.order;
  if (view === 'paid' && current) {
    if (mode === 'refund') {
      return <RefundConfirmCard token={token} order={current} onKeep={() => setMode('view')} onDone={update} />;
    }
    return <PaidCard order={current} mine={mine} onLibrary={onLibrary} onRefund={() => setMode('refund')} />;
  }
  if (view === 'refund' && current) {
    return <RefundCard order={current} onLibrary={onLibrary} />;
  }
  if (view === 'waiting' && current) {
    if (mode === 'deposit') {
      return <DepositCard token={token} order={current} onClose={() => setMode('view')} onSent={update} />;
    }
    if (mode === 'cancel') {
      return (
        <CancelOrderCard
          token={token}
          order={current}
          onKeep={() => setMode('view')}
          onCancelled={(next) => {
            setCancelled(true);
            update(next);
          }}
        />
      );
    }
    return <WaitingCard order={current} bank={mine.bank} onDeposit={() => setMode('deposit')} onCancel={() => setMode('cancel')} />;
  }
  // 입금 기한이 지난 뒤 입금한 보호자. 서버는 EXPIRED 주문도 입금 정보를 받아 확인 중으로 돌린다.
  if (mode === 'deposit' && current?.status === 'EXPIRED') {
    return <DepositCard token={token} order={current} onClose={() => setMode('view')} onSent={update} />;
  }
  if (current?.status === 'EXPIRED' && !cancelled && mode !== 'reorder') {
    return <ExpiredCard order={current} onReorder={() => setMode('reorder')} onLateDeposit={() => setMode('deposit')} />;
  }
  return (
    <OrderForm
      token={token}
      quote={quote}
      cancelled={cancelled}
      onPlaced={(next) => {
        setCancelled(false);
        setMine({ ...mine, order: next.order, bank: next.bank ?? mine.bank });
        setMode('view');
      }}
      onClosed={reload}
      onExists={reload}
      onProgram={onProgram}
    />
  );
}

/** 주문 확인(상품·정가·할인·결제 금액·이용 기간). 필수 동의 하나를 받고 계좌이체 주문을 만든다. */
function OrderForm({
  token,
  quote,
  cancelled,
  onPlaced,
  onClosed,
  onExists,
  onProgram,
}: {
  token: string;
  quote: WinterOrderQuote;
  cancelled: boolean;
  onPlaced: (result: { order: WinterOrder; bank: WinterOrderBank | null }) => void;
  onClosed: () => void;
  onExists: () => void;
  onProgram: () => void;
}) {
  const t = useWinterText();
  const prices = winterProductPrices(quote);
  const [product, setProduct] = useState<WinterProduct>('BASIC');
  const price = prices.find((item) => item.product === product) ?? prices[0];
  const [agreed, setAgreed] = useState(false);
  const [placing, setPlacing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const premium = price.product === 'PREMIUM';
  const [children, setChildren] = useState<{ token: string; value: Child[] | null } | null>(null);
  const [childId, setChildId] = useState<string | null>(null);
  const kids = children?.token === token ? children.value : undefined;
  // 프리미엄 맞춤 책은 아이 한 명 몫이라 이 계정에 등록된 아이 중 한 명을 고른다. 한 명뿐이면 그 아이로 정한다.
  const bookChild = kids?.length === 1 ? kids[0].id : kids?.some((kid) => kid.id === childId) ? childId : null;

  useEffect(() => {
    if (!premium || children?.token === token) return undefined;
    let alive = true;
    listChildren(token)
      .then((value) => alive && setChildren({ token, value }))
      .catch(() => alive && setChildren({ token, value: null }));
    return () => {
      alive = false;
    };
  }, [premium, token, children?.token]);

  const place = async () => {
    setError(null);
    if (premium && !bookChild) {
      setError('프리미엄은 그림책을 만들 아이를 한 명 골라 주세요.');
      return;
    }
    setPlacing(true);
    try {
      const entry = winterPreregEntryBody();
      const result = await placeWinterOrder(token, {
        termsAgreed: true,
        product: price.product,
        entryFrom: entry.entryFrom ?? null,
        utmSource: entry.utmSource ?? null,
        utmMedium: entry.utmMedium ?? null,
        utmCampaign: entry.utmCampaign ?? null,
        childId: premium ? bookChild : null,
      });
      onPlaced(result);
    } catch (failure) {
      const code = codeOf(failure);
      if (code === 'WINTER_ORDER_CLOSED') onClosed();
      else if (code === 'WINTER_ORDER_EXISTS') onExists();
      setError(messageForError(failure, '주문을 만들지 못했어요. 잠시 후 다시 시도해 주세요.'));
    } finally {
      setPlacing(false);
    }
  };

  let chip: { label: string; tone: 'green' | 'pink' | 'purple' } | undefined;
  // 1월 11일까지는 누구나 할인가다(2026-12-28 결정). 할인 여부는 사전 신청 대신 서버가 준 할인액으로 본다.
  if (quote.discount > 0) chip = { label: '할인가 적용', tone: 'green' };
  const warning = cancelled ? '주문을 취소했어요. 다시 주문하려면 아래에서 진행해 주세요.' : null;
  const choosing = prices.length > 1;

  return (
    <Card>
      <CardTitle
        chip={chip}
        title={choosing ? '이용권을 골라 주세요' : '주문 확인'}
        subtitle={quote.discount > 0 ? '1월 11일까지는 누구나 할인가로 구매해요.' : '이용권과 금액을 확인하고 주문해 주세요.'}
      />
      {warning ? <StatusBanner variant="warning" label={warning} /> : null}
      {choosing ? (
        <View style={styles.gap10}>
          <WinterToggle
            label="상품 고르기"
            options={prices.map((item) => ({ value: item.product, label: `${winterProductName(item.product)} ${formatWon(item.amount)}` }))}
            value={price.product}
            onChange={(next) => {
              if (next) setProduct(next);
            }}
          />
          <Text style={[t.hint, styles.muted]}>
            {price.product === 'PREMIUM'
              ? '프리미엄은 기본형 전체에 아이 한 명의 맞춤 PDF와 실물 모험책 1권이 더해져요. 국내 기본 배송이에요. 배송지는 책을 보내기 전에 따로 여쭤봐요.'
              : '기본형은 그림책 4편과 대화·창작 활동, 주간 보호자 리포트와 디지털 모험록이에요.'}
          </Text>
        </View>
      ) : null}
      {premium ? (
        <View style={styles.gap10}>
          {kids === undefined ? <ActivityIndicator /> : null}
          {kids === null ? <StatusBanner variant="warning" label="아이 목록을 불러오지 못했어요. 새로고침한 뒤 다시 시도해 주세요." /> : null}
          {kids?.length === 0 ? <StatusBanner variant="warning" label="프리미엄 책을 만들려면 아이를 먼저 등록해 주세요. 아이를 등록한 뒤 다시 주문하면 돼요." /> : null}
          {kids && kids.length > 0 ? (
            <>
              <WinterToggle
                label="그림책을 만들 아이"
                options={kids.map((kid) => ({ value: kid.id, label: kid.name }))}
                value={bookChild}
                onChange={(next) => setChildId(next)}
              />
              <Text style={[t.hint, styles.muted]}>
                {kids.length === 1 ? `${kids[0].name}의 모험으로 맞춤 PDF와 실물책을 만들어요.` : '맞춤 PDF와 실물책은 아이 한 명 몫이에요. 책에 담을 아이를 골라 주세요.'}
              </Text>
            </>
          ) : null}
        </View>
      ) : null}
      <Rows>
        <Row label="상품" value={`${winterProductName(price.product)} 4주 이용권`} />
        <Row label="주문 계정" value={quote.accountEmail ?? '-'} />
        <Row label="정가" value={formatWon(price.listPrice)} />
        {premium && bookChild ? <Row label="책 만들 아이" value={kids?.find((kid) => kid.id === bookChild)?.name ?? '-'} /> : null}
        {price.discount > 0 ? <Row label="할인" value={`-${formatWon(price.discount)}`} /> : null}
        <Row label="결제 금액" value={formatWon(price.amount)} brand />
        <Row label="이용 기간" value={`${formatWinterDate(quote.accessStartsOn)} ~ ${formatWinterDate(quote.accessEndsOn)}`} />
      </Rows>
      <Text style={[t.hint, styles.muted]}>1월 4일 전에 입금하면 1월 4일부터, 그 뒤에는 입금이 확인된 날부터 한 달 동안 이용해요.</Text>
      <InfoBox
        head="계좌이체로 결제해요"
        body={`주문하면 입금 계좌를 알려드려요. ${quote.depositHours}시간 안에 입금하지 않으면 주문이 자동으로 취소돼요. 자동 결제는 없어요.`}
      />
      <WinterCheck checked={agreed} onChange={setAgreed} label="[필수] 이용 기간과 금액, 취소·환불 규정을 확인했어요." />
      {error ? <StatusBanner variant="warning" label={error} /> : null}
      <View style={styles.gap10}>
        <CardButton label="주문하고 계좌 확인하기" onPress={() => void place()} disabled={!agreed || (premium && !bookChild)} loading={placing} />
        {agreed ? null : <Text style={[t.hint, styles.muted, styles.center]}>필수 항목에 동의하면 주문할 수 있어요.</Text>}
        {agreed && premium && !bookChild ? <Text style={[t.hint, styles.muted, styles.center]}>그림책을 만들 아이를 고르면 주문할 수 있어요.</Text> : null}
      </View>
      <View style={styles.links}>
        <WinterLink label="프로그램 다시 보기" tone="muted" onPress={onProgram} text={t.linkMuted} />
      </View>
    </Card>
  );
}

/** 입금 대기(PENDING, PAY-03)와 입금 확인 중(CHECKING, ORD-04). 계좌와 기한, 통장에 적을 주문번호를 보이고 입금 문의·취소를 둔다. */
function WaitingCard({
  order,
  bank,
  onDeposit,
  onCancel,
}: {
  order: WinterOrder;
  bank: WinterOrderBank | null;
  onDeposit: () => void;
  onCancel: () => void;
}) {
  const t = useWinterText();
  const [copied, setCopied] = useState<'account' | 'order' | null>(null);
  const ready = Boolean(bank?.ready && bank.accountNumber);

  const copy = async (what: 'account' | 'order') => {
    const text = what === 'order' ? order.orderNo : `${bank?.bankName ?? ''} ${bank?.accountNumber ?? ''}`.trim();
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(what);
    } catch {
      setCopied(null);
    }
  };

  if (order.status === 'CHECKING') {
    return (
      <Card>
        <CardTitle
          chip={{ label: '확인 중', tone: 'purple' }}
          title="입금 정보를 보냈어요"
          subtitle="담당자가 내역을 확인하고 메일로 알려 드릴게요. 그동안 다시 이체하지 않아도 돼요."
        />
        <Rows>
          <Row label="주문번호" value={order.orderNo} />
          <Row label="이용권" value={winterPassName(order.product)} />
          <Row label="입금할 금액" value={formatWon(order.amount)} brand />
          <Row label="안내받을 이메일" value={order.accountEmail ?? '-'} />
        </Rows>
        <View style={styles.links}>
          <WinterLink label="입금 정보 다시 보내기" onPress={onDeposit} text={t.link} />
          <WinterLink label="주문 취소" tone="muted" onPress={onCancel} text={t.linkMuted} />
        </View>
      </Card>
    );
  }

  return (
    <Card>
      <CardTitle
        chip={{ label: '입금 확인 전', tone: 'pink' }}
        title="아래 계좌로 이체해 주세요"
        subtitle={`받는 분 통장에 주문번호 ${order.orderNo}이 보이도록 적어 주세요.`}
      />
      <Rows>
        <Row label="입금할 금액" value={formatWon(order.amount)} brand />
        <Row label="이용권" value={winterPassName(order.product)} />
        {ready ? (
          <>
            <Row label="계좌번호" value={`${bank?.bankName ?? ''} ${bank?.accountNumber ?? ''}`.trim()} />
            <Row label="예금주" value={bank?.holder ?? '-'} />
          </>
        ) : (
          <Row label="입금 계좌" value="준비 중이에요. 곧 메일로 알려드려요." />
        )}
        <Row label="받는 분 통장 표시" value={order.orderNo} />
        <Row label="입금 기한" value={`${formatWinterDateTime(order.depositDeadlineAt)}까지`} />
      </Rows>
      <Text style={[t.hint, styles.muted]}>기한이 지나면 주문이 자동으로 취소돼요.</Text>
      <View style={styles.gap10}>
        {ready ? (
          <CardButton label={copied === 'account' ? '계좌번호를 복사했어요' : '계좌번호 복사하기'} onPress={() => void copy('account')} />
        ) : null}
        <CardButton label={copied === 'order' ? '주문번호를 복사했어요' : '주문번호 복사하기'} variant="outline" onPress={() => void copy('order')} />
      </View>
      <InfoBox
        head="이체했다면 기다려 주세요"
        body="따로 알려 주지 않아도 돼요. 입금을 확인하면 이 화면이 바뀌고 메일로도 알려 드려요. 이미 보냈다면 다시 이체하지 마세요."
      />
      <View style={styles.links}>
        <WinterLink label="입금 문의" onPress={onDeposit} text={t.link} />
        <WinterLink label="주문 취소" tone="muted" onPress={onCancel} text={t.linkMuted} />
      </View>
    </Card>
  );
}

/** 입금 문의(ORD-03). 입금자 이름만 받는다. 날짜와 금액은 비워도 된다. */
function DepositCard({
  token,
  order,
  onClose,
  onSent,
}: {
  token: string;
  order: WinterOrder;
  onClose: () => void;
  onSent: (next: WinterOrderMine) => void;
}) {
  const t = useWinterText();
  const [name, setName] = useState('');
  const [when, setWhen] = useState('');
  const [amount, setAmount] = useState(String(order.amount));
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const send = async () => {
    if (!name.trim()) return;
    setError(null);
    setSending(true);
    try {
      const next = await sendWinterDepositCheck(token, {
        depositorName: name.trim(),
        depositedAt: when.trim() || undefined,
        amount: amount.trim() || undefined,
      });
      onSent(next);
    } catch (failure) {
      setError(messageForError(failure, '입금 정보를 보내지 못했어요. 잠시 후 다시 시도해 주세요.'));
      setSending(false);
    }
  };

  return (
    <Card>
      <CardTitle
        chip={{ label: '확인 필요', tone: 'pink' }}
        title="입금 내역을 한 번 더 확인할게요"
        subtitle="입금자 이름으로 입금 내역을 찾아 확인해요."
      />
      <WinterField label="입금자 이름" value={name} onChangeText={setName} placeholder="통장에 표시된 이름" autoComplete="name" />
      <WinterField label="입금한 날짜와 시각 (선택)" value={when} onChangeText={setWhen} placeholder="예: 1월 4일 오후 2시" />
      <WinterField
        label="이체한 금액 (선택)"
        value={amount}
        onChangeText={setAmount}
        placeholder={`예: ${formatWon(order.amount)}`}
        keyboardType="number-pad"
        inputMode="numeric"
      />
      {error ? <StatusBanner variant="warning" label={error} /> : null}
      <View style={styles.gap10}>
        <CardButton label="입금 정보 보내기" onPress={() => void send()} disabled={!name.trim()} loading={sending} />
        {name.trim() ? null : <Text style={[t.hint, styles.muted, styles.center]}>입금자 이름을 적어 주세요.</Text>}
      </View>
      <View style={styles.links}>
        <WinterLink label="주문 내역으로 돌아가기" onPress={onClose} text={t.link} />
      </View>
    </Card>
  );
}

/** 입금 기한이 지나 자동 취소된 주문(ORD-02). 다시 주문하거나, 기한 뒤에 이체했다면 입금 문의를 남긴다. */
function ExpiredCard({
  order,
  onReorder,
  onLateDeposit,
}: {
  order: WinterOrder;
  onReorder: () => void;
  onLateDeposit: () => void;
}) {
  return (
    <Card>
      <CardTitle
        chip={{ label: '주문 취소됨', tone: 'pink' }}
        title="입금 기한이 지나 주문이 취소됐어요"
        subtitle="이용권이 필요하면 다시 주문해 주세요. 기한이 지난 뒤 이체했다면 입금 문의를 남겨 주세요."
      />
      <Rows>
        <Row label="주문번호" value={order.orderNo} />
        <Row label="입금할 금액" value={formatWon(order.amount)} />
        <Row label="입금 기한" value={formatWinterDateTime(order.depositDeadlineAt)} />
      </Rows>
      <View style={styles.gap10}>
        <CardButton label="다시 주문하기" onPress={onReorder} />
        <CardButton label="입금 문의하기" variant="outline" onPress={onLateDeposit} />
      </View>
    </Card>
  );
}

/** 주문 취소 전 확인(ORD-01). 입금 전에만 쓴다. 이미 이체했다면 입금 문의를 먼저 남겨 달라고 알린다. */
function CancelOrderCard({
  token,
  order,
  onKeep,
  onCancelled,
}: {
  token: string;
  order: WinterOrder;
  onKeep: () => void;
  onCancelled: (next: WinterOrderMine) => void;
}) {
  const [cancelling, setCancelling] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const cancel = async () => {
    setError(null);
    setCancelling(true);
    try {
      onCancelled(await cancelMyWinterOrder(token));
    } catch (failure) {
      setError(messageForError(failure, '주문을 취소하지 못했어요. 잠시 후 다시 시도해 주세요.'));
      setCancelling(false);
    }
  };

  return (
    <Card>
      <CardTitle
        chip={{ label: '취소 전 확인', tone: 'pink' }}
        title="주문을 취소할까요?"
        subtitle="이미 이체했다면 취소하지 말고 입금 문의를 남겨 주세요."
      />
      <Rows>
        <Row label="주문번호" value={order.orderNo} />
        <Row label="이용권" value={winterPassName(order.product)} />
        <Row label="입금할 금액" value={formatWon(order.amount)} brand />
      </Rows>
      {error ? <StatusBanner variant="warning" label={error} /> : null}
      <View style={styles.gap10}>
        <CardButton label="주문 취소하기" variant="outline" danger onPress={() => void cancel()} loading={cancelling} />
        <CardButton label="그대로 두기" onPress={onKeep} disabled={cancelling} />
      </View>
    </Card>
  );
}

/** 입금 확인 뒤(PAY-04). 이용 시작·종료와 다음 활동을 보인다. */
function PaidCard({
  order,
  mine,
  onLibrary,
  onRefund,
}: {
  order: WinterOrder;
  mine: WinterOrderMine;
  onLibrary: () => void;
  onRefund: () => void;
}) {
  const t = useWinterText();
  const schedule = mine.schedule;
  const startsOn = schedule?.startsOn ?? order.accessStartsOn;
  const endsOn = schedule?.endsOn ?? order.accessEndsOn;
  const premium = order.product === 'PREMIUM';
  // 1월 4일 전에 입금이 확인되면 아직 첫 그림책이 열리지 않았다. 그때는 시작일을 알린다.
  let subtitle = `${formatWinterDate(startsOn)}부터 아이와 첫 그림책을 펼쳐 보세요.`;
  if (schedule?.day === 1) subtitle = '아이와 첫 그림책을 펼쳐 보세요.';
  else if (schedule?.day) subtitle = `오늘은 모험 ${schedule.day}일 차예요.`;
  return (
    <Card>
      <CardTitle chip={{ label: '입금을 확인했어요', tone: 'green' }} title="그림책 모험대 이용권이 열렸어요!" subtitle={subtitle} />
      <Rows>
        <Row label="이용권" value={winterPassName(order.product)} />
        <Row label="주문번호" value={order.orderNo} />
        <Row label="이용 시작" value={formatWinterDate(startsOn)} />
        <Row label="이용 종료" value={formatWinterDate(endsOn)} />
        <Row label="결제 금액" value={formatWon(order.amount)} brand />
        {premium ? <Row label="실물 모험책" value={order.bookChildName ? `${order.bookChildName}의 모험책 1권` : '1권'} /> : null}
        {schedule?.next ? <Row label="다음 활동" value={`${schedule.next.label} · ${formatWinterDate(schedule.next.opensOn)}`} /> : null}
      </Rows>
      {premium ? <Text style={[t.hint, styles.muted]}>실물 모험책은 4주 모험이 끝나면 만들어서 보내 드려요.</Text> : null}
      <CardButton label="모험 시작하기" onPress={onLibrary} />
      <View style={styles.links}>
        <WinterLink label="취소·환불 요청" tone="muted" onPress={onRefund} text={t.linkMuted} />
      </View>
    </Card>
  );
}

/** 취소·환불 요청 전 확인(RFD-01). 운영자가 처리할 때까지 이용권은 그대로 열려 있다. 사유 고르기는 아직 없다. */
function RefundConfirmCard({
  token,
  order,
  onKeep,
  onDone,
}: {
  token: string;
  order: WinterOrder;
  onKeep: () => void;
  onDone: (next: WinterOrderMine) => void;
}) {
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const send = async () => {
    setError(null);
    setSending(true);
    try {
      onDone(await requestWinterRefund(token));
    } catch (failure) {
      setError(messageForError(failure, '환불 요청을 보내지 못했어요. 잠시 후 다시 시도해 주세요.'));
      setSending(false);
    }
  };

  return (
    <Card>
      <CardTitle
        chip={{ label: '환불 전 확인', tone: 'pink' }}
        title="취소·환불을 요청할까요?"
        subtitle="이용한 활동과 남은 활동을 확인한 뒤 환불 금액과 방법을 메일로 안내해 드릴게요."
      />
      <Rows>
        <Row label="주문번호" value={order.orderNo} />
        <Row label="이용권" value={winterPassName(order.product)} />
        <Row label="결제 금액" value={formatWon(order.amount)} brand />
      </Rows>
      <InfoBox head="요청해도 바로 이용이 끝나지 않아요" body="환불이 확정될 때까지 이용권은 그대로 열려 있어요." />
      {error ? <StatusBanner variant="warning" label={error} /> : null}
      <View style={styles.gap10}>
        <CardButton label="환불 요청하기" variant="outline" danger onPress={() => void send()} loading={sending} />
        <CardButton label="이용권으로 돌아가기" onPress={onKeep} disabled={sending} />
      </View>
    </Card>
  );
}

/** 환불 요청을 받은 뒤(RFD-02). 확정 전까지 이용권은 열려 있어 서재로 보낸다. */
function RefundCard({ order, onLibrary }: { order: WinterOrder; onLibrary: () => void }) {
  return (
    <Card>
      <CardTitle
        chip={{ label: '환불 확인 중', tone: 'pink' }}
        title="환불 요청을 받았어요"
        subtitle="담당자가 이용 내역을 확인하고 메일로 알려 드릴게요."
      />
      <Rows>
        <Row label="주문번호" value={order.orderNo} />
        <Row label="이용권" value={winterPassName(order.product)} />
        <Row label="결제 금액" value={formatWon(order.amount)} />
        <Row label="안내받을 이메일" value={order.accountEmail ?? '-'} />
        {order.refundRequestedAt ? <Row label="요청 시각" value={formatWinterDateTime(order.refundRequestedAt)} /> : null}
      </Rows>
      <CardButton label="이용권으로 돌아가기" onPress={onLibrary} />
    </Card>
  );
}

/** "BASIC" → "그림책 모험대 1기 · 4주 기본형" (피그마 PAY-03 이용권 칸) */
function winterPassName(product: string): string {
  return `그림책 모험대 1기 · 4주 ${winterProductName(product)}`;
}

function codeOf(failure: unknown): string | undefined {
  const code = (failure as { code?: unknown } | null)?.code;
  return typeof code === 'string' ? code : undefined;
}

const styles = StyleSheet.create({
  muted: { color: C.neutral600 },
  center: { textAlign: 'center' },
  gap10: { gap: 10 },
  loading: { paddingVertical: 48, alignItems: 'center' },
  links: { flexDirection: 'row', justifyContent: 'center', gap: 40, flexWrap: 'wrap', paddingVertical: 4 },
});
