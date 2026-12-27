import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocation, useNavigate } from 'react-router-dom';

import { AuthCheck, AuthField, AuthFieldButton, StatusBanner, WebCard, WebPillButton, WebTopBar, useWebScale, webColors as C } from '@/shared/ui';
import { messageForError } from '@/shared/api';
import { homePathFor, useAuth } from '@/entities/auth';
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
  winterLoginPath,
  winterPreregPhase,
  winterProductLabel,
  winterSignupPath,
  type WinterPreregApplication,
  type WinterPreregProduct,
  type WinterPreregStatus,
  type WinterPreregSubmitInput,
} from '@/entities/winter-prereg';
import { normalizeEmail, useEmailVerification } from '@/features/onboarding';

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
  const { search } = useLocation();
  const { state, logout } = useAuth();
  const { s, text, phone } = useWebScale();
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

  const onCancelled = () => {
    setDone(null);
    setMe({ applied: false, application: null });
  };

  const goLogin = () => navigate(winterLoginPath(search));
  const goSignup = () => navigate(winterSignupPath(search));

  let body: ReactNode;
  if (done) {
    body = <DoneView application={done.application} created={done.created} guest={done.guest} token={token} onCancelled={onCancelled} onSignup={goSignup} />;
  } else if (view === 'applied' && me?.application) {
    body = <DoneView application={me.application} created={false} guest={false} token={token} onCancelled={onCancelled} onSignup={goSignup} />;
  } else if (view === 'loading') {
    body = (
      <View style={styles.loading}>
        <ActivityIndicator color={C.purple500} />
      </View>
    );
  } else if (view === 'before') {
    body = (
      <WebCard style={styles.stateCard}>
        <Text style={[text.h4, styles.center]} accessibilityRole="header" aria-level={2}>12월 28일부터 신청할 수 있어요</Text>
        <Text style={[text.bodyM, styles.muted, styles.center]}>12월 28일 0시에 이 화면에서 결제 없이 사전신청을 받아요.</Text>
      </WebCard>
    );
  } else if (view === 'closed') {
    body = (
      <WebCard style={styles.stateCard}>
        <Text style={[text.h4, styles.center]} accessibilityRole="header" aria-level={2}>사전신청이 마감됐어요</Text>
        <Text style={[text.bodyM, styles.muted, styles.center]}>그림책 모험대 1기는 1월 4일부터 구매할 수 있어요.</Text>
      </WebCard>
    );
  } else if (view === 'not-parent' && state.status === 'authenticated') {
    body = (
      <WebCard style={styles.stateCard}>
        <Text style={[text.h4, styles.center]} accessibilityRole="header" aria-level={2}>보호자 계정에서만 신청할 수 있어요</Text>
        <Text style={[text.bodyM, styles.muted, styles.center]}>
          그림책 모험대는 보호자가 신청해요. 로그아웃하면 보호자 계정으로 로그인하거나 이메일 인증으로 신청할 수 있어요.
        </Text>
        <View style={[styles.buttonRow, phone && styles.buttonColumn]}>
          <WebPillButton label="로그아웃하고 신청하기" onPress={() => { setForbidden(false); logout(); }} />
          <WebPillButton label="내 홈으로" variant="secondary" onPress={() => navigate(homePathFor(state.user))} />
        </View>
      </WebCard>
    );
  } else if (view === 'member-form' && state.status === 'authenticated') {
    body = (
      <MemberForm
        email={state.user.email ?? state.user.loginId}
        token={state.token}
        onSubmitted={(application, created) => onSubmitted(application, created, false)}
        onClosed={loadStatus}
        onForbidden={() => setForbidden(true)}
      />
    );
  } else if (view === 'guest-login-only') {
    body = (
      <WebCard style={styles.stateCard}>
        <Text style={[text.h4, styles.center]} accessibilityRole="header" aria-level={2}>회원가입 또는 로그인 후 신청해 주세요</Text>
        <Text style={[text.bodyM, styles.muted, styles.center]}>로그인하면 이 화면으로 돌아와 바로 신청할 수 있어요.</Text>
        <View style={[styles.buttonRow, phone && styles.buttonColumn]}>
          <WebPillButton label="로그인" onPress={goLogin} />
          <WebPillButton label="회원가입" variant="secondary" onPress={goSignup} />
        </View>
      </WebCard>
    );
  } else {
    body = (
      <GuestForm
        onLogin={goLogin}
        onSubmitted={(application, created) => onSubmitted(application, created, true)}
        onClosed={loadStatus}
      />
    );
  }

  return (
    <View style={styles.page}>
      <WebTopBar onLogo={() => navigate(state.status === 'authenticated' ? homePathFor(state.user) : '/')} />
      <ScrollView style={styles.scroll} contentContainerStyle={[styles.content, { paddingHorizontal: phone ? 16 : 32, paddingVertical: Math.round(56 * s) }]}>
        <View style={[styles.column, { gap: Math.round(32 * s) }]}>
          <ProgramSummary />
          {body}
        </View>
      </ScrollView>
    </View>
  );
}

/** 제목. 폰에서 줄이 바뀌어도 "1기 · 4~9세"는 한 덩어리로 넘어가게 붙는 공백을 쓴다. */
const TITLE = '겨울방학 그림책 모험대 1기 · 4~9세';

/** 맨 위 프로그램 요약. 지금 0원, 사전신청 할인, 1월 4일 구매 결정 세 가지를 한눈에 보이게 한다. */
function ProgramSummary() {
  const { text, phone } = useWebScale();
  return (
    <WebCard style={styles.summary}>
      <View style={styles.summaryHead}>
        <View style={styles.chip}>
          <Text style={[text.bodySBold, styles.chipText]}>12/28 ~ 1/3 사전신청</Text>
        </View>
        <Text style={[text.h4, styles.ink]} accessibilityRole="header" aria-level={1}>{TITLE}</Text>
        <Text style={[text.bodyM, styles.muted]}>그림책 4편 · 4주간 월·수·금 · 주말 보호자 리포트</Text>
      </View>

      <View style={[styles.promises, phone && styles.promisesStacked]}>
        <Promise title="오늘 결제 0원" body="사전신청은 결제 없이 이메일만 남겨요." />
        <Promise title="사전신청 할인" body="기본형 5,000원, 프리미엄 10,000원 할인" />
        <Promise title="1월 4일부터 구매" body="구매는 그날 보고 정하셔도 돼요." />
      </View>

      <View style={styles.prices}>
        <PriceRow name="기본형" regular="24,900원" sale="19,900원" />
        <PriceRow name="프리미엄" note="자녀 1명 PDF · 실물책 1권 포함" regular="59,900원" sale="49,900원" />
      </View>
    </WebCard>
  );
}

function Promise({ title, body }: { title: string; body: string }) {
  const { text } = useWebScale();
  return (
    <View style={styles.promise}>
      <Text style={[text.bodyMBold, styles.brand]}>{title}</Text>
      <Text style={[text.bodyS, styles.muted]}>{body}</Text>
    </View>
  );
}

/** 상품 한 줄. 폰에서는 정가 위, 사전신청가 아래로 쌓아 두 상품 모두 이름 오른쪽에 가격이 붙게 한다. */
function PriceRow({ name, note, regular, sale }: { name: string; note?: string; regular: string; sale: string }) {
  const { text, phone } = useWebScale();
  return (
    <View style={styles.priceRow}>
      <View style={styles.priceName}>
        <Text style={[text.bodyMBold, styles.ink]}>{name}</Text>
        {note ? <Text style={[text.caption, styles.muted]}>{note}</Text> : null}
      </View>
      <View style={[styles.priceValues, phone && styles.priceValuesStacked]}>
        <Text style={[text.bodyS, styles.strike]} accessibilityLabel={`정가 ${regular}`}>{regular}</Text>
        <Text style={[text.bodyMBold, styles.brand]} accessibilityLabel={`사전신청가 ${sale}`}>{`사전신청가 ${sale}`}</Text>
      </View>
    </View>
  );
}

const PRODUCT_OPTIONS: { value: WinterPreregProduct; label: string }[] = [
  { value: 'BASIC', label: '기본형' },
  { value: 'PREMIUM', label: '프리미엄' },
  { value: 'UNDECIDED', label: '아직 고민 중' },
];

/** 희망 상품(선택). 다시 누르면 선택을 푼다. */
function ProductChoice({ value, onChange }: { value: WinterPreregProduct | null; onChange: (next: WinterPreregProduct | null) => void }) {
  const { text } = useWebScale();
  return (
    <View style={styles.fieldBlock}>
      <Text style={[text.bodyMBold, styles.ink]}>희망 상품 <Text style={[text.bodyS, styles.muted]}>(선택)</Text></Text>
      <View style={styles.choiceRow} accessibilityRole="radiogroup" accessibilityLabel="희망 상품">
        {PRODUCT_OPTIONS.map((option) => {
          const selected = value === option.value;
          return (
            <Pressable
              key={option.value}
              accessibilityRole="radio"
              aria-checked={selected}
              onPress={() => onChange(selected ? null : option.value)}
              style={({ pressed }) => [styles.choice, selected && styles.choiceOn, pressed && styles.pressed]}
            >
              <Text style={[text.bodySBold, selected ? styles.brand : styles.muted]}>{option.label}</Text>
            </Pressable>
          );
        })}
      </View>
      <Text style={[text.caption, styles.muted]}>지금 고른 상품은 참고용이에요. 1월 4일에 바꿔 사셔도 돼요.</Text>
    </View>
  );
}

/** 필수 개인정보 동의와 선택 구매 안내 메일. 자세히 보기는 접었다 편다. */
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
  const { text } = useWebScale();
  const [open, setOpen] = useState(false);
  return (
    <View style={styles.fieldBlock}>
      <AuthCheck
        checked={privacy}
        onChange={onPrivacy}
        badge={{ text: '[필수]', tone: 'required' }}
        label="사전신청 접수를 위한 개인정보(이메일) 수집·이용 동의"
        labelPx={19}
      />
      <Pressable accessibilityRole="button" aria-expanded={open} onPress={() => setOpen((value) => !value)} hitSlop={6} style={styles.detailToggle}>
        <Text style={[text.caption, styles.brand]}>{open ? '자세히 접기' : '자세히 보기'}</Text>
      </Pressable>
      {open ? (
        <View style={styles.detailBox}>
          <Text style={[text.caption, styles.muted]}>수집 항목: 이메일, 희망 상품</Text>
          <Text style={[text.caption, styles.muted]}>목적: 사전신청 접수와 할인 적용</Text>
          <Text style={[text.caption, styles.muted]}>보유 기간: 1기 판매가 끝나면 파기해요</Text>
          <Text style={[text.caption, styles.muted]}>동의하지 않으면 사전신청을 할 수 없어요.</Text>
        </View>
      ) : null}
      <AuthCheck
        checked={mail}
        onChange={onMail}
        badge={{ text: '[선택]', tone: 'optional' }}
        label="1월 4일에 할인가와 구매 링크를 이메일로 한 번 받기 (광고성 정보)"
        description="받지 않아도 할인은 그대로예요."
        labelPx={19}
      />
    </View>
  );
}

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
  const { text } = useWebScale();
  const [product, setProduct] = useState<WinterPreregProduct | null>(null);
  const [privacy, setPrivacy] = useState(false);
  const [mail, setMail] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    setError(null);
    setSubmitting(true);
    try {
      const result = await submitWinterPrereg(token, submitBody(product, mail));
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
    <WebCard style={styles.form}>
      <Text style={[text.h4, styles.ink]} accessibilityRole="header" aria-level={2}>결제 없이 사전 신청하기</Text>
      <AuthField size="md" label="신청 이메일" value={email} editable={false} hint="로그인한 계정의 이메일로 신청해요." />
      <ProductChoice value={product} onChange={setProduct} />
      <Consents privacy={privacy} onPrivacy={setPrivacy} mail={mail} onMail={setMail} />
      {error ? <StatusBanner variant="warning" label={error} /> : null}
      <WebPillButton size="lg" label="결제 없이 사전 신청하기" onPress={() => void submit()} disabled={!privacy} loading={submitting} />
    </WebCard>
  );
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ALREADY_REGISTERED = '이미 가입된 이메일이에요. 로그인하고 신청해 주세요.';

function GuestForm({
  onLogin,
  onSubmitted,
  onClosed,
}: {
  onLogin: () => void;
  onSubmitted: (application: WinterPreregApplication, created: boolean) => void;
  onClosed: () => void;
}) {
  const { text } = useWebScale();
  const [email, setEmail] = useState('');
  const verification = useEmailVerification(email, { purpose: 'winter-prereg', enabled: true });
  const [product, setProduct] = useState<WinterPreregProduct | null>(null);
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
      const result = await submitGuestWinterPrereg({ ...submitBody(product, mail), email: normalizeEmail(email), verificationToken: verification.token });
      onSubmitted(result.application, result.created);
    } catch (failure) {
      const code = codeOf(failure);
      if (code === 'EMAIL_ALREADY_REGISTERED') {
        setError({ message: ALREADY_REGISTERED, login: true });
      } else if (code === 'EMAIL_VERIFICATION_EXPIRED' || code === 'EMAIL_VERIFICATION_REQUIRED') {
        verification.invalidate('인증 시간이 지났어요. 인증 코드를 다시 받아 주세요.');
      } else {
        if (code === 'WINTER_PREREG_CLOSED') onClosed();
        setError({ message: messageForError(failure, '신청을 저장하지 못했어요. 잠시 후 다시 시도해 주세요.'), login: false });
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <WebCard style={styles.form}>
      <View style={styles.formHead}>
        <Text style={[text.h4, styles.ink]} accessibilityRole="header" aria-level={2}>결제 없이 사전 신청하기</Text>
        <Pressable accessibilityRole="link" onPress={onLogin} hitSlop={6}>
          <Text style={[text.bodySBold, styles.brand]}>이미 회원이면 로그인 →</Text>
        </Pressable>
      </View>
      <Text style={[text.bodyS, styles.muted]}>회원이 아니어도 이메일 인증만 하면 신청할 수 있어요.</Text>

      <View style={styles.fieldBlock}>
        <AuthField
          size="md"
          required
          label="이메일"
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoComplete="email"
          placeholder="example@email.com"
          editable={!verification.verified}
          hint={verification.verified ? '인증을 마쳤어요.' : '1월 4일에 이 이메일로 로그인하거나 가입하면 할인가로 살 수 있어요.'}
          errorText={email.trim() && !emailValid ? '이메일 형식을 확인해 주세요.' : undefined}
          trailing={
            verification.verified ? (
              <AuthFieldButton label="인증 완료" tone="done" onPress={() => undefined} />
            ) : (
              <AuthFieldButton
                label={verification.codeSent ? (verification.resendIn > 0 ? `재전송 ${verification.resendIn}초` : '재전송') : '인증 코드 받기'}
                accessibilityLabel={verification.codeSent ? '인증 코드 다시 받기' : '이메일 인증 코드 받기'}
                onPress={() => void verification.send()}
                disabled={!emailValid || verification.resendIn > 0}
                loading={verification.sending}
              />
            )
          }
        />
        {verification.codeSent && !verification.verified ? (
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
        {verifyAlreadyRegistered ? (
          <ErrorWithLogin message={ALREADY_REGISTERED} onLogin={onLogin} />
        ) : verification.error ? (
          <StatusBanner variant="warning" label={verification.error} />
        ) : null}
      </View>

      <ProductChoice value={product} onChange={setProduct} />
      <Consents privacy={privacy} onPrivacy={setPrivacy} mail={mail} onMail={setMail} />
      {error ? error.login ? <ErrorWithLogin message={error.message} onLogin={onLogin} /> : <StatusBanner variant="warning" label={error.message} /> : null}
      <WebPillButton
        size="lg"
        label="결제 없이 사전 신청하기"
        onPress={() => void submit()}
        disabled={!privacy || !verification.token}
        loading={submitting}
      />
      {!verification.token ? <Text style={[text.caption, styles.muted, styles.center]}>이메일 인증을 마치면 신청할 수 있어요.</Text> : null}
    </WebCard>
  );
}

function ErrorWithLogin({ message, onLogin }: { message: string; onLogin: () => void }) {
  const { text } = useWebScale();
  return (
    <View style={styles.errorBox} accessibilityLiveRegion="polite">
      <Text style={[text.bodyS, styles.errorText]}>{message}</Text>
      <Pressable accessibilityRole="link" onPress={onLogin} hitSlop={6}>
        <Text style={[text.bodySBold, styles.brand]}>로그인하러 가기 →</Text>
      </Pressable>
    </View>
  );
}

/** 신청 완료이자 신청 내역. 회원은 아래에 작은 "신청 취소"가 있고, 누르면 그 자리에서 한 번 더 묻는다. */
function DoneView({
  application,
  created,
  guest,
  token,
  onCancelled,
  onSignup,
}: {
  application: WinterPreregApplication;
  created: boolean;
  guest: boolean;
  token: string | null;
  onCancelled: () => void;
  onSignup: () => void;
}) {
  const { text, phone } = useWebScale();
  const [confirming, setConfirming] = useState(false);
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
    <WebCard style={styles.form}>
      <View style={styles.doneHead}>
        <Text style={[text.h4, styles.ink, styles.center]} accessibilityRole="header" aria-level={2}>그림책 모험대 사전신청이 완료되었어요!</Text>
        {!created ? <Text style={[text.bodyS, styles.muted, styles.center]}>이미 신청하신 내역이에요.</Text> : null}
        <Text style={[text.bodyM, styles.muted, styles.center]}>
          {guest
            ? '1월 4일부터 신청하신 이메일로 로그인하거나 가입하면 기본형은 19,900원, 프리미엄은 49,900원에 구매할 수 있어요.'
            : '1월 4일부터 이 계정으로 기본형은 19,900원, 프리미엄은 49,900원에 구매할 수 있어요.'}
        </Text>
      </View>
      <View style={styles.table}>
        <TableRow label="신청 이메일" value={application.email} />
        <TableRow label="신청 프로그램" value="겨울방학 그림책 모험대 1기" />
        {application.product ? <TableRow label="희망 상품" value={winterProductLabel(application.product)} /> : null}
        <TableRow label="오늘 결제한 금액" value="0원" />
        <TableRow label="구매 시작일" value="1월 4일" />
        <TableRow label="구매 안내 메일" value={application.purchaseMailOptIn ? '받음' : '받지 않음'} last />
      </View>
      {guest ? (
        <View style={[styles.buttonRow, phone && styles.buttonColumn]}>
          <WebPillButton label="회원가입하고 기록 남기기" onPress={onSignup} />
        </View>
      ) : null}
      {!guest && token ? (
        confirming ? (
          <View style={styles.cancelBox}>
            <Text style={[text.bodyS, styles.ink, styles.center]}>사전신청을 취소할까요? 취소하면 사전신청 할인도 받을 수 없어요.</Text>
            <View style={[styles.buttonRow, phone && styles.buttonColumn]}>
              <WebPillButton label="신청 취소하기" variant="secondary" onPress={() => void cancel()} loading={cancelling} />
              <WebPillButton label="그대로 두기" onPress={() => setConfirming(false)} disabled={cancelling} />
            </View>
            {error ? <StatusBanner variant="warning" label={error} /> : null}
          </View>
        ) : (
          <Pressable accessibilityRole="button" onPress={() => setConfirming(true)} hitSlop={6} style={styles.cancelLink}>
            <Text style={[text.caption, styles.mutedUnderline]}>신청 취소</Text>
          </Pressable>
        )
      ) : null}
    </WebCard>
  );
}

function TableRow({ label, value, last = false }: { label: string; value: string; last?: boolean }) {
  const { text } = useWebScale();
  return (
    <View style={[styles.tableRow, last && styles.tableRowLast]}>
      <Text style={[text.bodyS, styles.muted, styles.tableLabel]}>{label}</Text>
      <Text style={[text.bodySBold, styles.ink, styles.tableValue]}>{value}</Text>
    </View>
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

const styles = StyleSheet.create({
  page: { flex: 1, minHeight: '100%', backgroundColor: C.skyblue50 },
  scroll: { flex: 1 },
  content: { flexGrow: 1, alignItems: 'center' },
  column: { width: '100%', maxWidth: 760 },
  loading: { paddingVertical: 48, alignItems: 'center' },
  center: { textAlign: 'center' },
  ink: { color: C.neutral900 },
  muted: { color: C.neutral600 },
  mutedUnderline: { color: C.neutral500, textDecorationLine: 'underline' },
  brand: { color: C.purple600 },
  strike: { color: C.neutral400, textDecorationLine: 'line-through' },
  pressed: { opacity: 0.8 },
  summary: { gap: 24 },
  summaryHead: { gap: 8, alignItems: 'flex-start' },
  chip: { paddingHorizontal: 16, paddingVertical: 4, borderRadius: 16, backgroundColor: C.skyblue500 },
  chipText: { color: C.white },
  promises: { flexDirection: 'row', gap: 12 },
  promisesStacked: { flexDirection: 'column' },
  promise: { flex: 1, gap: 4, padding: 16, borderRadius: 20, backgroundColor: C.purple50 },
  prices: { gap: 12 },
  priceRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  priceName: { gap: 2, flex: 1, minWidth: 0 },
  priceValues: { flexDirection: 'row', alignItems: 'baseline', gap: 10, flexShrink: 0 },
  priceValuesStacked: { flexDirection: 'column', alignItems: 'flex-end', gap: 0 },
  stateCard: { gap: 12, alignItems: 'center', paddingVertical: 40 },
  form: { gap: 24 },
  formHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' },
  fieldBlock: { gap: 12 },
  choiceRow: { flexDirection: 'row', gap: 10, flexWrap: 'wrap' },
  choice: { paddingHorizontal: 20, paddingVertical: 10, borderRadius: 999, borderWidth: 2, borderColor: C.neutral200, backgroundColor: C.white },
  choiceOn: { borderColor: C.purple500, backgroundColor: C.purple50 },
  detailToggle: { alignSelf: 'flex-start', marginLeft: 44 },
  detailBox: { marginLeft: 44, padding: 14, gap: 4, borderRadius: 16, backgroundColor: C.neutral50 },
  errorBox: { gap: 6, padding: 14, borderRadius: 16, backgroundColor: C.pink50 },
  errorText: { color: C.error },
  buttonRow: { flexDirection: 'row', gap: 12, justifyContent: 'center', flexWrap: 'wrap' },
  buttonColumn: { flexDirection: 'column', alignItems: 'stretch' },
  doneHead: { gap: 10 },
  table: { borderRadius: 20, borderWidth: 2, borderColor: C.neutral200, overflow: 'hidden' },
  tableRow: { flexDirection: 'row', gap: 12, paddingHorizontal: 20, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: C.neutral200 },
  tableRowLast: { borderBottomWidth: 0 },
  tableLabel: { width: 130 },
  tableValue: { flex: 1 },
  cancelBox: { gap: 12, padding: 16, borderRadius: 20, backgroundColor: C.neutral50 },
  cancelLink: { alignSelf: 'center' },
});
