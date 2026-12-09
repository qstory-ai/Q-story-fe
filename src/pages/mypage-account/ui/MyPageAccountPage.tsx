import { useEffect, useRef, useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { useNavigate } from 'react-router-dom';

import { StatusBanner, webColors as C } from '@/shared/ui';
import {
  changePassword,
  isPasswordLongEnough,
  PASSWORD_RULE_HINT,
  PASSWORD_TOO_SHORT_MESSAGE,
  roleLabel,
  updateProfile,
  uploadProfileImage,
  useAuth,
  type UserSummary,
} from '@/entities/auth';
import { messageForError } from '@/shared/api';
import { MyButton, MyCard, MyCardHeading, MyChip, MyInfoRow, MyPageFrame, MyTextField, myText } from '@/widgets/mypage-layout';

/**
 * 내 정보·계정(UX 정리 4번) - 예전 "내 정보 관리"(/mypage/profile, 이제 여기로 넘어온다)와 "계정 관리"를
 * 한 화면에 둔다. 프로필(선생님 사진, 이름) → 로그인 정보(아이디·이메일·회원 구분) →
 * 비밀번호 변경 순서. 각 카드는 따로 저장된다.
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

  // user.id로 key를 줘서, 인증 상태가 막 정착된 뒤에도 폼 내부 state는 항상 이 사용자의 값으로
  // "마운트 시점에" 초기화된다 - useEffect로 나중에 setState하는 대신(react-hooks/set-state-in-effect
  // 참고, StoryDetailPage.tsx의 같은 관례).
  return <AccountScreen key={state.user.id} user={state.user} token={state.token} navigate={navigate} />;
}

function AccountScreen({
  user,
  token,
  navigate,
}: {
  user: UserSummary;
  token: string;
  navigate: (path: string) => void;
}) {
  const { updateUser, setSession } = useAuth();
  // 프로필 - displayName은 모든 역할, 프로필 사진은 TUTOR만 편집한다.
  const [displayName, setDisplayName] = useState(user.displayName);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [imageError, setImageError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const isTutor = user.role === 'TUTOR';
  // 비밀번호 변경
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSaved, setPasswordSaved] = useState(false);

  async function handleSave() {
    setSaving(true);
    setError(null);
    setSaved(false);
    try {
      const updated = await updateProfile(token, {
        displayName,
      });
      updateUser(updated);
      setSaved(true);
    } catch (err) {
      setError(messageForError(err, '프로필 저장에 실패했어요. 잠시 후 다시 시도해 주세요.'));
    } finally {
      setSaving(false);
    }
  }

  async function handleImage(file: File) {
    setImageError(null);
    if (!['image/jpeg', 'image/png'].includes(file.type)) {
      setImageError('JPG 또는 PNG 이미지를 선택해 주세요.');
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      setImageError('프로필 이미지는 4MB 이하만 올릴 수 있어요.');
      return;
    }
    setUploadingImage(true);
    try {
      updateUser(await uploadProfileImage(token, file));
    } catch (err) {
      setImageError(messageForError(err, '프로필 이미지를 올리지 못했어요. 잠시 후 다시 시도해 주세요.'));
    } finally {
      setUploadingImage(false);
    }
  }

  // BE AuthValidator.validatePassword와 같은 규칙(8자 이상)을 client에서 먼저 잡아 서버 왕복 없이
  // 즉시 피드백. 필드별로 inline 에러가 붙고, canSubmit이 만족되지 않으면 버튼은 disabled.
  const passwordTooShort = newPassword.length > 0 && !isPasswordLongEnough(newPassword);
  const confirmMismatch = confirmPassword.length > 0 && confirmPassword !== newPassword;
  const canSubmit =
    currentPassword.length > 0 &&
    isPasswordLongEnough(newPassword) &&
    confirmPassword === newPassword &&
    !passwordSaving;

  async function handleChangePassword() {
    // 방어적 재검증 - 버튼이 disabled여도 (예: 엔터키·접근성 tool로) 호출될 수 있으니.
    if (!canSubmit) return;
    setPasswordError(null);
    setPasswordSaved(false);
    setPasswordSaving(true);
    try {
      const renewed = await changePassword(token, { currentPassword, newPassword });
      // 옛 토큰은 이제 401이다 - 새 토큰을 저장해야 다음 요청에서 로그아웃되지 않는다(로그인 유지 모드는 토큰의 rm claim으로 정해진다).
      if (renewed?.token) setSession(renewed.token, renewed.user);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPasswordSaved(true);
    } catch (err) {
      setPasswordError(messageForError(err, '비밀번호를 바꾸지 못했어요. 현재 비밀번호가 맞는지 확인해 주세요.'));
    } finally {
      setPasswordSaving(false);
    }
  }

  return (
    <MyPageFrame
      user={user}
      layout={{ kind: 'menu', active: 'account' }}
      title="내 정보·계정"
      subtitle="이름과 로그인 정보를 확인하고 비밀번호를 바꿀 수 있어요. 카드마다 따로 저장돼요."
      onBack={() => navigate('/mypage')}
    >
      <MyCard>
        <MyCardHeading icon="user" title="프로필" />
        {isTutor ? (
          <View style={styles.photoSection}>
            <Text style={myText.subheading}>프로필 이미지</Text>
            <View style={styles.photoRow}>
              {user.profileImageUrl ? (
                <Image source={{ uri: user.profileImageUrl }} style={styles.photo} accessibilityLabel="선생님 프로필 이미지" />
              ) : (
                <View style={styles.photo}><Text style={myText.muted}>선생님</Text></View>
              )}
              <View style={styles.photoText}>
                <MyButton
                  label={user.profileImageUrl ? '이미지 변경' : '이미지 올리기'}
                  variant="outline"
                  icon="plus"
                  onPress={() => fileInputRef.current?.click()}
                  loading={uploadingImage}
                  disabled={uploadingImage}
                />
                <Text style={myText.muted}>JPG 또는 PNG · 최대 4MB · 2048px 이하</Text>
              </View>
            </View>
            {imageError ? <StatusBanner variant="warning" label={imageError} /> : null}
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
          </View>
        ) : null}
        <MyTextField label="이름" value={displayName} onChangeText={setDisplayName} />
        {saved ? <StatusBanner label="저장했어요." /> : null}
        {error ? <StatusBanner variant="warning" label={error} /> : null}
        <MyButton label="프로필 저장" onPress={handleSave} loading={saving} />
      </MyCard>

      <MyCard>
        <MyCardHeading icon="shield" title="로그인 정보" />
        <View>
          <MyInfoRow label="아이디">{user.loginId}</MyInfoRow>
          {user.email ? <MyInfoRow label="이메일">{user.email}</MyInfoRow> : null}
          <MyInfoRow label="회원 구분"><MyChip label={roleLabel(user.role)} /></MyInfoRow>
        </View>
      </MyCard>

      <MyCard>
        <MyCardHeading icon="lock" title="비밀번호 변경" />
        <View style={styles.fields}>
          <MyTextField
            label="현재 비밀번호"
            value={currentPassword}
            onChangeText={setCurrentPassword}
            secureTextEntry
          />
          <MyTextField
            label="새 비밀번호"
            value={newPassword}
            onChangeText={setNewPassword}
            secureTextEntry
            hint={PASSWORD_RULE_HINT}
            errorText={passwordTooShort ? PASSWORD_TOO_SHORT_MESSAGE : undefined}
          />
          <MyTextField
            label="새 비밀번호 확인"
            value={confirmPassword}
            onChangeText={setConfirmPassword}
            secureTextEntry
            errorText={confirmMismatch ? '새 비밀번호가 서로 달라요.' : undefined}
          />
        </View>
        {passwordSaved ? <StatusBanner label="비밀번호를 변경했어요." /> : null}
        {passwordError ? <StatusBanner variant="warning" label={passwordError} /> : null}
        <MyButton label="비밀번호 변경" onPress={handleChangePassword} loading={passwordSaving} disabled={!canSubmit} />
      </MyCard>
    </MyPageFrame>
  );
}

const styles = StyleSheet.create({
  photoSection: { gap: 12 },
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
  fields: { gap: 18, maxWidth: 640 },
});
