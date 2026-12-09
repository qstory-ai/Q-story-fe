import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { useNavigate, useSearchParams, useLocation } from 'react-router-dom';

import { StatusBanner } from '@/shared/ui';
import { isFreeAccess, subscriptionPathFor, useAuth } from '@/entities/auth';
import { useBackOr } from '@/shared/lib';
import { MyButton, MyCard, MyPageFrame } from '@/widgets/mypage-layout';

export function PaymentFailPage() {
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const { state } = useAuth();
  const [params] = useSearchParams();
  const fallback = state.status === 'authenticated' ? subscriptionPathFor(state.user) : '/';
  const goBack = useBackOr(fallback);

  useEffect(() => {
    if (state.status === 'anonymous') navigate(`/login?next=${encodeURIComponent(pathname + search)}`, { replace: true });
  }, [state.status, navigate, pathname, search]);

  if (state.status !== 'authenticated') return null;
  const message = params.get('message') || '결제가 완료되지 않았어요. 결제수단을 확인한 뒤 다시 시도해 주세요.';

  const retryTarget = state.user.role === 'DIRECTOR' ? 'ORGANIZATION' : 'PARENT';

  return (
    <MyPageFrame user={state.user} layout={{ kind: 'single' }} title="결제가 완료되지 않았어요" onBack={goBack}>
      <MyCard>
        <StatusBanner variant="warning" label={message} />
        <View style={styles.actions}>
          {/* 전체 무료 개방 중에는 다시 결제하도록 권하지 않는다. */}
          {isFreeAccess(state.user) ? null : (
            <MyButton arrow label="다시 결제하기" onPress={() => navigate(`/payment/checkout?target=${retryTarget}`)} />
          )}
          <MyButton variant="outline" label="이용권으로 돌아가기" onPress={() => navigate(fallback)} />
        </View>
      </MyCard>
    </MyPageFrame>
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
});
