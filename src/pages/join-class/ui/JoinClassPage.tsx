import { useEffect, useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import { useNavigate, useSearchParams } from 'react-router-dom';

import { ErrorState, LoadingState } from '@/shared/ui';
import { messageForError } from '@/shared/api';
import { teacherTitle, useBackOr, withParticle } from '@/shared/lib';
import { betaErrorCode, trackBetaEvent } from '@/entities/analytics';
import {
  homePathFor,
  joinExistingClass,
  listClassMemberships,
  listClassRosterByCode,
  previewClassByCode,
  requestClassLink,
  useAuth,
  type ClassMembershipResponse,
  type ClassPreview,
} from '@/entities/auth';
import { BirthYearChips, listChildren, useChildren, type Child } from '@/entities/child';
import {
  ClassLinkBanner,
  ClassLinkButton,
  ClassLinkCard,
  ClassLinkStage,
  ClassLinkTextLink,
  DigitBoxes,
  Seat,
  SeatGrid,
  maskName,
} from '@/widgets/class-link';

import { clearJoinClaim, resolveJoinClaim, sessionStore } from '../model/join-claim';
import {
  DUPLICATE_CHILD_MESSAGE,
  USED_CLAIM_MESSAGE,
  childIdsInClass,
  claimJoinFailure,
  isClassCode,
  normalizeClassCode,
  phoneCheckFailure,
  rosterSeats,
  type PhoneCheckFailure,
  type RosterSeat,
} from '../model/join-flow';
import { ChoiceCard, ClassPreviewBox, PickedSeatRow, PillField, RequestHint, SummaryRow, joinStyles } from './JoinSteps';

const NEW_CHILD = 'new';
/** 반 코드를 치는 동안 글자마다 조회하지 않는다. */
const PREVIEW_DELAY_MS = 300;
const NOT_FOUND_MESSAGE = '반 코드를 찾을 수 없어요. 선생님께 받은 코드를 다시 확인해 주세요.';

type PreviewState =
  | { code: string; status: 'loading' }
  | { code: string; status: 'ready'; preview: ClassPreview }
  | { code: string; status: 'error'; message: string };

/**
 * 반 초대 링크(`/join?code=반코드`) - 반 연동 시안 4-9(PJ-01~05, PJ-E1~E3).
 * 1. PJ-01 반 코드를 확인한다(링크로 오면 채워져 있다). 가입 전이면 가입·로그인으로 보낸다.
 * 2. PJ-02 로그인한 보호자는 출석표에서 우리 아이 자리를 고른다. 다른 아이 이름은 가운데 글자를 가린다.
 * 3. PJ-03 어느 아이 프로필에 이을지 고른다(같은 아이 / 다른 아이).
 * 4. PJ-04 선생님이 뒷자리를 적어 둔 아이면 보호자 연락처 뒤 4자리를 넣는다. 여러 번 다르면 선생님께 연결을 요청한다.
 *    시안의 동의 두 줄(법정대리인·음성 연구)은 보호자 온보딩에서 계정 단위로 이미 받아서 여기서 다시 받지 않는다.
 * 5. PJ-05 연결 완료.
 * 체험 모드 QR(claim)로 왔으면 자리 고르기와 뒷자리 없이 그날 읽은 학생에 곧장 잇는다.
 */
export function JoinClassPage() {
  const [searchParams] = useSearchParams();
  const urlCode = normalizeClassCode(searchParams.get('code') ?? '');
  const claimParam = searchParams.get('claim');
  // 체험 모드 QR의 연결 코드 - 가입을 거쳐 claim 없이 돌아와도 이 탭에 둔 값을 쓴다.
  const claim = useMemo(() => (urlCode ? resolveJoinClaim(urlCode, claimParam, sessionStore()) : null), [urlCode, claimParam]);
  return <ClassInvite key={urlCode} initialCode={urlCode} claim={claim} />;
}

type Step = 'code' | 'seat' | 'profile' | 'phone' | 'requested' | 'done';

function ClassInvite({ initialCode, claim: urlClaim }: { initialCode: string; claim: string | null }) {
  const navigate = useNavigate();
  const goBack = useBackOr('/');
  const { state, logout, setSession } = useAuth();
  const { reload: reloadChildren } = useChildren();
  const [codeInput, setCodeInput] = useState(initialCode);
  const code = normalizeClassCode(codeInput);
  /** 연결을 마쳤거나 이미 쓴 체험 QR이라 출석표로 넘어갔으면 claim을 더 쓰지 않는다. */
  const [claimDropped, setClaimDropped] = useState(false);
  // claim은 링크의 반 코드에 묶여 있다 - 코드를 바꿔 적으면 쓰지 않는다.
  const claim = code === initialCode && !claimDropped ? urlClaim : null;
  const [attempt, setAttempt] = useState(0);
  const [load, setLoad] = useState<PreviewState | null>(null);
  const [step, setStep] = useState<Step>('code');

  const [roster, setRoster] = useState<{ code: string; seats: RosterSeat[] } | null>(null);
  /** 출석표에서 고른 자리. null이면 "우리 아이가 없어요"(이름으로 잇거나 새로 올린다). */
  const [seat, setSeat] = useState<RosterSeat | null>(null);
  const [children, setChildren] = useState<Child[] | null>(null);
  const [childrenError, setChildrenError] = useState<string | null>(null);
  const [childrenAttempt, setChildrenAttempt] = useState(0);
  /** 보호자 아이들이 들어가 있는 반 - 이 반에 이미 있는 아이 프로필은 고를 수 없게 뺀다. */
  const [memberships, setMemberships] = useState<ClassMembershipResponse[]>([]);
  /** 서버가 "이미 이 반에 있다"(409)고 알려 준 프로필 - 이름으로 못 맞춘 경우를 보탠다. */
  const [rejectedChildIds, setRejectedChildIds] = useState<string[]>([]);
  /** null이면 고를 수 있는 첫 아이를 쓰고, 없으면 새 프로필을 만든다. */
  const [profile, setProfile] = useState<string | null>(null);
  /** 이미 쓴 체험 QR - 연결 대신 출석표로 안내한다. */
  const [usedClaim, setUsedClaim] = useState(false);
  const [childName, setChildName] = useState('');
  const [childBirthYear, setChildBirthYear] = useState<number>(() => new Date().getFullYear() - 6);
  const [digits, setDigits] = useState('');
  const [phoneFailure, setPhoneFailure] = useState<PhoneCheckFailure | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [joined, setJoined] = useState<{ childName: string; homePath: string } | null>(null);

  const validCode = isClassCode(code);
  const isParent = state.status === 'authenticated' && state.user.role === 'PARENT';
  const token = state.status === 'authenticated' ? state.token : null;

  useEffect(() => {
    if (!validCode) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      previewClassByCode(code)
        .then((preview) => {
          if (!cancelled) setLoad({ code, status: 'ready', preview });
        })
        .catch((failure: unknown) => {
          void trackBetaEvent('class_join', { step: 'error', via: 'invite_link', error_code: betaErrorCode(failure) });
          const status = (failure as { status?: unknown } | null)?.status;
          if (!cancelled) {
            setLoad({
              code,
              status: 'error',
              message: status === 404 ? NOT_FOUND_MESSAGE : messageForError(failure, '반 초대를 확인하지 못했어요.'),
            });
          }
        });
    }, code === initialCode ? 0 : PREVIEW_DELAY_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [code, validCode, initialCode, attempt]);

  // 출석표 - 명단을 못 불러오면 예전처럼 아이 이름으로 잇는다(연결 자체는 막지 않는다).
  useEffect(() => {
    if (step !== 'seat' || !validCode || claim) return;
    let cancelled = false;
    listClassRosterByCode(code)
      .then((entries) => {
        if (!cancelled) setRoster({ code, seats: rosterSeats(entries) });
      })
      .catch(() => {
        if (!cancelled) setRoster({ code, seats: [] });
      });
    return () => {
      cancelled = true;
    };
  }, [step, code, validCode, claim]);

  useEffect(() => {
    if (!isParent || !token) return;
    let cancelled = false;
    // 반 목록은 고를 수 없는 프로필을 빼는 데만 쓴다. 못 불러와도 연결은 막지 않는다(서버가 409로 한 번 더 막는다).
    Promise.all([listChildren(token), listClassMemberships(token).catch((): ClassMembershipResponse[] => [])])
      .then(([list, joinedClasses]) => {
        if (cancelled) return;
        setChildren(list);
        setMemberships(joinedClasses);
      })
      .catch((failure: unknown) => {
        // 목록을 못 불러왔는데 "아이 없음"으로 보면 이미 있는 아이를 또 만들게 된다 - 오류로 보이고 다시 시도하게 한다.
        if (!cancelled) setChildrenError(messageForError(failure, '아이 정보를 불러오지 못했어요.'));
      });
    return () => {
      cancelled = true;
    };
  }, [isParent, token, childrenAttempt]);

  const preview: PreviewState | null = validCode ? (load?.code === code ? load : { code, status: 'loading' }) : null;
  const readyPreview = preview?.status === 'ready' ? preview.preview : null;
  const seats = roster?.code === code ? roster.seats : null;

  if (state.status === 'loading') {
    return (
      <ClassLinkStage title="반 초대를 확인하고 있어요">
        <LoadingState label="반 초대를 확인하는 중이에요…" />
      </ClassLinkStage>
    );
  }

  // ── PJ-01 · PJ-E1 반 코드 ───────────────────────────────────────────────
  if (step === 'code' || !readyPreview) {
    const here = `/join?code=${encodeURIComponent(code)}`;
    let footer;
    let extra = null;
    if (state.status !== 'authenticated') {
      footer = (
        <>
          <ClassLinkButton
            label="처음이에요 · 계정 만들고 반에 들어가기"
            disabled={!readyPreview}
            onPress={() => navigate(`/?flow=sign-up&role=parent&classCode=${encodeURIComponent(code)}`)}
          />
          <ClassLinkButton
            label="이미 계정이 있어요 · 로그인하고 들어가기"
            variant="secondary"
            disabled={!readyPreview}
            onPress={() => navigate(`/?flow=sign-in&next=${encodeURIComponent(here)}`)}
          />
        </>
      );
    } else if (!isParent) {
      extra = (
        <ClassLinkBanner
          tone="info"
          title="반 초대 링크는 보호자 계정에서 열 수 있어요"
          body="지금은 보호자가 아닌 계정으로 로그인돼 있어요. 보호자에게 이 링크를 전달하거나, 보호자 계정으로 다시 열어 주세요."
        />
      );
      footer = (
        <>
          <ClassLinkButton label="내 홈으로" onPress={() => navigate(homePathFor(state.user))} />
          <ClassLinkButton label="로그아웃" variant="secondary" onPress={logout} />
        </>
      );
    } else {
      footer = (
        <ClassLinkButton
          label="우리 반 출석표 보기 →"
          disabled={!readyPreview}
          onPress={() => {
            setError(null);
            setStep(claim ? 'profile' : 'seat');
          }}
        />
      );
    }
    return (
      <ClassLinkStage
        title="선생님께 받은 반 코드를 입력해 주세요"
        subtitle="안내문 링크로 들어왔다면 코드가 이미 채워져 있어요."
        onBack={goBack}
        maxWidth={1020}
        footer={footer}
      >
        <ClassLinkCard style={joinStyles.cardGap}>
          <PillField
            label="반 코드"
            required
            value={codeInput}
            onChangeText={setCodeInput}
            placeholder="예: HS-4827"
            autoCapitalize="characters"
            invalid={preview?.status === 'error'}
          />
          {preview?.status === 'loading' ? <LoadingState compact label="반을 찾는 중이에요…" /> : null}
          {preview?.status === 'error' ? <ClassLinkBanner tone="error" title={preview.message} /> : null}
          {preview?.status === 'error' && preview.message !== NOT_FOUND_MESSAGE ? (
            <ClassLinkTextLink label="다시 확인하기" onPress={() => setAttempt((n) => n + 1)} />
          ) : null}
          {readyPreview ? <ClassPreviewBox preview={readyPreview} /> : null}
          {extra}
        </ClassLinkCard>
      </ClassLinkStage>
    );
  }

  const className = readyPreview.className;
  const parentToken = token ?? '';
  const homePath = state.status === 'authenticated' ? homePathFor(state.user) : '/';

  // ── PJ-05 연결됐어요 ─────────────────────────────────────────────────────
  if (step === 'done' && joined) {
    return (
      <ClassLinkStage
        title={`${withParticle(joined.childName, '과/와')} 연결됐어요!`}
        subtitle={`이제 ${className} 소식과 ${joined.childName}의 독서 리포트를 받아볼 수 있어요.`}
        maxWidth={1020}
        footer={<ClassLinkButton label="보호자 홈으로 →" onPress={() => navigate(joined.homePath, { replace: true })} />}
      >
        <ClassLinkCard style={joinStyles.cardGap}>
          <SummaryRow label="반" value={readyPreview.organizationName ? `${className} · ${readyPreview.organizationName}` : className} />
          {readyPreview.tutorDisplayName ? <SummaryRow label="선생님" value={teacherTitle(readyPreview.tutorDisplayName)} /> : null}
          <SummaryRow label="받는 리포트" value={`반 전체 소식 · ${joined.childName} 개인 리포트`} />
          <View style={joinStyles.divider} />
          <View style={joinStyles.avatarBox}>
            <View style={joinStyles.avatarText}>
              <Text style={joinStyles.avatarTitle}>{`${joined.childName} 아바타를 골라 볼까요?`}</Text>
              <Text style={joinStyles.avatarBody}>{`화면에서 ${withParticle(joined.childName, '을/를')} 더 친근하게 보여줄 수 있어요.`}</Text>
            </View>
            <ClassLinkButton label="아이 프로필 꾸미기" variant="secondary" onPress={() => navigate('/mypage/children')} />
          </View>
          <Text style={joinStyles.note}>반 연결은 마이페이지 &gt; 수업 연결에서 볼 수 있어요.</Text>
        </ClassLinkCard>
      </ClassLinkStage>
    );
  }

  // ── PJ-E3 선생님께 연결 요청을 보냈어요 ─────────────────────────────────
  if (step === 'requested' && seat) {
    return (
      <ClassLinkStage
        title="선생님께 연결 요청을 보냈어요"
        // 시안은 "다른 보호자가 이미 연결했다면"도 적었지만, 이미 연결된 아이는 출석표에 나오지 않아 이 화면까지 오지 않는다.
        subtitle="번호가 바뀌었다면 선생님이 확인해 드려요."
        maxWidth={1020}
        footer={<ClassLinkButton label="보호자 홈으로 →" onPress={() => navigate(homePath, { replace: true })} />}
      >
        <ClassLinkCard style={joinStyles.cardGap}>
          <PickedSeatRow className={className} seat={seat} caption="요청한 아이" />
          <RequestHint />
        </ClassLinkCard>
      </ClassLinkStage>
    );
  }

  // ── PJ-02 출석표 ─────────────────────────────────────────────────────────
  if (step === 'seat') {
    return (
      <ClassLinkStage
        title="우리 아이를 골라 주세요"
        subtitle={`${className} 출석표예요. 다른 아이를 위해 이름 가운데 글자는 가려서 보여드려요.`}
        onBack={() => setStep('code')}
        maxWidth={1440}
        footer={
          seats === null ? null : (
            <>
              {seats.length > 0 ? (
                <ClassLinkButton label="이 아이로 계속하기 →" disabled={!seat} onPress={() => setStep('profile')} />
              ) : null}
              <ClassLinkButton
                label={seats.length > 0 ? '우리 아이가 없어요' : '우리 아이 정보 적기 →'}
                variant={seats.length > 0 ? 'secondary' : 'primary'}
                onPress={() => {
                  setSeat(null);
                  setProfile(null);
                  setStep('profile');
                }}
              />
            </>
          )
        }
      >
        <ClassLinkCard style={joinStyles.cardGap}>
          {seats === null ? (
            <LoadingState compact label="출석표를 불러오는 중이에요…" />
          ) : seats.length === 0 ? (
            <Text style={joinStyles.body}>
              아직 출석표에 고를 아이가 없어요. 우리 아이 이름을 적으면 선생님 반에 올라가요.
            </Text>
          ) : (
            <>
              <View style={joinStyles.gridHead}>
                <Text style={joinStyles.gridTitle}>{`${className} · ${seats.length}명`}</Text>
                <Text style={joinStyles.note}>번호와 이름 첫·끝 글자로 찾아 주세요</Text>
              </View>
              <SeatGrid accessibilityLabel={`${className} 출석표`}>
                {seats.map((entry) => {
                  const picked = seat?.id === entry.id;
                  const masked = maskName(entry.name);
                  return (
                    <Seat
                      key={entry.id}
                      number={entry.number}
                      name={masked}
                      status={picked ? '우리 아이' : ''}
                      tone={picked ? 'selected' : 'waiting'}
                      onPress={() => {
                        setSeat(entry);
                        setDigits('');
                        setPhoneFailure(null);
                      }}
                      accessibilityLabel={`${entry.number}번 ${masked}${picked ? ', 우리 아이로 고름' : ''}`}
                    />
                  );
                })}
              </SeatGrid>
              {/* 시안 문구("이미 연결됐는지는 보이지 않아요")와 달리 서버는 연결된 아이를 출석표에서 뺀다 - 있는 그대로 적는다.
                  뒷자리 확인은 선생님이 번호를 적어 둔 아이만 하므로 그런 아이가 있을 때만 덧붙인다. */}
              <View style={joinStyles.notice}>
                <Text style={joinStyles.noticeText}>
                  {`이미 보호자가 연결된 아이는 출석표에 보이지 않아요.${
                    seats.some((entry) => entry.needsPhoneLast4) ? ' 고른 뒤에 보호자 연락처 뒤 4자리로 한 번 더 확인해요.' : ''
                  }`}
                </Text>
              </View>
            </>
          )}
        </ClassLinkCard>
      </ClassLinkStage>
    );
  }

  // 여기부터는 로그인한 보호자 - 아이 목록이 있어야 이을 프로필을 고른다.
  if (childrenError || children === null) {
    return (
      <ClassLinkStage title="어느 아이 프로필에 이을까요?" onBack={() => setStep(claim ? 'code' : 'seat')} maxWidth={1020}>
        {childrenError ? (
          <ErrorState
            message={childrenError}
            onRetry={() => {
              setChildrenError(null);
              setChildrenAttempt((n) => n + 1);
            }}
          />
        ) : (
          <LoadingState label="아이 정보를 불러오는 중이에요…" />
        )}
      </ClassLinkStage>
    );
  }

  // 이미 이 반에 있는 프로필은 다시 이을 수 없다(서버 409). 형제자매의 체험 QR이면 보통 새 프로필이 맞다.
  const inClassIds = childIdsInClass(children, memberships, readyPreview);
  for (const id of rejectedChildIds) inClassIds.add(id);
  const choosable = children.filter((child) => !inClassIds.has(child.id));
  const currentProfile =
    profile !== null && (profile === NEW_CHILD || choosable.some((child) => child.id === profile))
      ? profile
      : (choosable[0]?.id ?? NEW_CHILD);
  const isNew = currentProfile === NEW_CHILD;
  const pickedChild = choosable.find((child) => child.id === currentProfile) ?? null;
  // 새 프로필 이름 - 출석표에서 고른 자리가 있으면 그 이름, 없으면 보호자가 적은 이름.
  const newChildName = seat ? seat.name : childName.trim();
  const finalChildName = isNew ? newChildName : (pickedChild?.name ?? '아이');
  const profileBase = isNew
    ? { classCode: readyPreview.classCode, childName: newChildName, childBirthYear }
    : { classCode: readyPreview.classCode, childId: currentProfile };
  const needsPhone = !claim && seat !== null && seat.needsPhoneLast4;

  async function submit() {
    setError(null);
    setSubmitting(true);
    void trackBetaEvent('class_join', { step: 'attempt', via: 'invite_link' });
    try {
      const response = await joinExistingClass(parentToken, {
        ...profileBase,
        ...(claim ? { studentClaimCode: claim } : seat ? { rosterStudentId: seat.id } : {}),
        ...(needsPhone ? { guardianPhoneLast4: digits } : {}),
      });
      if (claim) {
        clearJoinClaim(sessionStore());
        // 주소와 방문 기록에 쓴 연결 코드를 남기지 않는다. 뒤로 가기·새로 고침으로 같은 QR을 다시 쓰면 404가 난다.
        setClaimDropped(true);
        navigate(`/join?code=${encodeURIComponent(profileBase.classCode)}`, { replace: true });
      }
      // 반 소속으로 기관 이용권이 생길 수 있어 응답의 사용자 정보로 세션을 갱신한다.
      setSession(response.token, response.user);
      void trackBetaEvent('class_join', { step: 'success', via: 'invite_link' });
      if (isNew) void reloadChildren();
      setJoined({ childName: finalChildName, homePath: homePathFor(response.user) });
      setStep('done');
    } catch (failure) {
      void trackBetaEvent('class_join', { step: 'error', via: 'invite_link', error_code: betaErrorCode(failure) });
      const phone = needsPhone ? phoneCheckFailure(failure) : null;
      const claimFailure = claimJoinFailure(failure, claim !== null);
      if (phone) {
        setPhoneFailure(phone);
      } else if (claimFailure === 'used-claim') {
        clearJoinClaim(sessionStore());
        setUsedClaim(true);
        setError(USED_CLAIM_MESSAGE);
      } else if (claimFailure === 'duplicate-child' && !isNew) {
        setRejectedChildIds((ids) => [...ids, currentProfile]);
        setProfile(NEW_CHILD);
        setError(DUPLICATE_CHILD_MESSAGE);
      } else {
        setError(messageForError(failure, '반에 들어가지 못했어요. 잠시 후 다시 시도해 주세요.'));
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function sendRequest() {
    if (!seat) return;
    setError(null);
    setSubmitting(true);
    try {
      await requestClassLink(parentToken, { ...profileBase, rosterStudentId: seat.id });
      if (isNew) void reloadChildren();
      setStep('requested');
    } catch (failure) {
      setError(messageForError(failure, '연결 요청을 보내지 못했어요. 잠시 후 다시 시도해 주세요.'));
    } finally {
      setSubmitting(false);
    }
  }

  // ── PJ-04 · PJ-E2 보호자 연락처 뒤 4자리 ─────────────────────────────────
  if (step === 'phone' && seat) {
    const locked = phoneFailure?.kind === 'locked';
    return (
      <ClassLinkStage
        title="보호자 연락처 뒤 4자리를 입력해 주세요"
        subtitle="선생님이 등록한 번호와 같으면 우리 아이와 연결돼요."
        onBack={() => setStep('profile')}
        maxWidth={1020}
        footer={
          phoneFailure ? (
            <>
              {locked ? null : (
                <ClassLinkButton
                  label="다시 입력하기"
                  onPress={() => {
                    setDigits('');
                    setPhoneFailure(null);
                  }}
                />
              )}
              <ClassLinkButton
                label="선생님께 연결 요청하기"
                variant={locked ? 'primary' : 'secondary'}
                loading={submitting}
                onPress={() => void sendRequest()}
              />
            </>
          ) : (
            <ClassLinkButton
              label="연결하기 →"
              loading={submitting}
              disabled={!/^\d{4}$/.test(digits)}
              onPress={() => void submit()}
            />
          )
        }
      >
        <ClassLinkCard style={joinStyles.cardGap}>
          <PickedSeatRow
            className={className}
            seat={seat}
            caption="고른 아이"
            action={<ClassLinkTextLink label="다시 고르기" onPress={() => setStep('seat')} />}
          />
          <DigitBoxes
            value={digits}
            onChange={(next) => {
              setDigits(next);
              if (phoneFailure?.kind === 'mismatch') setPhoneFailure(null);
            }}
            invalid={phoneFailure !== null}
            onSubmit={() => {
              if (/^\d{4}$/.test(digits) && !phoneFailure) void submit();
            }}
          />
          {phoneFailure ? <ClassLinkBanner tone="error" title={phoneFailure.message} /> : null}
          {error ? <ClassLinkBanner tone="error" title={error} /> : null}
          <Text style={joinStyles.note}>
            {phoneFailure ? '번호가 바뀌었다면 선생님께 연결을 요청해 주세요.' : '번호 뒷자리는 연결을 확인하는 데만 써요.'}
          </Text>
        </ClassLinkCard>
      </ClassLinkStage>
    );
  }

  // ── 이미 쓴 체험 QR ─────────────────────────────────────────────────────
  if (usedClaim) {
    return (
      <ClassLinkStage
        title="이미 연결에 쓴 QR이에요"
        subtitle="체험 QR 하나로는 아이 한 명만 연결할 수 있어요."
        maxWidth={1020}
        footer={
          <>
            <ClassLinkButton
              label="출석표에서 아이 고르기 →"
              onPress={() => {
                setUsedClaim(false);
                setError(null);
                setClaimDropped(true);
                setProfile(null);
                navigate(`/join?code=${encodeURIComponent(readyPreview.classCode)}`, { replace: true });
                setStep('seat');
              }}
            />
            <ClassLinkButton label="보호자 홈으로" variant="secondary" onPress={() => navigate(homePath, { replace: true })} />
          </>
        }
      >
        <ClassLinkCard style={joinStyles.cardGap}>
          <ClassLinkBanner tone="info" title={USED_CLAIM_MESSAGE} />
        </ClassLinkCard>
      </ClassLinkStage>
    );
  }

  // ── PJ-03 어느 아이 프로필에 이을까요 ───────────────────────────────────
  const seatLabel = seat ? `${className} ${seat.number}번 어린이` : `${className} 우리 아이`;
  const canContinue = !submitting && (!isNew || newChildName.length > 0);
  const subtitle =
    choosable.length === 1
      ? `등록해 둔 프로필이 ${withParticle(seatLabel, '과/와')} 같은 아이인지 확인해 주세요.`
      : choosable.length > 1
        ? `등록한 프로필 중 ${withParticle(seatLabel, '과/와')} 같은 아이를 골라 주세요.`
        : `${seatLabel} 프로필을 새로 만들어요. 출생연도를 골라 주세요.`;
  return (
    <ClassLinkStage
      title={choosable.length > 0 ? '등록한 아이와 같은 아이인가요?' : '우리 아이 프로필을 만들어요'}
      subtitle={claim ? `체험 때 읽은 기록과 이어져요. ${subtitle}` : subtitle}
      onBack={() => setStep(claim ? 'code' : 'seat')}
      maxWidth={1020}
      footer={
        <ClassLinkButton
          label={needsPhone ? '계속하기 →' : '연결하기 →'}
          loading={submitting}
          disabled={!canContinue}
          onPress={() => {
            if (needsPhone) {
              setError(null);
              setStep('phone');
            } else {
              void submit();
            }
          }}
        />
      }
    >
      <ClassLinkCard style={joinStyles.cardGap}>
        {choosable.length > 0 ? (
          <View accessibilityRole="radiogroup" accessibilityLabel="반에 이을 아이 프로필" style={joinStyles.choices}>
            {choosable.map((child) => (
              <ChoiceCard
                key={child.id}
                title={choosable.length === 1 ? '같은 아이예요' : `${child.name}${child.birthYear ? ` · ${child.birthYear}년생` : ''}`}
                body={`${child.name} 프로필에 ${withParticle(className, '을/를')} 연결해요. 읽은 기록도 그대로 남아요.`}
                selected={currentProfile === child.id}
                onPress={() => setProfile(child.id)}
              />
            ))}
            <ChoiceCard
              title="다른 아이예요"
              body={`${className} 아이 프로필을 새로 만들어요.`}
              selected={isNew}
              onPress={() => setProfile(NEW_CHILD)}
            />
          </View>
        ) : null}
        {isNew && !seat ? (
          <PillField label="아이 이름 또는 별명" required value={childName} onChangeText={setChildName} placeholder="예: 민서" />
        ) : null}
        {isNew ? <BirthYearChips value={childBirthYear} onChange={setChildBirthYear} minAge={3} maxAge={12} /> : null}
        {error ? <ClassLinkBanner tone="error" title={error} /> : null}
        {inClassIds.size > 0 ? (
          <Text style={joinStyles.note}>이미 이 반에 연결된 아이 프로필은 목록에서 뺐어요.</Text>
        ) : null}
        <Text style={joinStyles.note}>나중에 마이페이지 › 아이 관리에서 바꿀 수 있어요.</Text>
      </ClassLinkCard>
    </ClassLinkStage>
  );
}
