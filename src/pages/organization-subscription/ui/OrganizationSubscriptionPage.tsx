import { useEffect, useState } from 'react';
import { Linking, Pressable, StyleSheet, Text } from 'react-native';
import { useNavigate, useLocation } from 'react-router-dom';

import { AppNavShell, ErrorState, Icon, LoadingState, StatusBanner, WebPillButton, webColors } from '@/shared/ui';
import { dashboardNavItems, fetchEntitlement, isFreeAccess, useDirectorSession, type EntitlementResponse } from '@/entities/auth';
import { getOrganizationQuote, getPaymentHistory, type OrganizationQuote, type PaymentHistoryItem } from '@/entities/payment';
import { messageForError } from '@/shared/api';
import { BETA_OPEN_ACCESS_NOTICE, FREE_ACCESS_NOTICE, subscriptionStatusLabel } from '@/shared/config';
import { billingGuidance, formatLongDate, formatWon, paymentStatusLabel, receiptLink } from '@/features/subscription-overview';
import {
  OrgCard,
  OrgCardHeading,
  OrgChip,
  OrgColumns,
  OrgEmpty,
  OrgHeader,
  OrgList,
  OrgNoticeBox,
  OrgPage,
  OrgRow,
  OrgText,
} from '@/widgets/org-console';

type LoadState =
  | { status: 'loading' }
  | { status: 'ready'; entitlement: EntitlementResponse; quote: OrganizationQuote }
  | { status: 'error'; message: string };

/**
 * 기관 이용권(/organization/subscription) - 상태 → 결제 안내 → 결제 내역. 구조와 문구는 보호자 이용권과 같은
 * features/subscription-overview를 따르고, 보호자 화면이 함께 쓰는 그 블록은 고치지 않은 채 이 화면에서만 새 스타일 카드로 그린다.
 */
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
    <AppNavShell tone="console" items={dashboardNavItems(director.user, navigate, pathname)} onBack={() => navigate('/organization')}>
      <OrgPage>
        <OrgHeader
          eyebrow="관리자"
          title="이용권"
          right={load.status === 'ready' ? <OrgChip icon="shield" label={subscriptionStatusLabel(load.entitlement.subscriptionStatus)} /> : null}
        />
        {load.status === 'loading' ? <LoadingState label="이용권 정보를 불러오는 중이에요." /> : null}
        {load.status === 'error' ? <ErrorState message={load.message} onRetry={() => window.location.reload()} /> : null}
        <OrgColumns
          sideWidth={520}
          main={
            load.status === 'ready' ? (
              <>
                <OrgCard>
                  <OrgCardHeading number={1} title="이용 상태" />
                  <StatusBanner
                    {...(free
                      ? { label: FREE_ACCESS_NOTICE, variant: 'info' as const }
                      : load.entitlement.grantsAccess
                      ? { label: '기관 구성원이 전체 이야기를 이용할 수 있어요.', variant: 'info' as const }
                      : director.user.grantsAccess
                        ? { label: BETA_OPEN_ACCESS_NOTICE, variant: 'info' as const }
                        : { label: '지금은 무료 이야기만 이용할 수 있어요.', variant: 'warning' as const })}
                  />
                  {load.entitlement.subscriptionExpiresAt ? (
                    <OrgRow icon="calendarDays" title={formatLongDate(load.entitlement.subscriptionExpiresAt)} meta="이용권 만료일" />
                  ) : null}
                  {free ? null : (
                    <>
                      <QuoteSection quote={load.quote} />
                      <WebPillButton
                        label={load.entitlement.grantsAccess ? '기관 이용권 연장하기' : '기관 이용권 결제하기'}
                        onPress={() => navigate('/payment/checkout?target=ORGANIZATION')}
                        disabled={!canPay(load.quote)}
                        style={styles.payButton}
                      />
                    </>
                  )}
                </OrgCard>
                {free ? null : (
                  <OrgCard>
                    <OrgCardHeading number={2} title="결제 안내" />
                    {billingGuidance(load.quote.accessDays).map((line) => (
                      <OrgText key={line}>{line}</OrgText>
                    ))}
                    <TextLink label="고객지원" onPress={() => navigate('/mypage/support')} />
                  </OrgCard>
                )}
              </>
            ) : null
          }
          side={token ? <PaymentHistoryCard token={token} emptyLabel="아직 결제한 기관 이용권이 없어요." /> : null}
        />
      </OrgPage>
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
    <OrgNoticeBox title="결제 금액">
      <OrgText bold>
        보호자가 연결된 학생 {quote.studentCount}명 × {quote.unitAmount.toLocaleString('ko-KR')}원 = {quote.amount.toLocaleString('ko-KR')}원 ({quote.accessDays}일)
      </OrgText>
      {quote.rosterStudentCount > quote.studentCount ? (
        <OrgText>명단의 {quote.rosterStudentCount - quote.studentCount}명은 아직 보호자가 연결되지 않아 결제 대상에서 빠졌어요.</OrgText>
      ) : null}
      {quote.currentSeats !== null ? <OrgText>지금 결제된 인원 · {quote.currentSeats}명</OrgText> : null}
      {overSeats ? (
        <StatusBanner
          variant="warning"
          label={`보호자가 연결된 학생이 결제된 인원보다 ${quote.studentCount - (quote.currentSeats ?? 0)}명 많아요. 나중에 연결된 학생의 보호자는 이용권이 적용되지 않아요. 다시 결제하면 현재 인원으로 맞춰져요.`}
        />
      ) : null}
      <OrgText muted>선생님은 인원과 관계없이 기관 이용권으로 전체 이야기를 이용할 수 있어요.</OrgText>
    </OrgNoticeBox>
  );
}

type HistoryState =
  | { status: 'loading' }
  | { status: 'ready'; items: PaymentHistoryItem[] }
  | { status: 'error'; message: string };

/** 결제 내역 - features/subscription-overview의 PaymentHistorySection과 같은 동작(BE가 역할로 기관 결제만 준다). */
function PaymentHistoryCard({ token, emptyLabel }: { token: string; emptyLabel: string }) {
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

  return (
    <OrgCard>
      <OrgCardHeading icon="report" title="결제 내역" />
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
      {load.status === 'ready' && load.items.length === 0 ? <OrgEmpty text={emptyLabel} /> : null}
      {load.status === 'ready' && load.items.length > 0 ? (
        <OrgList>
          {load.items.map((item) => {
            const receipt = receiptLink(item);
            return (
              <OrgRow
                key={item.orderId}
                title={item.orderName}
                meta={[
                  `${item.paidAt ? formatLongDate(item.paidAt) : '날짜 없음'} · ${paymentStatusLabel(item.status)}`,
                  ...(item.accessExpiresAt ? [`이용 기간 · ${formatLongDate(item.accessExpiresAt)}까지`] : []),
                ].join('\n')}
                trailing={<OrgChip label={formatWon(item.amount)} tone={item.status === 'PAID' ? 'brand' : 'neutral'} />}
                actions={
                  receipt ? (
                    <TextLink
                      label="영수증"
                      accessibilityLabel={`${item.orderName} 영수증 보기`}
                      onPress={() => { void Linking.openURL(receipt).catch(() => undefined); }}
                    />
                  ) : null
                }
              />
            );
          })}
        </OrgList>
      ) : null}
    </OrgCard>
  );
}

function TextLink({ label, onPress, accessibilityLabel }: { label: string; onPress: () => void; accessibilityLabel?: string }) {
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={({ pressed }) => [styles.link, pressed && styles.pressed]}
    >
      <Text style={styles.linkLabel}>{label}</Text>
      <Icon name="chevronRight" size={16} color={webColors.purple500} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  payButton: { alignSelf: 'flex-start' },
  link: { flexDirection: 'row', alignItems: 'center', gap: 2, alignSelf: 'flex-start', minHeight: 40 },
  linkLabel: { fontSize: 15, lineHeight: 20, fontWeight: '700', color: webColors.purple600 },
  pressed: { opacity: 0.7 },
});
