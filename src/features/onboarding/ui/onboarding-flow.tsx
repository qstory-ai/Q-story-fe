import { useCallback, useEffect, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { useNavigate } from 'react-router-dom';

import { isQaAccountSandbox, qaSandboxParam, qaSignupFormStep, qaSignupSample, qaTestLogin } from '@/shared/qa';
import { afterSignUpPath } from '../model/after-sign-up';
import { isEmailVerificationFailure, previewEmailVerification, useEmailVerification } from '../model/email-verification';
import { loginErrorMessage } from '../model/login-error';
import type { OnboardingRole } from '../model/role-cards';
import { normalizeWorkPhone, ROLE_SELECT_CARDS, SIGNUP_INTRO, type RoleSelectCard } from '../model/signup-copy';

import {
  AuthBackLink,
  AuthButton,
  AuthCheck,
  AuthField,
  AuthFieldButton,
  AuthInlineLink,
  AuthLogo,
  AuthPage,
  AuthRoundBack,
  authColors,
  enterFadeUp,
  semanticColors,
  StatusBanner,
  useAuthScale,
  webColors,
} from '@/shared/ui';
import {
  homePathFor,
  isPasswordLongEnough,
  previewClassByCode,
  login,
  PASSWORD_RULE_HINT,
  PASSWORD_TOO_SHORT_MESSAGE,
  signupOrganizationOwner,
  signupParent,
  signupTutor,
  toConsentPayload,
  useAuth,
  type UserSummary,
} from '@/entities/auth';
import { messageForError } from '@/shared/api';
import { betaErrorCode, reportSignupAcquisition, trackBetaEvent, trackGaEvent } from '@/entities/analytics';
import { LegalDocModal, type LegalDocKind } from '@/entities/legal';
import { recordingConsentStore } from '@/entities/session-recording';
import {
  EMPTY_TERMS_CONSENT,
  AGREE_ALL_SUBMIT_LABEL,
  AGREE_ALL_SUBMIT_NOTE,
  AGREE_ALL_SUBMIT_NOTE_WITH_RECORDING,
  SUBMIT_LABEL,
  TermsConsentWeb,
  agreeAllTerms,
  consentUntouched,
  termsConsentIsValid,
  type TermsConsentState,
} from '@/features/terms-consent';
import { SocialLoginButtons } from '@/features/oauth-login';

const L = semanticColors.light;

/** next: 가입 직후 온보딩을 마친 뒤 이어서 갈 앱 내부 경로(반 코드로 가입하면 그 반의 연결 화면). */
type OnAuthed = (token: string, user: UserSummary, next?: string) => void;

type OnboardingStep = 'role' | 'sign-up' | 'sign-in';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** 가입 화면을 두 칸(소개 | 입력 카드)으로 놓는 최소 창 폭. 그보다 좁으면 위아래로 쌓는다. */
const SIGNUP_TWO_COLUMN_MIN = 1280;
/** 역할 카드 세 장을 한 줄로 놓는 최소 창 폭. */
const ROLE_ROW_MIN = 980;

type OnboardingFlowProps = {
  /** HomePage의 역할 카드나 "로그인" 버튼에서 곧장 들어올 때 해당 단계로 시작한다(기본: 역할 선택). */
  initialStep?: OnboardingStep;
  initialRole?: OnboardingRole;
  /** 반 초대 링크에서 가입하러 왔을 때 보호자 가입 폼에 미리 채울 반 코드. */
  initialClassCode?: string;
  /** 로그인 뒤 역할 홈 대신 돌아갈 앱 내부 경로(반 초대 링크 등). */
  signInNext?: string;
  /** 가입 뒤 돌아갈 앱 내부 경로(기관 초대 수락 등). */
  signUpNext?: string;
  /** "← 서재로"로 닫을 때 - HomePage가 평소 화면으로 되돌아간다. */
  onExit: () => void;
  /** 이 흐름 안에서 세션이 만들어졌을 때(가입 직후). HomePage가 이걸 보고 역할 홈
   *  리다이렉트를 보류한다 - 아니면 역할별 온보딩(아이 등록 등)으로 가기 전에 홈으로 튕긴다. */
  onSessionCreated?: () => void;
};

/**
 * 역할선택→가입 / 로그인 온보딩(로컬 step 상태머신). 서비스 소개는 비로그인 홈(LOG-02)이 한다.
 * 예전의 환영 화면, 가입 직후 가치 제안 캐러셀(Q-36), 첫 방문 튜토리얼(12-14 유저 플로우)은 없앴다.
 *
 * <p>화면은 웹사이트 개편 시안 06(COM-04 로그인, COM-05 역할 선택, COM-06A·B·C 역할별 가입)을 따른다.
 * 각 단계가 자기 화면 셸(AuthPage)을 그린다 - 로그인은 흰 바탕 + 위쪽 바, 역할 선택·가입은 옅은 보라 바탕.
 *
 * <p>선생님과의 연결은 언제나 반 초대 링크(/join?code=)로 이뤄진다 - 학생별 선생님 초대 단계는 두지 않는다.
 */
export function OnboardingFlow({
  initialStep = 'role',
  initialRole,
  initialClassCode,
  signInNext,
  signUpNext,
  onExit,
  onSessionCreated,
}: OnboardingFlowProps) {
  const navigate = useNavigate();
  const { setSession } = useAuth();
  const [step, setStep] = useState<OnboardingStep>(initialStep);
  const [role, setRole] = useState<OnboardingRole | null>(initialRole ?? null);
  const go = setStep;
  const reportEntry = (signUpNext ?? signInNext)?.startsWith('/report-access?') ?? false;

  const goHome = useCallback(
    (path: string, state?: unknown) => navigate(path, { replace: true, state }),
    [navigate],
  );

  // 로그인은 매번 곧장 홈으로 - 계정을 통틀어 처음 만들어질 때만 거치는 흐름이 아니다.
  const onSignedIn: OnAuthed = useCallback(
    (token, user) => {
      setSession(token, user);
      trackGaEvent('login', { role: user.role });
      goHome(signInNext ?? homePathFor(user));
    },
    [setSession, goHome, signInNext],
  );

  // 가입 직후 곧장 역할별 온보딩(보호자 아이 등록, 선생님 소속 설정)으로 보낸다. 보호자의 next(반 코드로
  // 가입했으면 반 연결 화면)는 아이 등록 뒤에 쓰도록 /onboarding/parent에 상태로 넘긴다.
  const onSignedUp: OnAuthed = useCallback(
    (token, user, next) => {
      onSessionCreated?.();
      setSession(token, user);
      // 첫 유입 경로(utm)를 계정에 한 번 남긴다(Q-120). 이미 있으면 서버가 무시한다.
      void reportSignupAcquisition(token);
      const signedUpPath = afterSignUpPath(user.role as OnboardingRole, signUpNext);
      // QA iframe에서는 테스트 기관 관리자가 이미 기관을 가지고 있다. 기관 등록 화면을 미리보기로 연다.
      const path = signedUpPath === '/organization' && isQaAccountSandbox() ? '/organization?qaPreview=1' : signedUpPath;
      const returnTo = signUpNext ?? next;
      goHome(path === '/onboarding/parent' && returnTo ? `${path}?next=${encodeURIComponent(returnTo)}` : path,
        path === '/onboarding/parent' && returnTo ? { next: returnTo } : undefined);
    },
    [setSession, goHome, onSessionCreated, signUpNext],
  );

  if (step === 'sign-up' && role) {
    return (
      <SignUpStep
        role={role}
        initialClassCode={initialClassCode}
        reportEntry={reportEntry}
        onBack={() => go('role')}
        onAuthed={onSignedUp}
      />
    );
  }
  if (step === 'sign-in') {
    return (
      <SignInStep
        onExit={onExit}
        onAuthed={onSignedIn}
        onGoSignUp={() => {
          if (reportEntry) { setRole('PARENT'); go('sign-up'); }
          else go('role');
        }}
        onGoResetPassword={(loginId) => navigate('/reset-password', { state: { loginId } })}
      />
    );
  }
  return (
    <RoleStep
      onExit={onExit}
      onSelect={(next) => {
        setRole(next);
        go('sign-up');
      }}
      onGoSignIn={() => go('sign-in')}
    />
  );
}

const ROLE_TINT: Record<RoleSelectCard['tint'], string> = {
  warning: L.bg.warningSubtle,
  info: L.bg.infoSubtle,
  success: L.bg.successSubtle,
};

/** 역할 카드 그림. 보호자 그림은 두 사람 SVG를 시안 자리(120 상자 안의 비율 위치)에 겹쳐 놓는다. */
function RoleIllustration({ kind, size }: { kind: RoleSelectCard['illust']; size: number }) {
  if (kind === 'guardian') {
    return (
      <View style={{ width: size, height: size }}>
        <Image
          source={{ uri: '/auth/guardian-a.svg' }}
          resizeMode="contain"
          style={{ position: 'absolute', top: '19.13%', right: '44.63%', bottom: '22.91%', left: '3.81%' }}
        />
        <Image
          source={{ uri: '/auth/guardian-b.svg' }}
          resizeMode="contain"
          style={{ position: 'absolute', top: '19.83%', right: '5.03%', bottom: '20.88%', left: '46.71%' }}
        />
      </View>
    );
  }
  return <Image source={{ uri: `/auth/${kind}.svg` }} resizeMode="contain" style={{ width: size, height: size }} />;
}

function RoleStep({
  onExit,
  onSelect,
  onGoSignIn,
}: {
  onExit: () => void;
  onSelect: (role: OnboardingRole) => void;
  onGoSignIn: () => void;
}) {
  const { px, font, width } = useAuthScale();
  const row = width >= ROLE_ROW_MIN;
  const [hovered, setHovered] = useState<OnboardingRole | null>(null);
  return (
    <AuthPage tone="brand">
      <View style={[styles.roleStep, { paddingHorizontal: Math.max(16, px(72)), paddingTop: Math.max(16, px(72)), paddingBottom: px(72) }]}>
        <View style={row ? [styles.roundBackFloat, { top: Math.max(16, px(72)), left: Math.max(16, px(72)) }] : styles.alignSelfStart}>
          <AuthRoundBack onPress={onExit} label="서재로 돌아가기" />
        </View>
        <View style={[styles.roleHeader, { marginTop: row ? px(12) : px(24), gap: px(15) }]}>
          <Text
            accessibilityRole="header"
            aria-level={1}
            style={[styles.roleTitle, { fontSize: font(52, 26), lineHeight: font(52, 26) * (64 / 52) }]}
          >
            Q-Story를 어디에서 이용하시나요?
          </Text>
          <Text style={[styles.roleLead, { fontSize: font(24, 16) }]}>역할에 맞춰 가입 후 필요한 설정만 안내해 드려요.</Text>
        </View>
        <View
          style={[
            row ? styles.roleRow : styles.roleColumn,
            { gap: row ? px(36) : 16, marginTop: row ? px(102) : 28 },
          ]}
        >
          {ROLE_SELECT_CARDS.map((card) => {
            const active = hovered === card.role;
            return (
              <View key={card.role} style={[row ? { width: px(486) } : styles.roleCardStack, { gap: row ? px(56) : 14 }]}>
                {/* 카드 전체도 누를 수 있지만(마우스 편의) 키보드·화면 읽기는 아래 시작 버튼 하나로 받는다. */}
                <Pressable
                  accessible={false}
                  focusable={false}
                  onPress={() => onSelect(card.role)}
                  onHoverIn={() => setHovered(card.role)}
                  onHoverOut={() => setHovered((current) => (current === card.role ? null : current))}
                  style={[
                    styles.roleCard,
                    {
                      minHeight: row ? px(504) : undefined,
                      borderRadius: px(40),
                      padding: px(28),
                      gap: px(20),
                    },
                    active && styles.roleCardActive,
                  ]}
                >
                  <View
                    style={[
                      styles.illustCircle,
                      { width: px(151.2), height: px(151.2), borderRadius: px(75.6), backgroundColor: ROLE_TINT[card.tint] },
                    ]}
                  >
                    <RoleIllustration kind={card.illust} size={px(120)} />
                  </View>
                  <Text style={[styles.roleCardTitle, { fontSize: font(44, 22), lineHeight: font(44, 22) * (56 / 44) }]}>{card.title}</Text>
                  <Text style={[styles.roleCardBody, { fontSize: font(24, 15), lineHeight: font(24, 15) * 1.45 }]}>
                    {card.description}
                  </Text>
                  <View style={[styles.chips, { columnGap: px(8), rowGap: px(4) }]}>
                    {card.situations.map((situation) => (
                      <View
                        key={situation}
                        style={[
                          styles.chip,
                          { paddingHorizontal: px(8), paddingVertical: px(4), borderRadius: px(20) },
                          active && styles.chipActive,
                        ]}
                      >
                        <Text style={[styles.chipText, { fontSize: font(17, 12) }]}>{situation}</Text>
                      </View>
                    ))}
                  </View>
                </Pressable>
                <View style={styles.roleCta}>
                  <AuthButton label={card.cta} onPress={() => onSelect(card.role)} labelPx={22} heightPx={67.2} />
                </View>
              </View>
            );
          })}
        </View>
        <View style={{ marginTop: px(40) }}>
          <AuthInlineLink prefix="이미 계정이 있으신가요?" label="로그인" onPress={onGoSignIn} />
        </View>
      </View>
    </AuthPage>
  );
}

/** 유저 플로우 QA 예시 상태(?qaSample=)에서 채우는 값. 가입 완료를 누르면 새 계정 대신 역할별 테스트 계정으로 들어간다. */
const QA_SAMPLE = { displayName: '김큐스', email: 'qa-preview@qstory.ai.kr', loginId: 'qapreview', password: 'qapreview123' };
const QA_SAMPLE_TERMS: TermsConsentState = { service: true, privacy: true, marketing: false, guardian: true, overseas: true };

function SignUpStep({
  role,
  initialClassCode,
  reportEntry = false,
  onBack,
  onAuthed,
}: {
  role: OnboardingRole;
  initialClassCode?: string;
  reportEntry?: boolean;
  onBack: () => void;
  onAuthed: OnAuthed;
}) {
  const { px, font, width } = useAuthScale();
  const wide = width >= SIGNUP_TWO_COLUMN_MIN;
  const intro = SIGNUP_INTRO[role];
  // 반 코드는 반 초대 링크로 들어왔을 때만 기본으로 켠다 - 대부분의 보호자는 반 없이 가입해, 기본으로 켜
  // 두면 끄는 클릭이 한 번 더 든다(Q-36).
  const [hasClass, setHasClass] = useState(Boolean(initialClassCode));
  const [classCode, setClassCode] = useState(initialClassCode ?? '');
  // 가입 폼 안의 작은 단계(0 기본 정보, 1 로그인 정보, 2 약관 동의). 한 화면에 칸이 너무 많아 나눴다.
  // QA iframe에서는 ?qaStep=으로 중간 단계부터 열 수 있다. 밖에서는 늘 0.
  const [formStep, setFormStep] = useState(() => qaSignupFormStep());
  // 유저 플로우 QA의 예시 상태(?qaSample=). 칸을 예시 값으로 채우고, 메일 발송과 계정 생성은 하지 않는다. 밖에서는 늘 null.
  // QA iframe에서 따로 고르지 않으면 모든 칸을 채우고 약관에도 동의한 상태로 연다. 버튼만 눌러 끝까지 넘어갈 수 있다.
  // ?qaSample=empty면 빈 폼이다. 어느 쪽이든 QA iframe에서는 가입 완료가 계정을 만들지 않는다.
  const [qaSandbox] = useState(() => isQaAccountSandbox());
  const [qaSample] = useState(() => qaSignupSample() ?? (qaSandbox && qaSandboxParam('qaSample') !== 'empty' ? 'agreed' : null));
  const sampleLogin = qaSample === 'verified' || qaSample === 'agreed';
  const [loginId, setLoginId] = useState(sampleLogin ? QA_SAMPLE.loginId : '');
  const [email, setEmail] = useState(qaSample ? QA_SAMPLE.email : '');
  const [password, setPassword] = useState(sampleLogin ? QA_SAMPLE.password : '');
  // 시안의 "비밀번호 확인" - 화면에서만 맞춰 보고 서버에는 보내지 않는다.
  const [passwordConfirm, setPasswordConfirm] = useState(sampleLogin ? QA_SAMPLE.password : '');
  const [showPassword, setShowPassword] = useState(false);
  const [displayName, setDisplayName] = useState(qaSample ? QA_SAMPLE.displayName : '');
  // 기관 관리자의 업무용 전화번호(선택). 서버가 이 칸을 모르면(배포 전) 무시하고 가입은 그대로 된다.
  const [workPhone, setWorkPhone] = useState(qaSample && role === 'DIRECTOR' ? '02-1234-5678' : '');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [terms, setTerms] = useState<TermsConsentState>(qaSample === 'agreed' ? QA_SAMPLE_TERMS : EMPTY_TERMS_CONSENT);
  // 보호자·교사 가입의 선택 항목 - 가입 뒤 계정의 화면 녹화 결정으로 남긴다(체크 안 함도 결정).
  // 기관 관리자 가입은 시안에 이 항목이 없어 묻지 않는다.
  const [allowRecording, setAllowRecording] = useState(false);
  // 약관 "보기" 창. 페이지를 옮기면 입력한 가입 양식이 사라져서 같은 화면 위에 띄운다.
  const [openDoc, setOpenDoc] = useState<LegalDocKind | null>(null);
  const asksRecording = role === 'PARENT' || role === 'TUTOR';
  const termsValid = termsConsentIsValid(terms, role);

  // 가입 폼을 연 것과 끝낸 것(Q-40 UT) - 가입·연결에서 막히는 지점을 본다.
  const signupEntry = reportEntry ? 'report_link' : initialClassCode ? 'class_link' : 'direct';
  useEffect(() => {
    void trackBetaEvent('signup_started', { role, entry: signupEntry });
  }, [role, signupEntry]);
  const trackSignupCompleted = useCallback(
    (method: 'password' | 'google' | 'kakao', hasClassCode: boolean) => {
      void trackBetaEvent('signup_completed', { role, method, has_class_code: hasClassCode });
    },
    [role],
  );

  // 반 코드로 가입하면 계정만 먼저 만들고, 아이 프로필을 만든 뒤 반 연결 화면(/join?code=)에서 그 아이를 고른다 -
  // 아이 이름·출생연도를 여기서 따로 적지 않는다.
  const useJoinFlow = role === 'PARENT' && hasClass;
  // 입력을 시작한 뒤에만 인라인으로 지적한다 - 빈 필드에 처음부터 빨간 글씨를 띄우진 않는다.
  const emailInvalid = email.trim().length > 0 && !EMAIL_PATTERN.test(email.trim());
  const passwordTooShort = password.length > 0 && !isPasswordLongEnough(password);
  const passwordMismatch = passwordConfirm.length > 0 && passwordConfirm !== password;
  const normalizedWorkPhone = role === 'DIRECTOR' ? normalizeWorkPhone(workPhone) : null;
  const workPhoneInvalid = normalizedWorkPhone === undefined;

  // 서버가 가입 이메일 인증을 켜 두었으면 1단계에서 코드를 확인해야 다음으로 간다. 꺼져 있으면 verified가 늘 true.
  const liveVerification = useEmailVerification(email);
  const verification = qaSample ? previewEmailVerification(liveVerification, qaSample) : liveVerification;
  const emailCheckable = Boolean(email.trim()) && !emailInvalid;
  const { token: verificationToken, invalidate: invalidateVerification } = verification;

  const basicsDone =
    Boolean(displayName.trim()) && emailCheckable && !workPhoneInvalid && verification.verified;
  const loginDone = Boolean(loginId.trim()) && isPasswordLongEnough(password) && passwordConfirm === password;
  const formReady = basicsDone && loginDone && (useJoinFlow ? classCode.trim().length > 0 : true);
  const canSubmit = formReady && termsValid;
  // 아무 항목도 체크하지 않았으면 보라 버튼이 "전체 동의하고 가입하기"다(12-19). 하나라도 체크하면 "가입하기"로 바뀐다.
  const agreeAllMode = consentUntouched(terms, allowRecording);

  // agreeAll: "전체 동의하고 가입하기"로 누른 경우. setState가 반영되기 전이라 동의 값을 직접 넘긴다.
  const onSubmit = useCallback(async (agreeAll?: { terms: TermsConsentState; recording: boolean }) => {
    const submitTerms = agreeAll?.terms ?? terms;
    const submitRecording = agreeAll?.recording ?? allowRecording;
    setError(null);
    if (qaSandbox) {
      // QA iframe에서는 계정을 만들지 않고 이 역할의 공용 테스트 계정으로 들어가 다음 화면을 이어서 본다.
      setSubmitting(true);
      try {
        const auth = await qaTestLogin<{ token: string; user: UserSummary }>(role);
        onAuthed(auth.token, auth.user);
      } catch (failure) {
        setError(messageForError(failure, '테스트 계정으로 들어가지 못했어요. QA 화면에서 처음부터 다시를 눌러 주세요.'));
      } finally {
        setSubmitting(false);
      }
      return;
    }
    setSubmitting(true);
    try {
      const input = {
        loginId: loginId.trim(),
        email: email.trim(),
        password,
        displayName: displayName.trim(),
        consents: toConsentPayload(submitTerms),
        emailVerificationToken: verificationToken,
      };
      if (role === 'DIRECTOR') {
        // 시안 순서대로 계정만 만든다. 기관 이름·유형·운영자 권한 확인은 다음 단계인 기관 등록 화면
        // (/organization, ORG-S1~S3)에서 받는다. 기관이 없는 관리자의 홈이 그 화면이다.
        const signupResponse = await signupOrganizationOwner({ ...input, workPhone: normalizedWorkPhone ?? null });
        trackSignupCompleted('password', false);
        onAuthed(signupResponse.token, signupResponse.user);
        return;
      }
      // 반 코드가 틀렸으면 계정을 만들기 전에 알린다.
      const joinCode = useJoinFlow ? classCode.trim().toUpperCase() : null;
      if (joinCode) {
        const via = initialClassCode ? 'invite_link' : 'code_input';
        void trackBetaEvent('class_join', { step: 'attempt', via });
        try {
          await previewClassByCode(joinCode);
        } catch (failure) {
          void trackBetaEvent('class_join', {
            step: 'error',
            via,
            error_code: betaErrorCode(failure),
          });
          throw failure;
        }
      }
      const response = role === 'TUTOR' ? await signupTutor(input) : await signupParent(input);
      trackSignupCompleted('password', Boolean(joinCode));
      // 화면 녹화 허용(선택) - 체크하지 않았어도 "허용 안 함"으로 남겨 이야기 시작 화면에서 다시 묻지 않는다.
      // 세션을 넘기기 전에 남긴다 - 로그인 직후 계정 설정을 불러올 때 이 결정이 보이게. 실패해도 가입은 그대로.
      if (asksRecording) await recordingConsentStore().recordSignupDecision(response.token, submitRecording);
      // 마케팅 동의는 가입 요청의 consents로 서버가 가입 트랜잭션에서 저장한다.
      onAuthed(response.token, response.user, joinCode ? `/join?code=${encodeURIComponent(joinCode)}` : undefined);
    } catch (failure) {
      const fallback =
        role === 'DIRECTOR'
          ? '기관 계정을 만들지 못했어요. 잠시 후 다시 시도해 주세요.'
          : role === 'TUTOR'
            ? '선생님 계정을 만들지 못했어요. 잠시 후 다시 시도해 주세요.'
            : useJoinFlow
              ? '가입하지 못했어요. 반 코드와 입력값을 확인해 주세요.'
              : '보호자 계정을 만들지 못했어요. 잠시 후 다시 시도해 주세요.';
      if (isEmailVerificationFailure(failure)) {
        // 인증이 만료됐거나 서버가 새로 인증을 요구한다. 1단계로 돌아가 코드를 다시 받게 한다.
        invalidateVerification(messageForError(failure, '이메일 인증을 다시 해 주세요.'));
        setFormStep(0);
        return;
      }
      setError(messageForError(failure, fallback));
    } finally {
      setSubmitting(false);
    }
  }, [
    role,
    useJoinFlow,
    classCode,
    initialClassCode,
    trackSignupCompleted,
    loginId,
    email,
    password,
    displayName,
    normalizedWorkPhone,
    terms,
    allowRecording,
    asksRecording,
    onAuthed,
    verificationToken,
    invalidateVerification,
    qaSandbox,
  ]);

  const fieldGap = px(20);
  const stepTitles = [role === 'DIRECTOR' ? '담당자 정보' : '기본 정보', '로그인 정보', '약관 동의'];
  const lastStep = stepTitles.length - 1;
  const stepDone = [basicsDone, loginDone];
  const goStep = useCallback((next: number) => {
    setError(null);
    setFormStep(next);
    // 좁은 화면에서는 카드가 길어 아래에 머물 수 있다 - 단계가 바뀌면 맨 위부터 보이게 한다.
    if (typeof window !== 'undefined') window.scrollTo?.({ top: 0 });
  }, []);

  const introBlock = (
    <View style={[styles.intro, wide ? { width: px(468) } : null, { gap: px(20) }]}>
      <View style={[styles.roleChip, { paddingHorizontal: px(16), paddingVertical: px(4), borderRadius: px(20) }]}>
        <Text style={[styles.roleChipText, { fontSize: font(20, 14) }]}>{intro.chip}</Text>
      </View>
      <Text accessibilityRole="header" aria-level={1} style={[styles.introTitle, { fontSize: font(52, 28), lineHeight: font(52, 28) * (64 / 52) }]}>
        {'계정을\n만들어 주세요.'}
      </Text>
      <Text style={[styles.introLead, { fontSize: font(22, 15), lineHeight: font(22, 15) * (32 / 22) }]}>
        {reportEntry ? '가입을 마치면 아이의 체험 리포트로 이어져요.' : intro.lead}
      </Text>
      <View style={{ gap: px(8) }} accessibilityRole="list" aria-label="가입 단계">
        {intro.steps.map((label, index) => {
          const current = index === 0;
          return (
            <View
              key={label}
              accessibilityRole="listitem"
              aria-current={current ? 'step' : undefined}
              style={[styles.stepRow, { gap: px(8) }]}
            >
              <View
                style={[
                  styles.stepDot,
                  { width: Math.max(24, px(36)), height: Math.max(24, px(36)), borderRadius: Math.max(12, px(18)) },
                  current && styles.stepDotOn,
                ]}
              >
                <Text style={[styles.stepNumber, { fontSize: font(17, 12) }, current && styles.stepNumberOn]}>{index + 1}</Text>
              </View>
              <Text style={[styles.stepLabel, { fontSize: font(20, 14) }, current && styles.stepLabelOn]}>{label}</Text>
            </View>
          );
        })}
      </View>
    </View>
  );

  // 카드 맨 위 "1 / 3 기본 정보"와 세 칸 막대. 지금 어디쯤인지 보여 준다.
  const progressHeader = (
    <View style={{ gap: px(16) }}>
      <View style={[styles.progressBar, { gap: px(8) }]} aria-hidden>
        {stepTitles.map((title, index) => (
          <View
            key={title}
            style={[styles.progressSeg, { height: Math.max(4, px(6)), borderRadius: px(6) }, index <= formStep && styles.progressSegOn]}
          />
        ))}
      </View>
      <View style={[styles.stepRow, { gap: px(12) }]}>
        <Text style={[styles.progressCount, { fontSize: font(20, 13) }]}>{`${formStep + 1} / ${stepTitles.length}`}</Text>
        <Text accessibilityRole="header" aria-level={2} style={[styles.progressTitle, { fontSize: font(26, 19) }]}>
          {stepTitles[formStep]}
        </Text>
      </View>
    </View>
  );

  // autoComplete는 react-native-web이 DOM autocomplete로 그대로 넘긴다 - 브라우저/비밀번호
  // 관리자가 새 비밀번호 제안과 자동 저장을 제대로 하려면 이 힌트가 있어야 한다.
  const basicsFields = (
    <View style={{ gap: fieldGap }}>
      <AuthField
        size="md"
        required
        label={intro.nameLabel}
        value={displayName}
        onChangeText={setDisplayName}
        autoComplete="name"
        placeholder="이름을 입력해 주세요"
      />
      {/* 이메일 칸 안쪽 "인증하기"를 누르면 바로 아래에 인증번호 칸이 열린다. 인증이 꺼진 서버면 버튼 없이 예전과 같다. */}
      <View style={{ gap: px(20) }}>
        <AuthField
          size="md"
          required
          label={intro.emailLabel}
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoComplete="email"
          placeholder={intro.emailPlaceholder}
          hint={
            verification.enabled && verification.verified
              ? '인증을 마쳤어요. 주소를 고치면 다시 인증해야 해요.'
              : '비밀번호를 잊었을 때 이 주소로 안내 메일을 보내요'
          }
          errorText={emailInvalid ? '이메일 형식을 확인해 주세요.' : undefined}
          trailing={
            verification.enabled ? (
              verification.verified ? (
                <AuthFieldButton label="인증 완료" tone="done" onPress={() => undefined} />
              ) : (
                <AuthFieldButton
                  label={
                    verification.codeSent
                      ? verification.resendIn > 0
                        ? `재전송 ${verification.resendIn}초`
                        : '재전송'
                      : '인증하기'
                  }
                  accessibilityLabel={verification.codeSent ? '인증 코드 다시 받기' : '이메일 인증 코드 받기'}
                  onPress={() => void verification.send()}
                  disabled={!emailCheckable || verification.resendIn > 0}
                  loading={verification.sending}
                />
              )
            ) : undefined
          }
        />
        {verification.enabled && verification.codeSent && !verification.verified ? (
          <AuthField
            size="md"
            required
            label="인증 코드"
            value={verification.code}
            onChangeText={verification.setCode}
            keyboardType="number-pad"
            inputMode="numeric"
            autoComplete="one-time-code"
            placeholder="메일로 받은 6자리 숫자"
            hint="10분 안에 입력해 주세요. 메일이 안 보이면 스팸함도 확인해 주세요."
            onSubmitEditing={() => {
              if (verification.code.length === 6) void verification.confirm();
            }}
            trailing={
              <AuthFieldButton
                label="확인"
                accessibilityLabel="인증 코드 확인"
                onPress={() => void verification.confirm()}
                disabled={verification.code.length !== 6}
                loading={verification.confirming}
              />
            }
          />
        ) : null}
        {verification.error ? <StatusBanner variant="warning" label={verification.error} /> : null}
      </View>
      {role === 'DIRECTOR' ? (
        <AuthField
          size="md"
          label="업무용 전화번호"
          value={workPhone}
          onChangeText={setWorkPhone}
          keyboardType="phone-pad"
          autoComplete="tel"
          placeholder="010-0000-0000"
          hint="업무상 필요한 경우에만 입력해 주세요"
          errorText={workPhoneInvalid ? '전화번호를 확인해 주세요. (예: 02-1234-5678)' : undefined}
        />
      ) : null}
    </View>
  );

  const loginFields = (
    <View style={{ gap: fieldGap }}>
      <AuthField
        size="md"
        required
        label="아이디"
        value={loginId}
        onChangeText={setLoginId}
        autoComplete="username"
        placeholder="로그인에 쓸 아이디"
        hint="로그인할 때 사용해요 (영문·숫자 4~30자)"
      />
      <AuthField
        size="md"
        required
        label="비밀번호"
        value={password}
        onChangeText={setPassword}
        secureTextEntry={!showPassword}
        autoComplete="new-password"
        placeholder="8자 이상 입력해 주세요"
        hint={PASSWORD_RULE_HINT}
        errorText={passwordTooShort ? PASSWORD_TOO_SHORT_MESSAGE : undefined}
      />
      <AuthField
        size="md"
        required
        label="비밀번호 확인"
        value={passwordConfirm}
        onChangeText={setPasswordConfirm}
        secureTextEntry={!showPassword}
        autoComplete="new-password"
        placeholder="비밀번호를 한 번 더 입력해 주세요"
        errorText={passwordMismatch ? '비밀번호가 서로 달라요.' : undefined}
      />
      <AuthCheck checked={showPassword} onChange={setShowPassword} label="비밀번호 보기" boxPx={28.8} labelPx={18} />
    </View>
  );

  // 시안처럼 약관 위에 둔다. 보호자는 반 코드(선택), 선생님은 초대 코드를 다음 단계에서 받는다는 안내.
  const roleExtra =
    role === 'PARENT' && !reportEntry ? (
      <View style={[styles.extraBox, { gap: px(14), paddingHorizontal: px(24), paddingVertical: px(16), borderRadius: px(32) }]}>
        <Pressable
          accessibilityRole="button"
          aria-expanded={hasClass}
          hitSlop={6}
          onPress={() => setHasClass((value) => !value)}
          style={styles.classCodeToggle}
        >
          <Text style={[styles.classCodeToggleText, { fontSize: font(17, 14) }]}>
            {hasClass ? '반 코드 없이 가입할게요' : '+ 선생님께 받은 반 코드가 있어요 (선택)'}
          </Text>
        </Pressable>
        {hasClass ? (
          <AuthField
            size="md"
            required
            label="반 코드"
            value={classCode}
            onChangeText={setClassCode}
            autoCapitalize="characters"
            placeholder="반 코드 6자리"
            hint="가입하고 아이 프로필을 만들면 이 반에 연결할 아이를 고를 수 있어요."
          />
        ) : null}
      </View>
    ) : role === 'TUTOR' ? (
      // 시안 계정만들기05: 보호자 반 코드 줄과 같은 회색 알약 상자에 보라 굵은 글씨, 아이콘 없음.
      <View style={[styles.extraBox, { paddingHorizontal: px(24), paddingVertical: px(16), borderRadius: px(32) }]}>
        <Text style={[styles.tutorNoteText, { fontSize: font(17, 13), lineHeight: font(17, 13) * (26 / 17) }]}>
          기관·담임 초대 코드는 다음 단계에서 입력해요.
        </Text>
      </View>
    ) : role === 'DIRECTOR' ? (
      // 기관 회원가입 3/3 시안(2241:1034): 회색 바탕, 1px 테두리, 반지름 32, 안쪽 24/16, 17 Regular.
      <View style={[styles.infoNote, styles.infoNoteOrg, { gap: px(8), paddingHorizontal: px(24), paddingVertical: px(16), borderRadius: px(32) }]}>
        <Text style={[styles.infoIcon, styles.infoNoteOrgText, { fontSize: font(17, 13), lineHeight: font(26, 20) }]}>ⓘ</Text>
        <Text style={[styles.infoText, styles.infoNoteOrgText, { fontSize: font(17, 13), lineHeight: font(26, 20) }]}>기관 이름과 운영자 확인은 다음 단계에서 입력해요.</Text>
      </View>
    ) : null;

  const consentAndSubmit = (
    <View style={[styles.stepBody, { gap: px(12) }]}>
      {roleExtra}
      <TermsConsentWeb
        value={terms}
        onChange={setTerms}
        role={role}
        recording={asksRecording ? { checked: allowRecording, onChange: setAllowRecording } : undefined}
        onOpenDoc={setOpenDoc}
      />
      {error ? <StatusBanner variant="warning" label={error} /> : null}
      <View style={[styles.stepNav, styles.stepNavBottom, { gap: px(14), paddingTop: px(16) }]}>
        <StepBackButton onPress={() => goStep(formStep - 1)} />
        {agreeAllMode ? (
          <AuthButton
            label={AGREE_ALL_SUBMIT_LABEL}
            arrow
            onPress={() => {
              // 체크 상태도 함께 바꿔 둔다. 가입이 실패해 화면에 남으면 무엇에 동의했는지 그대로 보인다.
              // "전체 동의하기" 줄과 같은 범위다. 화면 녹화 허용을 묻는 가입이면 그것도 켠다.
              const all = agreeAllTerms(role);
              setTerms(all);
              if (asksRecording) setAllowRecording(true);
              void onSubmit({ terms: all, recording: asksRecording });
            }}
            loading={submitting}
            disabled={!formReady}
            labelPx={22}
            heightPx={66}
          />
        ) : (
          <AuthButton label={SUBMIT_LABEL} arrow onPress={() => void onSubmit()} loading={submitting} disabled={!canSubmit} labelPx={22} heightPx={66} />
        )}
      </View>
      {/* 가입 요청은 몇 초 걸린다. 버튼만 돌면 멈춘 줄 안다(QA 12-23). */}
      {submitting ? (
        <Text accessibilityLiveRegion="polite" style={[styles.agreeAllNote, { fontSize: font(15, 12), lineHeight: font(22, 18) }]}>계정을 만들고 있어요. 잠시만 기다려 주세요.</Text>
      ) : null}
      {agreeAllMode ? (
        <Text style={[styles.agreeAllNote, { fontSize: font(15, 12), lineHeight: font(22, 18) }]}>{asksRecording ? AGREE_ALL_SUBMIT_NOTE_WITH_RECORDING : AGREE_ALL_SUBMIT_NOTE}</Text>
      ) : null}
      {/* 소셜 가입은 반 코드를 싣지 못해 아이가 반에 연결되지 않는다 - 그 경로에서는 숨긴다. */}
      {!initialClassCode && (
        <SocialLoginButtons
          role={role}
          onAuthed={(token, user, provider) => {
            // 이미 있는 소셜 계정이면 로그인이지만, 가입 화면에서 누른 것이라 가입 완료로 센다(대부분 새 계정).
            if (provider) trackSignupCompleted(provider, false);
            onAuthed(token, user);
          }}
          consents={termsValid ? toConsentPayload(terms) : undefined}
          disabled={!termsValid}
          disabledHint="약관에 동의하면 소셜 계정으로 가입할 수 있어요."
        />
      )}
    </View>
  );

  const stepBody =
    formStep === lastStep ? (
      consentAndSubmit
    ) : (
      <View style={[styles.stepBody, { gap: px(32) }]}>
        {formStep === 0 ? basicsFields : loginFields}
        <View style={[styles.stepNav, styles.stepNavBottom, { gap: px(14) }]}>
          {formStep > 0 ? <StepBackButton onPress={() => goStep(formStep - 1)} /> : null}
          <AuthButton label="다음" arrow onPress={() => goStep(formStep + 1)} disabled={!stepDone[formStep]} labelPx={22} heightPx={66} />
        </View>
      </View>
    );

  // 시안: 넓은 화면은 소개 글(왼쪽 177.6)과 카드(오른쪽 177.6)를 양 끝에 두고 세로 가운데에 맞춘다.
  // 약관 단계는 항목이 많아 카드를 위아래로 늘린다(위 84 → 44, 높이 912 → 992).
  const termsStep = formStep === lastStep;
  return (
    <AuthPage tone="brand">
      <LegalDocModal kind={openDoc} onClose={() => setOpenDoc(null)} />
      <View
        style={[
          styles.signUp,
          wide
            ? { paddingHorizontal: px(177.6), paddingVertical: px(termsStep ? 44 : 84) }
            : {
                paddingHorizontal: Math.max(16, px(72)),
                paddingTop: Math.max(16, px(72)),
                paddingBottom: Math.max(24, px(84)),
              },
        ]}
      >
        <View style={wide ? [styles.roundBackFloat, { top: Math.max(16, px(72)), left: Math.max(16, px(72)) }] : styles.alignSelfStart}>
          <AuthRoundBack
            onPress={formStep > 0 ? () => goStep(formStep - 1) : onBack}
            label={formStep > 0 ? '이전 단계' : '역할 다시 고르기'}
          />
        </View>
        <View
          style={[
            wide ? styles.signUpRow : styles.signUpColumn,
            wide ? { gap: px(48) } : { gap: 24, marginTop: 20 },
          ]}
        >
          {introBlock}
          <View
            style={[
              styles.formCard,
              wide ? { width: Math.max(560, px(760)) } : styles.formCardNarrow,
              {
                paddingHorizontal: wide ? px(48) : Math.max(20, px(48)),
                paddingVertical: wide ? px(termsStep ? 40 : 48) : Math.max(20, px(48)),
                borderRadius: px(40),
                gap: px(termsStep ? 20 : 28),
              },
              // 넓은 화면은 시안 카드 높이를 잡아 단계마다 카드 크기가 출렁이지 않게 한다.
              wide ? { minHeight: px(termsStep ? 992 : 912) } : null,
            ]}
          >
            {progressHeader}
            <View style={styles.stepBody}>{stepBody}</View>
          </View>
        </View>
      </View>
    </AuthPage>
  );
}

/** 가입 단계의 "이전" 버튼. 보라 버튼 옆에 두는 흰 알약 버튼이다. */
function StepBackButton({ onPress }: { onPress: () => void }) {
  const { px, font } = useAuthScale();
  const height = Math.max(48, px(66));
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="이전"
      onPress={onPress}
      style={({ hovered, pressed }: { hovered?: boolean; pressed: boolean }) => [
        styles.backPill,
        { height, borderRadius: height / 2, paddingHorizontal: Math.max(20, px(28)) },
        (hovered || pressed) && styles.backPillHover,
      ]}
    >
      <Text style={[styles.backPillLabel, { fontSize: font(22, 16) }]}>이전</Text>
    </Pressable>
  );
}

/** QA iframe 로그인 화면에서 이 아이디를 넣으면 비밀번호 없이 그 역할의 공용 테스트 계정으로 들어간다. */
const QA_TEST_LOGIN_IDS: Record<string, 'PARENT' | 'PARENT_PASS' | 'TUTOR' | 'DIRECTOR'> = {
  'qa-test-parent': 'PARENT',
  'qa-test-parent-pass': 'PARENT_PASS',
  'qa-test-tutor': 'TUTOR',
  'qa-test-director': 'DIRECTOR',
};

function SignInStep({
  onExit,
  onAuthed,
  onGoSignUp,
  onGoResetPassword,
}: {
  onExit: () => void;
  onAuthed: OnAuthed;
  onGoSignUp: () => void;
  /** 입력 중이던 아이디를 넘겨 재설정 화면에서 다시 타이핑하지 않게 한다. */
  onGoResetPassword: (loginId: string) => void;
}) {
  const { px, font } = useAuthScale();
  // QA iframe에서는 보호자 테스트 계정 아이디를 채워 둔다. 아이디를 qa-test-tutor, qa-test-director로 바꾸면 그 역할로 들어간다.
  const [qaSandbox] = useState(() => isQaAccountSandbox());
  const [loginId, setLoginId] = useState(qaSandbox ? 'qa-test-parent' : '');
  const [password, setPassword] = useState(qaSandbox ? 'qa-test-account' : '');
  // 끄면 짧은 토큰을 sessionStorage에 둔다 - 탭(네이티브 앱은 앱 프로세스)이 닫히면 로그아웃된다(entities/auth session.ts).
  const [rememberMe, setRememberMe] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const canSubmit = !submitting && Boolean(loginId.trim()) && Boolean(password);

  const onSubmit = useCallback(async () => {
    if (!loginId.trim() || !password) return;
    setError(null);
    setSubmitting(true);
    try {
      const testRole = qaSandbox ? QA_TEST_LOGIN_IDS[loginId.trim()] : undefined;
      const response = testRole
        ? await qaTestLogin<{ token: string; user: UserSummary }>(testRole)
        : await login({ loginId: loginId.trim(), password, rememberMe });
      onAuthed(response.token, response.user);
    } catch (failure) {
      setError(loginErrorMessage(failure));
    } finally {
      setSubmitting(false);
    }
  }, [loginId, password, rememberMe, onAuthed, qaSandbox]);

  return (
    <AuthPage topBar={{ onLogo: onExit }}>
      <View style={[styles.signIn, { paddingTop: px(16), paddingBottom: px(72), maxWidth: Math.max(420, px(672)) + 32 }]}>
        <AuthBackLink label="← 서재로" onPress={onExit} />
        <View
          style={[
            styles.signInCard,
            {
              marginTop: px(20),
              borderRadius: px(40),
              paddingHorizontal: Math.max(20, px(68)),
              paddingVertical: px(68),
              gap: px(28),
            },
          ]}
        >
          <View style={[styles.signInHeader, { gap: px(16) }]}>
            <AuthLogo heightPx={58} />
            <Text accessibilityRole="header" aria-level={1} style={[styles.signInTitle, { fontSize: font(44, 26) }]}>
              로그인
            </Text>
            <Text style={[styles.signInLead, { fontSize: font(22, 15) }]}>가입할 때 만든 아이디와 비밀번호로 들어와요.</Text>
          </View>
          <View style={{ gap: px(24), marginTop: px(36) }}>
            <AuthField
              label="아이디"
              value={loginId}
              onChangeText={setLoginId}
              placeholder="아이디"
              autoComplete="username"
              returnKeyType="next"
            />
            <AuthField
              label="비밀번호"
              value={password}
              onChangeText={setPassword}
              placeholder="비밀번호"
              secureTextEntry
              autoComplete="current-password"
              returnKeyType="go"
              onSubmitEditing={() => { if (canSubmit) void onSubmit(); }}
            />
          </View>
          {/* 시안: 체크·링크가 한 줄, 안내는 그 아래 한 줄(체크 상자 폭만큼 들여 씀). */}
          <View>
            <View style={[styles.signInOptions, { gap: px(12) }]}>
              <View style={styles.signInRemember}>
                <AuthCheck checked={rememberMe} onChange={setRememberMe} label="로그인 유지" dimWhenOff />
              </View>
              <Pressable accessibilityRole="link" hitSlop={8} onPress={() => onGoResetPassword(loginId.trim())} style={styles.forgotLink}>
                <Text style={[styles.forgotText, { fontSize: font(20, 14) }]}>비밀번호를 잊으셨나요?</Text>
              </Pressable>
            </View>
            <Text style={[styles.signInRememberNote, { fontSize: font(17, 13), paddingLeft: Math.max(22, px(28.8)) + px(16) }]}>
              공용 기기에서는 체크를 해제해 주세요.
            </Text>
          </View>
          {/* 필드 errorText가 아니라 배너 - 실패 원인이 비밀번호만은 아니라서. */}
          {error ? <StatusBanner variant="warning" label={error} /> : null}
          <AuthButton full label="로그인" onPress={onSubmit} loading={submitting} disabled={!canSubmit} />
          <SocialLoginButtons onAuthed={onAuthed} rememberMe={rememberMe} />
          <View style={[styles.alignStart, { marginTop: px(28) }]}>
            <AuthInlineLink prefix="아직 계정이 없으신가요?" label="회원가입" onPress={onGoSignUp} />
          </View>
        </View>
      </View>
    </AuthPage>
  );
}

const styles = StyleSheet.create({
  roundBackFloat: { position: 'absolute', top: 0, left: 0, zIndex: 1 },
  roleStep: { width: '100%', alignItems: 'center', ...enterFadeUp },
  roleHeader: { width: '100%', alignItems: 'center' },
  roleTitle: { color: authColors.text, fontWeight: '700', textAlign: 'center' },
  roleLead: { color: authColors.textSecondary, fontWeight: '700', textAlign: 'center' },
  roleRow: { flexDirection: 'row', justifyContent: 'center', alignItems: 'flex-start' },
  roleColumn: { width: '100%', maxWidth: 560 },
  roleCardStack: { width: '100%' },
  roleCard: {
    width: '100%',
    alignItems: 'center',
    backgroundColor: authColors.surface,
    borderWidth: 2,
    borderColor: L.bg.tertiary,
  },
  roleCardActive: { backgroundColor: authColors.brandSoft, borderColor: authColors.borderStrong },
  illustCircle: { alignItems: 'center', justifyContent: 'center' },
  roleCardTitle: { color: authColors.text, fontWeight: '700' },
  roleCardBody: { color: authColors.textSecondary, fontWeight: '700', textAlign: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center' },
  chip: { borderWidth: 1, borderColor: L.bg.tertiary, backgroundColor: L.bg.secondary },
  chipActive: { backgroundColor: authColors.brandPage, borderColor: authColors.brandPage },
  chipText: { color: authColors.textSecondary, fontWeight: '700' },
  // AuthButton(글자 폭)은 alignSelf: 'flex-start'라 alignItems로는 가운데로 안 온다. 가로 줄로 두고 가운데 맞춘다(QA 12-11).
  roleCta: { flexDirection: 'row', justifyContent: 'center' },
  alignSelfStart: { alignSelf: 'flex-start' },
  signUp: { width: '100%', flexGrow: 1, ...enterFadeUp },
  signUpRow: { flexGrow: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  signUpColumn: { width: '100%', maxWidth: 720, alignSelf: 'center' },
  intro: { alignItems: 'flex-start' },
  roleChip: { backgroundColor: authColors.brand },
  roleChipText: { color: authColors.onBrand, fontWeight: '700' },
  introTitle: { color: authColors.text, fontWeight: '700' },
  introLead: { color: authColors.textSecondary },
  stepRow: { flexDirection: 'row', alignItems: 'center' },
  stepDot: { alignItems: 'center', justifyContent: 'center', backgroundColor: L.bg.secondary },
  stepDotOn: { backgroundColor: authColors.brand },
  stepNumber: { color: authColors.textMuted, fontWeight: '700' },
  stepNumberOn: { color: authColors.onBrand },
  stepLabel: { color: authColors.textMuted },
  stepLabelOn: { color: authColors.text, fontWeight: '700' },
  formCard: { backgroundColor: authColors.surface, borderWidth: 2, borderColor: authColors.borderStrong },
  formCardNarrow: { width: '100%' },
  progressBar: { flexDirection: 'row' },
  progressSeg: { flex: 1, backgroundColor: authColors.border },
  progressSegOn: { backgroundColor: authColors.brand },
  progressCount: { color: authColors.link, fontWeight: '700' },
  progressTitle: { color: authColors.text, fontWeight: '800' },
  stepBody: { flexGrow: 1 },
  stepNavBottom: { marginTop: 'auto' },
  stepNav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', flexWrap: 'wrap' },
  backPill: { alignItems: 'center', justifyContent: 'center', backgroundColor: authColors.surface, borderWidth: 1.2, borderColor: authColors.border },
  backPillHover: { backgroundColor: authColors.brandSoft },
  backPillLabel: { color: authColors.textSecondary, fontWeight: '700' },
  classCodeToggle: { alignSelf: 'flex-start', minHeight: 32, justifyContent: 'center' },
  classCodeToggleText: { color: authColors.link, fontWeight: '700' },
  infoNote: { flexDirection: 'row', alignItems: 'flex-start', backgroundColor: authColors.brandSoft },
  infoIcon: { color: authColors.link, fontWeight: '700' },
  infoText: { flex: 1, color: authColors.textSecondary },
  infoNoteOrg: { backgroundColor: webColors.neutral50, borderWidth: 1, borderColor: webColors.neutral200 },
  infoNoteOrgText: { color: webColors.neutral700, fontWeight: '400' },
  extraBox: { backgroundColor: L.bg.secondary, borderWidth: 1.2, borderColor: L.bg.tertiary },
  tutorNoteText: { color: L.text.interactive.selected, fontWeight: '700' },
  agreeAllNote: { color: webColors.neutral700, fontWeight: '400', textAlign: 'right' },
  alignStart: { alignItems: 'flex-start' },
  signIn: { width: '100%', alignSelf: 'center', paddingHorizontal: 16, ...enterFadeUp },
  signInCard: { borderWidth: 2, borderColor: authColors.border, backgroundColor: authColors.surface },
  signInHeader: { alignItems: 'center' },
  signInTitle: { color: authColors.text, fontWeight: '700' },
  signInLead: { color: authColors.textSecondary, textAlign: 'center' },
  signInOptions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' },
  signInRememberNote: { color: authColors.textMuted },
  signInRemember: { flexShrink: 1, minWidth: 0 },
  forgotLink: { minHeight: 44, justifyContent: 'center' },
  forgotText: { color: authColors.link, fontWeight: '700' },
});
