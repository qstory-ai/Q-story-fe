import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useNavigate, useLocation } from 'react-router-dom';

import {
  AppNavShell,
  BrandLockup,
  Icon,
  SafeAreaView,
  semanticColors,
  StatusBanner,
  storybookTheme,
  webColors,
  type IconName,
} from '@/shared/ui';
import { NotificationBell } from '@/features/notification-center';
import { ORG_GUARDIAN_ACK_DESCRIPTION, ORG_GUARDIAN_ACK_LABEL } from '@/features/terms-consent';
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
import { timeOfDayGreeting } from '@/features/home-section';
import { DASHBOARD_CONTENT_MAX, DASHBOARD_CONTENT_PADDING, DashCard, DashCover, dashText } from '@/widgets/parent-dashboard-kit';
import { listStories, unlockStateFor, type StoryCatalogEntry } from '@/entities/story';
import { storyDestination } from '@/features/story-library';
import { INSTITUTION_KIND_LABEL, type PublicInstitution } from '@/entities/public-institution';
import { useBackOr } from '@/shared/lib';
import { qaSandboxParam } from '@/shared/qa';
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
  // QA iframe에서 ?qaPreview=1로 열면 기관이 있는 테스트 관리자도 기관 등록 화면(ORG-03~05)을 본다.
  // 칸을 예시 값으로 채우고 등록을 눌러도 기관을 만들지 않는다. 완료 화면을 닫으면 관리자 홈으로 간다.
  const [preview, setPreview] = useState(() => qaSandboxParam('qaPreview') === '1');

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
    if (preview && !registered) {
      return <CreateOrganizationStep token={state.token} user={state.user} preview onRegistered={setRegistered} />;
    }
    if ((state.user.organizationId || preview) && registered) {
      return <RegisteredStep registered={registered} onDone={() => { setRegistered(null); setPreview(false); }} />;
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
  preview = false,
  onRegistered,
}: {
  token: string;
  user: UserSummary;
  /** QA 미리보기. 직접 입력 칸을 예시 기관으로 채우고 등록해도 저장하지 않는다. */
  preview?: boolean;
  onRegistered: (registered: RegisteredOrganization) => void;
}) {
  const goBack = useBackOr('/mypage');
  const { setSession } = useAuth();
  const [step, setStep] = useState<'info' | 'confirm'>('info');
  const [mode, setMode] = useState<'search' | 'manual'>(preview ? 'manual' : 'search');
  const [picked, setPicked] = useState<PublicInstitution | null>(null);
  const [name, setName] = useState(preview ? '큐스토리 유치원' : '');
  const [institutionType, setInstitutionType] = useState(preview ? '유치원' : '');
  // 원아 보호자 동의 확인(필수, A5) - 기관 단위로 남는다.
  const [guardianAck, setGuardianAck] = useState(preview);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const pickedTaken = picked?.registered === true;
  const organizationName = mode === 'search' && picked ? picked.name : name.trim();
  const canContinue = mode === 'search' ? Boolean(picked) && !pickedTaken : name.trim().length > 0;
  const contact = user.email ?? null;

  const onSubmit = useCallback(async () => {
    setError(null);
    if (preview) {
      onRegistered({ name: organizationName, contact });
      return;
    }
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
  }, [token, mode, picked, organizationName, institutionType, guardianAck, contact, onRegistered, setSession, preview]);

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
              disabled={!guardianAck}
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
        <OrgAckCheck checked={guardianAck} onChange={setGuardianAck} />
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
              setStep('confirm');
            }}
            disabled={!canContinue}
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
            onSelect={(institution) => {
              setPicked(institution);
              setError(null);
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
          <OrgTextLink
            label="목록에 없어요 · 이름 직접 입력하기"
            onPress={() => {
              setMode('manual');
              setError(null);
            }}
          />
        </View>
      ) : (
        <View style={styles.searchField}>
          <RoleStepField
            label="기관 이름"
            required
            value={name}
            onChangeText={setName}
            placeholder="기관 이름을 검색하거나 직접 입력해 주세요"
          />
          <OrgTextLink
            label="유치원·어린이집 목록에서 찾기"
            onPress={() => {
              setMode('search');
              setError(null);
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

/** 기관 이름 칸 아래 글자 링크. 시안(2241:1140)은 왼쪽 정렬 14 Bold 보라다. */
function OrgTextLink({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      hitSlop={10}
      onPress={onPress}
      style={({ pressed }) => [styles.textLink, pressed && styles.pressed]}
    >
      <Text style={styles.textLinkLabel}>{label}</Text>
    </Pressable>
  );
}

/**
 * 원아 보호자 동의 확인(시안 2245:960). 36 상자, 17 글자에 "[필수]"만 보라 Bold, 아래 15 설명.
 * 문구는 terms-consent의 상수를 그대로 쓰고 모양만 이 화면 시안에 맞춘다(재동의 화면은 그대로).
 */
const ORG_ACK_TAG = '[필수]';
function OrgAckCheck({ checked, onChange }: { checked: boolean; onChange: (next: boolean) => void }) {
  const text = ORG_GUARDIAN_ACK_LABEL.startsWith(ORG_ACK_TAG)
    ? ORG_GUARDIAN_ACK_LABEL.slice(ORG_ACK_TAG.length).trim()
    : ORG_GUARDIAN_ACK_LABEL;
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      aria-checked={checked}
      accessibilityLabel={ORG_GUARDIAN_ACK_LABEL}
      onPress={() => onChange(!checked)}
      style={styles.ackRow}
    >
      <View style={[styles.ackBox, checked && styles.ackBoxOn]}>
        {checked ? <Icon name="check" size={18} color={webColors.white} /> : null}
      </View>
      <View style={styles.ackText}>
        <Text style={styles.ackTitle}>
          <Text style={styles.ackTag}>{ORG_ACK_TAG}</Text> {text}
        </Text>
        <Text style={styles.ackBody}>{ORG_GUARDIAN_ACK_DESCRIPTION}</Text>
      </View>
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
 * 기관 등록 이후의 관리자 홈. 보호자 홈과 같은 흰 카드 생김새(시안 2245:1040)다.
 * 인사 카드에 이용권 상태, 그 아래 관리 화면 바로가기 카드와 우리 기관 이야기 카드.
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
  const { width } = useWindowDimensions();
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

  const wide = width >= NAV_TOP_BAR_MIN;
  const hasAccess = isFreeAccess(user) || Boolean(entitlement?.grantsAccess) || user.grantsAccess;

  return (
    // 넓은 화면 흰 상단바(로고 · 메뉴 · 알림 · 계정)는 app/role-nav-account가 관리자일 때 채운 값으로 AppNavShell이 그린다.
    <AppNavShell tone="warm" items={dashboardNavItems(user, navigate, pathname)}>
        <View style={[styles.homeContent, !wide && styles.homeContentNarrow]}>
          {wide ? null : (
            <View style={styles.topBar}>
              <BrandLockup size="compact" />
              <NotificationBell token={token} />
            </View>
          )}

          <DashCard style={[styles.greetingCard, !wide && styles.cardNarrow]}>
            <View style={styles.greetingText}>
              <Text style={styles.greetingTitle} accessibilityRole="header">
                {`${user.displayName}님, ${timeOfDayGreeting()}`}
              </Text>
              <Text style={styles.greetingBody}>반과 학생, 소속 선생님, 이용 현황을 이곳에서 한눈에 관리해요.</Text>
            </View>
            {/* grantsAccess=false여도 requiresEntitlement=false인 무료 데모는 계속 열린다
                (EntitlementService.assertAccessible) - 그래서 "구독 후 전체 이야기"라고만 안내한다. */}
            {entitlement ? (
              <View style={[styles.entitlementRow, !hasAccess && styles.entitlementRowWarning]}>
                <Text style={styles.entitlementLabel}>{subscriptionStatusLabel(entitlement.subscriptionStatus)}</Text>
                {(() => {
                  const notice = isFreeAccess(user)
                    ? FREE_ACCESS_NOTICE
                    : entitlement.grantsAccess
                    ? null
                    : user.grantsAccess
                    ? BETA_OPEN_ACCESS_NOTICE
                    : '이용권 없이도 무료 데모 한 편은 계속 이용할 수 있어요. 전체 이야기는 이용권이 있으면 열려요.';
                  return notice ? <Text style={styles.entitlementBody}>{notice}</Text> : null;
                })()}
              </View>
            ) : !entitlementDone ? (
              <View style={styles.entitlementLoader}>
                <ActivityIndicator color={storybookTheme.color.primary} />
                <Text style={styles.entitlementLoaderText}>이용권 상태를 확인 중이에요…</Text>
              </View>
            ) : null}
          </DashCard>

          <DashCard style={[styles.sectionCard, !wide && styles.cardNarrow]}>
            <Text style={styles.sectionTitle} accessibilityRole="header">기관 관리</Text>
            <View style={styles.shortcutList}>
              {DIRECTOR_SHORTCUTS.map((shortcut) => (
                <Pressable
                  key={shortcut.path}
                  accessibilityRole="link"
                  accessibilityLabel={shortcut.title}
                  onPress={() => navigate(shortcut.path)}
                  style={({ pressed }) => [styles.shortcutRow, pressed && styles.pressed]}
                >
                  <View style={styles.shortcutIcon}>
                    <Icon name={shortcut.icon} size={24} color={webColors.purple600} />
                  </View>
                  <View style={styles.shortcutText}>
                    <Text style={styles.shortcutTitle} numberOfLines={1}>{shortcut.title}</Text>
                    <Text style={styles.shortcutBody} numberOfLines={2}>{shortcut.body}</Text>
                  </View>
                  <Icon name="chevronRight" size={24} color={webColors.neutral700} />
                </Pressable>
              ))}
            </View>
          </DashCard>

          {stories.length > 0 ? (
            <DashCard style={[styles.sectionCard, styles.storySection, !wide && styles.cardNarrow]}>
              <View style={styles.sectionHead}>
                <Text style={styles.sectionTitle} accessibilityRole="header">우리 기관 이야기</Text>
                <Text style={styles.sectionSub}>선생님들이 수업에 쓰는 이야기예요. 눌러서 미리 볼 수 있어요.</Text>
              </View>
              <View style={styles.storyGrid}>
                {stories.slice(0, 8).map((story) => {
                  const locked = unlockStateFor(story, state) === 'locked';
                  return (
                    <Pressable
                      key={story.storyId}
                      accessibilityRole="button"
                      accessibilityLabel={locked ? `${story.title}, 이용권으로 잠금 해제` : story.title}
                      onPress={() => navigate(storyDestination(story, state))}
                      style={({ pressed }) => [styles.storyTile, pressed && styles.pressed]}
                    >
                      <View>
                        <DashCover uri={story.coverImageUrl} width={STORY_COVER_W} height={STORY_COVER_H} radius={24} label={`${story.title} 표지 그림`} />
                        {locked ? (
                          <View style={styles.storyLock}>
                            <Icon name="lock" size={16} color={webColors.white} />
                          </View>
                        ) : null}
                      </View>
                      <Text style={styles.storyTitle} numberOfLines={1}>{story.title}</Text>
                    </Pressable>
                  );
                })}
              </View>
            </DashCard>
          ) : null}
        </View>
    </AppNavShell>
  );
}

/** AppNavShell이 사이드바 대신 상단바를 그리기 시작하는 폭. 그보다 좁으면 화면 안에 로고와 알림을 둔다. */
const NAV_TOP_BAR_MIN = 860;
/** 시안 이야기 카드 268 폭, 표지 236:322. */
const STORY_COVER_W = 236;
const STORY_COVER_H = 322;

const styles = StyleSheet.create({
  loadingContainer: { flex: 1, backgroundColor: storybookTheme.color.background },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  searchField: { gap: 8 },
  searchLabel: { fontSize: 20, lineHeight: 30, fontWeight: '700', color: semanticColors.light.text.primary },
  required: { color: semanticColors.light.text.error },
  textLink: { alignSelf: 'flex-start', paddingVertical: 2 },
  textLinkLabel: { fontSize: 14, lineHeight: 20, fontWeight: '700', color: webColors.purple600 },
  ackRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  ackBox: {
    width: 36,
    height: 36,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: webColors.neutral300,
    backgroundColor: webColors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ackBoxOn: { backgroundColor: webColors.purple500, borderColor: webColors.purple500 },
  ackText: { flex: 1, minWidth: 0, gap: 2, paddingTop: 5 },
  ackTitle: { ...dashText.bodySRegular, color: webColors.neutral900 },
  ackTag: { fontWeight: '700', color: webColors.purple600 },
  ackBody: { fontSize: 15, lineHeight: 24, color: webColors.neutral500 },
  entitlementLoader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: storybookTheme.spacing.sm,
  },
  entitlementLoaderText: {
    fontSize: storybookTheme.type.xs,
    color: storybookTheme.color.onCardMuted,
  },
  // 관리자 홈 - 시안 "관리자 홈"(2245:1040). 본문 1632 폭, 상단바 아래 48, 카드 사이 24.
  homeContent: {
    flex: 1,
    width: '100%',
    maxWidth: DASHBOARD_CONTENT_MAX,
    alignSelf: 'center',
    gap: 24,
    paddingHorizontal: DASHBOARD_CONTENT_PADDING,
    paddingTop: 48,
    paddingBottom: 64,
  },
  homeContentNarrow: { paddingHorizontal: 16, paddingTop: 16, paddingBottom: 32, gap: 16 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  cardNarrow: { paddingHorizontal: 20, paddingVertical: 24, borderRadius: 24 },
  greetingCard: { backgroundColor: webColors.purple50, borderColor: webColors.purple200, gap: 32 },
  greetingText: { gap: 8 },
  greetingTitle: { ...dashText.h3, color: webColors.neutral900 },
  greetingBody: { ...dashText.bodyMRegular, color: webColors.neutral700 },
  entitlementRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: 12,
    rowGap: 4,
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderRadius: 16,
    backgroundColor: webColors.purple100,
  },
  entitlementRowWarning: { backgroundColor: webColors.yellow100 },
  entitlementLabel: { ...dashText.bodyS, color: webColors.neutral900 },
  entitlementBody: { ...dashText.bodySRegular, color: webColors.neutral700, flexShrink: 1 },
  sectionCard: { gap: 16 },
  storySection: { gap: 32 },
  sectionHead: { gap: 4 },
  sectionTitle: { ...dashText.h4, color: webColors.neutral900 },
  sectionSub: { ...dashText.bodySRegular, color: webColors.neutral500 },
  shortcutList: { gap: 16 },
  shortcutRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 20,
    paddingHorizontal: 24,
    paddingVertical: 20,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: webColors.neutral200,
    backgroundColor: webColors.white,
  },
  shortcutIcon: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: webColors.purple50,
  },
  shortcutText: { flex: 1, minWidth: 0, gap: 4 },
  shortcutTitle: { ...dashText.bodyM, color: webColors.neutral900 },
  shortcutBody: { ...dashText.bodySRegular, color: webColors.neutral500 },
  storyGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 24 },
  storyTile: {
    width: STORY_COVER_W + 32,
    gap: 16,
    paddingTop: 16,
    paddingHorizontal: 16,
    paddingBottom: 20,
    borderRadius: 32,
    borderWidth: 1,
    borderColor: webColors.neutral200,
    backgroundColor: webColors.white,
  },
  storyTitle: { ...dashText.bodyM, color: webColors.neutral900 },
  storyLock: {
    position: 'absolute',
    top: 10,
    right: 10,
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(39,34,45,0.55)',
  },
  pressed: { opacity: 0.85 },
});
