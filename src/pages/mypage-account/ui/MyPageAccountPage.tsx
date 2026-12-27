import { useCallback, useEffect, useRef, useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { useNavigate } from 'react-router-dom';

import { StatusBanner, webColors as C } from '@/shared/ui';
import { uploadProfileImage, useAuth, type UserSummary } from '@/entities/auth';
import { ParentPinApiError, clearParentPin, forgetPinUnlock, getParentPinStatus } from '@/features/parent-pin';
import { messageForError } from '@/shared/api';
import { MT, MyButton, MyCard, MyCardHeading, MyInfoLine, MyPageFrame, MyToast, myText } from '@/widgets/mypage-layout';

import { reportPinRowVisible, reportPinValueLabel, type ReportPinRow } from '../model/account-forms';
import { LoginPasswordDialog, NameDialog, ReportPinDialog } from './AccountDialogs';

type Dialog = 'name' | 'password' | 'reportPin' | null;

/**
 * 내 정보·계정(MY-10, 12-27 시안). 기본 정보(이름·아이디·이메일)와 비밀번호(로그인·리포트) 두 카드다.
 * 고치는 일은 줄마다 작은 창으로 하고, 끝나면 위에 알림이 잠깐 뜬다.
 * 선생님 프로필 사진은 시안에 없지만 서버가 선생님만 받는 기능이라 아래 카드로 남긴다.
 */
export function MyPageAccountPage() {
  const navigate = useNavigate();
  const { state } = useAuth();

  useEffect(() => {
    if (state.status === 'loading') return;
    if (state.status !== 'authenticated') {
      navigate('/', { replace: true });
    }
  }, [state.status, navigate]);

  if (state.status !== 'authenticated') return null;

  // user.id로 key를 줘서 다른 계정으로 바뀌면 화면 안 상태를 새로 시작한다.
  return <AccountScreen key={state.user.id} user={state.user} token={state.token} navigate={navigate} />;
}

function AccountScreen({ user, token, navigate }: { user: UserSummary; token: string; navigate: (path: string) => void }) {
  const { updateUser, setSession } = useAuth();
  const [dialog, setDialog] = useState<Dialog>(null);
  // 창을 열 때마다 key를 바꿔 입력과 오류를 비운다.
  const [dialogKey, setDialogKey] = useState(0);
  const [toast, setToast] = useState<string | null>(null);
  const hideToast = useCallback(() => setToast(null), []);
  const pinRow = useReportPinRow(user, token);

  function open(next: Exclude<Dialog, null>) {
    setDialogKey((key) => key + 1);
    setDialog(next);
  }
  const close = () => setDialog(null);

  // 리포트 비밀번호가 없거나 상태를 몰라도 리포트 화면이 새로 정하는 단계를 보여 준다. 정해 둔 경우만 로그인 비밀번호로 확인한다.
  function changeReportPin() {
    if (pinRow === 'set') open('reportPin');
    else navigate('/reports');
  }

  async function confirmReportPin(password: string) {
    try {
      await clearParentPin(token, password);
    } catch (err) {
      // 서버 문구("계정 비밀번호가 맞지 않아요." 등)를 칸 아래에 그대로 보인다.
      if (err instanceof ParentPinApiError) throw new Error(err.message || '확인하지 못했어요. 잠시 후 다시 시도해 주세요.');
      throw err;
    }
    // 이 기기에 남은 "방금 풀었음" 기록도 지워야 리포트 화면이 새 비밀번호 정하기부터 보여 준다.
    forgetPinUnlock();
    setDialog(null);
    navigate('/reports');
  }

  return (
    <MyPageFrame
      user={user}
      layout={{ kind: 'menu', active: 'account' }}
      title="내 정보·계정"
      subtitle="이름과 로그인 정보를 확인하고 비밀번호를 바꿀 수 있어요."
      onBack={() => navigate('/mypage')}
    >
      <MyCard style={styles.infoCard}>
        <MyCardHeading title="기본 정보" />
        <View>
          <MyInfoLine
            label="이름"
            value={user.displayName}
            action={<MyButton label="수정" variant="secondary" accessibilityLabel="이름 수정" onPress={() => open('name')} />}
          />
          <MyInfoLine label="아이디" value={user.loginId} last={!user.email} />
          {user.email ? <MyInfoLine label="이메일" value={user.email} last /> : null}
        </View>
      </MyCard>

      <MyCard style={styles.infoCard}>
        <MyCardHeading title="비밀번호" />
        <View>
          <MyInfoLine
            label="로그인 비밀번호"
            value="••••••••"
            last={!reportPinRowVisible(pinRow)}
            action={<MyButton label="바꾸기" variant="secondary" accessibilityLabel="로그인 비밀번호 바꾸기" onPress={() => open('password')} />}
          />
          {reportPinRowVisible(pinRow) ? (
            <MyInfoLine
              label="리포트 비밀번호"
              value={
                <Text style={[styles.value, pinRow !== 'set' && styles.valueMuted]}>{reportPinValueLabel(pinRow)}</Text>
              }
              last
              action={
                <MyButton
                  label="바꾸기"
                  variant="secondary"
                  accessibilityLabel="리포트 비밀번호 바꾸기"
                  disabled={pinRow === 'loading'}
                  onPress={changeReportPin}
                />
              }
            />
          ) : null}
        </View>
      </MyCard>

      {user.role === 'TUTOR' ? <TutorPhotoCard user={user} token={token} onUpdated={updateUser} /> : null}

      <NameDialog
        key={`name-${dialogKey}`}
        visible={dialog === 'name'}
        user={user}
        token={token}
        onClose={close}
        onSaved={(updated) => {
          updateUser(updated);
          setDialog(null);
          setToast('이름을 저장했어요');
        }}
      />
      <LoginPasswordDialog
        key={`password-${dialogKey}`}
        visible={dialog === 'password'}
        token={token}
        onClose={close}
        onChanged={(renewed) => {
          // 옛 토큰은 이제 401이다. 새 토큰을 저장해야 다음 요청에서 로그아웃되지 않는다.
          if (renewed?.token) setSession(renewed.token, renewed.user);
          setDialog(null);
          setToast('로그인 비밀번호를 바꿨어요');
        }}
      />
      <ReportPinDialog key={`pin-${dialogKey}`} visible={dialog === 'reportPin'} onClose={close} onConfirm={confirmReportPin} />
      <MyToast message={toast} onHide={hideToast} />
    </MyPageFrame>
  );
}

/**
 * 리포트 비밀번호 줄 상태. 보호자만 있다. 서버가 이 API를 모르면(404) 줄을 숨기고,
 * 그 밖의 실패는 줄은 보이되 상태를 모른다고 적는다.
 */
function useReportPinRow(user: UserSummary, token: string): ReportPinRow {
  const parent = user.role === 'PARENT';
  const [row, setRow] = useState<ReportPinRow>(parent ? 'loading' : 'hidden');
  useEffect(() => {
    if (!parent) return undefined;
    let alive = true;
    getParentPinStatus(token)
      .then((status) => {
        if (alive) setRow(status.set ? 'set' : 'unset');
      })
      .catch((err: unknown) => {
        if (!alive) return;
        setRow(err instanceof ParentPinApiError && err.status === 404 ? 'unsupported' : 'failed');
      });
    return () => {
      alive = false;
    };
  }, [parent, token]);
  return row;
}

/** 선생님 프로필 사진(시안에 없는 예전 기능). 서버가 선생님 계정만 받는다. */
function TutorPhotoCard({ user, token, onUpdated }: { user: UserSummary; token: string; onUpdated: (user: UserSummary) => void }) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  async function handleImage(file: File) {
    setError(null);
    if (!['image/jpeg', 'image/png'].includes(file.type)) {
      setError('JPG 또는 PNG 이미지를 선택해 주세요.');
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      setError('프로필 이미지는 4MB 이하만 올릴 수 있어요.');
      return;
    }
    setUploading(true);
    try {
      onUpdated(await uploadProfileImage(token, file));
    } catch (err) {
      setError(messageForError(err, '프로필 이미지를 올리지 못했어요. 잠시 후 다시 시도해 주세요.'));
    } finally {
      setUploading(false);
    }
  }

  return (
    <MyCard>
      <MyCardHeading title="프로필 이미지" />
      <View style={styles.photoRow}>
        {user.profileImageUrl ? (
          <Image source={{ uri: user.profileImageUrl }} style={styles.photo} accessibilityLabel="선생님 프로필 이미지" />
        ) : (
          <View style={styles.photo}><Text style={myText.muted}>선생님</Text></View>
        )}
        <View style={styles.photoText}>
          <MyButton
            label={user.profileImageUrl ? '이미지 변경' : '이미지 올리기'}
            variant="secondary"
            size="md"
            icon="plus"
            onPress={() => fileInputRef.current?.click()}
            loading={uploading}
            disabled={uploading}
          />
          <Text style={myText.muted}>JPG 또는 PNG · 최대 4MB · 2048px 이하</Text>
        </View>
      </View>
      {error ? <StatusBanner variant="warning" label={error} /> : null}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png"
        style={{ display: 'none' }}
        onChange={(event) => {
          const file = event.currentTarget.files?.[0];
          event.currentTarget.value = '';
          if (file) void handleImage(file);
        }}
      />
    </MyCard>
  );
}

const styles = StyleSheet.create({
  // 시안 기본 정보 카드는 위 36, 아래 24, 제목과 줄 사이 12다.
  infoCard: { paddingBottom: 24, gap: 12 },
  value: { ...MT.bodyM, color: C.neutral900 },
  valueMuted: { color: C.neutral600 },
  photoRow: { flexDirection: 'row', alignItems: 'center', gap: 20, flexWrap: 'wrap' },
  photo: {
    width: 80,
    height: 80,
    borderRadius: 999,
    backgroundColor: C.purple50,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  photoText: { gap: 8, flexShrink: 1 },
});
