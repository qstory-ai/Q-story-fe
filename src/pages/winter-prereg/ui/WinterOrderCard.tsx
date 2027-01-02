import { type ReactNode, useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Image, Pressable, StyleSheet, Text, View } from 'react-native';

import { Modal, StatusBanner, webColors as C } from '@/shared/ui';
import { messageForError } from '@/shared/api';
import { winterPreregEntryBody } from '@/entities/analytics';
import {
  cancelMyWinterOrder,
  EMPTY_SHIPPING,
  fetchMyWinterOrder,
  fetchWinterOrderQuote,
  formatWinterAccessEnd,
  formatWinterDate,
  formatWinterDateTime,
  formatWinterDay,
  formatWinterDotDate,
  formatPhone,
  formatWon,
  placeWinterOrder,
  requestWinterRefund,
  saveWinterShipping,
  selectWinterOrderView,
  shouldPollWinterOrder,
  WINTER_ORDER_POLL_MS,
  sendWinterDepositCheck,
  shippingDraftFrom,
  shippingInput,
  shippingReady,
  WINTER_REFUND_REASONS,
  type WinterOrder,
  type WinterOrderBank,
  type WinterOrderMine,
  type WinterOrderQuote,
  type WinterProduct,
  type WinterRefundReason,
  type WinterShipping,
  type WinterShippingDraft,
  winterProductName,
  winterProductPrices,
  winterRefundReasonLabel,
} from '@/entities/winter-order';
import { listChildren, type Child } from '@/entities/child';

import { Card, CardButton, CardTitle, InfoBox, NoticeCard, Row, Rows } from './winter-card';
import { ct, webOnly } from './camp/camp-kit';
import { WinterCheck, WinterChip, WinterField, WinterLink, WinterToggle, tx, useWinterSize, useWinterText } from './winter-kit';
import { OrderBox, OrderColumns, OrderHead, PreregAskBox, PricePanel, ProductTicket, productDetail } from './winter-order-parts';
import { Divider, DoneLink, InfoRow, PanelCard, SkyBox, TotalRow } from './winter-prereg-parts';
import { WINTER_PRICES } from './winter-prices';
import { ShippingFields } from './winter-shipping';

/**
 * /winter?step=buy(사전 신청 완료 화면의 "할인가로 구매하기")와 주문이 있는 보호자의 신청 단계에 들어가는 구매 카드. 보호자만 주문한다(BE winter-order).
 * - quote로 금액과 판매 기간을, me로 지금 주문 상태를 읽는다. 둘 다 보호자 토큰이 있을 때만 부른다.
 * - 결제는 계좌이체다. 주문하면 입금 대기(PENDING)가 되고, 입금이 확인되면 운영자가 PAID로 바꾼다.
 * - 상품은 기본형과 프리미엄 중에서 고른다(PAY-01). 프리미엄은 주문 확인(PAY-02P)에서 책 만들 아이와 배송지를 받는다.
 *   배송지는 환불 요청 전까지 내 이용권에서 입력하거나 고칠 수 있다.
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

  // 입금 대기·확인 중이면 화면을 열어 둔 동안 15초마다, 그리고 탭으로 돌아올 때 다시 읽는다.
  // 관리자가 입금 확인을 누르면 새로고침하지 않아도 개통 카드로 바뀐다. 상태가 그대로면 화면을 건드리지 않는다.
  const waitingStatus = token && mine?.token === token ? mine.value.order?.status : null;
  useEffect(() => {
    if (!token || !shouldPollWinterOrder(waitingStatus)) return undefined;
    let alive = true;
    const check = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      fetchMyWinterOrder(token)
        .then((value) => {
          if (alive && value.order?.status !== waitingStatus) setMineState({ token, value });
        })
        .catch(() => undefined);
    };
    const timer = setInterval(check, WINTER_ORDER_POLL_MS);
    const onVisible = () => {
      if (document.visibilityState === 'visible') check();
    };
    if (typeof document !== 'undefined') document.addEventListener('visibilitychange', onVisible);
    return () => {
      alive = false;
      clearInterval(timer);
      if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', onVisible);
    };
  }, [token, waitingStatus]);

  return {
    quote: token && quote?.token === token ? quote.value : null,
    mine: token && mine?.token === token ? mine.value : null,
    failed: Boolean(token && quote?.token === token && quote.value === null),
    reload,
    setMine,
  };
}

export type WinterOrderStartMode = 'detail' | 'cancel';

/** 주소의 ?order= 값을 처음 열 단계로 바꾼다. 모르는 값은 평소 화면이다. */
export function orderStartMode(value: string | null): WinterOrderStartMode | null {
  return value === 'detail' || value === 'cancel' ? value : null;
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
  preferredProduct = null,
  preregClosesAt = null,
  initialMode = null,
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
  /** 사전 신청 때 고른 희망 이용권. 이용권 고르기(PAY-01)에서 먼저 골라 둔다. */
  preferredProduct?: WinterProduct | null;
  /** 사전 신청 마감 시각(GET /v1/winter-prereg/status). 할인 없는 계정 안내(PAY-01C)가 날짜를 적는다. */
  preregClosesAt?: string | null;
  /** 처음 열 단계. 마이페이지 입금 확인 중 화면(MY-11A)의 주문 상세·주문 취소가 ?order=로 넘긴다. */
  initialMode?: WinterOrderStartMode | null;
}) {
  const { quote, mine, failed, reload, setMine } = order;
  // reorder: 입금 기한이 지난 주문 카드(ORD-02)에서 "다시 주문하기"를 눌렀다.
  // shipping: 프리미엄 배송지 입력·고치기. detail: 구매 내역.
  const [mode, setMode] = useState<'view' | 'deposit' | 'cancel' | 'refund' | 'reorder' | 'shipping' | 'detail'>(initialMode ?? 'view');
  // 방금 취소한 주문. 취소 완료 안내를 한 번 보인다.
  const [cancelled, setCancelled] = useState(false);
  const view = selectWinterOrderView({ auth, parent, mine, quote });

  const update = (next: WinterOrderMine) => {
    setMine(next);
    setMode('view');
  };

  if (view === 'loading' && failed && parent) {
    return (
      <Single>
        <NoticeCard title="구매 정보를 불러오지 못했어요" body="잠시 후 다시 시도해 주세요.">
          <CardButton label="다시 불러오기" onPress={reload} />
        </NoticeCard>
      </Single>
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
      <Single>
        <NoticeCard
          chip={{ label: '구매 시작', tone: 'purple' }}
          title="사전 신청한 이메일로 로그인해 주세요"
          body={'신청한 이메일과 같은 계정이어야 할인이 적용돼요.\n아직 회원이 아니라면 같은 이메일로 가입해 주세요.'}
        >
          <CardButton label="로그인하기" onPress={onLogin} />
          <CardButton label="회원가입하기" variant="outline" onPress={onSignup} />
        </NoticeCard>
      </Single>
    );
  }
  if (view === 'closed-login') {
    return (
      <Single>
        <NoticeCard chip={{ label: WINTER_CLOSED_NOTICE.chip, tone: 'purple' }} title={WINTER_CLOSED_NOTICE.title} body={WINTER_CLOSED_NOTICE.body}>
          <CardButton label={WINTER_CLOSED_NOTICE.button} onPress={onLogin} />
        </NoticeCard>
      </Single>
    );
  }
  if (view === 'not-parent') {
    return (
      <Single>
        <NoticeCard title="보호자 계정에서만 구매할 수 있어요" body="그림책 모험대는 보호자 계정으로 구매해요. 로그아웃하고 보호자 계정으로 로그인해 주세요.">
          <CardButton label="로그아웃하기" onPress={onLogout} />
          <CardButton label="내 홈으로" variant="outline" onPress={onHome} />
        </NoticeCard>
      </Single>
    );
  }
  if (view === 'before') {
    const day = formatWinterDay(quote?.opensAt);
    return (
      <Single>
        <NoticeCard
          title={day ? `${day}부터 구매할 수 있어요` : '곧 구매할 수 있어요'}
          body={day ? `${day} 0시에 이 화면에서 모험대 이용권을 구매할 수 있어요.` : '구매가 열리면 이 화면에서 모험대 이용권을 구매할 수 있어요.'}
        />
      </Single>
    );
  }
  if (view === 'closed') {
    return (
      <Single>
        <NoticeCard chip={{ label: WINTER_CLOSED_NOTICE.chip, tone: 'purple' }} title={WINTER_CLOSED_NOTICE.title} body={WINTER_CLOSED_NOTICE.body}>
          <CardButton label="내 홈으로" onPress={onHome} />
        </NoticeCard>
      </Single>
    );
  }
  if (!token || !mine || !quote) return null;

  const current = mine.order;
  const back = () => setMode('view');
  if ((view === 'paid' || view === 'waiting') && current && mode === 'shipping' && current.product === 'PREMIUM') {
    return (
      <Single>
        <ShippingEditCard token={token} order={current} onClose={back} onSaved={update} />
      </Single>
    );
  }
  if ((view === 'paid' || view === 'waiting' || view === 'refund') && current && mode === 'detail') {
    return (
      <Single>
        <OrderDetailCard order={current} mine={mine} onBack={back} onShipping={view === 'refund' ? null : () => setMode('shipping')} />
      </Single>
    );
  }
  if (view === 'paid' && current) {
    if (mode === 'refund') {
      return (
        <Single>
          <RefundConfirmCard token={token} order={current} onKeep={back} onDone={update} />
        </Single>
      );
    }
    return (
      <PaidCard
        order={current}
        mine={mine}
        onLibrary={onLibrary}
        onRefund={() => setMode('refund')}
        onDetail={() => setMode('detail')}
        onShipping={() => setMode('shipping')}
      />
    );
  }
  if (view === 'refund' && current) {
    return (
      <Single>
        <RefundCard order={current} onLibrary={onLibrary} />
      </Single>
    );
  }
  if (view === 'waiting' && current) {
    if (mode === 'deposit') {
      return (
        <Single>
          <DepositCard token={token} order={current} onClose={() => setMode('view')} onSent={update} />
        </Single>
      );
    }
    if (mode === 'cancel') {
      return (
        <Single>
          <CancelOrderCard
            token={token}
            order={current}
            onKeep={() => setMode('view')}
            onCancelled={(next) => {
              setCancelled(true);
              update(next);
            }}
          />
        </Single>
      );
    }
    return (
      <WaitingCard
        order={current}
        bank={mine.bank}
        onDeposit={() => setMode('deposit')}
        onCancel={() => setMode('cancel')}
        onShipping={() => setMode('shipping')}
      />
    );
  }
  // 입금 기한이 지난 뒤 입금한 보호자. 서버는 EXPIRED 주문도 입금 정보를 받아 확인 중으로 돌린다.
  if (mode === 'deposit' && current?.status === 'EXPIRED') {
    return (
      <Single>
        <DepositCard token={token} order={current} onClose={() => setMode('view')} onSent={update} />
      </Single>
    );
  }
  if (current?.status === 'EXPIRED' && !cancelled && mode !== 'reorder') {
    return (
      <Single>
        <ExpiredCard order={current} onReorder={() => setMode('reorder')} onLateDeposit={() => setMode('deposit')} />
      </Single>
    );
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
      onRelogin={onLogout}
      preferredProduct={preferredProduct}
      preregClosesAt={preregClosesAt}
    />
  );
}

/** 판매가 끝난 뒤 보이는 안내(ERR-03). 비회원 구매 화면과 사전 신청 화면이 같은 글을 쓴다. */
export const WINTER_CLOSED_NOTICE = {
  chip: '1월 12일부터',
  title: '사전 신청과 구매가 끝났어요',
  body: '그림책 모험대 1기는 1월 11일까지 구매할 수 있었어요. 이미 구매하셨다면 로그인해서 이용권을 확인해 주세요.',
  button: '이용권 확인하기',
} as const;

/** 카드 하나짜리 화면(안내, 입금 문의, 취소 확인 등). 구매 화면은 1232 폭이라 카드만 768 폭 가운데에 둔다. */
function Single({ children }: { children: ReactNode }) {
  return <View style={styles.single}>{children}</View>;
}

const SHIPPING_CONSENT = [
  '모으는 항목: 받는 분 이름, 연락처, 주소',
  '쓰는 곳: 실물 모험책 배송',
  '보관 기간: 배송을 마치고 3개월 뒤 지워요',
  '동의하지 않으면 프리미엄을 주문할 수 없어요. 기본형은 배송 정보 없이 주문할 수 있어요.',
].join('\n');

/** 배송 정보 수집·이용 동의. "보기"를 누르면 항목·목적·보관 기간을 펼친다. */
function ShippingConsent({ checked, onChange }: { checked: boolean; onChange: (next: boolean) => void }) {
  const t = useWinterText();
  const [open, setOpen] = useState(false);
  return (
    <View style={styles.gap10}>
      <WinterCheck
        checked={checked}
        onChange={onChange}
        label="[필수] 모험책을 보내기 위한 배송 정보 수집·이용에 동의해요."
        trailing={<WinterLink label={open ? '접기' : '보기'} tone="muted" onPress={() => setOpen(!open)} text={t.linkMuted} />}
      />
      {open ? (
        <View style={styles.consentBox}>
          <Text style={[t.hint, styles.muted]}>{SHIPPING_CONSENT}</Text>
        </View>
      ) : null}
    </View>
  );
}

/** 프리미엄 책을 만들 아이 고르기. 이 계정에 등록된 아이 목록을 읽는다. 한 명뿐이면 그 아이로 정한다. */
function useBookChild(token: string, premium: boolean) {
  const [children, setChildren] = useState<{ token: string; value: Child[] | null } | null>(null);
  const [childId, setChildId] = useState<string | null>(null);
  const kids = children?.token === token ? children.value : undefined;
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

  return { kids, bookChild, setChildId };
}

/** PAY-04 왼쪽 그림(피그마에서 내려받음). */
const PAID_ART = '/winter/paid-art.webp';


/**
 * 구매 조건 창(PAY-02C). 이용 기간, 받는 것, 취소·환불, 문의를 적는다.
 * 취소·환불 문구는 노션 "주문·결제·이용권 개통 및 취소·환불" 부록 B ②와 ⑩을 그대로 옮겼다.
 * 판매자 정보(상호, 사업자등록번호, 통신판매업 신고번호 등)는 사업자등록 뒤 확정돼 아직 넣지 않았다.
 */
function TermsModal({ visible, quote, onClose }: { visible: boolean; quote: WinterOrderQuote; onClose: () => void }) {
  const t = useWinterText();
  const first = formatWinterDay(quote.opensAt);
  const last = formatWinterDay(quote.closesAt, 'close');
  const firstEnd = formatWinterAccessEnd(quote.opensAt, 'open');
  const lastEnd = formatWinterAccessEnd(quote.closesAt, 'close');
  const example = first && last && firstEnd && lastEnd ? ` ${first}에 열리면 ${firstEnd}까지, ${last}에 열리면 ${lastEnd}까지예요.` : '';
  const sections = [
    { head: '이용 기간', body: `이용권이 열린 날부터 한 달 동안 이용해요.${example} 자동으로 다시 결제되지 않아요.` },
    {
      head: '받는 것',
      body: '기본형은 그림책 4편, 활동 12회, 주간 리포트, 디지털 모험록이에요. 등록한 아이 모두 함께 이용해요. 프리미엄은 고른 아이 한 명의 맞춤 PDF, 실물 모험책 1권과 국내 기본 배송이 더해져요.',
    },
    {
      head: '취소·환불',
      body: [
        '개통 전에는 이용권 금액을 전액 환불해 드려요. 개통 후에도 등록된 아이들이 유료 활동을 시작하지 않았다면 이용 기간 안에 전액 환불받으실 수 있어요. 한 명이라도 유료 그림책을 읽거나 모험에 참여했다면 환불 요청일을 포함해 남은 기간만큼 돌려드려요. 로그인이나 무료체험만 하셨다면 유료 활동을 시작한 것으로 보지 않아요.',
        '· 이용권 환불액 = 실제 결제한 이용권 금액 × 남은 일수 ÷ 전체 이용일 수. 원 미만은 올려 드려요.',
        '· 프리미엄은 같은 할인 조건의 기본형 금액으로 이용권 환불액을 계산하고, 맞춤 제작비는 제작 단계에 따라 따로 계산해요. 인쇄 전에 책 제작만 취소하시면 사전신청 구매는 30,000원, 일반 구매는 35,000원을 돌려드려요.',
        '· 법령에 따른 청약철회와 피해 구제 권리는 그대로 보장돼요.',
      ].join('\n'),
    },
    {
      head: '문의',
      body: '마이페이지 > 내 이용권에서 ‘취소·환불 요청’을 눌러 주세요. 화면을 열기 어렵다면 qstoryai@gmail.com으로 주문번호와 요청 내용을 보내 주세요.',
    },
  ];
  return (
    <Modal visible={visible} size="dialog" title="구매 조건" accessibilityLabel="구매 조건" positiveAction={{ label: '확인했어요', onPress: onClose }}>
      <View style={styles.gap16}>
        {sections.map((item) => (
          <View key={item.head} style={styles.gap4}>
            <Text style={[t.label, styles.ink]}>{item.head}</Text>
            <Text style={[t.hint, styles.body700]}>{item.body}</Text>
          </View>
        ))}
      </View>
    </Modal>
  );
}

/** 주문 확인에 들어오면 잠깐 띄우는 알림(PAY-02 "사전 신청을 확인했어요"). 4초 뒤 사라진다. */
function PreregToast({ discount }: { discount: number }) {
  const lg = useWinterSize() === 'lg';
  const [shown, setShown] = useState(true);
  useEffect(() => {
    const id = setTimeout(() => setShown(false), 4000);
    return () => clearTimeout(id);
  }, []);
  if (!shown) return null;
  return (
    <View style={[styles.toast, lg && styles.toastLg]} accessibilityRole="alert">
      <Text style={[lg ? tx(20, 30, '700') : tx(15, 22, '700'), styles.white]}>사전 신청을 확인했어요</Text>
      <Text style={[lg ? tx(17, 26, '400') : tx(14, 21, '400'), styles.white]}>신청하신 계정이라 {formatWon(discount)} 할인을 적용했어요.</Text>
    </View>
  );
}

/**
 * 구매 두 단계. choose(PAY-01)에서 기본형과 프리미엄 티켓을 고르고, confirm(PAY-02·02P)에서 주문 내용과 동의를 확인한다.
 * 프리미엄은 confirm에서 책 만들 아이와 배송지를 받는다. 넓은 화면은 오른쪽에 결제 금액 칸이 붙고 좁은 화면은 그 칸이 아래로 간다.
 * 할인이 없는 계정(PAY-01C·02B)은 결제 금액 아래에 사전 신청한 이메일로 다시 로그인하라는 안내를 붙인다.
 */
function OrderForm({
  token,
  quote,
  cancelled,
  onPlaced,
  onClosed,
  onExists,
  onProgram,
  onRelogin,
  preferredProduct,
  preregClosesAt,
}: {
  token: string;
  quote: WinterOrderQuote;
  cancelled: boolean;
  onPlaced: (result: { order: WinterOrder; bank: WinterOrderBank | null }) => void;
  onClosed: () => void;
  onExists: () => void;
  onProgram: () => void;
  /** 다른 이메일로 로그인한 보호자가 사전 신청한 이메일로 다시 로그인한다(로그아웃 뒤 로그인 안내). */
  onRelogin: () => void;
  preferredProduct: WinterProduct | null;
  preregClosesAt: string | null;
}) {
  const t = useWinterText();
  const prices = winterProductPrices(quote);
  const choosing = prices.length > 1;
  const [phase, setPhase] = useState<'choose' | 'confirm'>(choosing ? 'choose' : 'confirm');
  const [product, setProduct] = useState<WinterProduct>(() =>
    preferredProduct && prices.some((item) => item.product === preferredProduct) ? preferredProduct : 'BASIC',
  );
  const [terms, setTerms] = useState(false);
  const closeDay = formatWinterDay(quote.closesAt, 'close');
  const preregEnd = formatWinterDay(preregClosesAt, 'close');
  // 사전 신청 마감 전이면 '받아요', 지나면 '끝났어요'로 안내한다.
  const [openedAt] = useState(() => Date.now());
  const preregOpen = preregClosesAt ? openedAt < new Date(preregClosesAt).getTime() : false;
  const price = prices.find((item) => item.product === product) ?? prices[0];
  const premium = price.product === 'PREMIUM';
  const name = winterProductName(price.product);
  const [agreed, setAgreed] = useState(false);
  const [shipAgreed, setShipAgreed] = useState(false);
  const [shipping, setShipping] = useState<WinterShippingDraft>(EMPTY_SHIPPING);
  const [showErrors, setShowErrors] = useState(false);
  const [placing, setPlacing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { kids, bookChild, setChildId } = useBookChild(token, premium);

  const blocker = (): string | null => {
    if (premium && !bookChild) return '그림책을 만들 아이를 한 명 골라 주세요.';
    if (premium && !shippingReady(shipping)) return '모험책을 받을 배송지를 확인해 주세요.';
    if (!agreed || (premium && !shipAgreed)) return '필수 항목에 동의해 주세요.';
    return null;
  };

  const place = async () => {
    setError(null);
    const reason = blocker();
    if (reason) {
      setShowErrors(true);
      setError(reason);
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
        shipping: premium ? shippingInput(shipping) : null,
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

  const sale = price.discount > 0;
  const ask = sale ? null : (
    <PreregAskBox amount={WINTER_PRICES[price.product === 'PREMIUM' ? 'PREMIUM' : 'BASIC'].prereg} preregEnd={preregEnd} preregOpen={preregOpen} onLogin={phase === 'confirm' ? onRelogin : undefined} />
  );
  const until = closeDay ? `${closeDay} 23:59까지` : '판매 기간 안에';
  const warning = cancelled ? <StatusBanner variant="warning" label="주문을 취소했어요. 다시 주문하려면 아래에서 진행해 주세요." /> : null;

  if (phase === 'choose') {
    return (
      <View style={styles.order}>
        <OrderHead
          title="이용권을 골라 주세요"
          subtitle={prices.some((item) => item.discount > 0) ? `${until} 주문하면 사전 신청 할인가가 적용돼요. 입금은 주문한 때부터 24시간 안에 해 주세요.` : `${until} 주문해 주세요. 입금은 주문한 때부터 24시간 안에 해 주세요.`}
          step={null}
        />
        {warning}
        <OrderColumns
          main={
            <View style={styles.gap16} accessibilityRole="radiogroup" accessibilityLabel="이용권 고르기">
              {prices.map((item) => (
                <ProductTicket key={item.product} price={item} selected={item.product === price.product} until={closeDay} onPress={() => setProduct(item.product)} />
              ))}
              {/* 프로그램 다시 보기는 화면 위 돌아가기 줄(PreregBack) 하나만 둔다. */}
            </View>
          }
          side={
            <>
              <PricePanel price={price} buttonLabel={`${name} 주문하기`} onPress={() => setPhase('confirm')} />
              {ask}
            </>
          }
        />
      </View>
    );
  }

  return (
    <View style={styles.order}>
      <OrderHead title="주문 확인" subtitle="이용권과 금액을 확인하고 주문해 주세요." step={1} />
      {warning}
      <OrderColumns
        main={
          <>
            <OrderBox>
              <WinterChip label={name} tone="purple" />
              <View style={styles.gap4}>
                <Text style={[t.label, styles.ink]}>그림책 모험대 1기 이용권</Text>
                <Text style={[t.hint, styles.muted]}>{productDetail(price.product)}</Text>
              </View>
              <Rows>
                <Row label="이용 계정" value={quote.accountEmail ?? '-'} />
                <Row label="이용 기간" value="이용권이 열린 날부터 한 달" />
                <Row label="결제 방법" value="계좌이체" />
              </Rows>
            </OrderBox>
            {premium ? (
              <OrderBox>
                <View style={styles.gap4}>
                  <Text style={[t.label, styles.ink]}>실물 모험책 받기</Text>
                  <Text style={[t.hint, styles.muted]}>4주 모험이 끝나면 고른 아이의 이야기를 책으로 만들어 보내 드려요.</Text>
                </View>
                <BookChildPicker kids={kids} bookChild={bookChild} onChange={setChildId} showErrors={showErrors} />
                <ShippingFields draft={shipping} onChange={setShipping} showErrors={showErrors} />
              </OrderBox>
            ) : null}
            <OrderBox>
              <WinterCheck
                checked={agreed}
                onChange={setAgreed}
                label="[필수] 이용 기간과 금액, 취소·환불 규정을 확인했어요."
                trailing={<WinterLink label="보기" tone="muted" onPress={() => setTerms(true)} text={t.linkMuted} />}
              />
              {premium ? <ShippingConsent checked={shipAgreed} onChange={setShipAgreed} /> : null}
            </OrderBox>
            {choosing ? (
              <View style={styles.linksStart}>
                <WinterLink label="이용권 다시 고르기" tone="muted" onPress={() => setPhase('choose')} text={t.linkMuted} />
              </View>
            ) : null}
          </>
        }
        side={
          <>
            <PricePanel
              price={price}
              buttonLabel="주문하고 계좌 확인하기"
              onPress={() => void place()}
              confirm
              loading={placing}
              footer={error ? <StatusBanner variant="warning" label={error} /> : null}
            />
            {ask}
          </>
        }
      />
      <TermsModal visible={terms} quote={quote} onClose={() => setTerms(false)} />
      {sale && quote.preregApplied ? <PreregToast discount={price.discount} /> : null}
    </View>
  );
}

function BookChildPicker({
  kids,
  bookChild,
  onChange,
  showErrors,
}: {
  kids: Child[] | null | undefined;
  bookChild: string | null;
  onChange: (next: string | null) => void;
  showErrors: boolean;
}) {
  const t = useWinterText();
  if (kids === undefined) return <ActivityIndicator />;
  if (kids === null) return <StatusBanner variant="warning" label="아이 목록을 불러오지 못했어요. 새로고침한 뒤 다시 시도해 주세요." />;
  if (kids.length === 0) return <StatusBanner variant="warning" label="프리미엄 책을 만들려면 아이를 먼저 등록해 주세요. 아이를 등록한 뒤 다시 주문하면 돼요." />;
  return (
    <View style={styles.gap10}>
      <WinterToggle label="그림책을 만들 아이" options={kids.map((kid) => ({ value: kid.id, label: kid.name }))} value={bookChild} onChange={onChange} />
      <Text style={[t.hint, showErrors && !bookChild ? styles.error : styles.muted]}>
        {kids.length === 1 ? `${kids[0].name}의 모험으로 맞춤 PDF와 실물책을 만들어요.` : '맞춤 PDF와 실물책은 아이 한 명 몫이에요. 책에 담을 아이를 골라 주세요.'}
      </Text>
    </View>
  );
}

/** 입금 대기(PENDING, PAY-03)와 입금 확인 중(CHECKING, ORD-04). 계좌와 기한, 통장에 적을 주문번호를 보이고 입금 문의·취소를 둔다. */
function WaitingCard({
  order,
  bank,
  onDeposit,
  onCancel,
  onShipping,
}: {
  order: WinterOrder;
  bank: WinterOrderBank | null;
  onDeposit: () => void;
  onCancel: () => void;
  onShipping: () => void;
}) {
  const t = useWinterText();
  const missingShipping = order.product === 'PREMIUM' && !order.shipping;
  // 입금 전에도 주소를 바꿀 수 있다(서버는 PENDING·CHECKING·PAID에서 받는다). 취소하고 다시 주문하지 않아도 된다.
  const canEditShipping = order.product === 'PREMIUM' && Boolean(order.shipping);
  const lg = useWinterSize() === 'lg';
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
      <Single>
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
          {missingShipping ? <ShippingMissing onShipping={onShipping} /> : null}
          <View style={styles.links}>
            <WinterLink label="입금 정보 다시 보내기" onPress={onDeposit} text={t.link} />
            {canEditShipping ? <WinterLink label="배송지 고치기" onPress={onShipping} text={t.link} /> : null}
            <WinterLink label="주문 취소" tone="muted" onPress={onCancel} text={t.linkMuted} />
          </View>
        </Card>
      </Single>
    );
  }

  const account = `${bank?.bankName ?? ''} ${bank?.accountNumber ?? ''}`.trim();
  return (
    <View style={styles.order}>
      <OrderHead title="아래 계좌로 이체해 주세요" subtitle={`받는 분 통장에 주문번호 ${order.orderNo}${subjectJosa(order.orderNo)} 보이도록 적어 주세요.`} step={2} />
      <OrderColumns
        main={
          <>
            <PanelCard title="입금 계좌" aside={<WinterChip size="xs" label="입금 확인 전" tone="pink" />}>
              <View style={styles.gap16}>
                <View style={styles.lineRow}>
                  <Text style={[t.label, styles.ink]}>입금할 금액</Text>
                  <Text style={[lg ? ct(32, 42, '800') : ct(24, 32, '800'), styles.brand]}>{formatWon(order.amount)}</Text>
                </View>
                <InfoRow label="이용권" value={`그림책 모험대 1기 · ${winterProductName(order.product)}`} />
              </View>
              <Divider />
              <View style={styles.gap16}>
                <InfoRow label="계좌번호" value={ready ? account : '준비 중이에요. 곧 메일로 알려드려요.'} />
                {ready ? <InfoRow label="예금주" value={bank?.holder ?? '-'} /> : null}
                <View style={styles.lineRow}>
                  <Text style={[t.sub, styles.muted]}>받는 분 통장 표시</Text>
                  <View style={styles.copyRow}>
                    <Text style={[t.label, styles.ink]}>{order.orderNo}</Text>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="주문번호 복사"
                      onPress={() => void copy('order')}
                      style={({ pressed }) => [styles.copyPill, pressed && styles.pressed]}
                    >
                      <Text style={[t.label, styles.brand]}>{copied === 'order' ? '복사됨' : '복사'}</Text>
                    </Pressable>
                  </View>
                </View>
              </View>
              {ready ? <CardButton label={copied === 'account' ? '계좌번호를 복사했어요' : '계좌번호 복사하기'} onPress={() => void copy('account')} /> : null}
            </PanelCard>
            {missingShipping ? <ShippingMissing onShipping={onShipping} /> : null}
          </>
        }
        side={
          <>
            <PanelCard title="입금 기한">
              <Text style={[lg ? ct(26, 36, '800') : ct(20, 28, '800'), styles.ink]}>{`${formatWinterDateTime(order.depositDeadlineAt)}까지`}</Text>
              <Text style={[t.hint, styles.muted]}>은행에 입금된 시각을 기준으로 봐요.</Text>
            </PanelCard>
            <SkyBox
              head="이체했다면 기다려 주세요"
              body={'따로 알려 주지 않아도 돼요. 입금을 확인하면\n이 화면이 바뀌고 메일로도 알려 드려요.\n이미 보냈다면 다시 이체하지 마세요.'}
            />
            <View style={styles.links}>
              <DoneLink label="입금 문의" onPress={onDeposit} />
              {canEditShipping ? <DoneLink label="배송지 고치기" onPress={onShipping} /> : null}
              <DoneLink label="주문 취소" onPress={onCancel} />
            </View>
          </>
        }
      />
    </View>
  );
}

/** 주문번호 뒤 조사. 끝 숫자를 읽는 소리로 이/가를 고른다(W0123이, W0125가). 숫자가 아니면 "이"로 둔다. */
function subjectJosa(text: string): string {
  const last = text.slice(-1);
  return '2459'.includes(last) && last !== '' ? '가' : '이';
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

/**
 * 입금 확인 뒤(PAY-04·04B·04P). 왼쪽 그림, 오른쪽 영수증, 아래 가운데 "모험 시작하기"다.
 * 피그마에 없는 취소·환불 요청과 배송지 고치기 링크는 기능을 지키려고 구매 내역 보기 옆에 그대로 둔다.
 */
function PaidCard({
  order,
  mine,
  onLibrary,
  onRefund,
  onDetail,
  onShipping,
}: {
  order: WinterOrder;
  mine: WinterOrderMine;
  onLibrary: () => void;
  onRefund: () => void;
  onDetail: () => void;
  onShipping: () => void;
}) {
  const t = useWinterText();
  const lg = useWinterSize() === 'lg';
  const schedule = mine.schedule;
  const startsOn = schedule?.startsOn ?? order.accessStartsOn;
  const endsOn = schedule?.endsOn ?? order.accessEndsOn;
  const premium = order.product === 'PREMIUM';
  // 1월 4일 전에 입금이 확인되면 아직 첫 그림책이 열리지 않았다. 그때는 시작일을 알린다.
  let subtitle = `${formatWinterDate(startsOn)}부터 아이와 첫 그림책을 펼쳐 보세요.`;
  if (schedule?.day === 1) subtitle = '아이와 첫 그림책을 펼쳐 보세요.';
  else if (schedule?.day) subtitle = `오늘은 모험 ${schedule.day}일 차예요.`;
  return (
    <View style={styles.order}>
      <OrderHead title="그림책 모험대 이용권이 열렸어요!" subtitle={subtitle} step={3} />
      <OrderColumns
        main={
          <>
            {lg ? (
              <Image
                source={{ uri: PAID_ART }}
                resizeMode="cover"
                style={styles.paidArt}
                accessibilityLabel="눈사람 동글이에게 손을 흔드는 아이와 냉동 트럭"
              />
            ) : null}
            {premium && order.shipping ? <Text style={[t.sub, styles.body700]}>실물 모험책은 4주 모험이 끝나면 만들어서 보내 드려요</Text> : null}
            {premium && !order.shipping ? <ShippingMissing onShipping={onShipping} /> : null}
          </>
        }
        side={
          <View style={styles.receipt}>
            <View style={styles.receiptHead}>
              <View style={styles.check}>
                <Text style={[tx(22, 26, '700'), styles.white]}>✓</Text>
              </View>
              <Text style={[lg ? ct(26, 36, '800') : ct(20, 28, '800'), styles.ink, styles.center]}>입금을 확인했어요</Text>
            </View>
            <View style={styles.gap16}>
              <InfoRow label="이용권" value={winterProductName(order.product)} />
              <InfoRow label="주문번호" value={order.orderNo} />
              <InfoRow label="이용 시작" value={formatWinterDotDate(startsOn)} />
              <InfoRow label="이용 종료" value={formatWinterDotDate(endsOn)} />
              {premium ? <InfoRow label="실물 모험책" value={order.bookChildName ? `${order.bookChildName} · 1권` : '1권'} /> : null}
              {schedule?.next ? <InfoRow label="다음 활동" value={`${schedule.next.label} · ${formatWinterDate(schedule.next.opensOn)}`} /> : null}
            </View>
            <Divider />
            <TotalRow label="결제 금액" value={formatWon(order.amount)} />
          </View>
        }
      />
      <View style={styles.paidActions}>
        <CardButton label="모험 시작하기  →" onPress={onLibrary} />
        <View style={styles.links}>
          <DoneLink label="구매 내역 보기" onPress={onDetail} />
          {premium && order.shipping ? <DoneLink label="배송지 고치기" onPress={onShipping} /> : null}
          <DoneLink label="취소·환불 요청" onPress={onRefund} />
        </View>
      </View>
    </View>
  );
}

/** 취소·환불 요청 전 확인(RFD-01). 운영자가 처리할 때까지 이용권은 그대로 열려 있다. 사유는 칩 하나를 고를 수 있고 비워도 된다. */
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
  const t = useWinterText();
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reason, setReason] = useState<WinterRefundReason | null>(null);

  const send = async () => {
    setError(null);
    setSending(true);
    try {
      onDone(await requestWinterRefund(token, reason));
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
      <View style={styles.gap10}>
        <Text style={[t.label, styles.ink]}>어떤 이유로 취소하시나요? (선택)</Text>
        <View style={styles.reasons} accessibilityRole="radiogroup" accessibilityLabel="취소 이유">
          {WINTER_REFUND_REASONS.map((item) => {
            const on = item.value === reason;
            return (
              <Pressable
                key={item.value}
                accessibilityRole="radio"
                aria-checked={on}
                onPress={() => setReason(on ? null : item.value)}
                style={({ pressed }) => [styles.reason, on && styles.reasonOn, pressed && styles.pressed]}
              >
                <Text style={[tx(14, 20, on ? '700' : '500'), on ? styles.brand : styles.body700]}>{item.label}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>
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
        {winterRefundReasonLabel(order.refundReason) ? <Row label="취소 이유" value={winterRefundReasonLabel(order.refundReason) ?? ''} /> : null}
      </Rows>
      <CardButton label="이용권으로 돌아가기" onPress={onLibrary} />
    </Card>
  );
}

/** 프리미엄 배송지 한 줄. "(04524) 서울 중구 세종대로 110 3층" */
function shippingLine(shipping: WinterShipping): string {
  return `(${shipping.zip}) ${shipping.address}${shipping.addressDetail ? ` ${shipping.addressDetail}` : ''}`;
}

/** 프리미엄인데 배송지가 비어 있을 때 띄우는 안내와 버튼. 예전 주문이거나 서버가 배송지를 못 받은 경우다. */
function ShippingMissing({ onShipping }: { onShipping: () => void }) {
  return (
    <View style={styles.gap10}>
      <StatusBanner variant="warning" label="실물 모험책을 받을 배송지가 아직 없어요. 책을 보내기 전에 적어 주세요." />
      <CardButton label="배송지 입력하기" variant="outline" onPress={onShipping} />
    </View>
  );
}

/** 배송지 입력·고치기(내 이용권). 환불 요청이나 취소 전까지만 연다. 서버도 같은 상태에서만 받는다. */
function ShippingEditCard({
  token,
  order,
  onClose,
  onSaved,
}: {
  token: string;
  order: WinterOrder;
  onClose: () => void;
  onSaved: (next: WinterOrderMine) => void;
}) {
  const t = useWinterText();
  const [draft, setDraft] = useState<WinterShippingDraft>(() => shippingDraftFrom(order.shipping));
  const [agreed, setAgreed] = useState(Boolean(order.shipping));
  const [showErrors, setShowErrors] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async () => {
    setError(null);
    if (!shippingReady(draft) || !agreed) {
      setShowErrors(true);
      setError(agreed ? '배송지를 다시 확인해 주세요.' : '배송 정보 수집·이용에 동의해 주세요.');
      return;
    }
    setSaving(true);
    try {
      onSaved(await saveWinterShipping(token, shippingInput(draft)));
    } catch (failure) {
      setError(messageForError(failure, '배송지를 저장하지 못했어요. 잠시 후 다시 시도해 주세요.'));
      setSaving(false);
    }
  };

  return (
    <Card>
      <CardTitle
        chip={{ label: '실물 모험책', tone: 'purple' }}
        title={order.shipping ? '배송지를 고칠게요' : '배송지를 알려 주세요'}
        subtitle={`4주 모험이 끝나면 ${order.bookChildName ? `${order.bookChildName}의 ` : ''}모험책을 이 주소로 보내 드려요.`}
      />
      <ShippingFields draft={draft} onChange={setDraft} showErrors={showErrors} />
      <ShippingConsent checked={agreed} onChange={setAgreed} />
      {error ? <StatusBanner variant="warning" label={error} /> : null}
      <CardButton label="배송지 저장하기" onPress={() => void save()} loading={saving} />
      <View style={styles.links}>
        <WinterLink label="이용권으로 돌아가기" onPress={onClose} text={t.link} />
      </View>
    </Card>
  );
}

/** 구매 내역(PAY-04 "구매 내역 보기"). 주문 한 건의 금액과 입금, 이용 기간, 배송지를 모아 보인다. */
function OrderDetailCard({
  order,
  mine,
  onBack,
  onShipping,
}: {
  order: WinterOrder;
  mine: WinterOrderMine;
  onBack: () => void;
  onShipping: (() => void) | null;
}) {
  const t = useWinterText();
  const premium = order.product === 'PREMIUM';
  const startsOn = mine.schedule?.startsOn ?? order.accessStartsOn;
  const endsOn = mine.schedule?.endsOn ?? order.accessEndsOn;
  return (
    <Card>
      <CardTitle title="구매 내역" subtitle={`주문번호 ${order.orderNo}`} />
      <Rows>
        <Row label="이용권" value={winterPassName(order.product)} />
        <Row label="주문 시각" value={formatWinterDateTime(order.createdAt)} />
        <Row label="정가" value={formatWon(order.listPrice)} />
        {order.discount > 0 ? <Row label="할인" value={`-${formatWon(order.discount)}`} /> : null}
        <Row label="결제 금액" value={formatWon(order.amount)} brand />
        <Row label="결제 방법" value="계좌이체" />
        {order.paidAt ? <Row label="입금 확인" value={formatWinterDateTime(order.paidAt)} /> : null}
        {startsOn ? <Row label="이용 기간" value={`${formatWinterDate(startsOn)} ~ ${formatWinterDate(endsOn)}`} /> : null}
      </Rows>
      {premium ? (
        <Rows>
          <Row label="책 만들 아이" value={order.bookChildName ?? '-'} />
          <Row label="받는 분" value={order.shipping ? `${order.shipping.name} · ${formatPhone(order.shipping.phone)}` : '-'} />
          <Row label="배송지" value={order.shipping ? shippingLine(order.shipping) : '아직 없어요'} />
        </Rows>
      ) : null}
      {premium && onShipping ? <CardButton label={order.shipping ? '배송지 고치기' : '배송지 입력하기'} variant="outline" onPress={onShipping} /> : null}
      <View style={styles.links}>
        <WinterLink label="이용권으로 돌아가기" onPress={onBack} text={t.link} />
      </View>
    </Card>
  );
}

/** "BASIC" → "그림책 모험대 1기 · 기본형" (피그마 PAY-03 이용권 칸) */
function winterPassName(product: string): string {
  return `그림책 모험대 1기 · ${winterProductName(product)}`;
}

function codeOf(failure: unknown): string | undefined {
  const code = (failure as { code?: unknown } | null)?.code;
  return typeof code === 'string' ? code : undefined;
}

const styles = StyleSheet.create({
  ink: { color: C.neutral900 },
  body700: { color: C.neutral700 },
  brand: { color: C.purple600 },
  error: { color: C.error },
  muted: { color: C.neutral600 },
  pressed: { opacity: 0.85 },
  gap4: { gap: 4 },
  gap16: { gap: 16 },
  order: { gap: 20, width: '100%' },
  white: { color: C.white },
  // 아래 가운데에 뜨는 알림(피그마 1232 폭, 높이 72, 둥근 끝).
  toast: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 16,
    alignSelf: 'center',
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    columnGap: 14,
    paddingHorizontal: 24,
    paddingVertical: 14,
    borderRadius: 999,
    backgroundColor: C.neutral900,
    ...webOnly({ position: 'fixed', left: 20, right: 20, maxWidth: 1232, marginHorizontal: 'auto', zIndex: 50 }),
  },
  toastLg: { minHeight: 72, bottom: 40 },
  lineRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  copyRow: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  copyPill: { height: 48, paddingHorizontal: 24, borderRadius: 999, borderWidth: 1, borderColor: C.purple200, backgroundColor: C.white, alignItems: 'center', justifyContent: 'center' },
  paidArt: { width: '100%', aspectRatio: 764 / 450, borderRadius: 24 },
  receipt: { gap: 22, paddingHorizontal: 36, paddingVertical: 32 },
  receiptHead: { alignItems: 'center', gap: 12 },
  check: { width: 52, height: 52, borderRadius: 26, backgroundColor: C.green500, alignItems: 'center', justifyContent: 'center' },
  paidActions: { width: '100%', maxWidth: 360, alignSelf: 'center', gap: 8, paddingTop: 24 },
  single: { width: '100%', maxWidth: 768, alignSelf: 'center' },
  linksStart: { flexDirection: 'row', gap: 24, flexWrap: 'wrap', paddingVertical: 4 },
  consentBox: { paddingHorizontal: 14, paddingVertical: 12, borderRadius: 12, backgroundColor: C.neutral50 },
  reasons: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  reason: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: 999, borderWidth: 1, borderColor: C.neutral200, backgroundColor: C.white },
  reasonOn: { borderColor: C.purple500, backgroundColor: C.purple50 },
  center: { textAlign: 'center' },
  gap10: { gap: 10 },
  loading: { paddingVertical: 48, alignItems: 'center' },
  links: { flexDirection: 'row', justifyContent: 'center', gap: 40, flexWrap: 'wrap', paddingVertical: 4 },
});
