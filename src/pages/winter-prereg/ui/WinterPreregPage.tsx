import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { ActivityIndicator, Image, Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useLocation, useNavigate } from 'react-router-dom';

import { AppNavShell, StatusBanner, WebTopBar, webColors as C } from '@/shared/ui';
import { messageForError } from '@/shared/api';
import { dashboardNavItems, homePathFor, useAuth } from '@/entities/auth';
import {
  rememberWinterEntry,
  trackWinterPreregSubmitted,
  trackWinterPreregView,
  winterPreregEntryBody,
} from '@/entities/analytics';
import {
  cancelMyWinterPrereg,
  fallbackWinterPreregStatus,
  fetchMyWinterPrereg,
  fetchWinterPreregStatus,
  selectWinterPreregView,
  submitGuestWinterPrereg,
  submitWinterPrereg,
  updateMyWinterPreregMail,
  winterLoginPath,
  winterPreregPhase,
  winterSignupPath,
  type WinterPreregApplication,
  type WinterPreregProduct,
  type WinterPreregStatus,
  type WinterPreregSubmitInput,
} from '@/entities/winter-prereg';
import { normalizeEmail, useEmailVerification } from '@/features/onboarding';

import { AdventureChip, WinterButton, WinterCheck, WinterField, WinterInfoRow, WinterStatusChip, winterText as T } from './winter-kit';

/**
 * 겨울방학 그림책 모험대 1기 사전신청(/winter). 12/28 00:00 KST부터 1/3까지 받는다.
 *
 * - 위에는 프로그램 요약과 가격, 아래는 상태별 화면이다. 상태는 서버 시각(GET /v1/winter-prereg/status)으로 정한다.
 * - 오픈 전에는 신청 버튼을 그리지 않는다. 마감 뒤에는 1월 4일 구매 안내만 둔다.
 * - 회원은 /me로 이미 신청했는지 먼저 보고, 했으면 폼 없이 신청 내역을 보여 준다.
 * - 보호자가 아닌 회원(선생님·원장 등)은 신청할 수 없다. 서버가 403 FORBIDDEN으로 막으니 /me도 부르지 않고 안내만 보인다.
 * - 비회원은 이메일 인증 코드(purpose winter-prereg)를 받아 확인한 토큰으로 신청한다.
 * - 들어온 경로(from, utm)는 winter-entry.ts로 읽어 통계 이벤트와 신청 본문에 같이 싣는다.
 */
export function WinterPreregPage() {
  const navigate = useNavigate();
  const { search, pathname } = useLocation();
  const { state, logout } = useAuth();
  const token = state.status === 'authenticated' ? state.token : null;
  const parent = state.status === 'authenticated' && state.user.role === 'PARENT';
  // /me는 보호자만 부른다. 다른 역할은 서버가 늘 applied=false를 돌려준다.
  const meToken = parent ? token : null;
  // 신청 중 403을 받으면(역할 정보가 낡았을 때) 그 자리에서 안내 화면으로 바꾼다.
  const [forbidden, setForbidden] = useState(false);

  const [status, setStatus] = useState<WinterPreregStatus | null>(null);
  const [me, setMe] = useState<{ applied: boolean; application: WinterPreregApplication | null } | null>(null);
  // 방금 신청한 결과. 있으면 완료 화면을 보인다(비회원은 /me가 없어 이것만 쓴다).
  const [done, setDone] = useState<{ application: WinterPreregApplication; created: boolean; guest: boolean } | null>(null);

  // 화면을 열 때 한 번. 앱 안에서 배너를 눌러 들어오면 app-entry가 다시 돌지 않으니 여기서도 경로를 적어 둔다.
  const tracked = useRef(false);
  useEffect(() => {
    if (tracked.current) return;
    tracked.current = true;
    rememberWinterEntry(window.location.href);
    trackWinterPreregView('detail');
  }, []);

  const loadStatus = useCallback(() => {
    fetchWinterPreregStatus()
      .then(setStatus)
      // 상태를 못 읽으면 12/28 00:00 KST 기준으로 그린다. 신청은 서버가 다시 확인한다.
      .catch(() => setStatus(fallbackWinterPreregStatus()));
  }, []);
  useEffect(loadStatus, [loadStatus]);

  useEffect(() => {
    if (!meToken) return undefined;
    let alive = true;
    fetchMyWinterPrereg(meToken)
      .then((result) => alive && setMe({ applied: Boolean(result.applied && result.application), application: result.application }))
      // 못 읽으면 폼을 보인다. 이미 신청했다면 서버가 created=false로 기존 신청을 돌려준다.
      .catch(() => alive && setMe({ applied: false, application: null }));
    return () => {
      alive = false;
    };
  }, [meToken]);

  const phase = status ? winterPreregPhase(status) : null;
  const view = selectWinterPreregView({
    auth: state.status,
    phase,
    applied: meToken ? (me ? me.applied : null) : false,
    guestVerificationAvailable: status?.guestVerificationAvailable ?? false,
    parent: parent && !forbidden,
  });

  const onSubmitted = (application: WinterPreregApplication, created: boolean, guest: boolean) => {
    if (created) void trackWinterPreregSubmitted();
    setDone({ application, created, guest });
    if (!guest) setMe({ applied: true, application });
  };

  // 완료 화면에서 안내 메일 수신을 바꾸면 화면에 든 신청도 같이 바꾼다.
  const onMailChanged = (next: WinterPreregApplication) => {
    setDone((current) => (current ? { ...current, application: next } : current));
    setMe({ applied: true, application: next });
  };

  const onCancelled = () => {
    setDone(null);
    setMe({ applied: false, application: null });
  };

  const homePath = state.status === 'authenticated' ? homePathFor(state.user) : '/';
  const goHome = () => navigate(homePath);
  const goBack = () => {
    // 배너에서 들어왔으면 그 자리로, 주소로 바로 열었으면 홈으로 간다.
    if (typeof window !== 'undefined' && window.history.length > 1) navigate(-1);
    else goHome();
  };
  const goLogin = () => navigate(winterLoginPath(search));
  const goSignup = () => navigate(winterSignupPath(search));

  const application = done?.application ?? (view === 'applied' ? me?.application ?? null : null);

  let card: ReactNode;
  if (application) {
    card = (
      <DoneCard
        application={application}
        created={done ? done.created : false}
        guest={done ? done.guest : false}
        token={token}
        onHome={goHome}
        onCancelled={onCancelled}
        onMailChanged={onMailChanged}
        onSignup={goSignup}
      />
    );
  } else if (view === 'loading') {
    card = (
      <View style={styles.loading}>
        <ActivityIndicator color={C.purple500} />
      </View>
    );
  } else if (view === 'before') {
    card = <NoticeCard title="12월 28일부터 신청할 수 있어요" body="12월 28일 0시에 이 화면에서 결제 없이 사전 신청을 받아요." />;
  } else if (view === 'closed') {
    card = <NoticeCard title="사전 신청이 마감됐어요" body="그림책 모험대 1기는 1월 4일부터 구매할 수 있어요." />;
  } else if (view === 'not-parent' && state.status === 'authenticated') {
    card = (
      <NoticeCard
        title="보호자 계정에서만 신청할 수 있어요"
        body="그림책 모험대는 보호자가 신청해요. 로그아웃하면 보호자 계정으로 로그인하거나 이메일 인증으로 신청할 수 있어요."
      >
        <WinterButton full label="로그아웃하고 신청하기" onPress={() => { setForbidden(false); logout(); }} />
        <WinterButton full variant="secondary" label="내 홈으로" onPress={goHome} />
      </NoticeCard>
    );
  } else if (view === 'member-form' && state.status === 'authenticated') {
    card = (
      <MemberForm
        email={state.user.email ?? state.user.loginId}
        token={state.token}
        onSubmitted={(next, created) => onSubmitted(next, created, false)}
        onClosed={loadStatus}
        onForbidden={() => setForbidden(true)}
      />
    );
  } else if (view === 'guest-login-only') {
    card = (
      <NoticeCard title="회원가입 또는 로그인 후 신청해 주세요" body="로그인하면 이 화면으로 돌아와 바로 신청할 수 있어요.">
        <WinterButton full label="로그인" onPress={goLogin} />
        <WinterButton full variant="secondary" label="회원가입" onPress={goSignup} />
      </NoticeCard>
    );
  } else {
    card = (
      <GuestForm
        onLogin={goLogin}
        onSubmitted={(next, created) => onSubmitted(next, created, true)}
        onClosed={loadStatus}
      />
    );
  }

  const content = <PageBody intro={application ? 'done' : 'apply'} onBack={application ? undefined : goBack} card={card} />;

  // 로그인했으면 보호자 홈과 같은 상단 바(PRE-01·03의 "상단 바 · 보호자 로그인"), 비회원은 로고만 있는 COM/Top Bar(PRE-02).
  if (state.status === 'authenticated') {
    return (
      <AppNavShell tone="warm" items={dashboardNavItems(state.user, navigate, pathname)}>
        {content}
      </AppNavShell>
    );
  }
  return (
    <View style={styles.page}>
      <WebTopBar onLogo={() => navigate('/')} />
      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
        {content}
      </ScrollView>
    </View>
  );
}

/** 프로그램 소개와 신청 카드를 나란히 두는 폭. 520 + 24 + 카드 최소 560 + 좌우 여백. */
const TWO_COLUMN_MIN = 1180;

/** 본문(1232 폭). 위에 "돌아가기", 아래 왼쪽 하늘색 소개 · 오른쪽 신청 카드. 좁으면 위아래로 쌓는다. */
function PageBody({ intro, onBack, card }: { intro: 'apply' | 'done'; onBack?: () => void; card: ReactNode }) {
  const { width } = useWindowDimensions();
  const twoColumn = width >= TWO_COLUMN_MIN;
  const phone = width < 720;
  return (
    <View style={[styles.body, phone && styles.bodyPhone]}>
      {onBack ? (
        <Pressable accessibilityRole="link" onPress={onBack} hitSlop={8} style={({ pressed }) => [styles.back, pressed && styles.pressed]}>
          <Image source={{ uri: '/winter/icon-arrow-left.svg' }} style={styles.backIcon} accessibilityElementsHidden importantForAccessibility="no" />
          <Text style={[T.bodyBold, styles.brand]}>돌아가기</Text>
        </Pressable>
      ) : null}
      <View style={[styles.columns, twoColumn && styles.columnsWide]}>
        <ProgramIntro kind={intro} wide={twoColumn} phone={phone} />
        <View style={[styles.card, twoColumn && styles.cardWide, phone && styles.cardPhone]}>{card}</View>
      </View>
    </View>
  );
}

const INTRO = {
  apply: { title: ['방학 내내', '“오늘은 또 뭐 해 주지?”'], body: ['매주 새 그림책 한 편을 읽고, 주인공과 이야기하고,', '아이만의 작품을 만들어요.'] },
  done: { title: ['1월 4일에', '다시 만나요!'], body: ['그때 구매를 결정하면 돼요.', '자동으로 결제되지 않아요.'] },
} as const;

/** 프로그램 소개(하늘색 카드). 이름표, 큰 제목, 설명, 기울인 그림책 사진. 폰에서는 사진을 줄인다. */
function ProgramIntro({ kind, wide, phone }: { kind: 'apply' | 'done'; wide: boolean; phone: boolean }) {
  const copy = INTRO[kind];
  return (
    <View style={[styles.intro, wide && styles.introWide, phone && styles.introPhone]}>
      <AdventureChip />
      <Text style={[T.h1, styles.ink, phone && styles.introTitlePhone]} accessibilityRole="header" aria-level={1}>
        {copy.title.join('\n')}
      </Text>
      <Text style={[phone ? T.small : T.body, styles.body700]}>{phone ? copy.body.join(' ') : copy.body.join('\n')}</Text>
      <View style={[styles.photoBox, phone && styles.photoBoxPhone]}>
        <View style={[styles.photo, phone && styles.photoPhone]}>
          <Image
            source={{ uri: '/guardian/winter-adventure.webp' }}
            resizeMode="cover"
            style={[styles.photoImage, phone && styles.photoImagePhone]}
            accessibilityLabel="눈 덮인 산에서 그림책을 들고 뛰는 큐돌이"
          />
          <View style={[styles.tape, phone && styles.tapePhone]} />
        </View>
      </View>
    </View>
  );
}

/** 신청 카드 제목 묶음. */
function CardTitle({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <View style={styles.cardTitle}>
      <Text style={[T.h2, styles.ink]} accessibilityRole="header" aria-level={2}>{title}</Text>
      <Text style={[T.body, styles.body700]}>{subtitle}</Text>
    </View>
  );
}

/** 오픈 전·마감·역할 안내처럼 폼 대신 보이는 카드. */
function NoticeCard({ title, body, children }: { title: string; body: string; children?: ReactNode }) {
  return (
    <>
      <CardTitle title={title} subtitle={body} />
      {children ? <View style={styles.noticeButtons}>{children}</View> : null}
    </>
  );
}

/** 이 이용권 하나만 판다(디지털, 실물책 없음). 시안 PRE-01·PAY-01 가격. */
const REGULAR_PRICE = '19,900원';
const PREREG_PRICE = '16,900원';
const TICKET_KIND = '디지털 이용권 · 실물책 미포함';
/** 이용권이 하나라 희망 상품을 묻지 않고 기본형으로 남긴다. */
const PRODUCT: WinterPreregProduct = 'BASIC';

/** 필수 개인정보 동의와 선택 구매 안내 메일. "보기"를 누르면 수집 항목을 펼친다. */
function Consents({
  privacy,
  onPrivacy,
  mail,
  onMail,
}: {
  privacy: boolean;
  onPrivacy: (next: boolean) => void;
  mail: boolean;
  onMail: (next: boolean) => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <WinterCheck
        checked={privacy}
        onChange={onPrivacy}
        badge={{ text: '[필수]', tone: 'required' }}
        label="사전 신청을 위한 개인정보 수집·이용 동의"
        trailing={
          <Pressable accessibilityRole="button" aria-expanded={open} accessibilityLabel="개인정보 수집·이용 내용 보기" onPress={() => setOpen((value) => !value)} hitSlop={8}>
            <Text style={[T.smallBold, styles.muted]}>{open ? '접기' : '보기'}</Text>
          </Pressable>
        }
      />
      {open ? (
        <View style={styles.detailBox}>
          <Text style={[T.small, styles.label]}>수집 항목: 이메일</Text>
          <Text style={[T.small, styles.label]}>목적: 사전 신청 접수와 할인 적용</Text>
          <Text style={[T.small, styles.label]}>보유 기간: 1기 판매가 끝나면 파기해요</Text>
          <Text style={[T.small, styles.label]}>동의하지 않으면 사전 신청을 할 수 없어요.</Text>
        </View>
      ) : null}
      <WinterCheck
        checked={mail}
        onChange={onMail}
        badge={{ text: '[선택]', tone: 'optional' }}
        label="1월 4일에 할인 구매 안내 메일 받기"
      />
    </>
  );
}

/** PRE-01 · 로그인한 보호자. 가입한 이메일로 신청한다. */
function MemberForm({
  email,
  token,
  onSubmitted,
  onClosed,
  onForbidden,
}: {
  email: string;
  token: string;
  onSubmitted: (application: WinterPreregApplication, created: boolean) => void;
  onClosed: () => void;
  /** 서버가 보호자 계정이 아니라고 막았을 때(403 FORBIDDEN). */
  onForbidden: () => void;
}) {
  const [privacy, setPrivacy] = useState(false);
  const [mail, setMail] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    setError(null);
    setSubmitting(true);
    try {
      const result = await submitWinterPrereg(token, submitBody(PRODUCT, mail));
      onSubmitted(result.application, result.created);
    } catch (failure) {
      if (codeOf(failure) === 'FORBIDDEN' || statusOf(failure) === 403) {
        onForbidden();
        return;
      }
      if (codeOf(failure) === 'WINTER_PREREG_CLOSED') onClosed();
      setError(messageForError(failure, '신청을 저장하지 못했어요. 잠시 후 다시 시도해 주세요.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <CardTitle title="결제 없이 할인을 신청해요" subtitle="가입한 이메일로 신청할게요." />
      <WinterField label="보호자 이메일" value={email} readOnly trailing={<WinterStatusChip label="인증된 계정" />} />
      <View style={styles.rows12}>
        <WinterInfoRow label="일반 구매가" value={REGULAR_PRICE} />
        <WinterInfoRow label="사전 신청자 구매가" value={PREREG_PRICE} tone="brand" />
        <WinterInfoRow label="이용권 구성" value={TICKET_KIND} />
      </View>
      <Consents privacy={privacy} onPrivacy={setPrivacy} mail={mail} onMail={setMail} />
      {error ? <StatusBanner variant="warning" label={error} /> : null}
      <WinterButton full label="사전 신청 완료하기" onPress={() => void submit()} disabled={!privacy} loading={submitting} />
    </>
  );
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ALREADY_REGISTERED = '이미 가입된 이메일이에요. 로그인하고 신청해 주세요.';

/** PRE-02 · 비회원 이메일 인증. 인증번호를 받아 확인한 토큰으로 신청한다. */
function GuestForm({
  onLogin,
  onSubmitted,
  onClosed,
}: {
  onLogin: () => void;
  onSubmitted: (application: WinterPreregApplication, created: boolean) => void;
  onClosed: () => void;
}) {
  const [email, setEmail] = useState('');
  const verification = useEmailVerification(email, { purpose: 'winter-prereg', enabled: true });
  const [privacy, setPrivacy] = useState(false);
  const [mail, setMail] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<{ message: string; login: boolean } | null>(null);

  const emailValid = EMAIL_PATTERN.test(email.trim());
  const verifyAlreadyRegistered = verification.errorCode === 'EMAIL_ALREADY_REGISTERED';

  const submit = async () => {
    if (!verification.token) return;
    setError(null);
    setSubmitting(true);
    try {
      const result = await submitGuestWinterPrereg({ ...submitBody(PRODUCT, mail), email: normalizeEmail(email), verificationToken: verification.token });
      onSubmitted(result.application, result.created);
    } catch (failure) {
      const code = codeOf(failure);
      if (code === 'EMAIL_ALREADY_REGISTERED') {
        setError({ message: ALREADY_REGISTERED, login: true });
      } else if (code === 'EMAIL_VERIFICATION_EXPIRED' || code === 'EMAIL_VERIFICATION_REQUIRED') {
        verification.invalidate('인증 시간이 지났어요. 인증번호를 다시 받아 주세요.');
      } else {
        if (code === 'WINTER_PREREG_CLOSED') onClosed();
        setError({ message: messageForError(failure, '신청을 저장하지 못했어요. 잠시 후 다시 시도해 주세요.'), login: false });
      }
    } finally {
      setSubmitting(false);
    }
  };

  const confirmCode = () => {
    if (verification.code.length === 6) void verification.confirm();
  };

  return (
    <>
      <CardTitle title="결제 없이 할인을 신청해요" subtitle="1월 4일에 구매할 때 사용할 이메일을 인증해 주세요." />
      <WinterField
        label="보호자 이메일"
        value={email}
        onChangeText={setEmail}
        keyboardType="email-address"
        autoComplete="email"
        placeholder="parent@example.com"
        readOnly={verification.verified}
        errorText={email.trim() && !emailValid ? '이메일 형식을 확인해 주세요.' : undefined}
        trailing={
          verification.verified ? (
            <WinterStatusChip label="인증 완료" />
          ) : (
            <WinterButton
              variant="secondary"
              label={verification.codeSent ? (verification.resendIn > 0 ? `재전송 ${verification.resendIn}초` : '다시 받기') : '인증번호 받기'}
              accessibilityLabel={verification.codeSent ? '인증번호 다시 받기' : '이메일 인증번호 받기'}
              onPress={() => void verification.send()}
              disabled={!emailValid || verification.resendIn > 0}
              loading={verification.sending}
            />
          )
        }
      />
      {verification.verified ? null : (
        <WinterField
          label="인증번호"
          value={verification.code}
          onChangeText={verification.setCode}
          keyboardType="number-pad"
          inputMode="numeric"
          autoComplete="one-time-code"
          placeholder="6자리 숫자"
          maxLength={6}
          readOnly={!verification.codeSent}
          hint={verification.codeSent ? '10분 안에 입력해 주세요. 메일이 안 보이면 스팸함도 확인해 주세요.' : undefined}
          onSubmitEditing={confirmCode}
          trailing={
            <WinterButton
              variant="secondary"
              label="확인"
              accessibilityLabel="인증번호 확인"
              onPress={confirmCode}
              disabled={!verification.codeSent || verification.code.length !== 6}
              loading={verification.confirming}
            />
          }
        />
      )}
      {verifyAlreadyRegistered ? (
        <ErrorWithLogin message={ALREADY_REGISTERED} onLogin={onLogin} />
      ) : verification.error ? (
        <StatusBanner variant="warning" label={verification.error} />
      ) : null}
      <WinterInfoRow label="이용권 구성" value={TICKET_KIND} />
      <Consents privacy={privacy} onPrivacy={setPrivacy} mail={mail} onMail={setMail} />
      {error ? error.login ? <ErrorWithLogin message={error.message} onLogin={onLogin} /> : <StatusBanner variant="warning" label={error.message} /> : null}
      <WinterButton full label="사전 신청 완료하기" onPress={() => void submit()} disabled={!privacy || !verification.token} loading={submitting} />
      <Pressable accessibilityRole="link" onPress={onLogin} hitSlop={6} style={styles.loginLink}>
        <Text style={[T.smallBold, styles.label]}>이미 회원이면 로그인하고 신청하기</Text>
      </Pressable>
    </>
  );
}

function ErrorWithLogin({ message, onLogin }: { message: string; onLogin: () => void }) {
  return (
    <View style={styles.errorBox} accessibilityLiveRegion="polite">
      <Text style={[T.small, styles.errorText]}>{message}</Text>
      <Pressable accessibilityRole="link" onPress={onLogin} hitSlop={6}>
        <Text style={[T.smallBold, styles.brand]}>로그인하러 가기 →</Text>
      </Pressable>
    </View>
  );
}

/** PRE-03 · 사전 신청 완료이자 신청 내역. 회원은 아래 "사전 신청 취소"를 누르면 그 자리에서 한 번 더 묻는다. */
function DoneCard({
  application,
  created,
  guest,
  token,
  onHome,
  onCancelled,
  onMailChanged,
  onSignup,
}: {
  application: WinterPreregApplication;
  created: boolean;
  guest: boolean;
  token: string | null;
  onHome: () => void;
  onCancelled: () => void;
  onMailChanged: (application: WinterPreregApplication) => void;
  onSignup: () => void;
}) {
  const [confirming, setConfirming] = useState(false);
  const [mailOpen, setMailOpen] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const cancel = async () => {
    if (!token) return;
    setError(null);
    setCancelling(true);
    try {
      await cancelMyWinterPrereg(token);
      onCancelled();
    } catch (failure) {
      setError(messageForError(failure, '신청을 취소하지 못했어요. 잠시 후 다시 시도해 주세요.'));
      setCancelling(false);
    }
  };

  return (
    <>
      <View style={styles.doneHead}>
        <WinterStatusChip label="신청 완료" />
        <Text style={[T.h2, styles.ink]} accessibilityRole="header" aria-level={2}>사전 신청을 마쳤어요!</Text>
        <Text style={[T.body, styles.body700]}>
          {guest
            ? '1월 4일부터 신청한 이메일로 로그인하거나 가입하면 할인가로 구매할 수 있어요.'
            : '1월 4일부터 신청한 이메일로 로그인하면 할인가로 구매할 수 있어요.'}
        </Text>
        {!created ? <Text style={[T.small, styles.label]}>이미 신청하신 내역이에요.</Text> : null}
      </View>
      <View style={styles.divider} />
      <WinterInfoRow label="신청 이메일" value={application.email} />
      <WinterInfoRow label="구매 안내 메일" value={application.purchaseMailOptIn ? '1월 4일에 받아요' : '받지 않아요'} />
      <WinterInfoRow label="사전 신청자 구매가" value={PREREG_PRICE} />
      <WinterInfoRow label="이용권 구성" value={TICKET_KIND} />
      <WinterInfoRow label="오늘 결제한 금액" value="0원" tone="brand" strong />
      <WinterButton full label="홈으로 가기" onPress={onHome} />
      {guest ? (
        <View style={styles.otherActions}>
          <WinterButton variant="text" label="회원가입하고 기록 남기기" onPress={onSignup} />
        </View>
      ) : null}
      {!guest && token ? (
        confirming ? (
          <View style={styles.cancelBox}>
            <Text style={[T.small, styles.ink, styles.center]}>사전 신청을 취소할까요? 취소하면 사전 신청 할인도 받을 수 없어요.</Text>
            <View style={styles.cancelButtons}>
              <WinterButton variant="secondary" label="신청 취소하기" onPress={() => void cancel()} loading={cancelling} />
              <WinterButton variant="secondary" label="그대로 두기" onPress={() => setConfirming(false)} disabled={cancelling} />
            </View>
            {error ? <StatusBanner variant="warning" label={error} /> : null}
          </View>
        ) : mailOpen ? (
          <MailSetting
            token={token}
            optIn={application.purchaseMailOptIn}
            onChanged={(next) => {
              onMailChanged(next);
              setMailOpen(false);
            }}
            onClose={() => setMailOpen(false)}
          />
        ) : (
          <View style={styles.otherActions}>
            <WinterButton variant="text" label="안내 메일 설정 바꾸기" onPress={() => setMailOpen(true)} />
            <WinterButton variant="text" label="사전 신청 취소" onPress={() => setConfirming(true)} />
          </View>
        )
      ) : null}
    </>
  );
}

/** 회원·비회원 신청 본문 공통. 경로 칸은 winter-entry.ts가 정한 값을 계약 이름(entryFrom, utmSource)으로 싣는다. */
function submitBody(product: WinterPreregProduct | null, mail: boolean): WinterPreregSubmitInput {
  const entry = winterPreregEntryBody();
  return { product, privacyAgreed: true, purchaseMailOptIn: mail, entryFrom: entry.entryFrom, utmSource: entry.utmSource };
}

function codeOf(failure: unknown): string | undefined {
  const code = (failure as { code?: unknown } | null)?.code;
  return typeof code === 'string' ? code : undefined;
}

function statusOf(failure: unknown): number | undefined {
  const status = (failure as { status?: unknown } | null)?.status;
  return typeof status === 'number' ? status : undefined;
}

/**
 * 1월 4일 할인 구매 안내 메일 수신 바꾸기(PATCH /v1/winter-prereg/me). 회원만 쓴다.
 * 메일을 끊어도 할인 자격은 그대로라는 걸 같이 알려 준다. 입금 안내 같은 주문 메일은 이 설정과 상관없이 간다.
 */
function MailSetting({
  token,
  optIn,
  onChanged,
  onClose,
}: {
  token: string;
  optIn: boolean;
  onChanged: (application: WinterPreregApplication) => void;
  onClose: () => void;
}) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async () => {
    setError(null);
    setSaving(true);
    try {
      const result = await updateMyWinterPreregMail(token, !optIn);
      if (result.application) onChanged(result.application);
      else onClose();
    } catch (failure) {
      setError(messageForError(failure, '메일 설정을 바꾸지 못했어요. 잠시 후 다시 시도해 주세요.'));
      setSaving(false);
    }
  };

  return (
    <View style={styles.cancelBox}>
      <Text style={[T.smallBold, styles.ink, styles.center]}>
        {optIn ? '지금은 1월 4일에 할인 구매 안내 메일을 받아요.' : '지금은 할인 구매 안내 메일을 받지 않아요.'}
      </Text>
      <Text style={[T.small, styles.label, styles.center]}>메일을 받지 않아도 사전 신청 할인은 그대로예요.</Text>
      <View style={styles.cancelButtons}>
        <WinterButton variant="secondary" label={optIn ? '메일 받지 않기' : '메일 받기'} onPress={() => void save()} loading={saving} />
        <WinterButton variant="secondary" label="그대로 두기" onPress={onClose} disabled={saving} />
      </View>
      {error ? <StatusBanner variant="warning" label={error} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, minHeight: '100%', backgroundColor: C.white },
  scroll: { flex: 1 },
  scrollContent: { flexGrow: 1 },
  ink: { color: C.neutral900 },
  body700: { color: C.neutral700 },
  label: { color: C.neutral600 },
  muted: { color: C.neutral500 },
  brand: { color: C.purple600 },
  center: { textAlign: 'center' },
  pressed: { opacity: 0.8 },
  // 시안 본문 - 1232 폭, 위아래 40, 돌아가기와 내용 사이 32.
  body: { width: '100%', maxWidth: 1232 + 48, alignSelf: 'center', paddingHorizontal: 24, paddingVertical: 40, gap: 32 },
  bodyPhone: { paddingHorizontal: 16, paddingVertical: 24, gap: 20 },
  back: { flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'flex-start', paddingBottom: 24 },
  backIcon: { width: 22, height: 22 },
  columns: { gap: 24 },
  columnsWide: { flexDirection: 'row', alignItems: 'stretch' },
  // 프로그램 소개 - 하늘색 100, 반지름 32, 안쪽 40/44, 사이 24.
  intro: { gap: 24, paddingHorizontal: 40, paddingVertical: 44, borderRadius: 32, backgroundColor: C.skyblue100, overflow: 'hidden' },
  introWide: { width: 520 },
  introPhone: { paddingHorizontal: 24, paddingVertical: 28, gap: 16, borderRadius: 24 },
  introTitlePhone: { fontSize: 30, lineHeight: 40 },
  // 그림책 사진 - 흰 테두리 13.7, 반지름 19.6, 4도 기울임, 위에 노란 테이프 -3도.
  photoBox: { width: 430, maxWidth: '100%', height: 313, alignItems: 'center', justifyContent: 'center', alignSelf: 'center' },
  photoBoxPhone: { height: 210 },
  photo: {
    padding: 13.7,
    borderRadius: 19.6,
    backgroundColor: C.white,
    transform: [{ rotate: '4deg' }],
    ...webOnly({ filter: 'drop-shadow(0px 11.7px 13.7px rgba(48, 33, 105, 0.18))' }),
  },
  photoPhone: { padding: 9 },
  photoImage: { width: 363, height: 235, borderRadius: 19.6 },
  photoImagePhone: { width: 240, height: 155, borderRadius: 14 },
  tape: { position: 'absolute', top: -16, left: 128, width: 194, height: 31, backgroundColor: C.yellow300, transform: [{ rotate: '-3deg' }] },
  tapePhone: { top: -11, left: 84, width: 128, height: 21 },
  // 신청 카드 - 흰 바탕, Neutral 300 테두리 1, 반지름 32, 안쪽 40/36, 사이 20.
  card: { gap: 20, paddingHorizontal: 40, paddingVertical: 36, borderRadius: 32, borderWidth: 1, borderColor: C.neutral300, backgroundColor: C.white },
  cardWide: { flex: 1, minWidth: 0 },
  cardPhone: { paddingHorizontal: 20, paddingVertical: 24, borderRadius: 24 },
  cardTitle: { gap: 8 },
  rows12: { gap: 12 },
  loading: { paddingVertical: 48, alignItems: 'center' },
  noticeButtons: { gap: 12, marginTop: 8 },
  detailBox: { marginLeft: 50, padding: 14, gap: 4, borderRadius: 16, backgroundColor: C.neutral50 },
  errorBox: { gap: 6, padding: 14, borderRadius: 16, backgroundColor: C.pink50 },
  errorText: { color: C.error },
  loginLink: { alignSelf: 'center' },
  doneHead: { gap: 12 },
  divider: { height: 1, backgroundColor: C.neutral200 },
  otherActions: { flexDirection: 'row', justifyContent: 'center', gap: 8, flexWrap: 'wrap', marginTop: -4 },
  cancelBox: { gap: 12, padding: 16, borderRadius: 20, backgroundColor: C.neutral50 },
  cancelButtons: { flexDirection: 'row', gap: 12, justifyContent: 'center', flexWrap: 'wrap' },
});

function webOnly<T extends object>(style: T): object {
  return Platform.OS === 'web' ? style : {};
}
