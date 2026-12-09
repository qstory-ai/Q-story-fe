import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useNavigate } from 'react-router-dom';

import { SUPPORT_EMAIL, openSupportMail, type IconName } from '@/shared/ui';
import { useAuth } from '@/entities/auth';
import { FeedbackModal, type FeedbackKind } from '@/features/feedback-modal';
import { MyButton, MyCard, MyCardHeading, MyNote, MyPageFrame, myText, useCompact, type MyButtonVariant } from '@/widgets/mypage-layout';

/**
 * IA "[4] 마이페이지 > 고객지원" 화면. IA에 열거된 두 액션(기능제안 / 오류제보)은 백엔드의
 * feedback API 하나로 통합돼 있어 여기선 FeedbackModal을 kind prop으로 두 진입점으로 나눠
 * 열어 준다 - 각 kind에 맞춰 모달 제목/힌트/prefix가 달라져 운영 인박스에서 종류를 즉시
 * 구분할 수 있다.
 */
export function MyPageSupportPage() {
  const navigate = useNavigate();
  const { state } = useAuth();
  const [feedbackKind, setFeedbackKind] = useState<FeedbackKind | null>(null);

  useEffect(() => {
    if (state.status === 'loading') return;
    if (state.status !== 'authenticated') navigate('/', { replace: true });
  }, [state, navigate]);

  if (state.status !== 'authenticated') return null;

  return (
    <MyPageFrame
      user={state.user}
      layout={{ kind: 'menu', active: 'support' }}
      title="고객지원"
      subtitle="아이디어나 오류를 남기거나 메일로 문의할 수 있어요."
      onBack={() => navigate('/mypage')}
    >
      <View style={styles.grid}>

        <ActionCard
          icon="sparkles"
          title="기능제안"
          body="이런 기능이 있었으면 좋겠다는 아이디어를 남겨 주세요."
          label="아이디어 남기기"
          onPress={() => setFeedbackKind('suggestion')}
        />

        <ActionCard
          icon="alert"
          title="오류제보"
          body="이용 중 잘못 동작하는 점이 있다면 알려 주세요. 재현 상황을 함께 적어 주시면 더 빨리 확인할 수 있어요."
          label="오류 남기기"
          onPress={() => setFeedbackKind('bug')}
        />

        <ActionCard
          icon="chat"
          title="이메일로 문의"
          body={`빠른 답이 필요하면 ${SUPPORT_EMAIL}로 메일을 보내 주세요.`}
          label="메일 앱 열기"
          variant="outline"
          onPress={() => openSupportMail('[Q-Story] 문의')}
        />
      </View>

      <MyCard tone="soft">
        <MyCardHeading icon="book" title="자주 묻는 질문" />
        <MyNote icon="clock" text="FAQ 페이지는 곧 준비돼요. 급한 문의는 위 이메일로 부탁드려요." />
      </MyCard>

      {/* key로 kind를 걸어 종류가 바뀌면 모달 내부 state가 초기화되도록 remount 시킨다 -
          예전 kind에 남아 있던 입력이 새 kind로 새어 들어가지 않게. */}
      <FeedbackModal
        key={feedbackKind ?? 'closed'}
        visible={feedbackKind !== null}
        kind={feedbackKind ?? undefined}
        token={state.token}
        onClose={() => setFeedbackKind(null)}
      />
    </MyPageFrame>
  );
}

function ActionCard({
  icon,
  title,
  body,
  label,
  variant = 'primary',
  onPress,
}: {
  icon: IconName;
  title: string;
  body: string;
  label: string;
  variant?: MyButtonVariant;
  onPress: () => void;
}) {
  const compact = useCompact();
  return (
    <MyCard style={[styles.actionCard, !compact && styles.actionCardWide]}>
      <MyCardHeading icon={icon} title={title} />
      <Text style={[myText.body, styles.actionBody]}>{body}</Text>
      <MyButton label={label} variant={variant} arrow onPress={onPress} />
    </MyCard>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 20 },
  actionCard: { flexGrow: 1, flexBasis: '100%' },
  // 넓은 화면에서는 세 카드를 한 줄(공간이 모자라면 두 줄)로 둔다.
  actionCardWide: { flexBasis: 280, minWidth: 0 },
  actionBody: { flexGrow: 1 },
});
