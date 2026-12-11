import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { useNavigate, useLocation } from 'react-router-dom';

import {
  AppNavShell,
  BrandLockup,
  SafeAreaView,
  semanticColors,
  StatusBanner,
  StoryCard,
  storybookTheme,
  type IconName,
} from '@/shared/ui';
import { NotificationBell } from '@/features/notification-center';
import { OrgGuardianAckWeb } from '@/features/terms-consent';
import {
  CONSENT_VERSION,
  createOrganization,
  dashboardNavItems,
  fetchEntitlement,
  isFreeAccess,
  useAuth,
  type EntitlementResponse,
  type UserSummary,
} from '@/entities/auth';
import { messageForError } from '@/shared/api';
import { BETA_OPEN_ACCESS_NOTICE, FREE_ACCESS_NOTICE, subscriptionStatusLabel } from '@/shared/config';
import { InstitutionSearch } from '@/features/institution-search';
import { HomeGreetingCard, HomeListRow, HomeSection, timeOfDayGreeting } from '@/features/home-section';
import { listStories, unlockStateFor, type StoryCatalogEntry } from '@/entities/story';
import { storyDestination } from '@/features/story-library';
import { INSTITUTION_KIND_LABEL, type PublicInstitution } from '@/entities/public-institution';
import { useBackOr } from '@/shared/lib';
import {
  RoleStepBox,
  RoleStepButton,
  RoleStepError,
  RoleStepField,
  RoleStepHeading,
  RoleStepLayout,
} from '@/widgets/role-step-layout';

/**
 * DIRECTOR 홈("/organization"). 기관이 없으면 기관 등록, 있으면 대시보드를 보여 준다 - 한 방향으로만
 * 진행하는 두 단계라 라우트를 나누지 않았다. 비로그인 방문자는 /signup?role=organization으로 보낸다.
 * 방금 등록을 마쳤으면 대시보드 앞에 접수 화면(ORG-S3)을 한 번 보여 준다.
 */
export function OrganizationSignupPage() {
  const { state } = useAuth();
  const [registered, setRegistered] = useState<RegisteredOrganization | null>(null);

  if (state.status === 'loading') {
    return (
      <SafeAreaView style={styles.loadingContainer}>
        <View style={styles.centered}>
          <ActivityIndicator color={storybookTheme.color.primary} />
        </View>
      </SafeAreaView>
    );
  }
  if (state.status === 'authenticated' && state.user.role === 'DIRECTOR') {
    if (state.user.organizationId && registered) {
      return <RegisteredStep registered={registered} onDone={() => setRegistered(null)} />;
    }
    return state.user.organizationId ? (
      <ClassManagementStep token={state.token} organizationId={state.user.organizationId} user={state.user} />
    ) : (
      <CreateOrganizationStep token={state.token} user={state.user} onRegistered={setRegistered} />
    );
  }
  if (state.status === 'authenticated') {
    return <Redirect to="/" />;
  }
  return <Redirect to="/signup?role=organization" />;
}

type RegisteredOrganization = { name: string; contact: string | null };

function Redirect({ to }: { to: string }) {
  const navigate = useNavigate();
  useEffect(() => {
    navigate(to, { replace: true });
  }, [navigate, to]);
  return null;
}

/**
 * 기관 등록(시안 09 · 기관 등록과 운영자 권한 확인). 두 단계로 나눈다.
 *   - info(ORG-S1): 공공데이터 유치원·어린이집 목록에서 고르거나(기본), 목록에 없으면 이름을 직접 입력한다. 기관 유형은 선택.
 *   - confirm(ORG-S2): 신청 기관과 담당자 연락처를 확인하고, 보호자 동의 확인을 체크한 뒤 등록한다.
 * 목록에서 고른 기관은 서버가 그 이름으로 등록하고, 이미 다른 원장님이 등록한 곳이면 고를 수 없게 막는다.
 */
function CreateOrganizationStep({
  token,
  user,
  onRegistered,
}: {
  token: string;
  user: UserSummary;
  onRegistered: (registered: RegisteredOrganization) => void;
}) {
  const goBack = useBackOr('/mypage');
  const { setSession } = useAuth();
  const [step, setStep] = useState<'info' | 'confirm'>('info');
  const [mode, setMode] = useState<'search' | 'manual'>('search');
  const [picked, setPicked] = useState<PublicInstitution | null>(null);
  const [name, setName] = useState('');
  const [institutionType, setInstitutionType] = useState('');
  // 원아 보호자 동의 확인(필수, A5) - 기관 단위로 남는다.
  const [guardianAck, setGuardianAck] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // 시안처럼 다음 버튼은 늘 켜 두고, 빠진 것이 있으면 누른 뒤에 알린다.
  const [nameError, setNameError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const pickedTaken = picked?.registered === true;
  const organizationName = mode === 'search' && picked ? picked.name : name.trim();
  const canContinue = mode === 'search' ? Boolean(picked) && !pickedTaken : name.trim().length > 0;
  const contact = user.email ?? null;

  const onSubmit = useCallback(async () => {
    if (!guardianAck) {
      setError('원아 보호자 동의 확인에 체크해 주세요.');
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const type = institutionType.trim();
      const response = await createOrganization(token, {
        name: organizationName,
        guardianConsentAck: guardianAck,
        consentVersion: CONSENT_VERSION,
        publicInstitutionId: mode === 'search' && picked ? picked.id : null,
        ...(type ? { institutionType: type } : {}),
      });
      onRegistered({ name: organizationName, contact });
      setSession(response.token, response.user);
    } catch (failure) {
      setError(messageForError(failure, '기관을 등록하지 못했어요. 잠시 후 다시 시도해 주세요.'));
      setSubmitting(false);
    }
  }, [token, mode, picked, organizationName, institutionType, guardianAck, contact, onRegistered, setSession]);

  if (step === 'confirm') {
    return (
      <RoleStepLayout
        eyebrow="관리자 · 기관 등록"
        title={'운영자 권한을\n확인해 주세요'}
        description="기관 정보와 담당자 정보를 확인한 뒤 등록을 요청할 수 있어요."
        onBack={() => setStep('info')}
        backLabel="기관 정보 수정"
        footer={
          <>
            <RoleStepButton
              label={submitting ? '등록하는 중…' : '등록 요청하기'}
              onPress={() => {
                void onSubmit();
              }}
              loading={submitting}
            />
            <RoleStepButton label="기관 정보 수정" variant="secondary" onPress={() => setStep('info')} />
          </>
        }
      >
        <RoleStepHeading>등록 요청 정보</RoleStepHeading>
        <RoleStepField label="신청 기관" value={organizationName} editable={false} />
        <RoleStepField
          label="담당자 이메일"
          value={contact ?? ''}
          placeholder="가입한 이메일이 없어요"
          editable={false}
        />
        <OrgGuardianAckWeb
          checked={guardianAck}
          onChange={(next) => {
            setGuardianAck(next);
            if (next) setError(null);
          }}
        />
        {/* 시안 문구는 "운영자 권한 확인이 끝나면"이지만 지금은 별도 심사 없이 바로 등록된다. 실제 동작대로 적었다. */}
        <RoleStepBox
          variant="note"
          title="확인 결과 안내"
          body="등록을 요청하면 바로 기관 관리 화면을 사용할 수 있어요."
        />
        {error ? <RoleStepError message={error} /> : null}
      </RoleStepLayout>
    );
  }

  return (
    <RoleStepLayout
      eyebrow="관리자 · 가입 2단계"
      title={'운영하는 기관을\n등록해 주세요'}
      description="기관 등록을 마치면 선생님과 반을 관리할 수 있어요."
      onBack={goBack}
      footer={
        <>
          <RoleStepButton
            label="운영자 권한 확인"
            onPress={() => {
              setError(null);
              if (!canContinue) {
                setNameError(
                  mode === 'manual'
                    ? '기관 이름을 입력해 주세요.'
                    : pickedTaken
                      ? '이미 등록된 기관은 고를 수 없어요.'
                      : '목록에서 기관을 골라 주세요.',
                );
                return;
              }
              setNameError(null);
              setStep('confirm');
            }}
          />
          <RoleStepButton label="계정 만들기로 돌아가기" variant="secondary" onPress={goBack} />
        </>
      }
    >
      <RoleStepHeading>기관 기본 정보</RoleStepHeading>
      {mode === 'search' ? (
        <View style={styles.searchField}>
          <Text style={styles.searchLabel}>
            기관 이름<Text style={styles.required}> *</Text>
          </Text>
          <InstitutionSearch
            token={token}
            selectedId={picked?.id ?? null}
            size="lg"
            onSelect={(institution) => {
              setPicked(institution);
              setError(null);
              setNameError(null);
              // 목록에서 고르면 유형을 그 종류로 채운다. 직접 적은 값이 있으면 두고.
              if (!institutionType.trim()) setInstitutionType(INSTITUTION_KIND_LABEL[institution.kind]);
            }}
            badgeFor={(institution) => (institution.registered ? '이미 등록됨' : null)}
          />
          {picked ? (
            pickedTaken ? (
              <StatusBanner
                variant="warning"
                label="이미 다른 관리자가 등록한 기관이에요."
                body="그 기관의 관리자에게 선생님 초대를 받거나, 잘못 등록됐다면 고객센터로 알려 주세요."
              />
            ) : (
              <StatusBanner
                variant="info"
                label={`${picked.name}(${INSTITUTION_KIND_LABEL[picked.kind]})으로 등록해요`}
                body={picked.address ?? undefined}
              />
            )
          ) : null}
          {nameError ? <RoleStepError message={nameError} /> : null}
          <InlineLink
            label="목록에 없어요 · 이름 직접 입력하기"
            onPress={() => {
              setMode('manual');
              setError(null);
              setNameError(null);
            }}
          />
        </View>
      ) : (
        <View style={styles.searchField}>
          <RoleStepField
            label="기관 이름"
            required
            value={name}
            onChangeText={(value) => {
              setName(value);
              if (nameError) setNameError(null);
            }}
            placeholder="기관 이름을 검색하거나 직접 입력해 주세요"
            errorText={nameError ?? undefined}
          />
          <InlineLink
            label="유치원·어린이집 목록에서 찾기"
            onPress={() => {
              setMode('search');
              setError(null);
              setNameError(null);
            }}
          />
        </View>
      )}
      <RoleStepField
        label="기관 유형"
        value={institutionType}
        onChangeText={setInstitutionType}
        placeholder="예: 유치원, 어린이집, 학원"
        maxLength={40}
      />
      <RoleStepBox
        variant="note"
        title="운영자 권한 확인"
        body="기관을 대표해 등록할 수 있는 담당자인지 확인하는 단계가 이어집니다."
      />
    </RoleStepLayout>
  );
}

/** 입력칸 아래 작은 전환 링크(검색 ↔ 직접 입력). 카드 글자 크기(18)에 맞춘 보라 굵은 글자. */
function InlineLink({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} hitSlop={8} style={styles.inlineLink}>
      {({ pressed }) => <Text style={[styles.inlineLinkText, pressed && styles.inlineLinkPressed]}>{label}</Text>}
    </Pressable>
  );
}

/** 등록을 마친 직후(ORG-S3). "홈으로 돌아가기"를 누르면 관리자 홈(대시보드)으로 넘어간다. */
function RegisteredStep({ registered, onDone }: { registered: RegisteredOrganization; onDone: () => void }) {
  const navigate = useNavigate();
  return (
    <RoleStepLayout
      eyebrow="관리자 · 접수 완료"
      title={'기관 등록을\n마쳤어요'}
      description="이제 선생님을 초대하고 반을 만들 수 있어요."
      onBack={onDone}
      backLabel="홈으로 돌아가기"
      footer={
        <>
          <RoleStepButton label="홈으로 돌아가기" onPress={onDone} />
          <RoleStepButton
            label="기관 정보 보기"
            variant="secondary"
            onPress={() => navigate('/organization/subscription')}
          />
        </>
      }
    >
      <RoleStepBox
        variant="summary"
        title="등록 완료"
        body={registered.contact ? `${registered.name} · ${registered.contact}` : registered.name}
      />
    </RoleStepLayout>
  );
}

/** 관리자 홈의 바로가기 - IA "관리자"의 각 화면. 가장 자주 쓰는 반/학생 관리가 맨 위. */
const DIRECTOR_SHORTCUTS: Array<{ title: string; body: string; icon: IconName; path: string }> = [
  { title: '반/학생 관리', body: '반을 만들고 담임 선생님을 배정하고 학생 명단을 확인해요.', icon: 'graduationCap', path: '/organization/classes' },
  { title: '선생님 관리', body: '소속 선생님을 초대하고, 선생님이 보낸 소속 신청을 수락해요.', icon: 'users', path: '/organization/tutors' },
  { title: '리포트', body: '이용 현황과 반별 활동을 보고, 수업 기록은 개별 리포트로 열어 봐요.', icon: 'report', path: '/organization/reports' },
  { title: '이용권', body: '기관 이용권 상태와 활성 이용 범위를 확인해요.', icon: 'shield', path: '/organization/subscription' },
];

/**
 * 기관 등록 이후의 관리자 홈 - 보호자 홈(/parent)과 같은 생김새(상단 바 → 인사 카드 → "더 보기"가 달린 섹션).
 * 인사 카드에 이용권 상태, 그 아래 관리 화면 바로가기와 우리 기관 아이들이 읽는 이야기 줄.
 */
function ClassManagementStep({
  token,
  organizationId,
  user,
}: {
  token: string;
  organizationId: string;
  user: UserSummary;
}) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { state } = useAuth();
  const [entitlement, setEntitlement] = useState<EntitlementResponse | null>(null);
  // fetchEntitlement가 조용히 실패해도 대시보드가 살아 있어야 하지만, 로딩 중임을 표시는 해야
  // "구독 상태가 없는 건지, 아직 안 온 건지" 사용자가 혼동하지 않는다. done=true는 성공/실패 무관.
  const [entitlementDone, setEntitlementDone] = useState(false);
  const [stories, setStories] = useState<StoryCatalogEntry[]>([]);

  useEffect(() => {
    let cancelled = false;
    fetchEntitlement(token, organizationId)
      .then((response) => {
        if (!cancelled) setEntitlement(response);
      })
      .catch(() => {
        // 구독 상태는 부가 정보라 조회 실패해도 대시보드 자체는 그대로 쓸 수 있어야 한다.
      })
      .finally(() => {
        if (!cancelled) setEntitlementDone(true);
      });
    return () => {
      cancelled = true;
    };
  }, [token, organizationId]);

  useEffect(() => {
    let cancelled = false;
    listStories()
      .then((list) => {
        if (!cancelled) setStories(list);
      })
      .catch(() => {
        // 이야기 줄은 부가 섹션이라 실패하면 줄째 숨긴다.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <AppNavShell tone="warm" items={dashboardNavItems(user, navigate, pathname)}>
      <View style={styles.homeScroll}>
        <View style={styles.topBar}>
          <BrandLockup size="compact" />
          <NotificationBell token={token} />
        </View>

        <HomeGreetingCard
          title={`${user.displayName}님, ${timeOfDayGreeting()}`}
          body="반과 학생, 소속 선생님, 이용 현황을 이곳에서 한눈에 관리해요."
        >
          {/* grantsAccess=false여도 requiresEntitlement=false인 무료 데모는 계속 열린다
              (EntitlementService.assertAccessible) - 그래서 "구독 후 전체 이야기"라고만 안내한다. */}
          {entitlement ? (
            <View style={styles.entitlementBanner}>
              <StatusBanner
                variant={isFreeAccess(user) || entitlement.grantsAccess || user.grantsAccess ? 'info' : 'warning'}
                label={subscriptionStatusLabel(entitlement.subscriptionStatus)}
                body={
                  isFreeAccess(user)
                    ? FREE_ACCESS_NOTICE
                    : entitlement.grantsAccess
                    ? undefined
                    : user.grantsAccess
                    ? BETA_OPEN_ACCESS_NOTICE
                    : '이용권 없이도 무료 데모 한 편은 계속 이용할 수 있어요. 전체 이야기는 이용권이 있으면 열려요.'
                }
              />
            </View>
          ) : !entitlementDone ? (
            <View style={styles.entitlementLoader}>
              <ActivityIndicator color={storybookTheme.color.primary} />
              <Text style={styles.entitlementLoaderText}>이용권 상태를 확인 중이에요…</Text>
            </View>
          ) : null}
        </HomeGreetingCard>

        <View style={styles.section}>
          <HomeSection title="기관 관리" layout="list">
            {DIRECTOR_SHORTCUTS.map((shortcut) => (
              <HomeListRow
                key={shortcut.path}
                icon={shortcut.icon}
                label={shortcut.title}
                meta={shortcut.body}
                onPress={() => navigate(shortcut.path)}
                accessibilityLabel={shortcut.title}
              />
            ))}
          </HomeSection>
        </View>

        {stories.length > 0 ? (
          <View style={styles.section}>
            <HomeSection title="우리 기관 이야기" subtitle="선생님들이 수업에 쓰는 이야기예요. 눌러서 미리 볼 수 있어요.">
              {stories.slice(0, 8).map((story) => (
                <StoryCard
                  key={story.storyId}
                  size="mini"
                  title={story.title}
                  coverImageUrl={story.coverImageUrl}
                  onPress={() => navigate(storyDestination(story, state))}
                  locked={unlockStateFor(story, state) === 'locked'}
                />
              ))}
            </HomeSection>
          </View>
        ) : null}
      </View>
    </AppNavShell>
  );
}

const styles = StyleSheet.create({
  loadingContainer: { flex: 1, backgroundColor: storybookTheme.color.background },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  searchField: { gap: 8 },
  inlineLink: { alignSelf: 'flex-start', paddingVertical: 4 },
  inlineLinkText: {
    fontSize: 18,
    lineHeight: 27,
    fontWeight: '700',
    color: semanticColors.light.text.interactive.selected,
    textDecorationLine: 'underline',
  },
  inlineLinkPressed: { opacity: 0.7 },
  searchLabel: { fontSize: 20, lineHeight: 30, fontWeight: '700', color: semanticColors.light.text.primary },
  required: { color: semanticColors.light.text.error },
  entitlementLoader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: storybookTheme.spacing.sm,
  },
  entitlementLoaderText: {
    fontSize: storybookTheme.type.xs,
    color: storybookTheme.color.onCardMuted,
  },
  homeScroll: {
    flex: 1,
    width: '100%',
    alignItems: 'stretch',
    gap: 20,
    paddingHorizontal: storybookTheme.spacing.ml,
    paddingTop: storybookTheme.spacing.lg,
    paddingBottom: storybookTheme.spacing.xl,
  },
  topBar: {
    width: '100%',
    maxWidth: storybookTheme.layout.dashboardCardWideMaxWidth,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  section: {
    width: '100%',
    maxWidth: storybookTheme.layout.dashboardCardWideMaxWidth,
    alignSelf: 'center',
  },
  entitlementBanner: { marginTop: storybookTheme.spacing.sm },
});
