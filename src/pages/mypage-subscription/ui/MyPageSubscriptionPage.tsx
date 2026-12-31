import { useEffect, useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { useNavigate, useSearchParams } from 'react-router-dom';

import { ErrorState, LoadingState, StatusBanner, webColors as C } from '@/shared/ui';
import { messageForError } from '@/shared/api';
import { isFreeAccess, useAuth } from '@/entities/auth';
import { getPaymentHistory, type PaymentHistoryItem } from '@/entities/payment';
import { BETA_OPEN_ACCESS_NOTICE, FREE_ACCESS_NOTICE, subscriptionStatusLabel } from '@/shared/config';
import { billingGuidance, formatLongDate, formatWon, paymentStatusLabel, receiptLink } from '@/features/subscription-overview';
import { monthDay, useMyWinterStanding, winterBookProofReady } from '@/entities/winter-order';
import { MT, MyButton, MyCard, MyCardHeading, MyChip, MyPageFrame, MyToast, myText } from '@/widgets/mypage-layout';

import { WinterCheckingView } from './WinterCheckingView';
import { WinterOrderDetail } from './WinterOrderDetail';
import { WinterPassSections } from './WinterPassSections';
import { WinterProofView } from './WinterProofView';
import { WinterScheduleView } from './WinterScheduleView';

const SUBSCRIPTION_PATH = '/mypage/subscription';
/** 구매 화면(입금 안내 PAY-03). ?order=로 구매 내역이나 주문 취소 확인을 바로 연다. */
const ORDER_PATH = '/winter?step=buy';

/**
 * 보호자 이용권. 기관 이용권(OrganizationSubscriptionPage)과 같은 순서(상태 카드 → 결제 안내 → 결제 내역)를
 * 마이페이지 새 틀(리포트 탭과 같은 흰 카드)로 보인다. 문구와 계산은 features/subscription-overview의 lib를 그대로 쓴다.
 * 선생님·관리자는 결제하지 않으므로 상태와 베타 안내만 본다.
 * 전체 무료 개방(isFreeAccess) 중에는 결제 버튼과 결제 안내를 숨기고 무료 안내만 보인다. 지난 결제 내역은 그대로 둔다.
 * 모험대 이용권을 결제한 보호자는 시안 MY-19 · MY-20 화면(WinterPassSections)을 본다.
 * 다른 결제 내역이 있으면 그 아래에 예전 결제 내역 카드를 덧붙인다.
 * 모험대 하위 화면은 ?view=로 연다. schedule은 우리 집 모험 일정(MY-22), order는 주문 상세(MY-23),
 * book은 모험책 원고 확인(MY-25)이다. 원고가 아직 없으면 book은 이용권 화면으로 돌아간다.
 * 주문했지만 입금 확인 중이면 이용권이 아직 없어도 시안 MY-11A 화면(WinterCheckingView)을 본다.
 */
export function MyPageSubscriptionPage() {
  const navigate = useNavigate();
  const { state } = useAuth();
  const authed = state.status === 'authenticated';
  const { standing, apply } = useMyWinterStanding(authed ? state.token : null, authed && state.user.role === 'PARENT');
  const winter = standing === undefined ? undefined : standing?.pass ?? null;
  const [params] = useSearchParams();
  const view = params.get('view');
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    if (state.status !== 'loading' && state.status !== 'authenticated') navigate('/', { replace: true });
  }, [state.status, navigate]);

  if (state.status !== 'authenticated') return null;
  const { user, token } = state;
  const isParent = user.role === 'PARENT';
  if (isParent && winter === undefined) return null;
  const checking = isParent && !winter ? standing?.checking ?? null : null;
  if (checking) {
    return (
      <MyPageFrame
        user={user}
        layout={{ kind: 'menu', active: 'subscription' }}
        title="이용권"
        subtitle="이용권과 결제 내역을 확인하세요."
        onBack={() => navigate('/mypage')}
      >
        <WinterCheckingView
          order={checking}
          onDeposit={() => navigate(ORDER_PATH)}
          onDetail={() => navigate(`${ORDER_PATH}&order=detail`)}
          onCancel={() => navigate(`${ORDER_PATH}&order=cancel`)}
        />
      </MyPageFrame>
    );
  }
  if (isParent && winter) {
    const back = () => navigate(SUBSCRIPTION_PATH);
    const frame = { user, layout: { kind: 'menu' as const, active: 'subscription' as const }, onBack: back };
    if (view === 'schedule') {
      return (
        <MyPageFrame
          {...frame}
          title="우리 집 모험 일정"
          subtitle={`이용권이 열린 ${monthDay(winter.order.accessStartsOn)}부터 ${winter.summary.totalDays}일 동안 이 날짜에 맞춰 열려요.`}
        >
          <WinterScheduleView pass={winter} token={token} />
        </MyPageFrame>
      );
    }
    if (view === 'order') {
      return (
        <MyPageFrame {...frame} title="주문 상세" subtitle={`주문번호 ${winter.order.orderNo}`}>
          <WinterOrderDetail pass={winter} token={token} accountEmail={user.email ?? null} />
        </MyPageFrame>
      );
    }
    if (view === 'book' && winter.order.product === 'PREMIUM' && winterBookProofReady(winter.order)) {
      return (
        <MyPageFrame {...frame} title="모험책 원고 확인" subtitle="이름과 그림, 받을 주소가 맞는지 봐 주세요. 확인을 마치면 인쇄를 시작해요.">
          <WinterProofView
            pass={winter}
            token={token}
            onDone={(mine, message) => {
              apply(mine);
              setToast(message);
              back();
            }}
          />
        </MyPageFrame>
      );
    }
    return (
      <MyPageFrame
        user={user}
        layout={{ kind: 'menu', active: 'subscription' }}
        title="이용권"
        subtitle="이용권과 결제 내역을 확인하세요."
        onBack={() => navigate('/mypage')}
      >
        <WinterPassSections pass={winter} token={token} onChanged={apply} />
        <PaymentHistoryCard token={token} emptyLabel="" hideWhenEmpty />
        <MyToast message={toast} onHide={() => setToast(null)} />
      </MyPageFrame>
    );
  }
  const free = isFreeAccess(user);
  const banner = free
    ? { label: FREE_ACCESS_NOTICE, variant: 'info' as const }
    : user.grantsAccess
      ? { label: '지금 모든 이야기를 이용할 수 있어요.', variant: 'info' as const }
      : { label: '지금은 무료 이야기만 이용할 수 있어요.', variant: 'warning' as const };

  return (
    <MyPageFrame
      user={user}
      layout={{ kind: 'menu', active: 'subscription' }}
      title="이용권"
      subtitle={free ? FREE_ACCESS_NOTICE : '지금 이용권 상태와 지난 결제 내역을 확인할 수 있어요.'}
      onBack={() => navigate('/mypage')}
    >
      <MyCard>
        <MyCardHeading
          icon="calendarDays"
          title="이용권 상태"
          right={<MyChip label={subscriptionStatusLabel(user.subscriptionStatus)} tone={user.grantsAccess ? 'solid' : 'neutral'} />}
        />
        <StatusBanner label={banner.label} variant={banner.variant} />
        {user.subscriptionExpiresAt ? (
          <View style={styles.expiry}>
            <Text style={myText.muted}>이용권 만료일</Text>
            <Text style={styles.expiryValue}>{formatLongDate(user.subscriptionExpiresAt)}</Text>
          </View>
        ) : null}
        <View style={styles.actions}>
          {free ? null : isParent ? (
            <MyButton arrow label={user.grantsAccess ? '이용권 연장하기' : '이용권 결제하기'} onPress={() => navigate('/payment/checkout?target=PARENT')} />
          ) : (
            <Text style={myText.body}>{user.grantsAccess ? BETA_OPEN_ACCESS_NOTICE : '이용권은 관리자에게 문의해 주세요.'}</Text>
          )}
          {user.role === 'DIRECTOR' ? (
            <MyButton variant="outline" label="기관 이용권 보기" onPress={() => navigate('/organization/subscription')} />
          ) : null}
        </View>
      </MyCard>

      {isParent && !free ? (
        <MyCard>
          <MyCardHeading title="결제 안내" />
          <View style={styles.lines}>
            {billingGuidance().map((line) => (
              <Text key={line} style={myText.body}>{line}</Text>
            ))}
          </View>
          <MyButton variant="soft" icon="chat" label="고객지원" onPress={() => navigate('/mypage/support')} />
        </MyCard>
      ) : null}

      {isParent ? <PaymentHistoryCard token={token} emptyLabel="아직 결제한 이용권이 없어요." /> : null}
    </MyPageFrame>
  );
}

type HistoryState =
  | { status: 'loading' }
  | { status: 'ready'; items: PaymentHistoryItem[] }
  | { status: 'error'; message: string };

/** 결제 내역 - 보호자 본인 결제(BE가 역할로 범위를 정한다). 기관 화면의 PaymentHistorySection과 같은 호출·문구다. */
function PaymentHistoryCard({ token, emptyLabel, hideWhenEmpty = false }: { token: string; emptyLabel: string; hideWhenEmpty?: boolean }) {
  const [load, setLoad] = useState<HistoryState>({ status: 'loading' });
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    getPaymentHistory(token)
      .then((items) => { if (!cancelled) setLoad({ status: 'ready', items }); })
      .catch((error: unknown) => {
        if (!cancelled) setLoad({ status: 'error', message: messageForError(error, '결제 내역을 불러오지 못했어요.') });
      });
    return () => { cancelled = true; };
  }, [token, reloadKey]);

  // 모험대 화면에서는 다른 결제가 있을 때만 덧붙인다.
  if (hideWhenEmpty && !(load.status === 'ready' && load.items.length > 0)) return null;

  return (
    <MyCard>
      <MyCardHeading
        icon="book"
        title={hideWhenEmpty ? '다른 결제 내역' : '결제 내역'}
        right={load.status === 'ready' && load.items.length > 0 ? <Text style={myText.muted}>{`${load.items.length}건`}</Text> : undefined}
      />
      {load.status === 'loading' ? <LoadingState compact label="결제 내역을 불러오는 중이에요…" /> : null}
      {load.status === 'error' ? (
        <ErrorState
          message={load.message}
          onRetry={() => {
            setLoad({ status: 'loading' });
            setReloadKey((n) => n + 1);
          }}
        />
      ) : null}
      {load.status === 'ready' && load.items.length === 0 ? <Text style={myText.muted}>{emptyLabel}</Text> : null}
      {load.status === 'ready' && load.items.length > 0 ? (
        <View style={styles.history}>
          {load.items.map((item) => <PaymentRow key={item.orderId} item={item} />)}
        </View>
      ) : null}
    </MyCard>
  );
}

function PaymentRow({ item }: { item: PaymentHistoryItem }) {
  const receipt = receiptLink(item);
  return (
    <View style={styles.paymentRow}>
      <View style={styles.paymentText}>
        <Text style={styles.paymentTitle} numberOfLines={2}>{item.orderName}</Text>
        <Text style={myText.muted}>
          {item.paidAt ? formatLongDate(item.paidAt) : '날짜 없음'} · {paymentStatusLabel(item.status)}
        </Text>
        {item.accessExpiresAt ? <Text style={myText.muted}>이용 기간 · {formatLongDate(item.accessExpiresAt)}까지</Text> : null}
      </View>
      <View style={styles.paymentRight}>
        <Text style={styles.paymentAmount}>{formatWon(item.amount)}</Text>
        {receipt ? (
          <Pressable
            accessibilityRole="link"
            accessibilityLabel={`${item.orderName} 영수증 보기`}
            onPress={() => { void Linking.openURL(receipt).catch(() => undefined); }}
            hitSlop={8}
            style={({ pressed }) => [styles.receipt, pressed && styles.pressed]}
          >
            <Text style={styles.receiptText}>영수증</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  expiry: { gap: 4 },
  expiryValue: { ...MT.bodyMBold, color: C.neutral900 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12 },
  lines: { gap: 6 },
  history: { gap: 10 },
  paymentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    borderWidth: 1.5,
    borderColor: C.neutral200,
    borderRadius: 16,
    paddingHorizontal: 18,
    paddingVertical: 14,
  },
  paymentText: { flex: 1, minWidth: 0, gap: 4 },
  paymentTitle: { ...MT.bodySBold, color: C.neutral900 },
  paymentRight: { alignItems: 'flex-end', gap: 6 },
  paymentAmount: { ...MT.bodySBold, color: C.neutral900 },
  receipt: { minHeight: 32, justifyContent: 'center' },
  receiptText: { ...MT.caption, fontWeight: '700', color: C.purple500, textDecorationLine: 'underline' },
  pressed: { opacity: 0.7 },
});
