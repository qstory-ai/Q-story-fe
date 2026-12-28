import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { ActivityIndicator, Image, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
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
  winterBackTo,
  winterHistoryPath,
  winterLoginPath,
  winterPreregPhase,
  winterSignupPath,
  type WinterPreregApplication,
  type WinterPreregProduct,
  type WinterPreregStatus,
  type WinterPreregSubmitInput,
} from '@/entities/winter-prereg';
import { winterSaleOpen } from '@/entities/winter-order';
import { normalizeEmail, useEmailVerification } from '@/features/onboarding';

import { WINTER_PRICES, WINTER_PRICE_ANCHOR, WinterDetail } from './WinterDetail';
import { Card, CardButton, CardTitle, InfoBox, NoticeCard, Row, Rows } from './winter-card';
import { WinterOrderArea, useWinterOrder } from './WinterOrderCard';
import { EMPTY_DRAFT, GUEST_DRAFT_KEY, MEMBER_DRAFT_KEY, clearDraft, readDraft, writeDraft, type WinterApplyDraft } from '../model/apply-draft';
import {
  WinterButton,
  WinterCheck,
  WinterChip,
  WinterField,
  WinterFieldButton,
  WinterLink,
  WinterSize,
  WinterToggle,
  tx,
  useWinterSize,
  useWinterText,
} from './winter-kit';

/**
 * 겨울방학 그림책 모험대 1기 사전신청(/winter). 12/28 00:00 KST부터 1/11까지 받는다(1/12 00:00 KST 마감).
 *
 * - 처음에는 프로그램 상세(Figma B)를 보인다. 신청 버튼을 누르면 ?step=apply로 신청 단계(C)로 바꾼다.
 *   단계를 주소에 담아 브라우저 뒤로 가기가 상세로 돌아온다.
 * - ?view=me는 신청 내역(Figma F). 배너가 back=home|report를 붙여 돌아갈 자리를 알려 준다.
 * - 데스크톱 신청 단계는 왼쪽 프로그램 요약(492)과 오른쪽 카드(716) 2단이다(Figma C-02 3208:21955). 좁은 화면은 카드만 보인다.
 * - 신청 단계 안에서 상태별 화면을 고른다. 상태는 서버 시각(GET /v1/winter-prereg/status)으로 정한다.
 *   오픈 전, 마감, 보호자 아님, 비회원 인증 불가는 폼 대신 안내 카드를 그린다.
 * - 회원은 /me로 이미 신청했는지 먼저 보고, 했으면 신청 단계에서 신청 내역을 바로 보인다.
 * - 보호자가 아닌 회원(선생님·원장 등)은 신청할 수 없다. 서버가 403 FORBIDDEN으로 막으니 /me도 부르지 않는다.
 * - 비회원은 이메일 인증 코드(purpose winter-prereg)를 받아 확인한 토큰으로 신청한다.
 * - 들어온 경로(from, utm)는 winter-entry.ts로 읽어 통계 이벤트와 신청 본문에 같이 싣는다.
 */
export function WinterPreregPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { search, pathname } = location;
  const { state, logout } = useAuth();
  const { width } = useWindowDimensions();
  const phone = width < 720;
  // 2단 신청 영역(492 + 24 + 716)이 들어갈 폭부터 데스크톱 크기를 쓴다.
  const wide = width >= 1100;
  const token = state.status === 'authenticated' ? state.token : null;
  const parent = state.status === 'authenticated' && state.user.role === 'PARENT';
  // /me는 보호자만 부른다. 다른 역할은 서버가 늘 applied=false를 돌려준다.
  const meToken = parent ? token : null;
  // 화면에 든 신청 정보가 누구 것인지. 다른 탭에서 로그아웃하거나 다른 계정으로 들어와도 이 화면은 그대로 떠 있으니
  // 신청·완료·취소 값에 주인을 붙여 두고 지금 계정과 같을 때만 쓴다. 비회원은 null이다(주문 훅도 토큰으로 같은 일을 한다).
  const owner = state.status === 'authenticated' ? state.user.id : null;
  // 신청 중 403을 받으면(역할 정보가 낡았을 때) 그 자리에서 안내 화면으로 바꾼다.
  const [forbidden, setForbidden] = useState(false);

  const params = new URLSearchParams(search);
  const historyView = params.get('view') === 'me';
  const backTo = winterBackTo(search);
  const stepParam = params.get('step');
  // buy는 구매 카드다. 사전 신청 완료 화면의 "할인가로 구매하기"가 연다. 그 밖의 신청 단계는 사전 신청 폼이다.
  const buying = !historyView && stepParam === 'buy';
  const step: 'detail' | 'apply' = historyView || stepParam === 'apply' || buying ? 'apply' : 'detail';
  const pushedApply = Boolean((location.state as { winterApply?: boolean } | null)?.winterApply);
  const setStep = (next: 'detail' | 'apply' | 'buy') => {
    const nextParams = new URLSearchParams(search);
    nextParams.delete('view');
    nextParams.delete('back');
    if (next === 'apply' || next === 'buy') {
      nextParams.set('step', next);
      navigate({ pathname, search: `?${nextParams.toString()}` }, { state: { winterApply: true } });
      return;
    }
    nextParams.delete('step');
    // 상세에서 눌러 들어왔으면 뒤로 가기와 같게 한 칸 돌아간다. 주소로 바로 들어왔으면 상세 주소로 바꾼다.
    if (pushedApply) {
      navigate(-1);
      return;
    }
    const qs = nextParams.toString();
    navigate({ pathname, search: qs ? `?${qs}` : '' }, { replace: !historyView });
  };

  const [status, setStatus] = useState<WinterPreregStatus | null>(null);
  const [meState, setMeState] = useState<{ owner: string | null; applied: boolean; application: WinterPreregApplication | null } | null>(null);
  // 방금 신청한 결과. 있으면 완료 화면을 보인다(비회원은 /me가 없어 이것만 쓴다).
  const [doneState, setDoneState] = useState<{ owner: string | null; application: WinterPreregApplication; created: boolean; guest: boolean } | null>(null);
  // 완료 카드에서 연 하위 화면. 메일 설정(22621)과 취소 확인(22513)은 카드 자리를 통째로 바꾼다.
  const [doneMode, setDoneMode] = useState<'view' | 'mail' | 'confirm'>('view');
  // 방금 취소한 신청. 있으면 취소 완료(22567)를 보인다.
  const [cancelledState, setCancelledState] = useState<{ owner: string | null; application: WinterPreregApplication } | null>(null);
  const me = meState && meState.owner === owner ? meState : null;
  const done = doneState && doneState.owner === owner ? doneState : null;
  const cancelled = cancelledState && cancelledState.owner === owner ? cancelledState.application : null;
  const setMe = (next: { applied: boolean; application: WinterPreregApplication | null }) => setMeState({ owner, ...next });
  const setCancelled = (next: WinterPreregApplication | null) => setCancelledState(next ? { owner, application: next } : null);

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
    const forUser = owner;
    fetchMyWinterPrereg(meToken)
      .then(
        (result) =>
          alive && setMeState({ owner: forUser, applied: Boolean(result.applied && result.application), application: result.application }),
      )
      // 못 읽으면 폼을 보인다. 이미 신청했다면 서버가 created=false로 기존 신청을 돌려준다.
      .catch(() => alive && setMeState({ owner: forUser, applied: false, application: null }));
    return () => {
      alive = false;
    };
  }, [meToken, owner]);

  // 단계가 바뀌면 맨 위에서 시작한다. 회원 화면은 문서가, 비회원 화면은 ScrollView가 스크롤하니 둘 다 맞춘다.
  // 처음 그릴 때는 건너뛴다. 개발 모드 StrictMode가 효과를 두 번 돌려도 같은 단계면 움직이지 않게 이전 값과 비교한다.
  const shownStep = useRef(step);
  useEffect(() => {
    if (shownStep.current === step) return;
    shownStep.current = step;
    scrollToId(TOP_ANCHOR, 'auto');
  }, [step]);

  // 12월 28일부터 1월 11일까지 사전 신청과 구매를 같이 받는다(2026-12-28 결정, 피그마 PRE-03 수정본).
  // 신청 단계는 사전 신청 폼이고, 완료 화면의 "할인가로 구매하기"(?step=buy)가 구매 카드를 연다.
  // 주문이 하나라도 있으면 신청 단계에서 바로 주문 카드를 보인다. 신청 내역(?view=me)은 주문이 있어도 신청 내역이다.
  const order = useWinterOrder(meToken);
  const saleOpen = winterSaleOpen(order.quote);
  const hasOrder = Boolean(order.mine?.order);
  const orderMode = buying || (!historyView && hasOrder);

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
    setDoneState({ owner, application, created, guest });
    setDoneMode('view');
    if (!guest) setMe({ applied: true, application });
    scrollToId(TOP_ANCHOR, 'auto');
  };

  // 완료 화면에서 안내 메일 수신을 바꾸면 화면에 든 신청도 같이 바꾼다.
  const onMailChanged = (next: WinterPreregApplication) => {
    setDoneState((current) => (current && current.owner === owner ? { ...current, application: next } : current));
    setMe({ applied: true, application: next });
    setDoneMode('view');
  };

  const application = done?.application ?? (view === 'applied' ? me?.application ?? null : null);

  const onCancelled = () => {
    setCancelled(application);
    setDoneState(null);
    setDoneMode('view');
    setMe({ applied: false, application: null });
    scrollToId(TOP_ANCHOR, 'auto');
  };

  const homePath = state.status === 'authenticated' ? homePathFor(state.user) : '/';
  const goHome = () => navigate(homePath);
  // 피그마 02 돌아가기는 들어온 곳(홈 배너 또는 완독 리포트)으로 간다. 주소로 바로 열었으면 홈으로 간다.
  const fromReport = params.get('from') === 'report';
  const goBack = () => {
    if (typeof window !== 'undefined' && window.history.length > 1) navigate(-1);
    else goHome();
  };
  const goLogin = () => navigate(winterLoginPath(search));
  const goSignup = () => navigate(winterSignupPath(search));
  // 마감 카드의 "구매 조건 확인하기". 상세로 돌아가 가격 자리로 내린다.
  const toPrices = () => {
    setStep('detail');
    setTimeout(() => scrollToId(WINTER_PRICE_ANCHOR, 'smooth'), 150);
  };

  const created = done ? done.created : false;
  const guestDone = done ? done.guest : false;

  let card: ReactNode;
  // 왼쪽 요약 칸. 신청을 마친 화면은 "지금 바로 구매할 수 있어요!"로 바꾼다.
  let panel: 'pitch' | 'again' = 'pitch';
  if (orderMode) {
    card = (
      <WinterOrderArea
        auth={state.status}
        parent={parent && !forbidden}
        token={meToken}
        order={order}
        onLogin={goLogin}
        onSignup={goSignup}
        onLogout={logout}
        onHome={goHome}
        onLibrary={() => navigate('/library')}
        onProgram={() => setStep('detail')}
      />
    );
  } else if (cancelled && !application) {
    card = (
      <CancelledCard
        application={cancelled}
        onApplyAgain={() => setCancelled(null)}
        onProgram={() => {
          setCancelled(null);
          setStep('detail');
        }}
      />
    );
  } else if (application && doneMode === 'confirm' && token) {
    card = <CancelConfirmCard application={application} token={token} onKeep={() => setDoneMode('view')} onCancelled={onCancelled} />;
  } else if (application && doneMode === 'mail' && token) {
    panel = 'again';
    card = <MailCard token={token} optIn={application.purchaseMailOptIn} onChanged={onMailChanged} onClose={() => setDoneMode('view')} />;
  } else if (application) {
    panel = 'again';
    const memberDone = Boolean(token) && !guestDone;
    // 판매 기간이면 완료 화면 첫 버튼은 구매하기다(피그마 PRE-03·03B·04). 비회원은 구매 카드에서 로그인을 안내한다.
    let mainLabel = created ? (memberDone ? '우리 아이 서재로 돌아가기' : '프로그램 다시 보기') : '프로그램으로 돌아가기';
    let onMain = created && memberDone ? () => navigate('/library') : () => setStep('detail');
    if (saleOpen) {
      mainLabel = '할인가로 구매하기';
      onMain = () => setStep('buy');
    }
    card = (
      <DoneCard
        application={application}
        created={created}
        again={Boolean(done) && !created}
        member={memberDone}
        mainLabel={mainLabel}
        onMain={onMain}
        onMail={() => setDoneMode('mail')}
        onCancel={() => setDoneMode('confirm')}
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
    card = (
      <NoticeCard
        chip={{ label: '사전신청 마감', tone: 'purple' }}
        title="사전신청이 끝났어요"
        body="사전신청하셨다면 신청할 때 사용한 이메일로 로그인하거나 가입해 주세요. 할인 적용 여부를 확인할 수 있어요."
      >
        <CardButton label="구매 조건 확인하기" onPress={toPrices} />
      </NoticeCard>
    );
  } else if (view === 'not-parent' && state.status === 'authenticated') {
    card = (
      <NoticeCard
        title="보호자 계정에서만 신청할 수 있어요"
        body="그림책 모험대는 보호자가 신청해요. 로그아웃하면 보호자 계정으로 로그인하거나 이메일 인증으로 신청할 수 있어요."
      >
        <CardButton
          label="로그아웃하고 신청하기"
          onPress={() => {
            setForbidden(false);
            logout();
          }}
        />
        <CardButton label="내 홈으로" variant="outline" onPress={goHome} />
      </NoticeCard>
    );
  } else if (view === 'member-form' && state.status === 'authenticated') {
    card = (
      <MemberForm
        email={state.user.email ?? state.user.loginId}
        token={state.token}
        onSubmitted={(next, isNew) => onSubmitted(next, isNew, false)}
        onClosed={loadStatus}
        onForbidden={() => setForbidden(true)}
      />
    );
  } else if (view === 'guest-login-only') {
    card = (
      <NoticeCard title="회원가입 또는 로그인 후 신청해 주세요" body="로그인하면 이 화면으로 돌아와 바로 신청할 수 있어요.">
        <CardButton label="로그인" onPress={goLogin} />
        <CardButton label="회원가입" variant="outline" onPress={goSignup} />
      </NoticeCard>
    );
  } else {
    card = <GuestForm phone={phone} onSubmitted={(next, isNew) => onSubmitted(next, isNew, true)} onClosed={loadStatus} />;
  }

  // 신청 단계 돌아가기. 배너에서 연 신청 내역은 배너가 있던 곳으로, 방금 신청한 회원은 홈으로 간다.
  let back: { label: string; onPress: () => void };
  if (historyView && backTo === 'report') back = { label: '←   리포트로 돌아가기', onPress: goBack };
  else if (historyView && backTo === 'home') back = { label: '←   홈으로 돌아가기', onPress: goHome };
  else if (orderMode) back = { label: '←   프로그램 다시 보기', onPress: () => setStep('detail') };
  else if (application && created && token && !guestDone) back = { label: '←   홈으로 돌아가기', onPress: goHome };
  else if (application && !created) back = { label: '←   프로그램으로 돌아가기', onPress: () => setStep('detail') };
  else back = { label: '←   프로그램 다시 보기', onPress: () => setStep('detail') };

  const member = state.status === 'authenticated';
  const content =
    step === 'detail' ? (
      <View nativeID={TOP_ANCHOR}>
        {/* 비회원도 돌아가기를 보인다(Figma CAMP-01F). 들어온 곳이 없으면(전단지 QR 등) 첫 화면으로 간다. */}
        <View style={[styles.backRow, phone && styles.backRowPhone]}>
          <WinterLink
            label={member ? (fromReport ? '←   리포트로 돌아가기' : '←   홈으로 돌아가기') : '←   돌아가기'}
            onPress={goBack}
            text={phone ? tx(15, 23, '700') : tx(20, 30, '700')}
          />
        </View>
        <WinterDetail
          phone={phone}
          applied={Boolean(application)}
          sale={hasOrder}
          onBenefits={() => scrollToId(WINTER_PRICE_ANCHOR, 'smooth')}
          onApply={() => setStep('apply')}
          onTrial={() => navigate('/demo')}
          // 신청한 보호자가 상세를 다시 열면 맨 위 배너에서 신청 내역으로 간다(Figma 24879).
          onOpenHistory={() => navigate(winterHistoryPath(fromReport ? 'report' : 'home'))}
          // 체험 리포트에서 돌아온 보호자(B-07). 체험 화면이 from=trial을 붙이면 켜진다.
          trialReturn={params.get('from') === 'trial'}
        />
      </View>
    ) : (
      <WinterSize value={wide ? 'lg' : 'sm'}>
        <View nativeID={TOP_ANCHOR} style={[styles.apply, wide && styles.applyWide, phone && styles.applyPhone]}>
          <WinterLink label={back.label} onPress={back.onPress} text={wide ? tx(20, 30, '700') : tx(15, 23, '700')} />
          {wide ? (
            <View style={styles.applyRow}>
              <ProgramPanel kind={panel} />
              <View style={styles.applyCardWide}>{card}</View>
            </View>
          ) : (
            card
          )}
        </View>
      </WinterSize>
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

const PHOTO = '/guardian/winter-adventure.webp';

/**
 * 신청 단계 왼쪽 프로그램 요약(Figma C-02 "그림책 모험대 1기", 492 폭). 데스크톱에서만 보인다.
 * pitch는 신청 전 문구, again은 신청을 마친 뒤 문구(F-01 3208:24997).
 */
function ProgramPanel({ kind }: { kind: 'pitch' | 'again' }) {
  return (
    <View style={styles.panel}>
      <View style={styles.panelChip}>
        <Text style={[tx(19, 29, '700'), styles.sky700]}>겨울방학 그림책 모험대 1기</Text>
      </View>
      <Text style={[tx(38, 54, '900'), styles.ink]}>{kind === 'again' ? '지금 바로\n구매할 수 있어요!' : '방학 내내\n“오늘은 또 뭐 해 주지?”'}</Text>
      <Text style={[tx(19, 31, '500'), styles.body700]}>
        {kind === 'again' ? '1월 11일까지 결정하면 돼요.\n자동으로 결제되지 않아요.' : '매주 그림책 한 권을 읽고 주인공과 이야기하며\n아이만의 작품을 만들어요.'}
      </Text>
      <View style={styles.photoBox}>
        <View style={styles.photoFrame}>
          <Image source={{ uri: PHOTO }} resizeMode="cover" style={styles.photo} accessibilityLabel="눈 덮인 산에서 그림책을 들고 뛰는 큐돌이" />
        </View>
        <View style={styles.tape} />
      </View>
      <Text style={[tx(19, 29, '700'), styles.sky700]}>{'4~9세    ·    4주 프로그램    ·    그림책 4편'}</Text>
    </View>
  );
}

/**
 * 폼 자리에 대신 띄우는 오류 카드(Figma 3208:22266 인증번호 오류, 22274 인증 시간 만료, 22282 저장 실패).
 * 폼은 숨겨 두기만 해서 입력한 값이 남는다.
 */
function ErrorCard({
  chip,
  title,
  body,
  primary,
  onPrimary,
  link,
  onLink,
  loading = false,
}: {
  chip: string;
  title: string;
  body: string;
  primary: string;
  onPrimary: () => void;
  link: string;
  onLink: () => void;
  loading?: boolean;
}) {
  const t = useWinterText();
  return (
    <Card>
      <CardTitle chip={{ label: chip, tone: 'pink' }} title={title} subtitle={body} />
      <CardButton label={primary} onPress={onPrimary} loading={loading} />
      <View style={styles.links}>
        <WinterLink label={link} onPress={onLink} text={t.link} />
      </View>
    </Card>
  );
}

const PRODUCTS: { value: Exclude<WinterPreregProduct, 'UNDECIDED'>; label: string }[] = [
  { value: 'BASIC', label: WINTER_PRICES.BASIC.name },
  { value: 'PREMIUM', label: WINTER_PRICES.PREMIUM.name },
];

/** 신청 영역의 상품·동의·금액 안내. 회원과 비회원이 같이 쓴다. "보기"를 누르면 개인정보 안내로 바꾼다. */
/** 고른 상품과 동의 칸. initial은 탭에 적어 둔 폼 값(apply-draft.ts)이다. */
function useApplyChoices(initial?: WinterApplyDraft) {
  const [product, setProduct] = useState<Exclude<WinterPreregProduct, 'UNDECIDED'> | null>(initial?.product ?? null);
  const [privacy, setPrivacy] = useState(initial?.privacy ?? false);
  const [mail, setMail] = useState(initial?.mail ?? false);
  const [sheet, setSheet] = useState(false);
  return { product, setProduct, privacy, setPrivacy, mail, setMail, sheet, setSheet };
}

type ApplyChoices = ReturnType<typeof useApplyChoices>;

function ApplyChoices({ choices }: { choices: ApplyChoices }) {
  const t = useWinterText();
  const lg = useWinterSize() === 'lg';
  return (
    <>
      <View style={lg ? styles.gap12 : styles.gap10}>
        <Text style={[t.label, styles.ink]}>
          관심 있는 상품  <Text style={[t.check, styles.muted]}>(선택)</Text>
        </Text>
        <WinterToggle label="관심 있는 상품" options={PRODUCTS} value={choices.product} onChange={choices.setProduct} />
      </View>
      <View style={lg ? styles.gap12 : styles.gap9}>
        <WinterCheck
          checked={choices.privacy}
          onChange={choices.setPrivacy}
          label="[필수] 개인정보 수집·이용 동의"
          trailing={<WinterLink label="보기" tone="muted" onPress={() => choices.setSheet(true)} text={t.linkMuted} />}
        />
        <WinterCheck checked={choices.mail} onChange={choices.setMail} label="[선택] 할인가와 구매 링크를 이메일로 한 번 받기 (광고)" />
        <Text style={[t.hint, styles.muted]}>구매 안내를 받지 않아도 할인은 그대로예요.</Text>
      </View>
      <InfoBox
        head="오늘 결제할 금액  0원"
        body={`신청하면 1월 11일까지 할인가로 구매할 수 있어요.\n기본형 ${WINTER_PRICES.BASIC.prereg}  ·  프리미엄 ${WINTER_PRICES.PREMIUM.prereg}`}
      />
    </>
  );
}

/**
 * 신청 영역 카드. 개인정보 안내나 오류 카드를 여는 동안 폼은 숨겨 두기만 해서 입력한 이메일과 체크가 남는다.
 */
function ApplyFrame({ choices, overlay, children }: { choices: ApplyChoices; overlay?: ReactNode; children: ReactNode }) {
  const cover = choices.sheet ? <ConsentSheet onClose={() => choices.setSheet(false)} /> : overlay ?? null;
  return (
    <>
      {cover}
      <View style={cover ? styles.hidden : null}>
        <Card>{children}</Card>
      </View>
    </>
  );
}

/** 개인정보 수집·이용 안내. "확인했어요"를 누르면 신청 폼으로 돌아간다. */
function ConsentSheet({ onClose }: { onClose: () => void }) {
  const lg = useWinterSize() === 'lg';
  const blocks = [
    { head: '수집 목적', body: '이메일 인증, 신청 확인, 중복 방지, 구매 시 할인 적용 및 내역 관리' },
    { head: '수집 항목', body: '보호자 이메일과 신청·인증 이력' },
    // 시안도 기간을 확정하지 않았다. 정해지면 이 줄만 바꾼다.
    { head: '보유 및 이용 기간', body: '그림책 모험대 1기 판매가 끝나면 파기해요.' },
    { head: '동의를 거부할 권리', body: '동의를 거부할 수 있어요. 이 경우 이메일을 확인할 수 없어 사전신청이 어려워요.' },
  ];
  return (
    <View style={[styles.sheet, lg && styles.cardLg]}>
      <Text style={[lg ? tx(28, 42, '700') : tx(21, 32, '700'), styles.ink]} accessibilityRole="header" aria-level={1}>
        사전신청 개인정보 수집·이용
      </Text>
      {blocks.map((block) => (
        <View key={block.head} style={styles.gap4}>
          <Text style={[lg ? tx(19, 29, '700') : tx(16, 24, '700'), styles.brand]}>{block.head}</Text>
          <Text style={[lg ? tx(18, 27, '500') : tx(15, 23, '500'), styles.body700]}>{block.body}</Text>
        </View>
      ))}
      <CardButton label="확인했어요" onPress={onClose} />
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
  // 상세에 갔다 와도 고른 값이 남게 탭에 적어 둔다. 다른 계정 값이 섞이지 않게 로그인 이메일이 같을 때만 쓴다.
  const [draft] = useState(() => {
    const saved = readDraft(MEMBER_DRAFT_KEY);
    return saved.email === email ? saved : undefined;
  });
  const choices = useApplyChoices(draft);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saveFailed, setSaveFailed] = useState(false);

  useEffect(() => {
    writeDraft(MEMBER_DRAFT_KEY, {
      ...EMPTY_DRAFT,
      email,
      product: choices.product,
      privacy: choices.privacy,
      mail: choices.mail,
    });
  }, [email, choices.product, choices.privacy, choices.mail]);

  const submit = async () => {
    setError(null);
    setSubmitting(true);
    try {
      const result = await submitWinterPrereg(token, submitBody(choices.product, choices.mail));
      setSaveFailed(false);
      clearDraft(MEMBER_DRAFT_KEY);
      onSubmitted(result.application, result.created);
    } catch (failure) {
      if (codeOf(failure) === 'FORBIDDEN' || statusOf(failure) === 403) {
        onForbidden();
        return;
      }
      if (codeOf(failure) === 'WINTER_PREREG_CLOSED') {
        setSaveFailed(false);
        onClosed();
        setError(messageForError(failure, '사전신청이 마감됐어요.'));
      } else {
        setSaveFailed(true);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ApplyFrame
      choices={choices}
      overlay={saveFailed ? <SaveFailedCard loading={submitting} onRetry={() => void submit()} onDismiss={() => setSaveFailed(false)} /> : null}
    >
      <CardTitle title="결제 없이 할인을 신청해요" subtitle="로그인한 보호자 계정으로 신청해요." />
      <WinterField label="보호자 이메일" value={email} readOnly aside={<WinterChip size="xs" label="인증 완료" />} />
      <ApplyChoices choices={choices} />
      {error ? <StatusBanner variant="warning" label={error} /> : null}
      <SubmitArea onPress={() => void submit()} disabledHint={choices.privacy ? null : '필수 항목에 동의하면 신청할 수 있어요.'} loading={submitting} />
    </ApplyFrame>
  );
}

function SaveFailedCard({ loading, onRetry, onDismiss }: { loading: boolean; onRetry: () => void; onDismiss: () => void }) {
  return (
    <ErrorCard
      chip="저장 실패"
      title="신청을 마치지 못했어요"
      body="입력한 정보는 이 화면에 남아 있어요. 잠시 후 다시 시도해 주세요."
      primary="다시 시도하기"
      onPrimary={onRetry}
      loading={loading}
      link="신청 화면으로 돌아가기"
      onLink={onDismiss}
    />
  );
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** 비회원 이메일 인증. 인증번호를 받아 확인한 토큰으로 신청한다. 가입한 이메일도 받는다(BE #384). */
function GuestForm({
  phone,
  onSubmitted,
  onClosed,
}: {
  phone: boolean;
  onSubmitted: (application: WinterPreregApplication, created: boolean) => void;
  onClosed: () => void;
}) {
  const t = useWinterText();
  // 상세에 갔다 오거나 뒤로 가기로 돌아와도 적던 이메일·인증·동의가 남게 탭에 적어 둔 값으로 시작한다.
  const [draft] = useState(() => readDraft(GUEST_DRAFT_KEY));
  const [email, setEmail] = useState(draft.email);
  const verification = useEmailVerification(email, { purpose: 'winter-prereg', enabled: true, initial: draft });
  const choices = useApplyChoices(draft);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saveFailed, setSaveFailed] = useState(false);
  // 신청하다 인증이 만료됐을 때. 확인 단계에서 난 만료는 verification.errorCode로 본다.
  const [expired, setExpired] = useState(false);
  // "다시 입력하기"로 닫은 오류. 같은 오류 코드가 남아 있어도 카드를 다시 띄우지 않는다.
  const [dismissed, setDismissed] = useState<string | null>(null);

  const emailValid = EMAIL_PATTERN.test(email.trim());

  const { sentTo, verifiedEmail, token: verifiedToken, resendUntil } = verification.snapshot;
  useEffect(() => {
    writeDraft(GUEST_DRAFT_KEY, {
      email,
      product: choices.product,
      privacy: choices.privacy,
      mail: choices.mail,
      sentTo,
      verifiedEmail,
      token: verifiedToken,
      resendUntil,
    });
  }, [email, choices.product, choices.privacy, choices.mail, sentTo, verifiedEmail, verifiedToken, resendUntil]);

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
      setSaveFailed(false);
      clearDraft(GUEST_DRAFT_KEY);
      onSubmitted(result.application, result.created);
    } catch (failure) {
      const code = codeOf(failure);
      if (code === 'EMAIL_VERIFICATION_EXPIRED' || code === 'EMAIL_VERIFICATION_REQUIRED') {
        verification.invalidate('인증 시간이 지났어요. 인증번호를 다시 받아 주세요.');
        setExpired(true);
      } else if (code === 'WINTER_PREREG_CLOSED') {
        onClosed();
        setError(messageForError(failure, '사전신청이 마감됐어요.'));
      } else {
        setSaveFailed(true);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const confirmCode = () => {
    if (verification.code.length !== 6) return;
    setDismissed(null);
    void verification.confirm();
  };
  const resend = () => {
    setExpired(false);
    setDismissed(null);
    void verification.send();
  };
  // 이메일을 비우면 인증 상태도 풀린다(인증은 주소마다 따로다).
  const changeEmail = () => {
    setExpired(false);
    setDismissed(null);
    setEmail('');
  };

  const verifyCode = verification.errorCode;
  const showExpired = expired || (verifyCode === 'EMAIL_VERIFICATION_EXPIRED' && dismissed !== verifyCode);
  const showMismatch = !showExpired && verifyCode === 'EMAIL_VERIFICATION_CODE_MISMATCH' && dismissed !== verifyCode;
  let overlay: ReactNode = null;
  if (saveFailed) {
    overlay = <SaveFailedCard loading={submitting} onRetry={() => void submit()} onDismiss={() => setSaveFailed(false)} />;
  } else if (showExpired) {
    overlay = (
      <ErrorCard
        chip="인증 시간 만료"
        title="새 인증번호가 필요해요"
        body={`인증번호의 유효 시간이 지났어요. ${normalizeEmail(email) || '입력한 이메일'}으로 새 번호를 받아 주세요.`}
        primary="새 인증번호 받기"
        onPrimary={resend}
        loading={verification.sending}
        link="이메일 주소 바꾸기"
        onLink={changeEmail}
      />
    );
  } else if (showMismatch) {
    overlay = (
      <ErrorCard
        chip="인증번호 오류"
        title="인증번호가 맞지 않아요"
        body="받은 메일의 숫자 6자리를 확인해 주세요. 여러 번 받았다면 가장 최근 번호를 입력해 주세요."
        primary="다시 입력하기"
        onPrimary={() => {
          verification.setCode('');
          setDismissed(verifyCode);
        }}
        link="인증번호 다시 받기"
        onLink={resend}
      />
    );
  }
  // 오류 카드로 보인 오류는 폼 아래 경고 줄에 다시 적지 않는다. 남은 횟수가 담긴 서버 문구만 경고 줄로 남긴다.
  const cardError = verifyCode === 'EMAIL_VERIFICATION_EXPIRED' || expired;

  let disabledHint: string | null = null;
  if (!verification.token) disabledHint = '먼저 이메일 인증을 마쳐 주세요.';
  else if (!choices.privacy) disabledHint = '필수 항목에 동의하면 신청할 수 있어요.';

  let subtitle = phone ? '구매할 때 쓸 이메일을 확인해 주세요.' : '구매할 때 사용할 보호자 이메일을 인증해 주세요.';
  if (verification.verified) subtitle = '이메일 인증을 마쳤어요.';

  return (
    <ApplyFrame choices={choices} overlay={overlay}>
      <CardTitle title="결제 없이 할인을 신청해요" subtitle={subtitle} />
      <View style={styles.gap8}>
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
                label={verification.codeSent ? (verification.resendIn > 0 ? `재전송 ${verification.resendIn}초` : '다시 보내기') : '인증번호 받기'}
                accessibilityLabel={verification.codeSent ? '인증번호 다시 보내기' : '이메일 인증번호 받기'}
                onPress={resend}
                disabled={!emailValid || verification.resendIn > 0}
                loading={verification.sending}
              />
            )
          }
        />
        {verification.verified ? (
          <WinterLink label="다른 이메일로 인증하기" tone="muted" onPress={changeEmail} text={t.linkMuted} />
        ) : verification.codeSent ? (
          <WinterLink label="이메일 주소 바꾸기" tone="muted" onPress={changeEmail} text={t.linkMuted} />
        ) : null}
      </View>
      {verification.verified ? null : (
        <WinterField
          label="인증번호 6자리"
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
              label="인증하기"
              accessibilityLabel="인증번호 확인"
              onPress={confirmCode}
              disabled={!verification.codeSent || verification.code.length !== 6}
              loading={verification.confirming}
            />
          }
        />
      )}
      {verification.error && !cardError ? <StatusBanner variant="warning" label={verification.error} /> : null}
      <ApplyChoices choices={choices} />
      {error ? <StatusBanner variant="warning" label={error} /> : null}
      <SubmitArea onPress={() => void submit()} disabledHint={disabledHint} loading={submitting} />
    </ApplyFrame>
  );
}

/** 사전신청 완료하기 버튼과, 누를 수 없을 때 이유 한 줄(Figma C-02). */
function SubmitArea({ onPress, disabledHint, loading }: { onPress: () => void; disabledHint: string | null; loading: boolean }) {
  const t = useWinterText();
  const lg = useWinterSize() === 'lg';
  return (
    <View style={styles.gap10}>
      <WinterButton label="사전신청 완료하기" height={lg ? 66 : 54} text={t.button} onPress={onPress} disabled={Boolean(disabledHint)} loading={loading} />
      {disabledHint ? <Text style={[t.hint, styles.muted, styles.center]}>{disabledHint}</Text> : null}
    </View>
  );
}

/** 신청 이메일·프로그램·결제 금액. 취소 확인과 취소 완료가 같이 쓴다. */
function BasicRows({ application }: { application: WinterPreregApplication }) {
  return (
    <Rows>
      <Row label="신청 이메일" value={application.email} />
      <Row label="프로그램" value="겨울방학 그림책 모험대 1기" />
      <Row label="오늘 결제한 금액" value="0원" brand />
    </Rows>
  );
}

/**
 * 사전신청 완료이자 신청 내역(Figma D 22373·22443, F-01 24997).
 * 방금 처음 신청했을 때만(created) 접수 확인 메일 안내를 보인다. 다시 열면 "나의 사전신청 내역"이다.
 * 회원만 안내 메일 설정과 취소를 쓴다. 비회원은 /me가 없어 회원가입을 권한다.
 */
function DoneCard({
  application,
  created,
  again,
  member,
  mainLabel,
  onMain,
  onMail,
  onCancel,
  onSignup,
}: {
  application: WinterPreregApplication;
  created: boolean;
  /** 신청했는데 이미 신청한 이메일이었다(피그마 PRE-04). */
  again: boolean;
  member: boolean;
  mainLabel: string;
  onMain: () => void;
  onMail: () => void;
  onCancel: () => void;
  onSignup: () => void;
}) {
  const t = useWinterText();
  const optIn = application.purchaseMailOptIn;
  let title = '나의 사전신청 내역';
  if (created) title = optIn ? '구매 링크를 메일로 보내 드릴게요' : '그림책 모험대 사전 신청 완료!';
  else if (again) title = '이미 사전 신청을 마쳤어요';
  let subtitle = member
    ? '이 계정으로 1월 11일까지 할인가로 구매할 수 있어요.'
    : '신청한 이메일로 로그인하거나 가입하면 1월 11일까지 할인가로 구매할 수 있어요.';
  if (again) subtitle = '기존 신청 내역을 불러왔어요. 다시 신청할 필요가 없어요.';
  const infoHead = created ? '접수 확인 메일을 보냈어요.' : '신청 이메일로 할인이 적용돼요.';
  const infoBody = optIn ? '구매 안내는 신청한 이메일로 딱 한 번 발송돼요.' : '구매 안내 메일을 받지 않아도 할인은 유지돼요.';
  let chip = '사전신청 완료';
  if (created) chip = '접수 완료';
  else if (again) chip = '기존 신청 내역';
  return (
    <Card>
      <CardTitle chip={{ label: chip, tone: 'green' }} title={title} subtitle={subtitle} />
      <Rows>
        <Row label="신청 이메일" value={application.email} />
        <Row label="프로그램" value="겨울방학 그림책 모험대 1기" />
        <Row label={created ? '오늘 결제한 금액' : '사전신청 비용'} value="0원" brand />
        <Row label="구매 기간" value="지금부터 1월 11일까지" />
        <Row label="구매 안내 메일" value={optIn ? '한 번 받기' : '받지 않음'} />
        <Row label={WINTER_PRICES.BASIC.name} value={WINTER_PRICES.BASIC.prereg} brand />
        <Row label={WINTER_PRICES.PREMIUM.name} value={WINTER_PRICES.PREMIUM.prereg} brand />
      </Rows>
      <InfoBox head={infoHead} body={infoBody} />
      <CardButton label={mainLabel} onPress={onMain} />
      <View style={styles.links}>
        {member ? (
          <>
            <WinterLink label="안내 메일 설정" onPress={onMail} text={t.link} />
            <WinterLink label="사전신청 취소" tone="muted" onPress={onCancel} text={t.linkMuted} />
          </>
        ) : (
          <WinterLink label="회원가입하고 기록 남기기" onPress={onSignup} text={t.link} />
        )}
      </View>
    </Card>
  );
}

/** 취소 전 확인(Figma 22513, PRE-06). 할인과 구매 안내 메일이 함께 사라진다는 걸 먼저 보인다. */
function CancelConfirmCard({
  application,
  token,
  onKeep,
  onCancelled,
}: {
  application: WinterPreregApplication;
  token: string;
  onKeep: () => void;
  onCancelled: () => void;
}) {
  const [cancelling, setCancelling] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const cancel = async () => {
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
      <CardTitle
        chip={{ label: '취소 전 확인', tone: 'pink' }}
        title="사전신청을 취소할까요?"
        subtitle="취소하면 이 이메일의 사전 신청 할인이 사라져요. 구매 안내 메일도 발송되지 않아요."
      />
      <BasicRows application={application} />
      {error ? <StatusBanner variant="warning" label={error} /> : null}
      <View style={styles.gap10}>
        <CardButton label="신청 유지하기" onPress={onKeep} disabled={cancelling} />
        <CardButton label="사전신청 취소하기" variant="outline" danger onPress={() => void cancel()} loading={cancelling} />
      </View>
    </Card>
  );
}

/** 취소 완료(Figma 22567). 마감 전이면 같은 자리에서 다시 신청할 수 있다. */
function CancelledCard({
  application,
  onApplyAgain,
  onProgram,
}: {
  application: WinterPreregApplication;
  onApplyAgain: () => void;
  onProgram: () => void;
}) {
  return (
    <Card>
      <CardTitle chip={{ label: '취소 완료', tone: 'pink' }} title="신청을 취소했어요" subtitle="1월 11일까지 다시 신청할 수 있어요." />
      <BasicRows application={application} />
      <View style={styles.gap10}>
        <CardButton label="다시 사전신청하기" onPress={onApplyAgain} />
        <CardButton label="프로그램으로 돌아가기" variant="outline" onPress={onProgram} />
      </View>
    </Card>
  );
}

/**
 * 할인 구매 안내 메일 수신 바꾸기(Figma 22621, PATCH /v1/winter-prereg/me). 회원만 쓴다.
 * 메일을 끊어도 할인 자격은 그대로라는 걸 같이 알려 준다. 입금 안내 같은 주문 메일은 이 설정과 상관없이 간다.
 */
function MailCard({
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
  const t = useWinterText();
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
    <Card>
      <CardTitle
        chip={{ label: '구매 안내 메일 설정', tone: 'purple' }}
        title={optIn ? '구매 안내 메일을 그만 받을까요?' : '구매 안내를 메일로 받을까요?'}
        subtitle={
          optIn
            ? '지금은 할인가와 구매 링크를 한 번 받아요. 메일을 받지 않아도 할인은 유지돼요.'
            : '할인가와 구매 링크를 이메일로 한 번 보내 드려요. 광고 메일을 받지 않아도 할인은 유지돼요.'
        }
      />
      {error ? <StatusBanner variant="warning" label={error} /> : null}
      <CardButton label={optIn ? '메일 받지 않기' : '동의하고 한 번 받기'} onPress={() => void save()} loading={saving} />
      <View style={styles.links}>
        <WinterLink label={optIn ? '그대로 받기' : '받지 않기'} onPress={onClose} text={t.link} />
      </View>
    </Card>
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
  gap7: { gap: 7 },
  gap8: { gap: 8 },
  gap9: { gap: 9 },
  gap10: { gap: 10 },
  gap12: { gap: 12 },
  gap16: { gap: 16 },
  // 02 돌아가기 줄. 본문과 같은 1232 폭에 맞춘다.
  backRow: { width: '100%', maxWidth: 1232 + 48, alignSelf: 'center', paddingHorizontal: 24, paddingTop: 32, marginBottom: -10 },
  backRowPhone: { paddingHorizontal: 20, paddingTop: 16, marginBottom: 6 },
  // 신청 영역. 좁은 화면은 카드 하나를 가운데에, 넓은 화면은 1232 폭 2단(Figma C-02 py 52, gap 32).
  apply: { width: '100%', maxWidth: 560 + 48, alignSelf: 'center', paddingHorizontal: 24, paddingVertical: 40, gap: 16 },
  applyWide: { maxWidth: 1232 + 48, paddingVertical: 52, gap: 32 },
  applyPhone: { paddingHorizontal: 20, paddingVertical: 16 },
  applyRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 24 },
  applyCardWide: { flex: 1, minWidth: 0 },
  panel: { width: 492, flexShrink: 0, gap: 25, paddingHorizontal: 38, paddingVertical: 46, borderRadius: 30, backgroundColor: C.skyblue50, alignItems: 'flex-start' },
  panelChip: { paddingHorizontal: 18, paddingVertical: 7, borderRadius: 100, backgroundColor: C.skyblue200 },
  photoBox: { width: 416, height: 303, alignItems: 'center', justifyContent: 'center' },
  photoFrame: {
    padding: 13,
    borderRadius: 19,
    backgroundColor: C.white,
    transform: [{ rotate: '4deg' }],
    shadowColor: C.neutral900,
    shadowOpacity: 0.16,
    shadowRadius: 13,
    shadowOffset: { width: 0, height: 11 },
  },
  photo: { width: 351, height: 227, borderRadius: 12 },
  tape: { position: 'absolute', top: 18, width: 187, height: 30, backgroundColor: C.yellow300, opacity: 0.9, transform: [{ rotate: '-3deg' }] },
  card: { gap: 16, paddingHorizontal: 17, paddingVertical: 22, borderRadius: 22, borderWidth: 1, borderColor: C.neutral200, backgroundColor: C.white },
  cardLg: { gap: 22, paddingHorizontal: 40, paddingVertical: 36, borderRadius: 30 },
  loading: { paddingVertical: 48, alignItems: 'center' },
  infoBox: { gap: 6, paddingHorizontal: 13, paddingVertical: 14, borderRadius: 15, backgroundColor: C.skyblue50 },
  infoBoxLg: { paddingHorizontal: 20, paddingVertical: 17 },
  sheet: { gap: 17, paddingHorizontal: 22, paddingVertical: 26, borderRadius: 20, borderWidth: 1, borderColor: C.neutral200, backgroundColor: C.white },
  rows: { gap: 12, paddingHorizontal: 12, paddingVertical: 16, borderRadius: 16, backgroundColor: C.neutral50 },
  rowsLg: { gap: 18, paddingHorizontal: 22, paddingVertical: 24 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  rowLabel: { flexShrink: 0 },
  rowValue: { flexShrink: 1, textAlign: 'right' },
  links: { flexDirection: 'row', justifyContent: 'center', gap: 40, flexWrap: 'wrap', paddingVertical: 4 },
});
