import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useNavigate, useLocation } from 'react-router-dom';

import { APP_NAV_WIDE_BREAKPOINT, AppNavShell, Icon, LoadingState, WebPillButton, webColors as C } from '@/shared/ui';
import { messageForError } from '@/shared/api';
import { authStorages } from '@/shared/qa';
import { primeResponseAudio, withParticle } from '@/shared/lib';
import { NotificationBell } from '@/features/notification-center';
import { dashboardNavItems, useAuth, useRoleGuard } from '@/entities/auth';
import { listStories, unlockStateFor, type StoryCatalogEntry } from '@/entities/story';
import { resumeStart, startStoryFromHome, storyPlayPath, type StartDecision } from '@/features/story-library';
import { ChildPickerModal, ChildSelector } from '@/features/child-selector';
import { AGE_BAND_CATEGORY_HINTS, useChildren, type AgeBand } from '@/entities/child';
import { hasKoreanBatchim } from '@/entities/narration';
import { loadLocalStoryProgress, progressForSelectedChild } from '@/entities/analytics';
import { WinterAdventureBanner } from '@/features/winter-banner';
import { AdventureHome } from '@/widgets/winter-adventure-home';
import {
  adventureBookPath,
  adventureStepPath,
  adventureWeek,
  adventureWeekPath,
  fetchAdventureProgress,
  fetchMyWinterOrder,
  type AdventureProgress,
  type WinterSchedule,
} from '@/entities/winter-order';
import { clearTrialSavedNote, readTrialSavedNote } from '@/entities/trial-session';
import { isExitedSession, listStoryCompletions, type StoryCompletionSummary } from '@/entities/story-completion';
import { listParentTutorReports, type TutorReportSummary } from '@/entities/tutor';
import { webOnly } from '@/widgets/session-report';
import {
  DASHBOARD_CONTENT_MAX,
  DASHBOARD_CONTENT_PADDING,
  DASHBOARD_SIDEBAR_BREAKPOINT,
  DASHBOARD_SIDEBAR_GAP,
  DASHBOARD_SIDEBAR_WIDTH,
  DashCard,
  DashChip,
  DashCover,
  dashText,
  useDashboardWidth,
} from '@/widgets/parent-dashboard-kit';

import { reportArrival, type ReportArrival } from '../model/report-arrival';

/**
 * 부모 홈("/parent") - IA "[1] 홈"의 아이 중심 큐레이션 화면:
 *
 * 시안 HOME-00(2784:1192) 배치를 따른다.
 *   - 왼쪽: 아이 선택, 최근 읽은 동화(가장 최근 완주 또는 이 기기에서 읽던 이야기).
 *   - 본문: 리포트 도착 카드(새 리포트가 있을 때만), 카드 없는 인사말, 오늘의 추천, 겨울방학 모험대 안내, 반 코드 안내.
 * 오늘의 추천은 아이 연령대에 맞는 대표 이야기 한 편이다. 누르면 상세를 거치지 않고 선택된 아이로 바로
 * 플레이어를 연다(startStoryFromHome). 체험 기록을 옮긴 직후에는 도착 카드가 저장 소식을 알린다.
 *
 * 예전의 추천 작품 줄과 최근 리포트 줄은 시안에 없어 뺐다. 전체 작품은 서재 탭, 전체 리포트는 리포트 탭이 맡는다.
 * 리포트 도착 카드가 떠 있으면 상단 메뉴의 리포트에 빨간 점을 붙인다.
 * 알림 종은 넓은 화면에서는 상단바 계정 앞(RoleNavAccount)에 있고, 좁은 화면에서는 인사말 옆에 둔다.
 */
export function ParentHomePage() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { state } = useAuth();
  const { width, onLayout } = useDashboardWidth();
  const { width: windowWidth } = useWindowDimensions();
  const { children, selectedChild, load: childrenLoad } = useChildren();
  // 아이가 없거나(등록) 누구의 진행인지 모를 때(이어서 읽기) 띄우는 아이 선택 - 고르면 그 아이로 재생한다.
  const [picker, setPicker] = useState<{ storyId: string; resume: boolean } | null>(null);

  const [stories, setStories] = useState<StoryCatalogEntry[] | null>(null);
  const [storyLoadError, setStoryLoadError] = useState<string | null>(null);
  const [completions, setCompletions] = useState<StoryCompletionSummary[]>([]);
  const [tutorReports, setTutorReports] = useState<TutorReportSummary[]>([]);
  // 로딩 상태는 "지금 어느 아이 기준으로 요청했고, 어느 아이 응답이 왔는지"를 request/response
  // key로 비교해 도출한다 - setState-in-effect 없이 selectedChild 전환 순간에도 자연스럽게
  // "불러오는 중"으로 돌아간다. 응답 key는 fetch를 시작한 시점의 아이 id + 'all' 폴백.
  const completionsRequestKey = selectedChild?.id ?? 'all';
  const [completionsResponseKey, setCompletionsResponseKey] = useState<string | null>(null);
  const [reportsDone, setReportsDone] = useState(false);
  // 체험 기록을 이 화면에 있는 동안 옮기면(sync-demo-completion) 메모와 완주 목록을 다시 읽는다.
  const [trialNote, setTrialNote] = useState(readTrialSavedNote);
  const [claimTick, setClaimTick] = useState(0);
  useEffect(() => {
    const refresh = () => {
      setTrialNote(readTrialSavedNote());
      setClaimTick((value) => value + 1);
    };
    window.addEventListener('qstory:trial-claimed', refresh);
    return () => window.removeEventListener('qstory:trial-claimed', refresh);
  }, []);
  const progress = useMemo(
    () => progressForSelectedChild(loadLocalStoryProgress(), children.map((child) => child.id), selectedChild?.id),
    [children, selectedChild?.id],
  );
  const catalogLoading = stories === null;
  const completionsDone = completionsResponseKey === completionsRequestKey;

  useRoleGuard(navigate, ['PARENT']);
  const token = state.status === 'authenticated' ? state.token : null;

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    listStories()
      .then((list) => {
        if (!cancelled) setStories(list);
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          const message = messageForError(error, '이야기 목록을 불러오지 못했어요.');
          setStoryLoadError(message);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  const selectedChildId = selectedChild?.id ?? null;
  const selectedAgeBand = selectedChild?.ageBand ?? null;

  // 아이 목록이 오기 전에는 보내지 않는다 - 'all'로 한 번 받고 아이가 정해지면 또 받는 중복을 없앤다.
  const childrenLoading = childrenLoad.status === 'loading';
  useEffect(() => {
    if (!token || childrenLoading) return;
    let cancelled = false;
    // 선택된 아이가 있으면 그 아이 완주만, 없으면(=아이 미등록) 전체 완주.
    const filters = selectedChildId ? { childId: selectedChildId } : undefined;
    // 요청 시점의 key로 응답 완료를 표시해, 아이 전환 직후엔 다시 "불러오는 중"으로 도출되게 한다.
    const requestKey = selectedChildId ?? 'all';
    listStoryCompletions(token, filters)
      .then((list) => {
        if (!cancelled) setCompletions(list);
      })
      .catch(() => {
        // 최근 활동은 부가 섹션이라 실패해도 조용히 넘긴다 - 다른 섹션은 그대로 살아 있는다.
      })
      .finally(() => {
        if (!cancelled) setCompletionsResponseKey(requestKey);
      });
    return () => {
      cancelled = true;
    };
  }, [token, childrenLoading, selectedChildId, claimTick]);

  // 겨울 모험대 이용권이 열려 있으면 홈 본문을 모험대 홈(HOME-08 · 09 · 11)으로 바꾼다.
  // 못 받아 오면 예전 홈 그대로 둔다.
  const [adventure, setAdventure] = useState<{ schedule: WinterSchedule; progress: AdventureProgress } | null>(null);
  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    fetchMyWinterOrder(token)
      .then(async (mine) => {
        if (!mine.passOpen || !mine.schedule?.weeks?.length) return;
        const progress = await fetchAdventureProgress(token);
        if (!cancelled && progress.passOpen) setAdventure({ schedule: mine.schedule, progress });
      })
      .catch(() => {
        // 모험대 정보가 없어도 홈은 그대로 쓸 수 있다.
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    listParentTutorReports(token)
      .then((list) => {
        if (!cancelled) setTutorReports(list);
      })
      .catch(() => {
        // 위와 같은 이유로 조용히 무시.
      })
      .finally(() => {
        if (!cancelled) setReportsDone(true);
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  // 이미 끝까지 읽은 이야기는 추천에서 뺀다. 무료체험에서 읽은 것도 포함한다(QA 12-23).
  const readStoryIds = useMemo(
    () => new Set([...completions.filter((row) => !isExitedSession(row)).map((row) => row.storyId), ...(trialNote?.storyIds ?? [])]),
    [completions, trialNote],
  );
  const hero = useMemo(() => pickHero(stories ?? [], selectedAgeBand, readStoryIds), [stories, selectedAgeBand, readStoryIds]);
  // 닫으면 seenTick을 올려 저장해 둔 시각을 다시 읽는다.
  const [seenTick, setSeenTick] = useState(0);
  const seenKey = `${ARRIVAL_SEEN_KEY}.${selectedChildId ?? 'all'}`;
  // eslint-disable-next-line react-hooks/exhaustive-deps -- seenTick은 다시 읽으라는 신호다.
  const seenAt = useMemo(() => readSeen(seenKey), [seenKey, seenTick]);
  const arrival = useMemo(() => {
    if (!completionsDone) return null;
    const trialStoryId = trialNote && (!trialNote.childId || trialNote.childId === selectedChildId) ? trialNote.storyIds.at(-1) ?? null : null;
    return reportArrival({
      childName: selectedChild?.name ?? trialNote?.childName ?? null,
      trialStoryId,
      completions: completions.map((row) => ({ id: row.id, storyId: row.storyId, completedAt: row.completedAt, exited: isExitedSession(row) })),
      seenAt,
      storyTitle: (id) => stories?.find((story) => story.storyId === id)?.title ?? null,
    });
  }, [completionsDone, trialNote, selectedChildId, selectedChild?.name, completions, seenAt, stories]);
  const dismissArrival = (card: ReportArrival) => {
    clearTrialSavedNote();
    setTrialNote(null);
    const until = card.newestAt ?? new Date().toISOString();
    writeSeen(seenKey, until);
    setSeenTick((value) => value + 1);
  };

  // 최근 읽은 동화 - 서버 완주 기록 중 가장 새 것과 이 기기의 읽던 기록 중 더 최근 것.
  const recentRead = useMemo(() => {
    const newest = [...completions].sort((a, b) => b.completedAt.localeCompare(a.completedAt))[0];
    if (progress && (!newest || progress.savedAt > newest.completedAt)) return { kind: 'progress' as const, storyId: progress.storyId };
    return newest ? { kind: 'completion' as const, storyId: newest.storyId, completionId: newest.id } : null;
  }, [completions, progress]);

  const adventureState = useMemo(() => {
    if (!adventure || !selectedChild) return null;
    const done = adventure.progress.children.find((row) => row.childId === selectedChild.id)?.done ?? [];
    return adventureWeek(adventure.schedule, done);
  }, [adventure, selectedChild]);

  if (state.status !== 'authenticated') return null;

  const follow = (decision: StartDecision, storyId: string, resume: boolean) => {
    // 탭 핸들러 안에서 동기로 - iOS는 사용자 탭 뒤에 준비된 오디오만 이후 낭독 재생을 허용한다.
    primeResponseAudio();
    if (decision.kind === 'navigate') navigate(decision.path);
    else setPicker({ storyId, resume });
  };
  // 아이가 둘 이상이면 버튼에 누구와 시작하는지 적는다 - 상세 화면의 아이 선택 단계를 이 문구가 대신한다.
  const heroCtaLabel = selectedChild && children.length > 1
    ? `${withParticle(selectedChild.name, '과/와')} 이야기 시작하기`
    : '이야기 시작하기';

  const sideBySide = width >= DASHBOARD_SIDEBAR_BREAKPOINT;
  const mainWidth = sideBySide ? width - DASHBOARD_SIDEBAR_WIDTH - DASHBOARD_SIDEBAR_GAP : width;
  const compact = mainWidth < 640;
  const coverOf = (storyId: string) => stories?.find((s) => s.storyId === storyId)?.coverImageUrl ?? null;

  const recentStory = recentRead ? stories?.find((story) => story.storyId === recentRead.storyId) ?? null : null;
  const recentCard = recentRead ? (
    <DashCard style={[styles.sideCard, styles.recentCard, compact && styles.cardCompact]}>
      <Text accessibilityRole="header" style={styles.recentHeading}>최근 읽은 동화</Text>
      <DashCover uri={recentStory?.coverImageUrl} width="100%" height={adventureState ? 227 : 176} radius={16} focusY={RECENT_COVER_FOCUS_Y} label={recentStory ? `${recentStory.title} 표지 그림` : undefined} />
      <Text style={styles.recentTitle} numberOfLines={2}>{recentStory?.title ?? '읽은 이야기'}</Text>
      {adventureState && selectedChild && recentRead.storyId === adventureState.storyId ? (
        // 모험대 기간에는 이번 주 그림책을 월요일 모험(그림책 세계)으로 다시 연다(시안 HOME-09).
        <ArrowLink label="그림책 다시 읽기" onPress={() => navigate(adventureStepPath(adventureState.week, 'READ', selectedChild.id))} />
      ) : recentRead.kind === 'completion' ? (
        <ArrowLink label="리포트 보기" onPress={() => navigate(`/reports/${recentRead.completionId}?from=home_card`)} />
      ) : progress ? (
        // 끝까지 읽지 않은 이야기는 리포트가 없어서 이어서 읽기로 보낸다(예전 이어서 읽기 카드 자리).
        <ArrowLink label="이어서 읽기" onPress={() => follow(resumeStart({ progress, children }), progress.storyId, true)} />
      ) : null}
    </DashCard>
  ) : null;
  // 넓은 화면은 상단바에 종이 있다. 좁은 화면(하단 탭)에는 상단바 종이 없어서 인사말 옆에 둔다.
  const bellInGreeting = windowWidth < APP_NAV_WIDE_BREAKPOINT;
  const navItems = dashboardNavItems(state.user, navigate, pathname).map((item) =>
    item.key === 'reports' && arrival ? { ...item, dot: true } : item,
  );

  return (
    <AppNavShell tone="warm" items={navItems}>
      <View style={styles.content} onLayout={onLayout}>
        <View style={[styles.layout, sideBySide && styles.layoutWide]}>
          <View style={[styles.sidebar, sideBySide && styles.sidebarWide, webOnly(sideBySide ? { position: 'sticky', top: 24 } : {})]}>
            <DashCard style={[styles.sideCard, compact && styles.cardCompact]}>
              <ChildSelector greeting="아이를 골라 주세요" variant="dashboard" />
            </DashCard>
            {sideBySide ? recentCard : null}
          </View>

          <View style={styles.main}>
            {arrival ? (
              <ReportArrivalCard
                arrival={arrival}
                cover={arrival.storyId ? coverOf(arrival.storyId) : null}
                compact={compact}
                onOpen={() => navigate(arrival.completionId ? `/reports/${arrival.completionId}?from=home_card` : '/reports')}
                onClose={() => dismissArrival(arrival)}
              />
            ) : null}

            {adventureState && selectedChild ? (
              <AdventureHome
                childName={selectedChild.name}
                week={adventureState}
                storyTitle={adventureState.storyId ? stories?.find((story) => story.storyId === adventureState.storyId)?.title ?? null : null}
                storyCover={adventureState.storyId ? coverOf(adventureState.storyId) : null}
                compact={compact}
                onStep={(step) => navigate(adventureStepPath(adventureState.week, step, selectedChild.id))}
                onWeek={() => navigate(adventureWeekPath(adventureState.week))}
                onBook={() => navigate(adventureBookPath(selectedChild.id, adventureState.week))}
                greetingAccessory={bellInGreeting ? <NotificationBell token={state.token} size="default" /> : null}
                after={sideBySide ? null : recentCard}
              />
            ) : (
            <>
            {/* 시안 인사 - 카드 없이 글자만. 아이가 없으면 "오늘의 이야기"만 둔다. */}
            <View style={styles.greeting}>
              <View style={styles.headerText}>
                <Text accessibilityRole="header" style={[styles.headerTitle, compact && styles.headerTitleCompact]}>
                  {selectedChild
                    ? // "님과"(존칭) 대신 아이 이름에 받침 유무로 이/와를 붙이는 애칭 톤 - child-address.ts와 같은 방식.
                      `${selectedChild.name}${hasKoreanBatchim(selectedChild.name) ? '이와' : '와'} 오늘의 이야기`
                    : '오늘의 이야기'}
                </Text>
                <Text style={[styles.headerBody, compact && styles.headerBodyCompact]}>오늘은 어떤 그림책을 펼쳐 볼까요?</Text>
              </View>
              {bellInGreeting ? <NotificationBell token={state.token} size="default" /> : null}
            </View>

            {hero ? (
              <HeroRecommendation
                story={hero}
                ctaLabel={heroCtaLabel}
                stacked={compact}
                onPress={() =>
                  follow(
                    startStoryFromHome({ story: hero, auth: state, children, selectedChildId: selectedChild?.id ?? null, progress }),
                    hero.storyId,
                    false,
                  )
                }
                locked={unlockStateFor(hero, state) === 'locked'}
              />
            ) : catalogLoading ? (
              <DashCard style={styles.heroLoader}>
                <LoadingState compact label="이야기를 준비하는 중이에요…" />
              </DashCard>
            ) : null}

            {sideBySide ? null : recentCard}

            {/* 겨울방학 사전신청 배너 - 서버 상태로 열림을 보고, 이미 신청했으면 신청 내역 확인으로 바꾼다. */}
            <WinterAdventureBanner from="home_banner" compact={compact} />
            </>
            )}

            {/* 반 수업 리포트가 이미 오는 보호자에게는 반 연결 안내를 띄우지 않는다. */}
            {/* 모험대 홈(시안 HOME-08·09·11)에는 반 연결 안내가 없다. */}
            {!adventureState && reportsDone && tutorReports.length === 0 ? (
              <View style={[styles.notice, styles.classNotice, compact && styles.noticeCompact]}>
                <View style={styles.noticeText}>
                  <Text style={styles.noticeTitle}>유치원·학원에서 반 코드를 받으셨나요?</Text>
                  <Text style={styles.noticeBody}>반을 연결하면 수업 리포트도 여기에서 볼 수 있어요.</Text>
                </View>
                <NoticeButton label="반 코드 연결하기" onPress={() => navigate('/mypage/classes')} />
              </View>
            ) : null}

            {storyLoadError && (stories?.length ?? 0) === 0 ? (
              <Text style={styles.errorText}>{storyLoadError}</Text>
            ) : null}
          </View>
        </View>
      </View>

      <ChildPickerModal
        visible={picker !== null}
        subtitle={picker?.resume ? '누구의 이야기를 이어서 읽을까요?' : '어떤 아이와 함께 볼까요?'}
        onClose={() => setPicker(null)}
        onSelected={(child) => {
          if (!picker) return;
          setPicker(null);
          // 고른 아이가 진행을 남긴 아이일 때만 이어 읽고, 아니면 처음부터 시작한다(이어 읽기 후보가 없으면 플레이어가 멈춘다).
          const ownsProgress = picker.resume && progress?.storyId === picker.storyId && progress.childId === child.id;
          navigate(storyPlayPath(picker.storyId, { childId: child.id, resume: ownsProgress, from: ownsProgress ? undefined : 'home' }));
        }}
      />
    </AppNavShell>
  );
}

/** 리포트 도착 카드를 닫은 시점(그때 본 가장 새 리포트 시각). 아이마다 따로 둔다. */
/** 최근 읽은 동화 표지는 시안 HOME-08처럼 그림 아래쪽을 남긴다(세로 0.32~0.91 구간이 보인다). */
const RECENT_COVER_FOCUS_Y = 0.78;

const ARRIVAL_SEEN_KEY = 'qstory.home.reportArrivalSeen';
function readSeen(key: string): string | null {
  try { return authStorages().local()?.getItem(key) ?? null; } catch { return null; }
}
function writeSeen(key: string, value: string) {
  try { authStorages().local()?.setItem(key, value); } catch { /* 못 남기면 다음 방문에 한 번 더 보일 뿐이다. */ }
}

/** HOME-00 리포트 도착 카드 - 옅은 보라 띠에 표지·문구·리포트 보기·닫기. */
function ReportArrivalCard({ arrival, cover, compact, onOpen, onClose }: {
  arrival: ReportArrival;
  cover: string | null;
  compact: boolean;
  onOpen: () => void;
  onClose: () => void;
}) {
  return (
    <View accessibilityRole="summary" style={[styles.notice, styles.arrival, compact && styles.noticeCompact]}>
      {compact ? null : <DashCover uri={cover} width={128} height={80} radius={16} label="리포트 이야기 표지" />}
      <View style={styles.noticeText}>
        <Text style={styles.noticeTitle}>{arrival.title}</Text>
        <Text style={styles.noticeBody}>{arrival.body}</Text>
      </View>
      <NoticeButton label="리포트 보기" onPress={onOpen} />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="리포트 도착 안내 닫기"
        onPress={onClose}
        hitSlop={4}
        style={({ pressed }) => [styles.noticeClose, pressed && styles.pressed]}
      >
        <Icon name="close" size={24} color={C.neutral700} />
      </Pressable>
    </View>
  );
}

/** 안내 띠 안의 흰 테두리 버튼(시안 btn/리포트 보기·btn/반 코드 연결하기). */
function NoticeButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.noticeButton, pressed && styles.pressed]}>
      <Text style={styles.noticeButtonText}>{label}</Text>
    </Pressable>
  );
}

function HeroRecommendation({
  story,
  ctaLabel,
  stacked,
  onPress,
  locked,
}: {
  story: StoryCatalogEntry;
  ctaLabel: string;
  stacked: boolean;
  onPress: () => void;
  locked: boolean;
}) {
  return (
    <DashCard style={[styles.hero, stacked && styles.heroStacked, stacked && styles.cardCompact]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={locked ? `잠김, ${story.title}` : story.title}
        onPress={onPress}
        style={({ pressed }) => [styles.heroCover, stacked && styles.heroCoverStacked, pressed && styles.pressed]}
      >
        <DashCover uri={story.coverImageUrl} width="100%" height={stacked ? 200 : '100%'} radius={stacked ? 24 : 32} label={`${story.title} 표지 그림`} />
        {locked ? (
          <View style={styles.heroLockBadge}>
            <Icon name="lock" size={16} color={C.white} />
          </View>
        ) : null}
      </Pressable>
      <View style={[styles.heroText, stacked && styles.heroTextStacked]}>
        <DashChip icon="sparkles" label="오늘의 추천" color={C.purple600} bg={C.purple50} border={C.purple200} size={stacked ? 'default' : 'large'} />
        <Text style={[styles.heroTitle, stacked && styles.heroTitleStacked]} numberOfLines={2}>{story.title}</Text>
        {story.description ? <Text style={[styles.heroBody, stacked && styles.heroBodyStacked]} numberOfLines={4}>{story.description}</Text> : null}
        <WebPillButton label={ctaLabel} onPress={onPress} arrow size={stacked ? 'md' : 'hero'} style={styles.heroCta} />
      </View>
    </DashCard>
  );
}

/** 시안 링크 · 리포트 보기 - 17 Bold 보라 글자와 22 화살표. */
function ArrowLink({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="link" onPress={onPress} hitSlop={8} style={({ pressed }) => [styles.arrowLink, pressed && styles.pressed]}>
      <Text style={styles.arrowLinkText}>{label}</Text>
      <Icon name="next" size={22} color={C.purple600} strokeWidth={2.4} />
    </Pressable>
  );
}

/**
 * 히어로 선정: 아이 연령대의 카테고리 힌트에 매칭되는 이야기 중 첫 번째. 매칭이 없으면
 * 카탈로그의 첫 번째 이야기(사실상 HG 대표작).
 */
function pickHero(all: StoryCatalogEntry[], ageBand: AgeBand | null, read: ReadonlySet<string> = new Set()): StoryCatalogEntry | null {
  if (all.length === 0) return null;
  // 다 읽었으면 처음 목록으로 돌아간다.
  const unread = all.filter((story) => !read.has(story.storyId));
  const stories = unread.length > 0 ? unread : all;
  if (!ageBand) return stories[0];
  const hints = AGE_BAND_CATEGORY_HINTS[ageBand];
  const match = stories.find((story) => story.category && hints.includes(story.category));
  return match ?? stories[0];
}

const styles = StyleSheet.create({
  content: {
    flex: 1,
    width: '100%',
    maxWidth: DASHBOARD_CONTENT_MAX,
    alignSelf: 'center',
    paddingHorizontal: DASHBOARD_CONTENT_PADDING,
    paddingTop: 48,
    paddingBottom: 64,
  },
  layout: { gap: 24 },
  layoutWide: { flexDirection: 'row', alignItems: 'flex-start', gap: DASHBOARD_SIDEBAR_GAP },
  sidebar: { gap: 18 },
  sidebarWide: { width: DASHBOARD_SIDEBAR_WIDTH },
  sideCard: { paddingHorizontal: 24, paddingVertical: 24, gap: 20 },
  main: { flex: 1, minWidth: 0, gap: 24 },
  cardCompact: { paddingHorizontal: 20, paddingVertical: 20, gap: 18, borderRadius: 24 },
  // 시안 인사 - 32 ExtraBold 제목과 20 Regular 한 줄, 사이 8.
  greeting: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingVertical: 8 },
  headerText: { flex: 1, minWidth: 0, gap: 8 },
  headerTitle: { ...dashText.h3, color: C.neutral900 },
  headerTitleCompact: { fontSize: 26, lineHeight: 34 },
  headerBody: { ...dashText.bodyMRegular, color: C.neutral700 },
  headerBodyCompact: { ...dashText.bodySRegular },
  // 시안 최근 읽은 동화 - 위 24 · 아래 28, 간격 16, 제목 22 Bold, 작품명 20 Bold.
  recentCard: { gap: 16, paddingBottom: 28 },
  recentHeading: { ...dashText.bodyLBold, color: C.neutral900 },
  recentTitle: { ...dashText.bodyM, color: C.neutral800 },
  arrowLink: { flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'flex-start' },
  arrowLinkText: { ...dashText.bodyS, color: C.purple600 },
  // 시안: 삽화 560×460(반지름 32) · 간격 48 · 설명 칸. 좁아지면 삽화가 비율을 지키며 줄어든다.
  hero: { flexDirection: 'row', alignItems: 'center', gap: 48 },
  heroStacked: { flexDirection: 'column', alignItems: 'stretch', gap: 20 },
  heroCover: { flexGrow: 560, flexShrink: 1, flexBasis: 0, minWidth: 0, maxWidth: 560, aspectRatio: 560 / 460 },
  heroCoverStacked: { flexGrow: 0, flexBasis: 'auto', maxWidth: undefined, aspectRatio: undefined },
  heroTextStacked: { flexGrow: 0, flexBasis: 'auto' },
  heroText: { flexGrow: 536, flexShrink: 1, flexBasis: 0, minWidth: 0, gap: 20, alignItems: 'flex-start' },
  heroTitle: { ...dashText.h1, color: C.neutral900 },
  heroTitleStacked: { ...dashText.h3 },
  heroBody: { ...dashText.bodyL, color: C.neutral700 },
  heroBodyStacked: { ...dashText.bodySRegular },
  heroCta: { alignSelf: 'flex-start' },
  // 카탈로그 로딩 중 히어로 자리 placeholder.
  heroLoader: { alignItems: 'center', justifyContent: 'center', minHeight: 160 },
  heroLockBadge: {
    position: 'absolute',
    top: 14,
    right: 14,
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(39,34,45,0.55)',
  },
  // 시안 저장 안내·반 코드 안내 띠 - 반지름 32, 위아래 24, 문구 20 Bold/17 Regular, 버튼 높이 56.
  notice: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 20,
    borderWidth: 1,
    borderRadius: 32,
    paddingVertical: 24,
    paddingLeft: 32,
    paddingRight: 32,
  },
  noticeCompact: { paddingHorizontal: 20, paddingVertical: 20, gap: 14, borderRadius: 24 },
  arrival: { backgroundColor: C.purple50, borderColor: C.purple200, paddingLeft: 24 },
  classNotice: { backgroundColor: C.neutral50, borderColor: C.neutral200 },
  noticeText: { flexGrow: 1, flexShrink: 1, flexBasis: 240, minWidth: 0, gap: 4 },
  noticeTitle: { ...dashText.bodyM, color: C.neutral900 },
  noticeBody: { ...dashText.bodySRegular, color: C.neutral600 },
  noticeButton: {
    height: 56,
    paddingHorizontal: 28,
    borderRadius: 999,
    borderWidth: 2,
    borderColor: C.purple200,
    backgroundColor: C.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  noticeButtonText: { ...dashText.bodyS, color: C.purple600 },
  noticeClose: { width: 48, height: 48, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.85 },
  errorText: { ...dashText.caption, color: C.error, textAlign: 'center' },
});
