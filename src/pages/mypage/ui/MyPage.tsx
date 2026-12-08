import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useNavigate } from 'react-router-dom';

import { Modal, ModalBody, webColors as C } from '@/shared/ui';
import { homePathFor, isFreeAccess, useAuth, type UserSummary } from '@/entities/auth';
import { FREE_ACCESS_NOTICE, subscriptionStatusLabel } from '@/shared/config';
import { MT, MyCard, MyCardHeading, MyChip, MyPageFrame, MyRow, myPageMenu, myText, type MyPageMenuGroup } from '@/widgets/mypage-layout';

const GROUP_ICON: Record<string, 'users' | 'user' | 'bell' | 'home'> = {
  '아이와 수업': 'users',
  소속: 'home',
  계정: 'user',
  '설정과 도움': 'bell',
};

/**
 * IA [4] 마이페이지 허브. 개편된 리포트 탭(PAR-10A)과 같은 틀 - 왼쪽 프로필·이용권 요약, 오른쪽 흰 카드 메뉴 묶음.
 * 보호자는 아이와 수업 묶음이 먼저, 선생님은 기관 참여가 먼저 온다(메뉴 구성은 widgets/mypage-layout의 myPageMenu).
 * 하위 화면은 별도 라우트(pages/mypage-*)다.
 */
export function MyPage() {
  const navigate = useNavigate();
  const { state, logout } = useAuth();
  const [confirmingLogout, setConfirmingLogout] = useState(false);

  useEffect(() => {
    if (state.status === 'loading') return;
    if (state.status !== 'authenticated') {
      navigate('/', { replace: true });
    }
  }, [state.status, navigate]);

  if (state.status !== 'authenticated') return null;

  const { user } = state;
  const groups = myPageMenu(user);

  return (
    <MyPageFrame
      user={user}
      layout={{ kind: 'hub', aside: <SubscriptionAside user={user} onOpen={() => navigate(subscriptionItem(groups)?.path ?? '/mypage/subscription')} /> }}
      title="마이페이지"
      subtitle="아이 프로필, 계정과 이용권, 알림과 개인정보 설정을 여기서 관리해요."
      onBack={() => navigate(homePathFor(user))}
    >
      {groups.map((group) => (
        <MyCard key={group.title}>
          <MyCardHeading icon={GROUP_ICON[group.title] ?? 'user'} title={group.title} />
          <View style={styles.rows}>
            {group.items.map((item) => (
              <MyRow key={item.key} icon={item.icon} label={item.label} meta={item.meta} onPress={() => navigate(item.path)} />
            ))}
          </View>
        </MyCard>
      ))}

      <MyCard>
        <View style={styles.rows}>
          {/* 로그아웃은 이동이 아니라 확인 모달을 여는 버튼이다. */}
          <MyRow icon="logout" label="로그아웃" role="button" onPress={() => setConfirmingLogout(true)} />
          <MyRow icon="alert" label="회원 탈퇴" tone="danger" onPress={() => navigate('/mypage/delete-account')} />
        </View>
      </MyCard>

      <Modal
        visible={confirmingLogout}
        title="로그아웃할까요?"
        positiveAction={{ label: '로그아웃', onPress: logout }}
        negativeAction={{ label: '취소', onPress: () => setConfirmingLogout(false) }}
        accessibilityLabel="로그아웃 확인"
      >
        <ModalBody>다시 로그인하면 계정 정보와 리포트는 그대로예요. 이 기기에서 읽던 위치는 지워져요.</ModalBody>
      </Modal>
    </MyPageFrame>
  );
}

function subscriptionItem(groups: MyPageMenuGroup[]) {
  return groups.flatMap((group) => group.items).find((item) => item.key === 'subscription');
}

/** 왼쪽 이용권 요약 - 무료 개방 중에는 상태 대신 무료 안내만 보인다(#342). */
function SubscriptionAside({ user, onOpen }: { user: UserSummary; onOpen: () => void }) {
  const free = isFreeAccess(user);
  return (
    <MyCard tone="soft">
      <Text style={styles.asideTitle}>이용권</Text>
      {free ? (
        <MyChip label="무료 이용 중" tone="solid" />
      ) : user.role === 'PARENT' ? (
        <MyChip label={subscriptionStatusLabel(user.subscriptionStatus)} />
      ) : null}
      <Text style={myText.body}>{free ? FREE_ACCESS_NOTICE : subscriptionItem(myPageMenu(user))?.meta}</Text>
      <MyRow label="이용권 보기" onPress={onOpen} />
    </MyCard>
  );
}

const styles = StyleSheet.create({
  rows: { gap: 10 },
  asideTitle: { ...MT.bodySBold, color: C.neutral900 },
});
