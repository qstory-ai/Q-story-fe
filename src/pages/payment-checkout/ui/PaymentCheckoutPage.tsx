import { FREE_ACCESS_NOTICE, readEnv, webOrigin } from '@/shared/config';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useNavigate, useSearchParams, useLocation } from 'react-router-dom';
import { loadTossPayments, type TossPaymentsWidgets } from '@tosspayments/tosspayments-sdk';

import { ErrorState, LoadingState, StatusBanner, webColors as C } from '@/shared/ui';
import { messageForError } from '@/shared/api';
import { homePathFor, isFreeAccess, subscriptionPathFor, useAuth } from '@/entities/auth';
import { createPaymentOrder, type PaymentOrder, type PaymentTarget } from '@/entities/payment';
import { MT, MyButton, MyCard, MyCardHeading, MyNote, MyPageFrame } from '@/widgets/mypage-layout';

type LoadState =
  | { status: 'loading' }
  | { status: 'ready'; order: PaymentOrder; widgets: TossPaymentsWidgets }
  | { status: 'error'; message: string };

const clientKey = readEnv('VITE_TOSS_CLIENT_KEY') || undefined;

export function PaymentCheckoutPage() {
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const { state } = useAuth();
  const [params] = useSearchParams();
  const [load, setLoad] = useState<LoadState>({ status: 'loading' });
  const requestedTarget = params.get('target');
  const target: PaymentTarget | null = requestedTarget === 'PARENT' || requestedTarget === 'ORGANIZATION' ? requestedTarget : null;
  const token = state.status === 'authenticated' ? state.token : null;
  const userId = state.status === 'authenticated' ? state.user.id : null;
  const setupIdRef = useRef(0);
  // 전체 무료 개방 중에 주소로 직접 들어와도 주문을 만들지 않고 결제 위젯도 띄우지 않는다.
  const free = state.status === 'authenticated' && isFreeAccess(state.user);

  const allowed = state.status === 'authenticated'
    && target !== null
    && ((target === 'PARENT' && state.user.role === 'PARENT')
      || (target === 'ORGANIZATION' && state.user.role === 'DIRECTOR' && Boolean(state.user.organizationId)));

  useEffect(() => {
    if (state.status === 'anonymous') {
      navigate(`/login?next=${encodeURIComponent(pathname + search)}`, { replace: true });
    }
  }, [state.status, navigate, pathname, search]);

  // state 객체 전체가 아니라 token/userId로 좁힌다 - updateUser 등으로 state identity만 바뀌어도
  // 주문을 새로 만들고 위젯을 다시 그리지 않도록.
  useEffect(() => {
    if (!token || !userId || !target || !allowed || free) return;
    const authToken = token;
    const customerKey = `qstory-${userId}`;
    const paymentTarget = target;
    if (!clientKey) {
      void Promise.resolve().then(() => setLoad({ status: 'error', message: '결제 화면 설정이 아직 준비되지 않았어요.' }));
      return;
    }
    const tossClientKey = clientKey;
    const setupId = ++setupIdRef.current;
    let cancelled = false;
    async function setup() {
      try {
        const order = await createPaymentOrder(authToken, paymentTarget);
        const tossPayments = await loadTossPayments(tossClientKey);
        const widgets = tossPayments.widgets({ customerKey });
        await widgets.setAmount({ currency: 'KRW', value: order.amount });
        if (cancelled || setupId !== setupIdRef.current) return;
        await Promise.all([
          widgets.renderPaymentMethods({ selector: '#qstory-payment-method', variantKey: 'DEFAULT' }),
          widgets.renderAgreement({ selector: '#qstory-payment-agreement', variantKey: 'AGREEMENT' }),
        ]);
        if (!cancelled && setupId === setupIdRef.current) setLoad({ status: 'ready', order, widgets });
      } catch (error: unknown) {
        if (!cancelled && setupId === setupIdRef.current) {
          setLoad({ status: 'error', message: messageForError(error, '결제 화면을 준비하지 못했어요. 잠시 후 다시 시도해 주세요.') });
        }
      }
    }
    void setup();
    return () => { cancelled = true; };
  }, [token, userId, target, allowed, free]);

  if (state.status !== 'authenticated') return null;
  const user = state.user;
  if (free) {
    const back = subscriptionPathFor(user);
    return (
      <MyPageFrame user={user} layout={{ kind: 'single' }} title="지금은 결제하지 않아도 돼요" onBack={() => navigate(back)}>
        <MyCard>
          <StatusBanner variant="info" label={FREE_ACCESS_NOTICE} />
          <MyButton label="이용권으로 돌아가기" onPress={() => navigate(back, { replace: true })} />
        </MyCard>
      </MyPageFrame>
    );
  }
  if (!allowed) {
    return (
      <MyPageFrame user={user} layout={{ kind: 'single' }} title="이 계정으로는 결제할 수 없어요" onBack={() => navigate(homePathFor(user))}>
        <MyCard>
          <StatusBanner
            variant="warning"
            label={target === null ? '결제 정보가 올바르지 않아요.' : '보호자 이용권은 보호자 계정에서, 기관 이용권은 관리자 계정에서 결제해요.'}
          />
          <MyButton label="내 홈으로" onPress={() => navigate(homePathFor(user))} />
        </MyCard>
      </MyPageFrame>
    );
  }
  const backPath = target === 'ORGANIZATION' ? '/organization/subscription' : '/mypage/subscription';

  async function requestPayment() {
    if (load.status !== 'ready') return;
    try {
      await load.widgets.requestPayment({
        orderId: load.order.orderId,
        orderName: load.order.orderName,
        successUrl: `${webOrigin()}/payment/success`,
        failUrl: `${webOrigin()}/payment/fail`,
        customerEmail: user.email,
        customerName: user.displayName,
      });
    } catch (error) {
      setLoad({ status: 'error', message: messageForError(error, '결제 요청을 시작하지 못했어요. 선택한 결제수단을 다시 확인해 주세요.') });
    }
  }

  return (
    <MyPageFrame
      user={user}
      layout={{ kind: 'single' }}
      title="이용권 결제"
      subtitle="결제수단을 고르고 약관에 동의하면 결제할 수 있어요."
      onBack={() => navigate(backPath)}
    >
      {load.status === 'error' ? <ErrorState message={load.message} onRetry={() => window.location.reload()} /> : null}
      {/* 위젯은 'ready' 전환 전에 setup() 안에서 두 div에 mount된다(그 성공이 'ready'의 조건).
          그래서 카드와 두 div는 status와 무관하게 항상 렌더링하고 안의 내용만 바꾼다. */}
      {/* 에러면 위젯이 붙지 않아 빈 카드만 남는다. div는 그대로 두고 카드만 가린다. */}
      <MyCard style={load.status === 'error' ? styles.hidden : undefined}>
        {load.status === 'ready' ? (
          <View style={styles.order}>
            <MyCardHeading icon="calendarDays" title={load.order.orderName} />
            <View style={styles.amountRow}>
              <Text style={styles.amountLabel}>결제 금액</Text>
              <Text style={styles.amount}>{load.order.amount.toLocaleString('ko-KR')}원</Text>
            </View>
          </View>
        ) : load.status === 'loading' ? (
          <LoadingState label="안전한 결제 화면을 준비하고 있어요." />
        ) : null}
        <div id="qstory-payment-method" />
        <div id="qstory-payment-agreement" />
        {load.status === 'ready' ? (
          <MyButton full arrow label="결제하기" onPress={() => { void requestPayment(); }} />
        ) : null}
      </MyCard>
      <MyNote icon="lock" text="결제는 토스페이먼츠 화면에서 안전하게 진행돼요." />
    </MyPageFrame>
  );
}

const styles = StyleSheet.create({
  hidden: { display: 'none' },
  order: { gap: 16 },
  amountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    borderRadius: 20,
    backgroundColor: C.purple50,
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  amountLabel: { ...MT.bodySBold, color: C.neutral700 },
  amount: { ...MT.h4, color: C.purple500 },
});
