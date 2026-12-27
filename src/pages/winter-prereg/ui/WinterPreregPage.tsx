import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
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

import { WINTER_PRICES, WINTER_PRICE_ANCHOR, WinterDetail } from './WinterDetail';
import { WinterButton, WinterCheck, WinterChip, WinterField, WinterFieldButton, WinterLink, WinterToggle, tx } from './winter-kit';

/**
 * 겨울방학 그림책 모험대 1기 사전신청(/winter). 12/28 00:00 KST부터 1/3까지 받는다.
 *
 * - 처음에는 프로그램 상세(Figma B / 01·02·03)를 보인다. 신청 버튼을 누르면 같은 주소에서 신청 단계(04)로 바꾼다.
 * - 신청 단계 안에서 상태별 화면을 고른다. 상태는 서버 시각(GET /v1/winter-prereg/status)으로 정한다.
 *   오픈 전, 마감, 보호자 아님, 비회원 인증 불가는 폼 대신 안내 카드를 그린다.
 * - 회원은 /me로 이미 신청했는지 먼저 보고, 했으면 신청 단계에서 완료 화면(05)을 바로 보인다.
 * - 보호자가 아닌 회원(선생님·원장 등)은 신청할 수 없다. 서버가 403 FORBIDDEN으로 막으니 /me도 부르지 않는다.
 * - 비회원은 이메일 인증 코드(purpose winter-prereg)를 받아 확인한 토큰으로 신청한다.
 * - 들어온 경로(from, utm)는 winter-entry.ts로 읽어 통계 이벤트와 신청 본문에 같이 싣는다.
 */
export function WinterPreregPage() {
  const navigate = useNavigate();
  const { search, pathname } = useLocation();
  const { state, logout } = useAuth();
  const { width } = useWindowDimensions();
  const phone = width < 720;
  const token = state.status === 'authenticated' ? state.token : null;
  const parent = state.status === 'authenticated' && state.user.role === 'PARENT';
  // /me는 보호자만 부른다. 다른 역할은 서버가 늘 applied=false를 돌려준다.
  const meToken = parent ? token : null;
  // 신청 중 403을 받으면(역할 정보가 낡았을 때) 그 자리에서 안내 화면으로 바꾼다.
  const [forbidden, setForbidden] = useState(false);
  const [step, setStep] = useState<'detail' | 'apply'>('detail');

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

  // 단계가 바뀌면 맨 위에서 시작한다. 회원 화면은 문서가, 비회원 화면은 ScrollView가 스크롤하니 둘 다 맞춘다.
  // 처음 그릴 때는 건너뛴다. 개발 모드 StrictMode가 효과를 두 번 돌려도 같은 단계면 움직이지 않게 이전 값과 비교한다.
  const shownStep = useRef(step);
  useEffect(() => {
    if (shownStep.current === step) return;
    shownStep.current = step;
    scrollToId(TOP_ANCHOR, 'auto');
  }, [step]);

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
    scrollToId(TOP_ANCHOR, 'auto');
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
  // 피그마 02 돌아가기는 들어온 곳(홈 배너 또는 완독 리포트)으로 간다. 주소로 바로 열었으면 홈으로 간다.
  const fromReport = new URLSearchParams(search).get('from') === 'report';
  const goBack = () => {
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
        onProgram={() => setStep('detail')}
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
    card = <NoticeCard title="12월 28일부터 신청할 수 있어요" body="12월 28일 0시에 이 화면에서 결제 없이 사전신청을 받아요." />;
  } else if (view === 'closed') {
    card = <NoticeCard title="사전신청이 마감됐어요" body="그림책 모험대 1기는 1월 4일부터 구매할 수 있어요." />;
  } else if (view === 'not-parent' && state.status === 'authenticated') {
    card = (
      <NoticeCard
        title="보호자 계정에서만 신청할 수 있어요"
        body="그림책 모험대는 보호자가 신청해요. 로그아웃하면 보호자 계정으로 로그인하거나 이메일 인증으로 신청할 수 있어요."
      >
        <WinterButton label="로그아웃하고 신청하기" height={54} text={tx(17, 26, '700')} onPress={() => { setForbidden(false); logout(); }} />
        <WinterButton label="내 홈으로" variant="outline" height={54} text={tx(17, 26, '700')} onPress={goHome} />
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
        <WinterButton label="로그인" height={54} text={tx(17, 26, '700')} onPress={goLogin} />
        <WinterButton label="회원가입" variant="outline" height={54} text={tx(17, 26, '700')} onPress={goSignup} />
      </NoticeCard>
    );
  } else {
    card = <GuestForm onSubmitted={(next, created) => onSubmitted(next, created, true)} onClosed={loadStatus} />;
  }

  const member = state.status === 'authenticated';
  const content =
    step === 'detail' ? (
      <View nativeID={TOP_ANCHOR}>
        {member ? (
          <View style={[styles.backRow, phone && styles.backRowPhone]}>
            <WinterLink label={fromReport ? '←   리포트로 돌아가기' : '←   홈으로 돌아가기'} onPress={goBack} text={phone ? tx(15, 23, '700') : tx(20, 30, '700')} />
          </View>
        ) : null}
        <WinterDetail
          phone={phone}
          applied={Boolean(application)}
          onBenefits={() => scrollToId(WINTER_PRICE_ANCHOR, 'smooth')}
          onApply={() => setStep('apply')}
          onTrial={() => navigate('/demo')}
        />
      </View>
    ) : (
      <View nativeID={TOP_ANCHOR} style={[styles.apply, phone && styles.applyPhone]}>
        <WinterLink label="←   프로그램 다시 보기" onPress={() => setStep('detail')} text={tx(15, 23, '700')} />
        {card}
      </View>
    );

  // 로그인했으면 보호자 홈과 같은 상단 바(02), 비회원은 로고와 프로그램 이름만 있는 상단 바(01·03).
  if (member) {
    return (
      <AppNavShell tone="warm" items={dashboardNavItems(state.user, navigate, pathname)}>
        {content}
      </AppNavShell>
    );
  }
  return (
    <View style={styles.page}>
      <WebTopBar onLogo={() => navigate('/')} trailingLabel="겨울방학 그림책 모험대" />
      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
        {content}
      </ScrollView>
    </View>
  );
}

const TOP_ANCHOR = 'winter-top';

/**
 * 웹에서 nativeID(=DOM id) 자리로 스크롤한다. 비회원 화면은 ScrollView 칸이, 회원 화면은 문서가 스크롤한다.
 * 회원 화면 문서 스크롤은 위에 붙은 상단 바(AppNavShell)에 가리지 않게 그 높이만큼 덜 내린다.
 * TOP_ANCHOR는 스크롤 칸을 맨 위(0)로 돌린다.
 */
function scrollToId(id: string, behavior: 'auto' | 'smooth') {
  if (typeof document === 'undefined') return;
  const el = document.getElementById(id);
  if (!el) return;
  let box: HTMLElement | null = el.parentElement;
  while (box && box !== document.body) {
    const overflow = getComputedStyle(box).overflowY;
    if ((overflow === 'auto' || overflow === 'scroll') && box.scrollHeight > box.clientHeight) break;
    box = box.parentElement;
  }
  const inBox = box && box !== document.body;
  const offset = inBox ? 0 : STICKY_HEADER_GAP;
  const boxTop = inBox ? box!.getBoundingClientRect().top : 0;
  const current = inBox ? box!.scrollTop : window.scrollY;
  const top = id === TOP_ANCHOR ? 0 : Math.max(0, current + el.getBoundingClientRect().top - boxTop - offset);
  if (inBox) box!.scrollTo({ top, behavior });
  else window.scrollTo({ top, behavior });
}

/** 회원 상단 바 높이(84)에 여백을 조금 더한 값. */
const STICKY_HEADER_GAP = 96;

/** 신청 카드(04·05). 흰 바탕, Neutral 200 테두리, 반지름 22. */
function Card({ children }: { children: ReactNode }) {
  return <View style={styles.card}>{children}</View>;
}

function CardTitle({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <View>
      <Text style={[tx(22, 33, '900'), styles.ink]} accessibilityRole="header" aria-level={1}>{title}</Text>
      <Text style={[tx(14, 21, '400'), styles.body700]}>{subtitle}</Text>
    </View>
  );
}

/** 오픈 전·마감·역할 안내처럼 폼 대신 보이는 카드. */
function NoticeCard({ title, body, children }: { title: string; body: string; children?: ReactNode }) {
  return (
    <Card>
      <CardTitle title={title} subtitle={body} />
      {children ? <View style={styles.gap10}>{children}</View> : null}
    </Card>
  );
}

const PRODUCTS: { value: Exclude<WinterPreregProduct, 'UNDECIDED'>; label: string }[] = [
  { value: 'BASIC', label: WINTER_PRICES.BASIC.name },
  { value: 'PREMIUM', label: WINTER_PRICES.PREMIUM.name },
];

/** 04 신청 영역의 상품·동의·금액 안내. 회원과 비회원이 같이 쓴다. "보기"를 누르면 06 개인정보 안내로 바꾼다. */
function useApplyChoices() {
  const [product, setProduct] = useState<Exclude<WinterPreregProduct, 'UNDECIDED'> | null>(null);
  const [privacy, setPrivacy] = useState(false);
  const [mail, setMail] = useState(false);
  const [sheet, setSheet] = useState(false);
  return { product, setProduct, privacy, setPrivacy, mail, setMail, sheet, setSheet };
}

type ApplyChoices = ReturnType<typeof useApplyChoices>;

function ApplyChoices({ choices }: { choices: ApplyChoices }) {
  return (
    <>
      <View style={styles.gap10}>
        <Text style={[tx(15, 23, '700'), styles.ink]}>
          관심 있는 상품  <Text style={[tx(15, 23, '500'), styles.muted]}>(선택)</Text>
        </Text>
        <WinterToggle label="관심 있는 상품" options={PRODUCTS} value={choices.product} onChange={choices.setProduct} />
      </View>
      <View style={styles.gap9}>
        <WinterCheck
          checked={choices.privacy}
          onChange={choices.setPrivacy}
          label="[필수] 개인정보 수집·이용 동의"
          trailing={<WinterLink label="보기" onPress={() => choices.setSheet(true)} text={tx(14, 21, '500')} />}
        />
        <WinterCheck checked={choices.mail} onChange={choices.setMail} label="[선택] 1월 4일에 할인가와 구매 링크를 이메일로 한 번 받기 (광고)" />
        <Text style={[tx(13, 20, '500'), styles.muted, styles.hintIndent]}>구매 안내를 받지 않아도 할인은 그대로예요.</Text>
      </View>
      <View style={styles.infoBox}>
        <Text style={[tx(15, 23, '700'), styles.sky700]}>오늘 결제할 금액  0원</Text>
        <Text style={[tx(13, 20, '500'), styles.body700]}>
          {`1월 4일부터 이 이메일로 구매할 수 있어요.\n기본형 ${WINTER_PRICES.BASIC.prereg}  ·  프리미엄 ${WINTER_PRICES.PREMIUM.prereg}`}
        </Text>
      </View>
    </>
  );
}

/**
 * 04 신청 영역. 06 개인정보 안내를 여는 동안 폼은 숨겨 두기만 해서 입력한 이메일과 체크가 남는다.
 */
function ApplyFrame({ choices, children }: { choices: ApplyChoices; children: ReactNode }) {
  return (
    <>
      {choices.sheet ? <ConsentSheet onClose={() => choices.setSheet(false)} /> : null}
      <View style={choices.sheet ? styles.hidden : null}>
        <Card>{children}</Card>
      </View>
    </>
  );
}

/** 06 개인정보 수집·이용 안내. "확인했어요"를 누르면 신청 폼으로 돌아간다. */
function ConsentSheet({ onClose }: { onClose: () => void }) {
  const blocks = [
    { head: '수집 목적', body: '이메일 인증, 신청 확인, 중복 방지, 구매 시 할인 적용 및 내역 관리' },
    { head: '수집 항목', body: '보호자 이메일과 신청·인증 이력' },
    { head: '보유 및 이용 기간', body: '그림책 모험대 1기 판매가 끝나면 파기해요.' },
    { head: '동의를 거부할 권리', body: '동의를 거부할 수 있어요. 이 경우 이메일을 확인할 수 없어 사전신청이 어려워요.' },
  ];
  return (
    <View style={styles.sheet}>
      <Text style={[tx(21, 32, '700'), styles.ink]} accessibilityRole="header" aria-level={1}>사전신청 개인정보 수집·이용</Text>
      {blocks.map((block) => (
        <View key={block.head} style={styles.gap4}>
          <Text style={[tx(16, 24, '700'), styles.brand]}>{block.head}</Text>
          <Text style={[tx(15, 23, '500'), styles.body700]}>{block.body}</Text>
        </View>
      ))}
      <WinterButton label="확인했어요" height={52} text={tx(17, 26, '700')} onPress={onClose} />
    </View>
  );
}

/** 로그인한 보호자. 가입한 이메일로 신청하니 인증 없이 "인증 완료"로 보인다. */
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
  const choices = useApplyChoices();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    setError(null);
    setSubmitting(true);
    try {
      const result = await submitWinterPrereg(token, submitBody(choices.product, choices.mail));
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
    <ApplyFrame choices={choices}>
      <CardTitle title="결제 없이 할인을 신청해요" subtitle="로그인한 계정의 이메일로 신청해요." />
      <WinterField label="보호자 이메일" value={email} readOnly trailing={<WinterChip size="xs" label="인증 완료" />} />
      <ApplyChoices choices={choices} />
      {error ? <StatusBanner variant="warning" label={error} /> : null}
      <SubmitButton onPress={() => void submit()} disabled={!choices.privacy} loading={submitting} />
    </ApplyFrame>
  );
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** 비회원 이메일 인증. 인증번호를 받아 확인한 토큰으로 신청한다. 가입한 이메일도 받는다(BE #384). */
function GuestForm({
  onSubmitted,
  onClosed,
}: {
  onSubmitted: (application: WinterPreregApplication, created: boolean) => void;
  onClosed: () => void;
}) {
  const [email, setEmail] = useState('');
  const verification = useEmailVerification(email, { purpose: 'winter-prereg', enabled: true });
  const choices = useApplyChoices();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const emailValid = EMAIL_PATTERN.test(email.trim());

  const submit = async () => {
    if (!verification.token) return;
    setError(null);
    setSubmitting(true);
    try {
      const result = await submitGuestWinterPrereg({
        ...submitBody(choices.product, choices.mail),
        email: normalizeEmail(email),
        verificationToken: verification.token,
      });
      onSubmitted(result.application, result.created);
    } catch (failure) {
      const code = codeOf(failure);
      if (code === 'EMAIL_VERIFICATION_EXPIRED' || code === 'EMAIL_VERIFICATION_REQUIRED') {
        verification.invalidate('인증 시간이 지났어요. 인증번호를 다시 받아 주세요.');
      } else {
        if (code === 'WINTER_PREREG_CLOSED') onClosed();
        setError(messageForError(failure, '신청을 저장하지 못했어요. 잠시 후 다시 시도해 주세요.'));
      }
    } finally {
      setSubmitting(false);
    }
  };

  const confirmCode = () => {
    if (verification.code.length === 6) void verification.confirm();
  };

  return (
    <ApplyFrame choices={choices}>
      <CardTitle
        title="결제 없이 할인을 신청해요"
        subtitle={verification.verified ? '이메일 인증을 마쳤어요.' : '1월 4일에 구매할 때 쓸 이메일을 인증해 주세요.'}
      />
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
            <WinterChip size="xs" label="인증 완료" />
          ) : (
            <WinterFieldButton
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
            <WinterFieldButton
              label="확인"
              accessibilityLabel="인증번호 확인"
              onPress={confirmCode}
              disabled={!verification.codeSent || verification.code.length !== 6}
              loading={verification.confirming}
            />
          }
        />
      )}
      {verification.error ? <StatusBanner variant="warning" label={verification.error} /> : null}
      <ApplyChoices choices={choices} />
      {error ? <StatusBanner variant="warning" label={error} /> : null}
      <SubmitButton onPress={() => void submit()} disabled={!choices.privacy || !verification.token} loading={submitting} />
    </ApplyFrame>
  );
}

function SubmitButton({ onPress, disabled, loading }: { onPress: () => void; disabled: boolean; loading: boolean }) {
  return <WinterButton label="사전신청 완료하기" height={54} text={tx(17, 26, '700')} onPress={onPress} disabled={disabled} loading={loading} />;
}

/** 이름-값 한 줄(05 신청 내역). */
function Row({ label, value, brand = false }: { label: string; value: string; brand?: boolean }) {
  return (
    <View style={styles.row}>
      <Text style={[tx(13, 20, '500'), styles.body700, styles.rowLabel]}>{label}</Text>
      <Text style={[tx(14, 21, '700'), brand ? styles.brand : styles.ink, styles.rowValue]}>{value}</Text>
    </View>
  );
}

/** 05 사전신청 완료이자 신청 내역. 회원은 안내 메일 설정과 취소를 그 자리에서 펼친다. */
function DoneCard({
  application,
  created,
  guest,
  token,
  onProgram,
  onCancelled,
  onMailChanged,
  onSignup,
}: {
  application: WinterPreregApplication;
  created: boolean;
  guest: boolean;
  token: string | null;
  onProgram: () => void;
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
    <Card>
      <View style={styles.gap8}>
        <WinterChip label="접수 완료" />
        <View>
          <Text style={[tx(21, 32, '900'), styles.ink]} accessibilityRole="header" aria-level={1}>그림책 모험대 사전신청 완료!</Text>
          <Text style={[tx(14, 21, '400'), styles.body700]}>1월 4일부터 신청한 이메일로 로그인하거나 가입하면 할인가로 구매할 수 있어요.</Text>
          {!created ? <Text style={[tx(13, 20, '500'), styles.muted]}>이미 신청하신 내역이에요.</Text> : null}
        </View>
      </View>
      <View style={styles.rows}>
        <Row label="신청 이메일" value={application.email} />
        <Row label="오늘 결제한 금액" value="0원" brand />
        <Row label="구매 시작일" value="1월 4일" />
        <Row label="구매 안내 메일" value={application.purchaseMailOptIn ? '받음' : '받지 않음'} />
        <Row label={WINTER_PRICES.BASIC.name} value={WINTER_PRICES.BASIC.prereg} brand />
        <Row label={WINTER_PRICES.PREMIUM.name} value={WINTER_PRICES.PREMIUM.prereg} brand />
      </View>
      <View style={styles.infoBox}>
        <Text style={[tx(15, 23, '700'), styles.sky700]}>접수 확인 메일을 보냈어요.</Text>
        <Text style={[tx(13, 20, '500'), styles.body700]}>구매 안내 메일을 받지 않아도 할인은 유지돼요.</Text>
      </View>
      <WinterButton label="프로그램 다시 보기" height={54} text={tx(17, 26, '700')} onPress={onProgram} />
      {guest || !token ? (
        <View style={styles.doneLinks}>
          <WinterLink label="회원가입하고 기록 남기기" onPress={onSignup} text={tx(14, 21, '700')} />
        </View>
      ) : confirming ? (
        <View style={styles.subBox}>
          <Text style={[tx(14, 21, '700'), styles.ink, styles.center]}>사전신청을 취소할까요?</Text>
          <Text style={[tx(13, 20, '500'), styles.muted, styles.center]}>취소하면 사전신청 할인도 받을 수 없어요.</Text>
          <View style={styles.subButtons}>
            <WinterButton label="신청 취소하기" variant="outline" height={44} width={150} text={tx(14, 21, '700')} onPress={() => void cancel()} loading={cancelling} />
            <WinterButton label="그대로 두기" variant="outline" height={44} width={150} text={tx(14, 21, '700')} onPress={() => setConfirming(false)} disabled={cancelling} />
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
        <View style={styles.doneLinks}>
          <WinterLink label="안내 메일 설정" onPress={() => setMailOpen(true)} text={tx(14, 21, '700')} />
          <WinterLink label="사전신청 취소" tone="muted" onPress={() => setConfirming(true)} text={tx(14, 21, '500')} />
        </View>
      )}
    </Card>
  );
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
    <View style={styles.subBox}>
      <Text style={[tx(14, 21, '700'), styles.ink, styles.center]}>
        {optIn ? '지금은 1월 4일에 구매 안내 메일을 받아요.' : '지금은 구매 안내 메일을 받지 않아요.'}
      </Text>
      <Text style={[tx(13, 20, '500'), styles.muted, styles.center]}>메일을 받지 않아도 사전신청 할인은 그대로예요.</Text>
      <View style={styles.subButtons}>
        <WinterButton label={optIn ? '메일 받지 않기' : '메일 받기'} variant="outline" height={44} width={150} text={tx(14, 21, '700')} onPress={() => void save()} loading={saving} />
        <WinterButton label="그대로 두기" variant="outline" height={44} width={150} text={tx(14, 21, '700')} onPress={onClose} disabled={saving} />
      </View>
      {error ? <StatusBanner variant="warning" label={error} /> : null}
    </View>
  );
}

/** 회원·비회원 신청 본문 공통. 상품을 고르지 않으면 UNDECIDED. 경로 칸은 winter-entry.ts가 정한 값을 싣는다. */
function submitBody(product: WinterPreregProduct | null, mail: boolean): WinterPreregSubmitInput {
  const entry = winterPreregEntryBody();
  return { product: product ?? 'UNDECIDED', privacyAgreed: true, purchaseMailOptIn: mail, entryFrom: entry.entryFrom, utmSource: entry.utmSource };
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
  page: { flex: 1, minHeight: '100%', backgroundColor: C.white },
  scroll: { flex: 1 },
  scrollContent: { flexGrow: 1 },
  ink: { color: C.neutral900 },
  body700: { color: C.neutral700 },
  muted: { color: C.neutral600 },
  brand: { color: C.purple600 },
  sky700: { color: C.skyblue700 },
  center: { textAlign: 'center' },
  hidden: { display: 'none' },
  gap4: { gap: 4 },
  gap8: { gap: 8 },
  gap9: { gap: 9 },
  gap10: { gap: 10 },
  // 02 돌아가기 줄. 본문과 같은 1232 폭에 맞춘다.
  backRow: { width: '100%', maxWidth: 1232 + 48, alignSelf: 'center', paddingHorizontal: 24, paddingTop: 32, marginBottom: -10 },
  backRowPhone: { paddingHorizontal: 20, paddingTop: 16, marginBottom: 6 },
  // 04·05 신청 영역 - 폰 폭(350) 카드를 화면 가운데에 둔다.
  apply: { width: '100%', maxWidth: 560 + 48, alignSelf: 'center', paddingHorizontal: 24, paddingVertical: 40, gap: 16 },
  applyPhone: { paddingHorizontal: 20, paddingVertical: 16 },
  card: { gap: 16, paddingHorizontal: 17, paddingVertical: 22, borderRadius: 22, borderWidth: 1, borderColor: C.neutral200, backgroundColor: C.white },
  loading: { paddingVertical: 48, alignItems: 'center' },
  hintIndent: { paddingLeft: 32 },
  infoBox: { gap: 6, paddingHorizontal: 13, paddingVertical: 14, borderRadius: 15, backgroundColor: C.skyblue50 },
  sheet: { gap: 17, paddingHorizontal: 22, paddingVertical: 26, borderRadius: 20, borderWidth: 1, borderColor: C.neutral200, backgroundColor: C.white },
  rows: { gap: 12, paddingHorizontal: 12, paddingVertical: 16, borderRadius: 16, backgroundColor: C.neutral50 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  rowLabel: { flexShrink: 0 },
  rowValue: { flexShrink: 1, textAlign: 'right' },
  doneLinks: { flexDirection: 'row', justifyContent: 'center', gap: 20, flexWrap: 'wrap' },
  subBox: { gap: 8, padding: 14, borderRadius: 16, backgroundColor: C.neutral50 },
  subButtons: { flexDirection: 'row', gap: 8, justifyContent: 'center', flexWrap: 'wrap', marginTop: 4 },
});
