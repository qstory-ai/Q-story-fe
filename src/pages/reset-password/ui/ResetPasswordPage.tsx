import { useCallback, useState, type ReactNode } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';

import {
  AuthBackLink,
  AuthButton,
  AuthField,
  AuthPage,
  authColors,
  enterFadeUp,
  StatusBanner,
  useAuthScale,
} from '@/shared/ui';
import {
  confirmPasswordReset,
  homePathFor,
  isPasswordLongEnough,
  PASSWORD_RULE_HINT,
  PASSWORD_TOO_SHORT_MESSAGE,
  requestPasswordReset,
  useAuth,
} from '@/entities/auth';
import { messageForError } from '@/shared/api';
import { qaSandboxParam } from '@/shared/qa';

/**
 * `token` 쿼리 파라미터로 갈리는 두 단계. 토큰이 없으면 "재설정 요청" 단계(loginId를 받아 항상 성공
 * 응답 - AuthService.requestPasswordReset 참고), 토큰이 있으면 메일 링크로 들어온 "새 비밀번호 설정"
 * 단계다. 로그인 폼의 "비밀번호를 잊으셨나요?"가 입력 중이던 아이디를 navigate state로 넘겨 미리 채운다.
 *
 * <p>화면은 웹사이트 개편 시안 10(재설정 요청·보냄·새 비밀번호)을 따른다 - 흰 바탕 + 위쪽 바, 가운데 카드.
 */
export function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token');
  return token ? <ConfirmStep token={token} /> : <RequestStep />;
}

/** 흰 바탕 + 위쪽 바. card면 "← 로그인으로"와 테두리 카드, 아니면(보냄 화면) 가운데 정렬 내용만. */
/** top: 카드 화면의 위 여백(시안 px). 요청 화면은 48, 새 비밀번호 화면은 칸이 많아 시안에서 25 더 올라가 있다. */
function ResetScreen({ children, card = true, top = 48 }: { children: ReactNode; card?: boolean; top?: number }) {
  const navigate = useNavigate();
  const { px } = useAuthScale();
  const toHome = () => navigate('/');
  return (
    <AuthPage topBar={{ onLogo: toHome }}>
      {/* 좌우 여백 16을 더해 카드 폭이 시안 672가 되게 한다. */}
      <View style={[styles.column, { maxWidth: Math.max(420, px(672)) + 32, paddingTop: card ? px(top) : px(156), paddingBottom: px(72) }]}>
        {card ? (
          <>
            {/* replace가 아니라 push - 메일로 받은 ?token= 링크 화면을 히스토리에서 지우면 뒤로가기로 못 돌아온다. */}
            <AuthBackLink label="← 로그인으로" onPress={() => navigate('/login')} />
            <View
              style={[
                styles.card,
                { marginTop: px(34), borderRadius: px(40), padding: Math.max(20, px(40)), gap: px(20) },
              ]}
            >
              {children}
            </View>
          </>
        ) : (
          <View style={styles.centered}>{children}</View>
        )}
      </View>
    </AuthPage>
  );
}

/** 시안의 세로 간격 조각(spacer). 카드 안에서는 앞뒤 gap 20과 더해진다. */
function Gap({ h }: { h: number }) {
  const { px } = useAuthScale();
  return <View style={{ height: px(h) }} />;
}

function ResetTitle({ children, center = false }: { children: string; center?: boolean }) {
  const { font } = useAuthScale();
  // 카드 제목 44/56(Web H2), 보냄 화면 제목 52/64(Web H1).
  const size = font(center ? 52 : 44, 26);
  return (
    <Text
      accessibilityRole="header"
      aria-level={1}
      style={[styles.title, { fontSize: size, lineHeight: size * (center ? 64 / 52 : 56 / 44) }, center && styles.textCenter]}
    >
      {children}
    </Text>
  );
}

function ResetLead({ children, center = false }: { children: ReactNode; center?: boolean }) {
  const { font } = useAuthScale();
  const size = font(22, 15);
  return <Text style={[styles.lead, { fontSize: size, lineHeight: size * (32 / 22) }, center && styles.textCenter]}>{children}</Text>;
}

function RequestStep() {
  const location = useLocation();
  const navigate = useNavigate();
  const { px, font } = useAuthScale();
  const initialLoginId = (location.state as { loginId?: string } | null)?.loginId ?? '';
  const [loginId, setLoginId] = useState(initialLoginId);
  const [submitting, setSubmitting] = useState(false);
  // 유저 플로우 QA iframe의 qaSample=sent는 메일을 보내지 않고 발송 완료 화면을 바로 연다.
  const [sent, setSent] = useState(() => qaSandboxParam('qaSample') === 'sent');

  const onSubmit = useCallback(async () => {
    if (!loginId.trim()) return;
    setSubmitting(true);
    try {
      await requestPasswordReset({ loginId: loginId.trim() });
    } catch {
      // 계정 존재 여부를 알려주지 않기 위해 실패해도 성공과 같은 화면을 보여준다.
    } finally {
      setSubmitting(false);
      setSent(true);
    }
  }, [loginId]);

  if (sent) {
    const circle = Math.max(96, px(144));
    return (
      <ResetScreen card={false}>
        <View style={[styles.mailCircle, { width: circle, height: circle, borderRadius: circle / 2 }]}>
          <Image source={{ uri: '/auth/mail.svg' }} resizeMode="contain" style={{ width: circle * (67.2 / 144), height: circle * (67.2 / 144) }} />
        </View>
        <Gap h={38.4} />
        <ResetTitle center>안내를 보냈어요</ResetTitle>
        <Gap h={16.8} />
        <ResetLead center>
          {'입력하신 아이디로 등록된 계정이 있다면,\n가입 때 적은 이메일로 재설정 방법을 안내해 드려요.\n메일이 보이지 않으면 스팸함도 확인해 주세요.'}
        </ResetLead>
        <Gap h={48} />
        <View style={styles.centerRow}>
          <AuthButton label="로그인으로 돌아가기" arrow labelPx={26.4} heightPx={79.4} onPress={() => navigate('/login')} />
        </View>
      </ResetScreen>
    );
  }

  const ready = Boolean(loginId.trim());
  return (
    <ResetScreen>
      <View style={{ gap: px(8) }}>
        <ResetTitle>비밀번호 재설정</ResetTitle>
        <ResetLead>가입할 때 쓴 아이디를 입력해 주세요.</ResetLead>
      </View>
      <Gap h={4.8} />
      <AuthField
        label="아이디"
        value={loginId}
        onChangeText={setLoginId}
        placeholder="아이디"
        autoComplete="username"
        returnKeyType="go"
        radiusPx={19.2}
        style={{ paddingHorizontal: px(28.8) }}
        onSubmitEditing={() => { void onSubmit(); }}
      />
      <Gap h={4.8} />
      <AuthButton label="재설정 방법 받기" labelPx={26.4} heightPx={79.4} loading={submitting} onPress={onSubmit} disabled={!ready} />
      {!ready ? (
        <Text style={[styles.hint, { fontSize: font(17, 13), lineHeight: font(17, 13) * (26 / 17) }]}>아이디를 입력하면 버튼이 활성화돼요.</Text>
      ) : null}
    </ResetScreen>
  );
}

function ConfirmStep({ token }: { token: string }) {
  const navigate = useNavigate();
  const { px } = useAuthScale();
  const { setSession } = useAuth();
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const tooShort = newPassword.length > 0 && !isPasswordLongEnough(newPassword);
  const mismatch = confirmPassword.length > 0 && newPassword !== confirmPassword;
  const canSubmit = isPasswordLongEnough(newPassword) && newPassword === confirmPassword && !submitting;

  const onSubmit = useCallback(async () => {
    if (!canSubmit) return;
    setError(null);
    setSubmitting(true);
    try {
      const response = await confirmPasswordReset({ token, newPassword });
      setSession(response.token, response.user);
      navigate(homePathFor(response.user), { replace: true });
    } catch (failure) {
      setError(
        messageForError(failure, '비밀번호를 바꾸지 못했어요. 재설정 링크가 만료됐거나 이미 사용됐을 수 있어요.'),
      );
    } finally {
      setSubmitting(false);
    }
  }, [canSubmit, token, newPassword, navigate, setSession]);

  return (
    <ResetScreen top={23}>
      <ResetTitle>새 비밀번호 설정</ResetTitle>
      <Gap h={4.8} />
      <AuthField
        label="새 비밀번호"
        value={newPassword}
        onChangeText={setNewPassword}
        secureTextEntry
        autoComplete="new-password"
        radiusPx={19.2}
        notePx={20.4}
        style={{ paddingHorizontal: px(28.8) }}
        hint={PASSWORD_RULE_HINT}
        errorText={tooShort ? PASSWORD_TOO_SHORT_MESSAGE : undefined}
      />
      <AuthField
        label="새 비밀번호 확인"
        value={confirmPassword}
        onChangeText={setConfirmPassword}
        secureTextEntry
        autoComplete="new-password"
        returnKeyType="go"
        radiusPx={19.2}
        notePx={20.4}
        style={{ paddingHorizontal: px(28.8) }}
        onSubmitEditing={() => { void onSubmit(); }}
        errorText={mismatch ? '비밀번호가 서로 달라요.' : undefined}
      />
      {error ? <StatusBanner variant="warning" label={error} /> : null}
      <Gap h={4.8} />
      <AuthButton label="비밀번호 바꾸기" labelPx={26.4} heightPx={79.4} loading={submitting} onPress={onSubmit} disabled={!canSubmit} />
    </ResetScreen>
  );
}

const styles = StyleSheet.create({
  column: { width: '100%', alignSelf: 'center', paddingHorizontal: 16, ...enterFadeUp },
  card: { borderWidth: 2, borderColor: authColors.border, backgroundColor: authColors.surface },
  centered: { alignItems: 'center' },
  // AuthButton은 alignSelf flex-start라 부모 정렬을 무시한다. 글자 폭으로 줄어드는 View로 감싸 가운데에 둔다.
  centerRow: { alignItems: 'center' },
  title: { color: authColors.text, fontWeight: '700' },
  lead: { color: authColors.textSecondary },
  textCenter: { textAlign: 'center' },
  hint: { color: authColors.textMuted, textAlign: 'center', alignSelf: 'stretch' },
  mailCircle: { alignItems: 'center', justifyContent: 'center', backgroundColor: authColors.brandPage },
});
