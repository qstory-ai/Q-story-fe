import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useNavigate, useLocation } from 'react-router-dom';

import { AppNavShell, Icon, LoadingState, WebPillButton, webColors as C } from '@/shared/ui';
import { messageForError } from '@/shared/api';
import { authStorages } from '@/shared/qa';
import { formatMonthDay, primeResponseAudio, relativeDayLabel, withParticle } from '@/shared/lib';
import { NotificationBell } from '@/features/notification-center';
import { dashboardNavItems, useAuth, useRoleGuard } from '@/entities/auth';
import { listStories, unlockStateFor, type StoryCatalogEntry } from '@/entities/story';
import { resumeStart, startStoryFromHome, storyDestination, storyPlayPath, type StartDecision } from '@/features/story-library';
import { timeOfDayGreeting } from '@/features/home-section';
import { ChildPickerModal, ChildSelector } from '@/features/child-selector';
import { AGE_BAND_CATEGORY_HINTS, AGE_BAND_LABELS, useChildren, type AgeBand } from '@/entities/child';
import { hasKoreanBatchim } from '@/entities/narration';
import { loadLocalStoryProgress, progressForSelectedChild, type LocalStoryProgress } from '@/entities/analytics';
import { clearTrialSavedNote, readTrialSavedNote } from '@/entities/trial-session';
import { EXITED_BADGE_LABEL, isExitedSession, listStoryCompletions, type StoryCompletionSummary } from '@/entities/story-completion';
import { listParentTutorReports, tutorReportSource, type TutorReportSummary } from '@/entities/tutor';
import { formatReportDuration, webOnly } from '@/widgets/session-report';
import {
  DASHBOARD_CONTENT_MAX,
  DASHBOARD_CONTENT_PADDING,
  DASHBOARD_SIDEBAR_BREAKPOINT,
  DASHBOARD_SIDEBAR_GAP,
  DASHBOARD_SIDEBAR_WIDTH,
  DashCard,
  DashChip,
  DashCover,
  DashHeading,
  DashLink,
  DashNote,
  DashRow,
  dashText,
  useDashboardWidth,
} from '@/widgets/parent-dashboard-kit';

import { reportArrival, type ReportArrival } from '../model/report-arrival';

/**
 * 부모 홈("/parent") - IA "[1] 홈"의 아이 중심 큐레이션 화면:
 *
 *   1. 상단 바 - 브랜드 + 알림 벨.
 *   2. 아이 선택 - 넷플릭스식 아바타 로우. 이 컴포넌트가 selectedChild를 바꿔 놓으면 아래
 *      섹션들이 그 아이 기준으로 다시 계산된다.
 *   3. 메인 추천 히어로 - 아이 연령대에 맞는 대표 이야기 한 편(크게). 매칭 규칙은 아래 함수
 *      참조. 폴백은 카탈로그의 첫 번째 이야기. 누르면 상세를 거치지 않고 선택된 아이로 바로
 *      플레이어를 연다(startStoryFromHome).
 *   4. 이어서 읽기 - 브라우저 하나당 최대 1개인 LocalStoryProgress를 그대로 카드화. 진행을 남긴
 *      아이로 재생한다(resumeStart).
 *   5. 아이에게 추천하는 작품 - 아이 연령대 카테고리 힌트에 맞는 이야기 먼저, 나머지는 새 작품 순.
 *   6. 최근 리포트 - 가장 최근 리포트 몇 건만. 전체 목록·달력은 리포트 탭이 맡는다.
 *   7. 반 코드 안내 - 아직 반 수업 리포트가 없는 보호자에게 반 연결을 권한다(HOME-00 2784:1192).
 *
 * 본문 맨 위에는 새 리포트가 있을 때만 리포트 도착 카드가 뜬다(HOME-00). 체험 기록을 옮긴 직후에도
 * 저장 완료 화면 대신 이 카드로 안내한다.
 *
 * 전체 카탈로그는 /library 탭이 맡는다.
 */
export function ParentHomePage() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { state } = useAuth();
  const { width, onLayout } = useDashboardWidth();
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
  const activityLoading = !completionsDone || !reportsDone;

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

  const hero = useMemo(() => pickHero(stories ?? [], selectedAgeBand), [stories, selectedAgeBand]);
  const forChild = useMemo(
    () => pickForChild(stories ?? [], selectedAgeBand, hero?.storyId),
    [stories, selectedAgeBand, hero],
  );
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

  const recentActivity = useMemo(
    () => mergeRecentActivity(completions, tutorReports, stories ?? []).slice(0, RECENT_REPORT_LIMIT),
    [completions, tutorReports, stories],
  );

  if (state.status !== 'authenticated') return null;

  const displayName = selectedChild?.name ?? state.user.displayName;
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

  const continueCard = progress ? (
    <DashCard style={[styles.sideCard, compact && styles.cardCompact]}>
      <DashHeading
        icon="book"
        title="이어서 읽기"
        subtitle={`${withParticle(selectedChild?.name || progress.childName || displayName, '이/가')} ${relativeDayLabel(progress.savedAt)} 읽던 이야기예요.`}
      />
      <ContinueReadingCard
        progress={progress}
        stories={stories ?? []}
        onPress={() => follow(resumeStart({ progress, children }), progress.storyId, true)}
      />
    </DashCard>
  ) : null;

  return (
    <AppNavShell tone="warm" items={dashboardNavItems(state.user, navigate, pathname)}>
      <View style={styles.content} onLayout={onLayout}>
        <View style={[styles.layout, sideBySide && styles.layoutWide]}>
          <View style={[styles.sidebar, sideBySide && styles.sidebarWide, webOnly(sideBySide ? { position: 'sticky', top: 24 } : {})]}>
            <DashCard style={[styles.sideCard, compact && styles.cardCompact]}>
              <ChildSelector greeting="아이를 골라 주세요" variant="dashboard" />
            </DashCard>
            {sideBySide ? continueCard : null}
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

            {/* 인사말은 아이가 선택된 경우에만 - 미선택이면 ChildSelector가 "아이를 골라 주세요"로 이미 안내한다. */}
            <DashCard style={[styles.headerCard, compact && styles.cardCompact]}>
              <View style={styles.headerText}>
                <Text accessibilityRole="header" style={styles.headerTitle}>
                  {selectedChild
                    ? // "님과"(존칭) 대신 아이 이름에 받침 유무로 이/와를 붙이는 애칭 톤 - child-address.ts와 같은 방식.
                      `${selectedChild.name}${hasKoreanBatchim(selectedChild.name) ? '이와' : '와'} 오늘의 이야기`
                    : '오늘의 이야기'}
                </Text>
                {selectedChild ? (
                  <Text style={styles.headerBody}>{`${timeOfDayGreeting()}. ${selectedChild.name}에게 딱 맞는 이야기를 골라 봤어요.`}</Text>
                ) : null}
              </View>
              <NotificationBell token={state.token} size={compact ? 'default' : 'large'} />
            </DashCard>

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

            {sideBySide ? null : continueCard}

            {forChild.length > 0 ? (
              <DashCard style={compact && styles.cardCompact}>
                <DashHeading
                  icon="sparkles"
                  size={compact ? 'default' : 'large'}
                  title={selectedChild ? `${selectedChild.name}에게 추천하는 작품` : '아이에게 추천하는 작품'}
                  subtitle={selectedChild ? AGE_BAND_LABELS[selectedChild.ageBand] + '에 어울리는 이야기예요.' : undefined}
                  right={
                    <DashLink
                      label="더 보기"
                      accessibilityLabel={`${selectedChild ? `${selectedChild.name}에게 추천하는 작품` : '아이에게 추천하는 작품'} 더 보기`}
                      onPress={() => navigate('/library')}
                    />
                  }
                />
                <View style={styles.grid}>
                  {forChild.map((story) => (
                    <StoryTile
                      key={story.storyId}
                      story={story}
                      width={tileWidth(mainWidth - (compact ? 40 : 88) - 2)}
                      locked={unlockStateFor(story, state) === 'locked'}
                      onPress={() => navigate(storyDestination(story, state))}
                    />
                  ))}
                </View>
              </DashCard>
            ) : null}

            {/* 리포트 목록·달력은 리포트 탭에 하나로 둔다 - 홈에는 최근 몇 건과 바로가기만. */}
            <DashCard style={compact && styles.cardCompact}>
              <DashHeading
                icon="report"
                title="최근 리포트"
                right={<DashLink label="더 보기" accessibilityLabel="최근 리포트 더 보기" onPress={() => navigate('/reports')} />}
              />
              {activityLoading ? (
                <LoadingState compact label="리포트를 불러오는 중이에요…" />
              ) : recentActivity.length === 0 ? (
                <DashNote title="아직 리포트가 없어요" body="첫 이야기를 끝까지 읽으면 여기에 리포트가 생겨요." />
              ) : (
                <View style={styles.rows}>
                  {recentActivity.map((entry, index) => (
                    <RecentActivityRow
                      key={entry.id}
                      entry={entry}
                      cover={coverOf(entry.storyId)}
                      highlighted={index === 0}
                      compact={compact}
                      onPress={() => navigate(`/reports/${entry.id}?from=home_card`)}
                    />
                  ))}
                </View>
              )}
            </DashCard>

            {/* 반 수업 리포트가 이미 오는 보호자에게는 반 연결 안내를 띄우지 않는다. */}
            {reportsDone && tutorReports.length === 0 ? (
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

/** 홈의 최근 리포트 개수 - 나머지는 리포트 탭에서 본다. */
const RECENT_REPORT_LIMIT = 3;

/* -------------------------------------------------------------------- helpers */

/** 추천 격자 칸 너비 - 시안은 1144 안쪽에 372 칸(3칸). 보통 3칸, 좁으면 2칸. */
function tileWidth(inner: number): number {
  const columns = inner >= 560 ? 3 : 2;
  return Math.floor((inner - TILE_GAP * (columns - 1)) / columns);
}
const TILE_GAP = 14;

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

function StoryTile({ story, width, locked, onPress }: { story: StoryCatalogEntry; width: number; locked: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={locked ? `잠김, ${story.title}` : story.title}
      onPress={onPress}
      style={({ pressed }) => [styles.tile, { width }, pressed && styles.pressed]}
    >
      <View>
        <DashCover uri={story.coverImageUrl} width="100%" height={Math.round((width * 252) / 372)} radius={24} label={`${story.title} 표지 그림`} />
        {locked ? (
          <View style={styles.tileLock}>
            <Icon name="lock" size={14} color={C.white} />
          </View>
        ) : null}
      </View>
      <Text style={styles.tileTitle} numberOfLines={1}>{story.title}</Text>
    </Pressable>
  );
}

function ContinueReadingCard({
  progress,
  stories,
  onPress,
}: {
  progress: LocalStoryProgress;
  stories: StoryCatalogEntry[];
  onPress: () => void;
}) {
  const story = stories.find((s) => s.storyId === progress.storyId);
  // 진행률 근사치: elapsedSeconds를 12분 기준으로 나눈다. 실제 총 시간이 저장되지 않아서
  // 정확한 비율은 아직 알 수 없고, 이 근사치는 "얼마나 진행됐는지" 감만 준다(0.05~0.95 clamp).
  const rawProgress = Math.min(0.95, Math.max(0.05, progress.elapsedSeconds / (12 * 60)));
  const title = story?.title ?? '이어서 읽기';
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={title} onPress={onPress} style={({ pressed }) => [styles.continue, pressed && styles.pressed]}>
      <DashCover uri={story?.coverImageUrl} width="100%" height={140} radius={20} label={`${title} 표지 그림`} />
      <Text style={styles.continueTitle} numberOfLines={1}>{title}</Text>
      <View style={styles.progressTrack} accessibilityLabel={`진행률 ${Math.round(rawProgress * 100)}퍼센트`}>
        <View style={[styles.progressFill, { width: `${Math.round(rawProgress * 100)}%` }]} />
      </View>
    </Pressable>
  );
}

type RecentActivityEntry =
  | { id: string; kind: 'completion'; storyId: string; label: string; meta: string; iso: string; exited?: boolean }
  | { id: string; kind: 'tutor-report'; storyId: string; label: string; meta: string; iso: string };

function RecentActivityRow({
  entry,
  cover,
  highlighted,
  compact,
  onPress,
}: {
  entry: RecentActivityEntry;
  cover: string | null;
  highlighted: boolean;
  compact: boolean;
  onPress: () => void;
}) {
  return (
    <DashRow
      cover={cover}
      title={entry.label}
      meta={entry.meta}
      highlighted={highlighted}
      compact={compact}
      chips={
        entry.kind === 'completion' && entry.exited ? (
          <DashChip icon="clock" label={EXITED_BADGE_LABEL} color={C.orange700} bg={C.orange100} />
        ) : entry.kind === 'completion' ? (
          // 끝까지 읽은 기록(endStatus가 중간 종료가 아님) - 시안 "본편 완료" 초록 칩.
          <DashChip icon="check" label="본편 완료" color={C.green600} bg={C.green50} />
        ) : (
          <DashChip icon="users" label="반·수업" color={C.purple600} bg={C.skyblue100} />
        )
      }
      onPress={onPress}
    />
  );
}

/** 기록 줄 날짜 - 시안 "12월 13일 (일) · 오후 3:55". 기기 시간대 기준. */
const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];
function formatRecordWhen(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return formatMonthDay(iso);
  const hours = date.getHours();
  const minutes = String(date.getMinutes()).padStart(2, '0');
  const clock = `${hours < 12 ? '오전' : '오후'} ${hours % 12 === 0 ? 12 : hours % 12}:${minutes}`;
  return `${formatMonthDay(iso)} (${WEEKDAYS[date.getDay()]}) · ${clock}`;
}

/**
 * 히어로 선정: 아이 연령대의 카테고리 힌트에 매칭되는 이야기 중 첫 번째. 매칭이 없으면
 * 카탈로그의 첫 번째 이야기(사실상 HG 대표작).
 */
function pickHero(stories: StoryCatalogEntry[], ageBand: AgeBand | null): StoryCatalogEntry | null {
  if (stories.length === 0) return null;
  if (!ageBand) return stories[0];
  const hints = AGE_BAND_CATEGORY_HINTS[ageBand];
  const match = stories.find((story) => story.category && hints.includes(story.category));
  return match ?? stories[0];
}

function pickForChild(
  stories: StoryCatalogEntry[],
  ageBand: AgeBand | null,
  excludeStoryId: string | null | undefined,
): StoryCatalogEntry[] {
  if (stories.length === 0) return [];
  const filtered = stories.filter((story) => story.storyId !== excludeStoryId);
  if (!ageBand) {
    return [...filtered].sort((a, b) => (b.contentVersion || '').localeCompare(a.contentVersion || '')).slice(0, 8);
  }
  const hints = AGE_BAND_CATEGORY_HINTS[ageBand];
  const matches = filtered.filter((story) => story.category && hints.includes(story.category));
  // 매칭이 부족할 땐 나머지를 새 작품 순으로 채운다 - 따로 있던 "새로운 작품" 줄을 이 줄에 합쳤다.
  // 신작 플래그가 아직 스키마에 없어 contentVersion 내림차순으로 대신한다.
  const rest = filtered
    .filter((story) => !matches.includes(story))
    .sort((a, b) => (b.contentVersion || '').localeCompare(a.contentVersion || ''));
  return [...matches, ...rest].slice(0, 8);
}

function mergeRecentActivity(
  completions: StoryCompletionSummary[],
  tutorReports: TutorReportSummary[],
  stories: StoryCatalogEntry[],
): RecentActivityEntry[] {
  const completionEntries: RecentActivityEntry[] = completions.map((completion) => {
    const story = stories.find((s) => s.storyId === completion.storyId);
    return {
      id: completion.id,
      kind: 'completion' as const,
      storyId: completion.storyId,
      label: story?.title ?? completion.storyId,
      meta: `${formatRecordWhen(completion.completedAt)} · ${formatReportDuration(completion.durationSeconds)}`,
      iso: completion.completedAt,
      exited: isExitedSession(completion),
    };
  });
  const tutorEntries: RecentActivityEntry[] = tutorReports.map((report) => ({
    id: report.id,
    kind: 'tutor-report' as const,
    storyId: report.storyId,
    label: `${stories.find((s) => s.storyId === report.storyId)?.title ?? report.storyId} · ${tutorReportSource(report)}`,
    meta: `${formatRecordWhen(report.completedAt)} · ${formatReportDuration(report.durationSeconds)}`,
    iso: report.completedAt,
  }));
  return [...completionEntries, ...tutorEntries].sort((a, b) => (b.iso > a.iso ? 1 : -1));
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
  headerCard: { flexDirection: 'row', alignItems: 'center', gap: 24 },
  headerText: { flex: 1, minWidth: 0, gap: 8 },
  headerTitle: { ...dashText.h3, color: C.neutral900 },
  headerBody: { ...dashText.bodyMRegular, color: C.neutral700 },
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
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: TILE_GAP },
  tile: { gap: 14 },
  tileLock: {
    position: 'absolute',
    top: 10,
    right: 10,
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(39,34,45,0.55)',
  },
  tileTitle: { ...dashText.bodyLBold, color: C.neutral900 },
  continue: { gap: 10 },
  continueTitle: { ...dashText.bodyS, color: C.neutral900 },
  progressTrack: { height: 8, borderRadius: 4, backgroundColor: C.purple100, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 4, backgroundColor: C.purple500 },
  rows: { gap: 12 },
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
