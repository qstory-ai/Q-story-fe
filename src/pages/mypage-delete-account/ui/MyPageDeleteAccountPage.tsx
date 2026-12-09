import { useEffect, useState } from 'react';
import { StyleSheet } from 'react-native';
import { useNavigate } from 'react-router-dom';

import { RadioGroup, StatusBanner, TextareaField } from '@/shared/ui';
import { deleteAccount, useAuth } from '@/entities/auth';
import { messageForError } from '@/shared/api';
import { useBackOr } from '@/shared/lib';
import { MyButton, MyCard, MyCardHeading, MyPageFrame } from '@/widgets/mypage-layout';

/** 백엔드 AuthService.DELETE_REASON_CATEGORIES와 문구를 맞춰야 한다. */
const REASON_CATEGORIES = [
  '이용료가 부담돼요',
  '아이가 흥미를 느끼지 못해요',
  '원하는 콘텐츠가 없어요',
  '다른 서비스를 이용해요',
  '기타',
];

/** 회원 탈퇴 + 설문 - 소프트 삭제라 데이터가 완전히 사라진다고 말하지 않고, 로그인이 즉시 막힌다고만 안내한다. */
export function MyPageDeleteAccountPage() {
  const navigate = useNavigate();
  const goBack = useBackOr('/mypage');
  const { state, logout } = useAuth();
  const [reasonCategory, setReasonCategory] = useState<string | null>(null);
  const [reasonDetail, setReasonDetail] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (state.status === 'loading') return;
    if (state.status !== 'authenticated') {
      navigate('/', { replace: true });
    }
  }, [state.status, navigate]);

  if (state.status !== 'authenticated') return null;
  const { user, token } = state;

  async function handleConfirmDelete() {
    if (!reasonCategory) return;
    setDeleting(true);
    setError(null);
    try {
      await deleteAccount(token, { reasonCategory, reasonDetail: reasonDetail.trim() || undefined });
      logout();
      navigate('/', { replace: true });
    } catch (err) {
      setError(messageForError(err, '탈퇴 처리 중 문제가 생겼어요. 잠시 후 다시 시도해 주세요.'));
    } finally {
      setDeleting(false);
    }
  }

  return (
    <MyPageFrame
      user={user}
      layout={{ kind: 'menu', active: 'settings' }}
      title="정말 탈퇴하시겠어요?"
      subtitle="탈퇴하면 이 아이디로는 더 이상 로그인할 수 없어요."
      onBack={goBack}
    >
      <MyCard>
        <MyCardHeading icon="alert" title="탈퇴하는 이유를 알려주세요" />
        <RadioGroup
          accessibilityLabel="탈퇴하는 이유"
          options={REASON_CATEGORIES.map((reason) => ({ value: reason, label: reason }))}
          value={reasonCategory}
          onChange={setReasonCategory}
        />

        <TextareaField
          label="더 자세히 알려주시면 도움이 돼요 (선택)"
          value={reasonDetail}
          onChangeText={setReasonDetail}
          numberOfLines={4}
          style={styles.multiline}
        />

        {error ? <StatusBanner variant="warning" label={error} /> : null}

        <MyButton
          label="탈퇴하기"
          variant="danger"
          onPress={() => { void handleConfirmDelete(); }}
          loading={deleting}
          disabled={!reasonCategory || deleting}
        />
      </MyCard>
    </MyPageFrame>
  );
}

const styles = StyleSheet.create({
  multiline: { minHeight: 100, paddingTop: 12, textAlignVertical: 'top' },
});
