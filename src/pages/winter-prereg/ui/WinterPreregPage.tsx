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
  cancelGuestWinterPrereg,
  cancelMyWinterPrereg,
  fallbackWinterPreregStatus,
  fetchMyWinterPrereg,
  fetchWinterPreregStatus,
  selectWinterPreregView,
  submitGuestWinterPrereg,
  submitWinterPrereg,
  updateGuestWinterPreregMail,
  updateMyWinterPreregMail,
  winterBackTo,
  winterLoginPath,
  winterPreregPhase,
  winterSignupPath,
  type WinterPreregApplication,
  type WinterPreregMe,
  type WinterPreregProduct,
  type WinterPreregStatus,
  type WinterPreregSubmitInput,
} from '@/entities/winter-prereg';
import { WINTER_ORDER_CLOSES_AT, WINTER_ORDER_OPENS_AT, formatWinterDay, winterSaleOpen } from '@/entities/winter-order';
import { normalizeEmail, useEmailVerification } from '@/features/onboarding';
import { isQaAccountSandbox, qaSandboxParam } from '@/shared/qa';

import { WINTER_PRICES, WINTER_PRICE_ANCHOR, WinterDetail } from './WinterDetail';
import { Card, CardButton, CardTitle, NoticeCard, Row, Rows } from './winter-card';
import { WINTER_CLOSED_NOTICE, WinterOrderArea, orderStartMode, useWinterOrder } from './WinterOrderCard';
import { WinterGuestLookup } from './WinterGuestLookup';
import { clearGuestDone, guestDoneUntil, peekGuestDone, updateGuestDoneApplication, writeGuestDone } from '../model/guest-done';
import { EMPTY_DRAFT, GUEST_DRAFT_KEY, MEMBER_DRAFT_KEY, clearDraft, readDraft, writeDraft, type WinterApplyDraft } from '../model/apply-draft';
import { QA_SAMPLE_GUEST_EMAIL, qaSampleApplication, qaSampleDraft, winterQaSample, type WinterQaSample } from '../model/qa-sample';
import { useQaVerification } from './qa-verification';
import {
  WinterField,
  WinterLink,
  WinterSize,
  tx,
  useWinterSize,
  useWinterText,
} from './winter-kit';
import {
  ApplySummary,
  ConsentCheck,
  DoneLink,
  DonePriceCard,
  Divider,
  InfoRow,
  OpenNotice,
  PanelCard,
  PassPicker,
  PreregBack,
  PreregChip,
  PreregFieldButton,
  PreregHead,
  PreregTextLink,
  SkyBox,
  TotalRow,
  TwoColumns,
  WinterWindow,
  useWinterWindow,
} from './winter-prereg-parts';

/**
 * 겨울방학 그림책 모험대 1기 사전신청(/winter). 사전 신청 기간과 판매 기간은 서버 값(status, quote)을 따른다.
 *
 * - 처음에는 프로그램 상세(Figma B)를 보인다. 신청 버튼을 누르면 ?step=apply로 신청 단계(C)로 바꾼다.
 *   단계를 주소에 담아 브라우저 뒤로 가기가 상세로 돌아온다.
 * - ?view=me는 신청 내역(Figma F). 배너가 back=home|report를 붙여 돌아갈 자리를 알려 준다.
 * - 데스크톱 신청과 완료 화면은 1232 폭 2단이다. 왼쪽은 이메일·이용권·약관(또는 신청 내역), 오른쪽은 신청 내용(또는 구매할 때 금액)이다
 *   (피그마 PRE-01·03 3141:17393, 3141:17593). 좁은 화면은 한 줄로 쌓는다. 카드 하나짜리 안내는 768 폭 가운데에 둔다.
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
  // 비회원 신청 내역 찾기(피그마 PRE-15). 회원은 /me로 보니 이 주소로 와도 평소 신청 단계를 보인다.
  const findView = params.get('view') === 'find';
  const backTo = winterBackTo(search);
  const stepParam = params.get('step');
  // buy는 구매 카드다. 사전 신청 완료 화면의 "할인가로 구매하기"가 연다. 그 밖의 신청 단계는 사전 신청 폼이다.
  const buying = !historyView && stepParam === 'buy';
  const step: 'detail' | 'apply' = historyView || findView || stepParam === 'apply' || buying ? 'apply' : 'detail';
  // 관리자 QA iframe 안에서만 켜지는 예시 모드(model/qa-sample.ts). 폼을 채워 두고 서버에 저장하거나 메일을 보내지 않는다.
  const [qaSample] = useState(() => winterQaSample(isQaAccountSandbox(), qaSandboxParam('qaSample')));
  // 예시 모드의 신청 단계는 기간이나 이미 한 신청, 주문과 상관없이 폼부터 보인다.
  const sampleApply = Boolean(qaSample) && stepParam === 'apply' && !historyView && !findView;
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
  // lookup은 비회원이 신청 내역 찾기(PRE-15)로 연 신청이다. 머리말을 "사전 신청 내역이에요"로 둔다(PRE-04B).
  const [doneState, setDoneState] = useState<{
    owner: string | null;
    application: WinterPreregApplication;
    created: boolean;
    guest: boolean;
    lookup?: boolean;
    /** 비회원 조회로 받은 신청 전용 열쇠(30분). 있으면 로그인 없이 메일 끄기와 취소를 할 수 있다. */
    guestKey?: string | null;
    /** QA 예시 모드에서 저장하지 않고 만든 신청. 메일 설정과 취소도 화면 안에서만 바뀐다. */
    sample?: boolean;
  } | null>(null);
  // 완료 카드에서 연 하위 화면. 메일 설정(22621)과 취소 확인(22513)은 카드 자리를 통째로 바꾼다.
  const [doneMode, setDoneMode] = useState<'view' | 'mail' | 'confirm'>('view');
  // 방금 취소한 신청. 있으면 취소 완료(22567)를 보인다.
  const [cancelledState, setCancelledState] = useState<{ owner: string | null; application: WinterPreregApplication } | null>(null);
  const me = meState && meState.owner === owner ? meState : null;
  // 비회원이 같은 탭에서 방금 신청했거나 인증해서 찾은 신청이 있으면, 신청 내역 찾기를 열 때 인증 없이 완료 화면을 보인다.
  // 다른 탭·다른 기기이거나 30분이 지나면 기억이 없어 인증번호를 다시 받는다(model/guest-done).
  // 메일 설정을 바꾸거나 취소하면 저장된 값도 같이 바뀌거나 지워져서 다음 렌더에 그대로 반영된다.
  const remembered = findView && state.status === 'anonymous' && !doneState ? peekGuestDone() : null;
  const done =
    doneState && doneState.owner === owner
      ? doneState
      : remembered
        ? { owner: null, application: remembered.application, created: false, guest: true, lookup: true, guestKey: remembered.guestKey, sample: false }
        : null;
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
  const orderMode = buying || (!historyView && hasOrder && !sampleApply);

  const phase = status ? winterPreregPhase(status) : null;
  // 상세 화면을 구매용으로 보일지. 주문이 있거나, 사전 신청이 끝나고 판매 중이면(1/4~1/11) 버튼과 문구를 구매로 바꾼다.
  // 사전 신청 기간에 판매가 열려 있는 QA 계정은 사전 신청 화면을 그대로 본다.
  const saleDetail = hasOrder || (saleOpen && phase !== 'open');
  let view = selectWinterPreregView({
    auth: state.status,
    phase,
    applied: meToken ? (me ? me.applied : null) : false,
    guestVerificationAvailable: status?.guestVerificationAvailable ?? false,
    parent: parent && !forbidden,
  });
  if (sampleApply && state.status === 'authenticated') view = parent && !forbidden ? 'member-form' : 'not-parent';
  else if (sampleApply && state.status === 'anonymous') view = 'guest-form';

  const onSubmitted = (application: WinterPreregApplication, created: boolean, guest: boolean, sample = false) => {
    setDoneState({ owner, application, created, guest, sample });
    setDoneMode('view');
    scrollToId(TOP_ANCHOR, 'auto');
    // 예시 신청은 통계, 신청 내역, 비회원 기억에 남기지 않는다.
    if (sample) return;
    if (created) void trackWinterPreregSubmitted();
    if (!guest) setMe({ applied: true, application });
    // 비회원은 같은 탭에서 신청 내역 찾기를 다시 열면 인증 없이 이 화면을 본다(30분).
    else writeGuestDone({ application, guestKey: null, until: guestDoneUntil(Date.now()) });
    scrollToId(TOP_ANCHOR, 'auto');
  };

  // 완료 화면에서 안내 메일 수신을 바꾸면 화면에 든 신청도 같이 바꾼다.
  const onMailChanged = (next: WinterPreregApplication) => {
    setDoneState((current) => (current && current.owner === owner ? { ...current, application: next } : current));
    setDoneMode('view');
    if (done?.sample) return;
    setMe({ applied: true, application: next });
    if (done?.guest) updateGuestDoneApplication(next);
    setDoneMode('view');
  };

  const application = done?.application ?? (view === 'applied' ? me?.application ?? null : null);

  const onCancelled = () => {
    if (done?.guest && !done.sample) clearGuestDone();
    setCancelled(application);
    setDoneState(null);
    setDoneMode('view');
    setMe({ applied: false, application: null });
    scrollToId(TOP_ANCHOR, 'auto');
  };

  const homePath = state.status === 'authenticated' ? homePathFor(state.user) : '/';
  const goHome = () => navigate(homePath);
  // 피그마 02 돌아가기는 들어온 곳(홈 배너 또는 완독 리포트)으로 간다. 주소로 바로 열었으면 홈으로 간다.
  const goBack = () => {
    if (typeof window !== 'undefined' && window.history.length > 1) navigate(-1);
    else goHome();
  };
  const goLogin = () => navigate(winterLoginPath(search));
  const goFind = () => {
    const nextParams = new URLSearchParams(search);
    nextParams.delete('step');
    nextParams.delete('back');
    nextParams.set('view', 'find');
    navigate({ pathname, search: `?${nextParams.toString()}` }, { state: { winterApply: true } });
  };
  const onFound = (found: WinterPreregApplication, guestKey: string | null, guestKeyExpiresAt: string | null) => {
    const sample = Boolean(qaSample);
    if (!sample) writeGuestDone({ application: found, guestKey, until: guestDoneUntil(Date.now(), guestKeyExpiresAt) });
    setDoneState({ owner, application: found, created: false, guest: true, lookup: true, guestKey, sample });
    setDoneMode('view');
    scrollToId(TOP_ANCHOR, 'auto');
  };
  const goSignup = () => navigate(winterSignupPath(search));
  // 판매 기간 비회원 신청 내역(PRE-16C)의 "할인가로 구매하기". 로그인하면 신청 내역 찾기 대신 구매 화면(step=buy)으로 돌아온다.
  const guestToBuy = () => {
    if (state.status === 'authenticated') {
      setStep('buy');
      return;
    }
    const next = new URLSearchParams(search);
    next.delete('view');
    next.delete('back');
    next.set('step', 'buy');
    navigate(winterLoginPath(`?${next.toString()}`));
  };
  // 마감 카드(ERR-03)의 "이용권 확인하기". 비회원은 로그인한 뒤 구매 화면(step=buy)으로 돌아오고, 회원은 바로 구매 화면을 연다.
  // 구매 화면은 산 보호자에게 이용권을, 사지 않은 보호자에게 마감 안내를 보인다.
  const toPass = () => {
    if (state.status !== 'authenticated') {
      const next = new URLSearchParams(search);
      next.set('step', 'buy');
      navigate(winterLoginPath(`?${next.toString()}`));
      return;
    }
    setStep('buy');
  };

  const created = done ? done.created : false;
  const guestDone = done ? done.guest : false;
  const guestKey = guestDone ? done?.guestKey ?? null : null;
  // 메일 설정·취소를 어떻게 부를지. 회원은 로그인 토큰, 비회원 조회는 신청 전용 열쇠를 쓴다. 둘 다 없으면 링크를 숨긴다.
  let manage: { saveMail: (optIn: boolean) => Promise<WinterPreregMe>; cancel: () => Promise<void> } | null = null;
  const sampleDone = done?.sample ? done.application : null;
  if (sampleDone) {
    manage = {
      saveMail: async (optIn) => ({ applied: true, application: { ...sampleDone, purchaseMailOptIn: optIn } }),
      cancel: async () => {},
    };
  } else if (token && !guestDone) {
    const memberToken = token;
    manage = { saveMail: (optIn) => updateMyWinterPreregMail(memberToken, optIn), cancel: () => cancelMyWinterPrereg(memberToken) };
  } else if (guestKey) {
    manage = {
      saveMail: (optIn) => updateGuestWinterPreregMail({ guestKey, purchaseMailOptIn: optIn }),
      cancel: () => cancelGuestWinterPrereg({ guestKey }),
    };
  }
  // 비회원 열쇠가 지났거나 못 쓰면 인증부터 다시 하게 한다.
  const reverify = guestKey
    ? () => {
        clearGuestDone();
        setDoneState(null);
        setDoneMode('view');
        goFind();
      }
    : undefined;

  const member = state.status === 'authenticated';
  // 판매 기간. 보호자는 서버 quote 값을, 그 밖에는 기본값(1/4 00:00 ~ 1/12 00:00 KST)을 쓴다. 오픈 안내 띠와 신청 내용이 읽는다.
  const saleWindow = {
    opensAt: order.quote?.opensAt ?? WINTER_ORDER_OPENS_AT,
    closesAt: order.quote?.closesAt ?? WINTER_ORDER_CLOSES_AT,
    open: saleOpen,
  };
  const saleCloseDay = formatWinterDay(saleWindow.closesAt, 'close');

  let card: ReactNode;
  // 화면 폭. wide는 사전 신청 폼과 신청 완료(1232 두 칸), card는 안내 카드 하나(768 가운데), order는 구매 화면(1232, 카드 하나짜리 화면은 구매 카드가 768로 줄인다).
  let layout: 'wide' | 'card' | 'order' = 'card';
  // 신청 완료 화면은 돌아가기 링크 없이 카드 버튼으로 돌아간다(피그마 PRE-03·12).
  let showBack = true;
  if (orderMode) {
    layout = 'order';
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
        preferredProduct={me?.application?.product === 'BASIC' || me?.application?.product === 'PREMIUM' ? me.application.product : null}
        preregClosesAt={status?.closesAt ?? null}
        initialMode={orderStartMode(params.get('order'))}
      />
    );
  } else if (cancelled && !application) {
    card = (
      <CancelledCard
        application={cancelled}
        closesAt={status?.closesAt ?? null}
        canReapply={phase === 'open'}
        onApplyAgain={() => setCancelled(null)}
        onProgram={() => {
          setCancelled(null);
          setStep('detail');
        }}
      />
    );
  } else if (application && doneMode === 'confirm' && manage) {
    card = (
      <CancelConfirmCard
        application={application}
        cancel={manage.cancel}
        onKeep={() => setDoneMode('view')}
        onCancelled={onCancelled}
        onReverify={reverify}
        canReapply={phase === 'open'}
      />
    );
  } else if (application && doneMode === 'mail' && manage) {
    card = (
      <MailCard
        save={manage.saveMail}
        optIn={application.purchaseMailOptIn}
        onChanged={onMailChanged}
        onClose={() => setDoneMode('view')}
        onReverify={reverify}
      />
    );
  } else if (application) {
    layout = 'wide';
    showBack = false;
    const memberDone = Boolean(token) && !guestDone;
    // 판매 기간이면 회원의 첫 버튼은 구매하기다(피그마 PRE-12). 그 밖에는 들어온 곳으로 돌아간다.
    let main = { label: '홈으로 돌아가기', onPress: goHome };
    if (saleOpen && memberDone) main = { label: '할인가로 구매하기', onPress: () => setStep('buy') };
    else if (saleOpen) main = { label: '할인가로 구매하기', onPress: guestToBuy };
    else if (historyView && backTo === 'report') main = { label: '리포트로 돌아가기', onPress: goBack };
    card = (
      <DoneView
        application={application}
        created={created}
        again={Boolean(done) && !created && !done?.lookup}
        member={memberDone}
        manage={Boolean(manage)}
        main={main}
        onMail={() => setDoneMode('mail')}
        onCancel={() => setDoneMode('confirm')}
      />
    );
  } else if (findView && !member) {
    card = (
      <WinterGuestLookup
        sample={qaSample}
        preregOpen={phase === 'open'}
        saleOpen={saleOpen}
        onFound={onFound}
        onApply={() => setStep('apply')}
        onBuy={toPass}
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
  } else if (view === 'closed' && saleOpen) {
    // 사전 신청은 끝났고 판매 중일 때(피그마 PRE-13). 신청한 사람은 같은 이메일로 로그인하면 할인이 붙는다.
    const preregEnd = status ? formatWinterDay(status.closesAt, 'close') : '';
    card = (
      <NoticeCard
        chip={{ label: `${formatWinterDay(saleWindow.opensAt)}부터`, tone: 'purple' }}
        title={preregEnd ? `사전 신청은 ${preregEnd}에 끝났어요` : '사전 신청이 끝났어요'}
        body={`그림책 모험대 1기는 ${saleCloseDay} 23:59까지 일반가로 구매할 수 있어요.\n사전 신청을 하셨다면 신청한 이메일로 로그인해 주세요. 할인이 적용돼요.`}
      >
        <CardButton label="일반가로 구매하기" onPress={toPass} />
        {member ? null : <CardButton label="사전 신청한 이메일로 로그인하기" variant="outline" onPress={toPass} />}
        {member ? null : <CardButton label="사전 신청 내역 찾기" variant="outline" onPress={goFind} />}
      </NoticeCard>
    );
  } else if (view === 'closed') {
    card = (
      <NoticeCard chip={{ label: WINTER_CLOSED_NOTICE.chip, tone: 'purple' }} title={WINTER_CLOSED_NOTICE.title} body={WINTER_CLOSED_NOTICE.body}>
        <CardButton label={WINTER_CLOSED_NOTICE.button} onPress={toPass} />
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
    layout = 'wide';
    card = (
      <MemberForm
        email={state.user.email ?? state.user.loginId}
        token={state.token}
        sample={qaSample}
        onSubmitted={(next, isNew) => onSubmitted(next, isNew, false, Boolean(qaSample))}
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
    layout = 'wide';
    card = (
      <GuestForm
        phone={phone}
        sample={qaSample}
        onSubmitted={(next, isNew) => onSubmitted(next, isNew, true, Boolean(qaSample))}
        onClosed={loadStatus}
        onFind={goFind}
      />
    );
  }

  // 신청 단계 돌아가기. 배너에서 연 신청 내역은 배너가 있던 곳으로 간다.
  let back: { label: string; onPress: () => void };
  // 화살표는 PreregBack이 시안 그림(icon/arrow)으로 붙인다.
  if (historyView && backTo === 'report') back = { label: '리포트로 돌아가기', onPress: goBack };
  else if (historyView && backTo === 'home') back = { label: '홈으로 돌아가기', onPress: goHome };
  else back = { label: '프로그램 다시 보기', onPress: () => setStep('detail') };

  const content =
    step === 'detail' ? (
      <View nativeID={TOP_ANCHOR}>
        {/* 비회원도 돌아가기를 보인다(Figma CAMP-01F 첫 화면 안 왼쪽 위). 들어온 곳이 없으면(전단지 QR 등) 첫 화면으로 간다. */}
        <WinterDetail
          phone={phone}
          applied={Boolean(application)}
          sale={saleDetail}
          saleOpen={saleOpen}
          onBenefits={() => scrollToId(WINTER_PRICE_ANCHOR, 'smooth')}
          // 판매 중에는 사전 신청 마감 안내를 거치지 않고 바로 구매 화면으로 간다. 비회원은 로그인한 뒤 돌아온다.
          onApply={saleDetail ? toPass : () => setStep('apply')}
          onTrial={() => navigate('/demo')}
          // 체험 리포트에서 돌아온 보호자(B-07). 체험 화면이 from=trial을 붙이면 켜진다.
          trialReturn={params.get('from') === 'trial'}
          onBack={goBack}
        />
      </View>
    ) : (
      <WinterSize value={wide ? 'lg' : 'sm'}>
        <WinterWindow value={saleWindow}>
          {/* 폭이 1100을 넘나들어도 카드가 같은 자리에 있게 한다. 갈래를 나누면 카드가 새로 그려져 적던 주문 칸이 지워진다. */}
          <View
            nativeID={TOP_ANCHOR}
            style={[
              styles.apply,
              wide && styles.applyWide,
              wide && layout === 'card' && styles.applyCardWide,
              phone && styles.applyPhone,
            ]}
          >
            {showBack ? <PreregBack label={back.label} onPress={back.onPress} /> : null}
            <View style={styles.applyColumn}>{card}</View>
          </View>
        </WinterWindow>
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

/** 희망 이용권(필수)과 약관 동의 카드(피그마 PRE-01B). */
function ApplyChoices({ choices }: { choices: ApplyChoices }) {
  const lg = useWinterSize() === 'lg';
  return (
    <>
      <PanelCard title="희망 이용권 (필수)" sub="하나를 골라 주세요. 구매할 때 바꿀 수 있어요.">
        <PassPicker value={choices.product} onChange={choices.setProduct} />
      </PanelCard>
      <PanelCard title="약관 동의">
        <ConsentCheck
          checked={choices.privacy}
          onChange={choices.setPrivacy}
          tag="[필수]"
          label="개인정보 수집·이용 동의"
          trailing={<WinterLink label="보기" tone="muted" onPress={() => choices.setSheet(true)} text={lg ? tx(17, 26, '700') : tx(14, 21, '700')} />}
        />
        <ConsentCheck checked={choices.mail} onChange={choices.setMail} tag="[선택]" label="할인가와 구매 링크를 이메일로 한 번 받기 (광고)" />
      </PanelCard>
    </>
  );
}

/**
 * 버튼 아래 안내 한 줄과 누를 수 있는지(피그마 PRE-01·01A·01B·02).
 * gate는 이용권·동의보다 먼저 막는 이유다(비회원 이메일 인증 전).
 */
function applyHint(choices: ApplyChoices, gate: string | null): { hint: string; ready: boolean } {
  if (gate) return { hint: gate, ready: false };
  if (!choices.product && !choices.privacy) return { hint: '이용권 선택과 필수 동의가 필요해요.', ready: false };
  if (!choices.product) return { hint: '희망 이용권을 골라 주세요.', ready: false };
  if (!choices.privacy) return { hint: '필수 항목에 동의하면 신청할 수 있어요.', ready: false };
  return { hint: '신청만으로 결제되지 않아요.', ready: true };
}

/**
 * 사전 신청 폼 화면(피그마 PRE-01B 3175:9514). 머리말 아래 왼쪽은 이메일·이용권·동의 카드, 오른쪽은 신청 내용과 버튼이다.
 * 개인정보 안내나 오류 카드를 여는 동안 왼쪽 카드는 숨겨 두기만 해서 입력한 이메일과 체크가 남는다.
 */
function ApplyFrame({
  choices,
  overlay,
  email,
  error,
  gate = null,
  loading,
  onSubmit,
}: {
  choices: ApplyChoices;
  overlay?: ReactNode;
  /** 보호자 이메일 카드. */
  email: ReactNode;
  error?: string | null;
  gate?: string | null;
  loading: boolean;
  onSubmit: () => void;
}) {
  const saleWindow = useWinterWindow();
  const cover = choices.sheet ? <ConsentSheet onClose={() => choices.setSheet(false)} /> : overlay ?? null;
  const { hint, ready } = applyHint(choices, gate);
  return (
    <View style={styles.gap32}>
      <PreregHead title="사전 신청" sub={applySub(saleWindow)} />
      <TwoColumns
        left={
          <>
            {cover}
            <View style={[styles.gap24, cover ? styles.hidden : null]}>
              {email}
              <ApplyChoices choices={choices} />
              {error ? <StatusBanner variant="warning" label={error} /> : null}
            </View>
          </>
        }
        right={<ApplySummary product={choices.product} hint={hint} disabled={!ready} loading={loading} onSubmit={onSubmit} />}
      />
    </View>
  );
}

/** "지금 신청하면 1월 4일부터 11일까지 할인가로 구매할 수 있어요." 날짜는 판매 기간에서 만든다. */
function applySub(sale: { opensAt: string; closesAt: string }): string {
  const range = dayRange(sale.opensAt, sale.closesAt);
  return range ? `지금 신청하면 ${range}까지 할인가로 구매할 수 있어요.` : '지금 신청하면 할인가로 구매할 수 있어요.';
}

/** "1월 4일부터 11일"처럼 여는 날과 마지막 날. 달이 같으면 뒤 달을 뺀다. */
function dayRange(opensAt: string, closesAt: string): string {
  const open = formatWinterDay(opensAt);
  const close = formatWinterDay(closesAt, 'close');
  if (!open || !close) return '';
  const sameMonth = open.split(' ')[0] === close.split(' ')[0];
  return `${open}부터 ${sameMonth ? close.split(' ')[1] : close}`;
}

/** 개인정보 수집·이용 안내(피그마 PRE-01C). 왼쪽 카드 자리에 뜬다. "확인했어요"를 누르면 신청 폼으로 돌아간다. */
function ConsentSheet({ onClose }: { onClose: () => void }) {
  const lg = useWinterSize() === 'lg';
  const blocks = [
    { head: '수집 목적', body: '이메일 인증, 신청 확인, 중복 방지, 구매 시 할인 적용 및 내역 관리' },
    { head: '수집 항목', body: '보호자 이메일과 신청·인증 이력' },
    // 시안도 기간을 확정하지 않았다. 정해지면 이 줄만 바꾼다.
    { head: '보유 및 이용 기간', body: '그림책 모험대 1기 판매가 끝나면 파기해요.' },
    { head: '동의를 거부할 권리', body: '동의를 거부할 수 있어요. 이 경우 이메일을 확인할 수 없어 사전 신청이 어려워요.' },
  ];
  return (
    <View style={[styles.sheet, lg && styles.sheetLg]}>
      <Text style={[lg ? tx(26, 36, '700') : tx(19, 28, '700'), styles.ink]} accessibilityRole="header" aria-level={2}>
        사전 신청 개인정보 수집·이용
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
  sample,
  onSubmitted,
  onClosed,
  onForbidden,
}: {
  email: string;
  token: string;
  /** QA 예시 모드. 칸을 채워 두고 신청해도 저장하지 않는다. */
  sample: WinterQaSample | null;
  onSubmitted: (application: WinterPreregApplication, created: boolean) => void;
  onClosed: () => void;
  /** 서버가 보호자 계정이 아니라고 막았을 때(403 FORBIDDEN). */
  onForbidden: () => void;
}) {
  // 상세에 갔다 와도 고른 값이 남게 탭에 적어 둔다. 다른 계정 값이 섞이지 않게 로그인 이메일이 같을 때만 쓴다.
  const [draft] = useState(() => {
    if (sample) return qaSampleDraft(sample, email);
    const saved = readDraft(MEMBER_DRAFT_KEY);
    return saved.email === email ? saved : undefined;
  });
  const choices = useApplyChoices(draft);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saveFailed, setSaveFailed] = useState(false);

  useEffect(() => {
    if (sample) return;
    writeDraft(MEMBER_DRAFT_KEY, {
      ...EMPTY_DRAFT,
      email,
      product: choices.product,
      privacy: choices.privacy,
      mail: choices.mail,
    });
  }, [sample, email, choices.product, choices.privacy, choices.mail]);

  const submit = async () => {
    if (sample) {
      onSubmitted(qaSampleApplication({ email, product: choices.product, mail: choices.mail, member: true }), true);
      return;
    }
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
      email={
        <PanelCard title="보호자 이메일" sub="로그인한 보호자 계정으로 신청해요.">
          <WinterField label="보호자 이메일" hideLabel pill value={email} readOnly aside={<PreregChip label="인증 완료" />} />
        </PanelCard>
      }
      error={error}
      loading={submitting}
      onSubmit={() => void submit()}
    />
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
  sample,
  onSubmitted,
  onClosed,
  onFind,
}: {
  phone: boolean;
  /** QA 예시 모드. 인증과 신청을 서버 없이 화면 안에서만 넘긴다. */
  sample: WinterQaSample | null;
  onSubmitted: (application: WinterPreregApplication, created: boolean) => void;
  onClosed: () => void;
  onFind: () => void;
}) {
  // 상세에 갔다 오거나 뒤로 가기로 돌아와도 적던 이메일·인증·동의가 남게 탭에 적어 둔 값으로 시작한다.
  const [draft] = useState(() => (sample ? qaSampleDraft(sample, QA_SAMPLE_GUEST_EMAIL) : readDraft(GUEST_DRAFT_KEY)));
  const [email, setEmail] = useState(draft.email);
  const liveVerification = useEmailVerification(email, { purpose: 'winter-prereg', enabled: true, initial: draft });
  const verification = useQaVerification(liveVerification, email, Boolean(sample));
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
    if (sample) return;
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
  }, [sample, email, choices.product, choices.privacy, choices.mail, sentTo, verifiedEmail, verifiedToken, resendUntil]);

  const submit = async () => {
    if (!verification.token) return;
    if (sample) {
      onSubmitted(qaSampleApplication({ email: normalizeEmail(email), product: choices.product, mail: choices.mail, member: false }), true);
      return;
    }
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

  let subtitle = phone ? '구매할 때 쓸 이메일을 확인해 주세요.' : '구매할 때 사용할 보호자 이메일을 인증해 주세요.';
  if (verification.verified) subtitle = '이메일 인증을 마쳤어요.';

  return (
    <ApplyFrame
      choices={choices}
      overlay={overlay}
      error={error}
      gate={verification.token ? null : '먼저 이메일 인증을 마쳐 주세요.'}
      loading={submitting}
      onSubmit={() => void submit()}
      email={
        <PanelCard title="보호자 이메일" sub={subtitle}>
          {/* 시안 PRE-02·02B·02C: 버튼은 입력칸 밖 오른쪽(간격 12)이다. 인증번호 칸은 번호를 보낸 뒤에만 보인다. */}
          <View style={styles.gap8}>
            <WinterField
              label="보호자 이메일"
              hideLabel
              pill
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoComplete="email"
              placeholder="parent@example.com"
              readOnly={verification.verified}
              boxStyle={verification.verified ? null : styles.inputWhite}
              errorText={email.trim() && !emailValid ? '이메일 형식을 확인해 주세요.' : undefined}
              aside={
                verification.verified ? (
                  <PreregChip label="인증 완료" />
                ) : (
                  <PreregFieldButton
                    variant="secondary"
                    label={verification.codeSent ? (verification.resendIn > 0 ? `재전송 ${verification.resendIn}초` : '다시 보내기') : '인증번호 받기'}
                    accessibilityLabel={verification.codeSent ? '인증번호 다시 보내기' : '이메일 인증번호 받기'}
                    onPress={resend}
                    disabled={!emailValid || verification.resendIn > 0}
                    loading={verification.sending}
                  />
                )
              }
            />
            {verification.verified ? <PreregTextLink label="다른 이메일로 인증하기" onPress={changeEmail} /> : null}
          </View>
          {verification.verified || !verification.codeSent ? null : (
            <View style={styles.gap8}>
              <WinterField
                label="인증번호 6자리"
                value={verification.code}
                onChangeText={verification.setCode}
                keyboardType="number-pad"
                inputMode="numeric"
                autoComplete="one-time-code"
                placeholder="6자리 숫자"
                maxLength={6}
                pill
                boxStyle={styles.inputWhite}
                hint="10분 안에 입력해 주세요. 메일이 안 보이면 스팸함도 확인해 주세요."
                onSubmitEditing={confirmCode}
                aside={
                  <PreregFieldButton
                    variant="primary"
                    label="인증하기"
                    accessibilityLabel="인증번호 확인"
                    onPress={confirmCode}
                    disabled={verification.code.length !== 6}
                    loading={verification.confirming}
                  />
                }
              />
              <PreregTextLink label="이메일 주소 바꾸기" onPress={changeEmail} />
            </View>
          )}
          {verification.error && !cardError ? <StatusBanner variant="warning" label={verification.error} /> : null}
          {verification.verified ? null : <PreregTextLink label="이미 사전 신청하셨나요? 신청 내역 찾기" onPress={onFind} />}
        </PanelCard>
      }
    />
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
 * 사전 신청 완료이자 신청 내역(피그마 PRE-03·03B·03C·04B·12).
 * 머리말, 오픈 안내 띠, 그 아래 왼쪽 신청 내역과 오른쪽 구매할 때 금액 두 칸이다.
 * - 판매 기간에는 "지금 구매할 수 있어요"(회원 PRE-12, 비회원 PRE-16C)이고 오른쪽 버튼이 구매 화면을 연다. 비회원은 로그인부터 한다.
 * - 방금 처음 신청했을 때만(created) 접수 확인 메일 안내를 보인다. 다시 열면 "사전 신청 내역이에요"다.
 * - 회원만 안내 메일 설정과 취소를 쓴다. 비회원은 /me와 취소 API가 없어 링크를 숨긴다.
 */
function DoneView({
  application,
  created,
  again,
  member,
  manage,
  main,
  onMail,
  onCancel,
}: {
  application: WinterPreregApplication;
  created: boolean;
  /** 신청했는데 이미 신청한 이메일이었다. */
  again: boolean;
  member: boolean;
  /** 메일 설정과 취소 링크를 보일지. 회원이거나 비회원 조회로 열쇠를 받았을 때 true. */
  manage: boolean;
  main: { label: string; onPress: () => void };
  onMail: () => void;
  onCancel: () => void;
}) {
  const sale = useWinterWindow();
  const optIn = application.purchaseMailOptIn;
  // 판매 기간이면 회원·비회원 모두 "지금 구매할 수 있어요"다(PRE-12, 비회원은 PRE-16C). 비회원 버튼은 로그인 뒤 구매 화면으로 간다.
  const buyNow = sale.open;
  const openDay = formatWinterDay(sale.opensAt);
  const closeDay = formatWinterDay(sale.closesAt, 'close');

  let title = '사전 신청 내역이에요';
  if (buyNow) title = '지금 구매할 수 있어요';
  else if (created) title = '사전 신청을 마쳤어요';
  else if (again) title = '이미 사전 신청을 마쳤어요';

  let notice: { title: string; sub?: string };
  if (sale.open) {
    notice = {
      title: '그림책 모험대가 열렸어요!',
      sub: member
        ? `사전 신청 할인이 적용됐어요. ${closeDay} 23:59까지 구매하고, 구매한 때부터 24시간 안에 입금해 주세요.`
        : `신청한 이메일로 로그인하거나 가입하면 할인이 적용돼요. ${closeDay} 23:59까지예요.`,
    };
  } else if (!member) {
    notice = { title: `${openDay}, 그림책 모험대가 열려요!`, sub: '신청한 이메일로 로그인하거나 가입하면 할인가로 구매할 수 있어요.' };
  } else if (optIn) {
    notice = { title: `${openDay}, 그림책 모험대가 열려요!`, sub: '열리는 날, 신청한 이메일로 구매 링크를 보내 드릴게요.' };
  } else {
    notice = { title: `${openDay}, 그림책 모험대가 열려요` };
  }

  const product = application.product === 'BASIC' || application.product === 'PREMIUM' ? application.product : null;
  const range = dayRange(sale.opensAt, sale.closesAt);
  const period = sale.open ? `${closeDay} 23:59까지` : range ? `${range} 23:59까지` : `${closeDay} 23:59까지`;

  let info = {
    head: created ? '접수 확인 메일을 보냈어요.' : '신청 이메일로 할인이 적용돼요.',
    body: optIn ? '구매 안내는 신청한 이메일로 딱 한 번 발송돼요.' : '구매 안내 메일을 받지 않아도 할인은 유지돼요.',
  };
  if (buyNow) info = { head: '아직 결제 전이에요.', body: '이용권을 구매하고 입금이 확인되면 바로 모험을 시작할 수 있어요.' };

  return (
    <View style={styles.gap32}>
      <PreregHead title={title} chip={buyNow ? '구매 가능' : '접수 완료'} />
      <OpenNotice title={notice.title} sub={notice.sub} />
      <TwoColumns
        narrowRight
        left={
          <>
            <PanelCard title="신청 내역" pad="record">
              <InfoRow label="신청 이메일" value={application.email} />
              <InfoRow label="프로그램" value="겨울방학 그림책 모험대 1기" />
              <InfoRow label="희망 이용권" value={product ? WINTER_PRICES[product].name : '정하지 않음'} />
              <InfoRow label="구매 기간" value={period} />
              <InfoRow label="이용 기간" value="이용권이 열린 날부터 한 달" />
              <InfoRow label="구매 안내 메일" value={optIn ? '한 번 받기' : '받지 않음'} />
              <Divider />
              <TotalRow label="오늘 결제한 금액" value="0원" />
            </PanelCard>
            <SkyBox head={info.head} body={info.body} strong />
          </>
        }
        right={
          <DonePriceCard
            product={product ?? 'BASIC'}
            button={main}
            links={
              manage ? (
                <>
                  <DoneLink label={member ? '안내 메일 설정' : '구매 안내 메일 설정'} onPress={onMail} strong />
                  <DoneLink label="사전 신청 취소" onPress={onCancel} strong />
                </>
              ) : null
            }
          />
        }
      />
    </View>
  );
}

/** 취소 전 확인(Figma 22513, PRE-06). 할인과 구매 안내 메일이 함께 사라진다는 걸 먼저 보인다. */
function CancelConfirmCard({
  application,
  cancel: request,
  onKeep,
  onCancelled,
  onReverify,
  canReapply,
}: {
  application: WinterPreregApplication;
  /** 회원은 DELETE /v1/winter-prereg/me, 비회원 조회는 POST /v1/winter-prereg/guest/cancel. */
  cancel: () => Promise<void>;
  onKeep: () => void;
  onCancelled: () => void;
  /** 비회원 열쇠가 지났을 때 이메일 인증을 다시 하러 간다. 회원은 없다. */
  onReverify?: () => void;
  /** 사전 신청 기간이라 취소해도 다시 신청할 수 있는지. 마감 뒤면 다시 못 받는다고 알린다. */
  canReapply: boolean;
}) {
  const [cancelling, setCancelling] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expired, setExpired] = useState(false);

  const cancel = async () => {
    setError(null);
    setCancelling(true);
    try {
      await request();
      onCancelled();
    } catch (failure) {
      const keyExpired = Boolean(onReverify) && statusOf(failure) === 400;
      setExpired(keyExpired);
      setError(keyExpired ? GUEST_KEY_EXPIRED : messageForError(failure, '신청을 취소하지 못했어요. 잠시 후 다시 시도해 주세요.'));
      setCancelling(false);
    }
  };

  return (
    <Card>
      <CardTitle
        chip={{ label: '취소 전 확인', tone: 'pink' }}
        title="사전신청을 취소할까요?"
        subtitle={`취소하면 이 이메일의 사전 신청 할인이 사라져요. 구매 안내 메일도 발송되지 않아요.${
          canReapply ? '' : '\n사전 신청이 마감돼서 취소한 뒤에는 다시 신청할 수 없어요.'
        }`}
      />
      <BasicRows application={application} />
      {error ? <StatusBanner variant="warning" label={error} /> : null}
      <View style={styles.gap10}>
        <CardButton label="신청 유지하기" onPress={onKeep} disabled={cancelling} />
        {expired && onReverify ? (
          <CardButton label="이메일 인증 다시 하기" variant="outline" onPress={onReverify} />
        ) : (
          <CardButton label="사전신청 취소하기" variant="outline" danger onPress={() => void cancel()} loading={cancelling} />
        )}
      </View>
    </Card>
  );
}

/** 취소 완료(Figma 22567). 마감 전이면 같은 자리에서 다시 신청할 수 있다. */
function CancelledCard({
  application,
  closesAt,
  canReapply,
  onApplyAgain,
  onProgram,
}: {
  application: WinterPreregApplication;
  /** 사전 신청 마감 시각(GET /v1/winter-prereg/status). 못 읽었으면 날짜 없이 안내한다. */
  closesAt: string | null;
  /** 사전 신청이 아직 열려 있는지. 마감 뒤(비회원 조회로 취소한 경우 등)에는 다시 신청 버튼을 숨긴다. */
  canReapply: boolean;
  onApplyAgain: () => void;
  onProgram: () => void;
}) {
  const until = formatWinterDay(closesAt, 'close');
  return (
    <Card>
      <CardTitle
        chip={{ label: '취소 완료', tone: 'pink' }}
        title="신청을 취소했어요"
        subtitle={
          !canReapply
            ? '사전 신청은 마감됐어요. 그림책 모험대는 정가로 구매할 수 있어요.'
            : until
              ? `${until}까지 다시 신청할 수 있어요.`
              : '사전 신청 기간에는 다시 신청할 수 있어요.'
        }
      />
      <BasicRows application={application} />
      <View style={styles.gap10}>
        {canReapply ? <CardButton label="다시 사전신청하기" onPress={onApplyAgain} /> : null}
        <CardButton label="프로그램으로 돌아가기" variant="outline" onPress={onProgram} />
      </View>
    </Card>
  );
}

/**
 * 할인 구매 안내 메일 수신 바꾸기(Figma 22621). 회원과 비회원 조회(열쇠)가 같이 쓴다.
 * 메일을 끊어도 할인 자격은 그대로라는 걸 같이 알려 준다. 입금 안내 같은 주문 메일은 이 설정과 상관없이 간다.
 */
function MailCard({
  save: request,
  optIn,
  onChanged,
  onClose,
  onReverify,
}: {
  /** 회원은 PATCH /v1/winter-prereg/me, 비회원 조회는 POST /v1/winter-prereg/guest/mail. */
  save: (optIn: boolean) => Promise<WinterPreregMe>;
  optIn: boolean;
  onChanged: (application: WinterPreregApplication) => void;
  onClose: () => void;
  /** 비회원 열쇠가 지났을 때 이메일 인증을 다시 하러 간다. 회원은 없다. */
  onReverify?: () => void;
}) {
  const sale = useWinterWindow();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expired, setExpired] = useState(false);

  const save = async () => {
    setError(null);
    setSaving(true);
    try {
      const result = await request(!optIn);
      if (result.application) onChanged(result.application);
      else onClose();
    } catch (failure) {
      const keyExpired = Boolean(onReverify) && statusOf(failure) === 400;
      setExpired(keyExpired);
      setError(keyExpired ? GUEST_KEY_EXPIRED : messageForError(failure, '메일 설정을 바꾸지 못했어요. 잠시 후 다시 시도해 주세요.'));
      setSaving(false);
    }
  };

  return (
    <Card>
      <CardTitle
        chip={{ label: '메일 설정', tone: 'sky' }}
        title={optIn ? '구매 안내 메일을 그만 받을까요?' : '구매 안내를 메일로 받을까요?'}
        subtitle={
          optIn
            ? '지금은 할인가와 구매 링크를 한 번 받아요.\n메일을 받지 않아도 할인은 유지돼요.'
            : `${sale.open ? '' : `${formatWinterDay(sale.opensAt)}에 `}할인가와 구매 링크를 이메일로 한 번 보내 드려요.\n광고 메일을 받지 않아도 할인은 유지돼요.`
        }
      />
      {error ? <StatusBanner variant="warning" label={error} /> : null}
      <View style={styles.gap10}>
        {expired && onReverify ? (
          <CardButton label="이메일 인증 다시 하기" onPress={onReverify} />
        ) : (
          <CardButton label={optIn ? '메일 받지 않기' : '동의하고 한 번 받기'} onPress={() => void save()} loading={saving} />
        )}
        <CardButton label={optIn ? '그대로 받기' : '받지 않기'} variant="outline" onPress={onClose} disabled={saving} />
      </View>
    </Card>
  );
}

/** 회원·비회원 신청 본문 공통. 폼은 이용권을 골라야 보내지만 타입상 비어 있으면 UNDECIDED로 둔다. 경로 칸은 winter-entry.ts가 정한 값을 싣는다. */
function submitBody(product: WinterPreregProduct | null, mail: boolean): WinterPreregSubmitInput {
  const entry = winterPreregEntryBody();
  return { product: product ?? 'UNDECIDED', privacyAgreed: true, purchaseMailOptIn: mail, entryFrom: entry.entryFrom, utmSource: entry.utmSource };
}

/** 비회원 열쇠(30분)가 지났을 때. 서버도 400으로 같은 뜻을 돌려준다. */
const GUEST_KEY_EXPIRED = '확인 시간이 지났어요. 이메일 인증을 다시 해 주세요.';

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
  brand: { color: C.purple600 },
  hidden: { display: 'none' },
  gap4: { gap: 4 },
  gap8: { gap: 8 },
  gap10: { gap: 10 },
  gap24: { gap: 24 },
  gap32: { gap: 32 },
  // 신청 영역. 좁은 화면은 카드 하나를 가운데에, 넓은 화면은 1232 폭 2단(Figma PRE-01B py 40, gap 32).
  apply: { width: '100%', maxWidth: 560 + 48, alignSelf: 'center', paddingHorizontal: 24, paddingVertical: 40, gap: 16 },
  // 시안 본문 py 40. 돌아가기 링크가 아래 24를 더 띄워 머리말까지 56이다(PRE-01B).
  applyWide: { maxWidth: 1232 + 48, paddingVertical: 40, gap: 32 },
  applyPhone: { paddingHorizontal: 20, paddingVertical: 16 },
  // 카드 하나짜리 상태(취소·마감·메일 설정 등)는 768 폭 가운데.
  applyCardWide: { maxWidth: 768 + 48 },
  applyColumn: { width: '100%' },
  loading: { paddingVertical: 48, alignItems: 'center' },
  sheet: { gap: 17, paddingHorizontal: 22, paddingVertical: 26, borderRadius: 20, borderWidth: 1, borderColor: C.neutral200, backgroundColor: C.white },
  // 사전 신청 개인정보 동의 전문(PRE-01A). 넓은 화면은 왼쪽 칸 카드와 같은 모양.
  sheetLg: { gap: 22, paddingHorizontal: 40, paddingVertical: 32, borderRadius: 32, borderColor: C.neutral300 },
  links: { flexDirection: 'row', justifyContent: 'center', gap: 40, flexWrap: 'wrap', paddingVertical: 4 },
  // 비회원 이메일 입력칸은 흰 바탕(시안 PRE-02). 인증을 마치면 읽기 전용 Neutral 50으로 돌아간다.
  inputWhite: { backgroundColor: C.white },
});
