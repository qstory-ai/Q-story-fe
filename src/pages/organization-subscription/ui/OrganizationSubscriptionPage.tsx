import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useNavigate, useLocation } from 'react-router-dom';

import { ActionButton, AppNavShell, ErrorState, LoadingState, StatusBanner, storybookTheme } from '@/shared/ui';
import { dashboardNavItems, fetchEntitlement, isFreeAccess, useDirectorSession, type EntitlementResponse } from '@/entities/auth';
import { getOrganizationQuote, type OrganizationQuote } from '@/entities/payment';
import { messageForError } from '@/shared/api';
import { BETA_OPEN_ACCESS_NOTICE, FREE_ACCESS_NOTICE, subscriptionStatusLabel } from '@/shared/config';
import {
  BillingGuidanceCard,
  PaymentHistorySection,
  SubscriptionPageTitle,
  SubscriptionStatusCard,
  subscriptionPageStyles as styles,
} from '@/features/subscription-overview';

type LoadState =
  | { status: 'loading' }
  | { status: 'ready'; entitlement: EntitlementResponse; quote: OrganizationQuote }
  | { status: 'error'; message: string };

export function OrganizationSubscriptionPage() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const director = useDirectorSession(navigate);
  const [load, setLoad] = useState<LoadState>({ status: 'loading' });
  const token = director?.token ?? null;
  const organizationId = director?.organizationId ?? null;

  useEffect(() => {
    if (!token || !organizationId) return;
    let cancelled = false;
    Promise.all([fetchEntitlement(token, organizationId), getOrganizationQuote(token)])
      .then(([entitlement, quote]) => { if (!cancelled) setLoad({ status: 'ready', entitlement, quote }); })
      .catch((error: unknown) => { if (!cancelled) setLoad({ status: 'error', message: messageForError(error, '이용권 정보를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.') }); });
    return () => { cancelled = true; };
  }, [token, organizationId]);

  if (!director) return null;
  // 전체 무료 개방 중에는 견적(학생 수 × 금액)·결제 버튼·결제 안내를 숨기고 무료 안내만 보인다. 지난 결제 내역은 그대로 둔다.
  const free = isFreeAccess(director.user);
  return (
    <AppNavShell tone="warm" items={dashboardNavItems(director.user, navigate, pathname)} onBack={() => navigate('/organization')}>
      <View style={[styles.content, layoutStyles.content]}>
        <SubscriptionPageTitle />
        {load.status === 'loading' ? <LoadingState label="이용권 정보를 불러오는 중이에요." /> : null}
        {load.status === 'error' ? <ErrorState message={load.message} onRetry={() => window.location.reload()} /> : null}
        {load.status === 'ready' ? (
          <>
            <SubscriptionStatusCard
              statusLabel={subscriptionStatusLabel(load.entitlement.subscriptionStatus)}
              banner={free
                ? { label: FREE_ACCESS_NOTICE, variant: 'info' }
                : load.entitlement.grantsAccess
                ? { label: '기관 구성원이 전체 이야기를 이용할 수 있어요.', variant: 'info' }
                : director.user.grantsAccess
                  ? { label: BETA_OPEN_ACCESS_NOTICE, variant: 'info' }
                  : { label: '지금은 무료 이야기만 이용할 수 있어요.', variant: 'warning' }}
              expiresAt={load.entitlement.subscriptionExpiresAt}
            >
              {free ? null : (
                <>
                  <QuoteSection quote={load.quote} />
                  <ActionButton
                    label={load.entitlement.grantsAccess ? '기관 이용권 연장하기' : '기관 이용권 결제하기'}
                    onPress={() => navigate('/payment/checkout?target=ORGANIZATION')}
                    disabled={!canPay(load.quote)}
                  />
                </>
              )}
            </SubscriptionStatusCard>
            {free ? null : (
              <BillingGuidanceCard accessDays={load.quote.accessDays} onContactSupport={() => navigate('/mypage/support')} />
            )}
          </>
        ) : null}
        {token ? <PaymentHistorySection token={token} emptyLabel="아직 결제한 기관 이용권이 없어요." /> : null}
      </View>
    </AppNavShell>
  );
}

function canPay(quote: OrganizationQuote) {
  return quote.unitAmount > 0 && quote.studentCount > 0;
}

/** 학생 수 x 학생당 금액 = 결제 금액, 그리고 지금 결제된 인원 대비 학생 수. */
function QuoteSection({ quote }: { quote: OrganizationQuote }) {
  if (quote.unitAmount <= 0) {
    return <StatusBanner variant="warning" label="결제 금액이 아직 설정되지 않아 지금은 결제할 수 없어요." />;
  }
  if (quote.studentCount === 0) {
    return <StatusBanner variant="warning" label="보호자가 연결된 학생이 생긴 뒤에 결제할 수 있어요." />;
  }
  const overSeats = quote.currentSeats !== null && quote.studentCount > quote.currentSeats;
  return (
    <>
      <Text style={styles.body}>
        보호자가 연결된 학생 {quote.studentCount}명 × {quote.unitAmount.toLocaleString('ko-KR')}원 = {quote.amount.toLocaleString('ko-KR')}원 ({quote.accessDays}일)
      </Text>
      {quote.rosterStudentCount > quote.studentCount ? (
        <Text style={styles.body}>
          명단의 {quote.rosterStudentCount - quote.studentCount}명은 아직 보호자가 연결되지 않아 결제 대상에서 빠졌어요.
        </Text>
      ) : null}
      {quote.currentSeats !== null ? <Text style={styles.body}>지금 결제된 인원 · {quote.currentSeats}명</Text> : null}
      {overSeats ? (
        <StatusBanner
          variant="warning"
          label={`보호자가 연결된 학생이 결제된 인원보다 ${quote.studentCount - (quote.currentSeats ?? 0)}명 많아요. 나중에 연결된 학생의 보호자는 이용권이 적용되지 않아요. 다시 결제하면 현재 인원으로 맞춰져요.`}
        />
      ) : null}
      <Text style={styles.body}>선생님은 인원과 관계없이 기관 이용권으로 전체 이야기를 이용할 수 있어요.</Text>
    </>
  );
}

// 카드 모양은 보호자 이용권 화면과 공유(subscriptionPageStyles)하고, 폭만 관리자 하위 화면(보호자 하위 화면과 같은 넓은 칸)에 맞춘다.
const layoutStyles = StyleSheet.create({
  content: { maxWidth: storybookTheme.layout.dashboardCardWideMaxWidth, gap: 20 },
});
