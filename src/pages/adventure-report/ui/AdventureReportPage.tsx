import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Image, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';

import { AppNavShell, Icon, LoadingState, kidAsset, webColors as C } from '@/shared/ui';
import { messageForError } from '@/shared/api';
import { childGivenName } from '@/shared/lib';
import { dashboardNavItems, useAuth, useRoleGuard } from '@/entities/auth';
import { useChildren } from '@/entities/child';
import { listStories, type StoryCatalogEntry } from '@/entities/story';
import {
  ADVENTURE_DAY,
  adventureBookPath,
  adventureOrdinal,
  adventureStepPath,
  adventureWeekName,
  adventureWeekPath,
  adventureWeekRange,
  fetchAdventureReport,
  monthDay,
  readReportInsights,
  todayKst,
  WinterOrderApiError,
  type AdventureReport,
  type AdventureStep,
} from '@/entities/winter-order';
import { forgetPinUnlock } from '@/features/parent-pin';
import { DASHBOARD_CONTENT_MAX, DASHBOARD_CONTENT_PADDING, useDashboardWidth } from '@/widgets/parent-dashboard-kit';

import {
  childOwn,
  createProcess,
  dialogueScenes,
  fallbackHighlight,
  reportBookState,
  reportDays,
  reportStats,
  reportExpired,
  reportSummaryLine,
  sceneShots,
  timelineLine,
  type BookState,
  type ReportDay,
  type ReportStat,
} from '../model/adventure-report';

const ART = '/guardian/winter/adventure';
const DAY_ART: Record<AdventureStep, string> = {
  READ: `${ART}/day-read.webp`,
  TALK: `${ART}/day-talk.webp`,
  CREATE: `${ART}/day-create.webp`,
};
const STEP_TITLE: Record<AdventureStep, string> = { READ: '그림책 세계로\n출발!', TALK: '비밀 우체국', CREATE: '상상력 연구소' };
const STEP_COLOR: Record<AdventureStep, string> = { READ: C.skyblue700, TALK: C.pink700, CREATE: C.orange700 };
// 03 타임라인 점은 요일 글자보다 한 단계 밝다(시안 Skyblue/500, Pink/500, Orange/500).
const DOT_COLOR: Record<AdventureStep, string> = { READ: C.skyblue500, TALK: C.pink500, CREATE: '#fd7b26' };
const SKY800 = '#236089';
const PINK300 = '#ff9cb2';
/** 펼친 대화에서 아이 말풍선 색과 한 줄 정리 화살표 색. */
const CHILD_BUBBLE: Record<AdventureStep, string> = { READ: C.skyblue300, TALK: PINK300, CREATE: C.orange100 };
const SUMMARY_ARROW: Record<AdventureStep, string> = { READ: C.skyblue600, TALK: C.pink600, CREATE: C.orange700 };

const TOC = [
  { id: 'rpt-scene', label: '이번 주 아이의 한 장면' },
  { id: 'rpt-stats', label: '이번 주 모험 기록' },
  { id: 'rpt-week', label: '우리 아이의 일주일' },
  { id: 'rpt-insight', label: '큐돌이가 발견한 우리 아이의 생각' },
  { id: 'rpt-talk', label: '우리 아이와 나눠 볼 이야기' },
  { id: 'rpt-book', label: '모험록에 담겼어요' },
] as const;

/** 06 제목. 목차에도 같은 말을 쓴다(RPT-18 · 24는 '모험록을 채우고 있어요', RPT-27은 '모험록에 아직 담지 못했어요'). */
function bookSectionTitle(kind: BookState['kind']): string {
  return kind === 'filled' ? '모험록에 담겼어요' : kind === 'notSaved' ? '모험록에 아직 담지 못했어요' : '모험록을 채우고 있어요';
}

type Load =
  | { status: 'loading' }
  | { status: 'ready'; report: AdventureReport }
  | { status: 'notOpen'; message: string }
  | { status: 'noPass' }
  | { status: 'missing' }
  | { status: 'error'; message: string };

/**
 * 주간 보호자 리포트(시안 RPT-15). 그 주 모험 6일 차 오전 9시에 열린다. PIN 화면(RPT-14)은 라우터의 ParentPinGate가 맡는다.
 * 왼쪽은 그림책과 목차, 오른쪽은 여섯 칸이다. 기록이 없는 칸은 비어 있다고 분명히 쓴다(RPT-18 · 23 · 24 · 27).
 * - 04 · 05는 큐돌이 정리 글(insights)로 그린다. 아직 없으면 04는 정리 중이라고 쓰고 05는 빼고 번호는 그대로 둔다.
 */
export function AdventureReportPage() {
  const navigate = useNavigate();
  const params = useParams();
  const [search] = useSearchParams();
  const weekNumber = Number(params.week);
  const { state } = useAuth();
  useRoleGuard(navigate, ['PARENT']);
  const { children, selectedChild } = useChildren();
  const childId = search.get('child') ?? selectedChild?.id ?? null;
  const { width, onLayout } = useDashboardWidth();
  const compact = width > 0 && width < 640;
  const stacked = width > 0 && width < 1100;
  // 태블릿 폭에서는 03 요일 칸(180)을 기록 위로 올린다. 옆에 두면 대표 말이 몇 글자씩 꺾인다.
  const narrow = width > 0 && width < 1000;

  const token = state.status === 'authenticated' ? state.token : null;
  const [stories, setStories] = useState<StoryCatalogEntry[] | null>(null);
  const [attempt, setAttempt] = useState(0);
  // 요청마다 키를 붙여 두고, 키가 안 맞으면 불러오는 중으로 본다(effect 안에서 바로 setState하지 않으려고).
  const validWeek = Number.isInteger(weekNumber) && weekNumber >= 1 && weekNumber <= 4;
  const loadKey = `${childId ?? ''}:${weekNumber}:${attempt}`;
  const [loaded, setLoad] = useState<{ key: string; value: Load } | null>(null);
  const load: Load = !validWeek ? { status: 'missing' } : loaded?.key === loadKey ? loaded.value : { status: 'loading' };
  const [active, setActive] = useState<string>(TOC[0].id);

  useEffect(() => {
    if (!token || !childId || !validWeek) return;
    let cancelled = false;
    const key = `${childId}:${weekNumber}:${attempt}`;
    fetchAdventureReport(token, childId, weekNumber)
      .then((report) => {
        if (!cancelled) setLoad({ key, value: { status: 'ready', report } });
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        if (error instanceof WinterOrderApiError && error.status === 403) setLoad({ key, value: { status: 'notOpen', message: error.message } });
        else if (error instanceof WinterOrderApiError && error.status === 402) setLoad({ key, value: { status: 'noPass' } });
        else if (error instanceof WinterOrderApiError && (error.status === 404 || error.status === 400)) setLoad({ key, value: { status: 'missing' } });
        else setLoad({ key, value: { status: 'error', message: messageForError(error, '리포트를 불러오지 못했어요.') } });
      });
    return () => {
      cancelled = true;
    };
  }, [token, childId, weekNumber, validWeek, attempt]);

  useEffect(() => {
    let cancelled = false;
    listStories()
      .then((list) => {
        if (!cancelled) setStories(list);
      })
      .catch(() => {
        // 표지가 없어도 리포트는 읽을 수 있다.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (state.status !== 'authenticated') return null;

  const report = load.status === 'ready' ? load.report : null;
  // 보호자 화면은 성을 뺀 이름으로 부른다(시안: 이아름 → 아름이의, 아름이가).
  const childName = childGivenName(report?.name ?? children.find((child) => child.id === childId)?.name) || '아이';
  const story = report?.storyId ? stories?.find((item) => item.storyId === report.storyId) ?? null : null;
  const bookLabel = report ? bookSectionTitle(reportBookState(reportDays(report)).kind) : TOC[5].label;
  // 05는 큐돌이 정리 글에 이야깃거리가 있을 때만 본문에 그린다. 목차도 같이 빼고 번호는 그대로 둔다.
  const hasTalk = report ? Boolean(readReportInsights(report.insights).talk) : false;
  const jump = (id: string) => {
    setActive(id);
    if (Platform.OS === 'web' && typeof document !== 'undefined') document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const heading = (
    <View style={styles.heading}>
      <Pressable accessibilityRole="link" onPress={() => navigate('/reports')} style={styles.back}>
        <Image source={{ uri: `${ART}/icon-left.svg` }} style={styles.backIcon} />
        <Text style={styles.backText}>리포트 목록</Text>
      </Pressable>
      <View style={styles.headingText}>
        <Text style={styles.eyebrow}>{`그림책 모험대 1기 · ${Number.isInteger(weekNumber) ? weekNumber : ''}주차`}</Text>
        <Text accessibilityRole="header" style={[styles.title, compact && styles.titleCompact]}>
          {`${childOwn(childName)} ${adventureOrdinal(weekNumber)} 그림책 모험`}
        </Text>
        {/* 같은 요일 모험을 다시 하면 서버가 그 요일 기록을 새 것으로 덮어쓴다(지명 님 2027-01-02 회의). */}
        {report ? <Text style={styles.note}>가장 최근 완료한 활동 기준으로 작성된 리포트예요. 같은 모험을 다시 하면 새 기록으로 바뀌어요.</Text> : null}
      </View>
    </View>
  );

  return (
    <AppNavShell tone="warm" items={dashboardNavItems(state.user, navigate, '/reports')}>
      <View style={styles.backdrop}>
        <View style={[styles.page, compact && styles.pageCompact]} onLayout={onLayout}>
          {!report ? (
            <View style={styles.main}>
              {heading}
              <StateCard
                load={load}
                noChild={!childId}
                onRetry={() => setAttempt((n) => n + 1)}
                onWeek={() => navigate(adventureWeekPath(weekNumber))}
                onLibrary={() => navigate('/library')}
              />
            </View>
          ) : (
            <View style={[styles.row, stacked && styles.rowStacked]}>
              {!stacked ? (
                <View style={styles.side}>
                  <View style={styles.bookCard}>
                    <Cover uri={story?.coverImageUrl ?? null} style={styles.sideCover} label={story?.title} />
                    <View style={styles.bookText}>
                      <Text style={styles.bookTitle}>{story?.title ?? `${report.week}주차 그림책`}</Text>
                      <Text style={styles.bookDate}>{adventureWeekRange(report.startsOn)}</Text>
                    </View>
                  </View>
                  <View style={styles.toc}>
                    {TOC.filter((item) => item.id !== 'rpt-talk' || hasTalk).map((item, index) => (
                      <Pressable key={item.id} accessibilityRole="link" onPress={() => jump(item.id)} style={[styles.tocItem, active === item.id && styles.tocActive]}>
                        <Text style={[styles.tocNum, active === item.id && styles.tocTextActive]}>{String(index + 1).padStart(2, '0')}</Text>
                        <Text style={[styles.tocLabel, active === item.id && styles.tocTextActive]}>{item.id === 'rpt-book' ? bookLabel : item.label}</Text>
                      </Pressable>
                    ))}
                  </View>
                </View>
              ) : null}
              <View style={styles.main}>
                {heading}
                <ReportBody report={report} story={story} childName={childName} compact={compact} narrow={narrow} navigate={navigate} childId={childId} />
              </View>
            </View>
          )}
        </View>
      </View>
    </AppNavShell>
  );
}

/* ------------------------------------------------------------ 본문 */

function ReportBody({
  report,
  story,
  childName,
  compact,
  narrow,
  navigate,
  childId,
}: {
  report: AdventureReport;
  story: StoryCatalogEntry | null;
  childName: string;
  compact: boolean;
  narrow: boolean;
  navigate: (to: string) => void;
  childId: string | null;
}) {
  const days = useMemo(() => reportDays(report), [report]);
  const insights = useMemo(() => readReportInsights(report.insights), [report.insights]);
  const highlight = insights.highlight ?? fallbackHighlight(days);
  const book = reportBookState(days);
  // 이용 기간이 끝났으면 이어 하기 · 다음 모험 안내를 숨긴다. 지난 기록과 모험록은 그대로 볼 수 있다.
  const today = todayKst();
  const expired = reportExpired(report.accessEndsOn, today);
  const shots = sceneShots(days, childName);
  // 여러 날을 함께 펼칠 수 있다(시안 3144:18324는 월요일과 수요일을 같이 펼친 모습).
  const [open, setOpen] = useState<AdventureStep[]>([]);
  const toggle = (step: AdventureStep) => setOpen((list) => (list.includes(step) ? list.filter((item) => item !== step) : [...list, step]));

  return (
    <>
      <Section id="rpt-scene" num={1} title="이번 주 아이의 한 장면" compact={compact}>
        {highlight ? (
          <View style={[styles.scene, compact && styles.sceneCompact]}>
            {highlight.context ? <Text style={styles.sceneContext}>{highlight.context}</Text> : null}
            <Text style={[styles.sceneQuote, compact && styles.sceneQuoteCompact]}>{`“${highlight.quote}”`}</Text>
            {'body' in highlight && highlight.body ? <Text style={styles.sceneBody}>{highlight.body}</Text> : null}
          </View>
        ) : (
          <EmptyBox title="이번 주 아이가 남긴 말이 아직 없어요" body="모험을 하면 아이가 한 말 가운데 한 장면을 골라 여기에 보여 드려요." />
        )}
        {shots.length ? (
          <View style={[styles.pair, compact && styles.pairStacked]}>
            {shots.map((shot) => (
              <Shot
                key={shot.step}
                uri={shot.imageUrl ?? DAY_ART[shot.step]}
                day={ADVENTURE_DAY[shot.step].weekday}
                title={shot.title}
                single={shots.length === 1 && !compact}
              />
            ))}
          </View>
        ) : null}
      </Section>

      <Section id="rpt-stats" num={2} title="이번 주 모험 기록" compact={compact}>
        <Text style={styles.lead}>{reportSummaryLine(days, report.accessEndsOn, today)}</Text>
        <View style={[styles.stats, compact && styles.statsCompact]}>
          {reportStats(days).map((stat) => (
            <StatTile key={stat.key} stat={stat} compact={compact} />
          ))}
        </View>
      </Section>

      <Section id="rpt-week" num={3} title="우리 아이의 일주일" compact={compact}>
        <View>
          {days.map((day, index) => (
            <TimelineRow
              key={day.step}
              day={day}
              childName={childName}
              last={index === days.length - 1}
              expired={expired}
              compact={compact}
              narrow={narrow}
              open={open.includes(day.step)}
              onToggle={() => toggle(day.step)}
            />
          ))}
        </View>
      </Section>

      <Section id="rpt-insight" num={4} title="큐돌이가 발견한 우리 아이의 생각" compact={compact}>
        {insights.observations.length ? (
          <>
            <View style={[styles.pair, styles.pairInsight, compact && styles.pairStacked]}>
              {insights.observations.slice(0, 2).map((item) => (
                <View key={item.title} style={styles.insight}>
                  <Text style={styles.insightTitle}>{item.title}</Text>
                  <Text style={styles.insightBody}>{item.body}</Text>
                  {item.evidence ? (
                    <View style={styles.evidence}>
                      {item.evidence.step ? (
                        <View style={styles.evidenceChip}>
                          <Text style={styles.evidenceChipText}>{ADVENTURE_DAY[item.evidence.step].weekday}</Text>
                        </View>
                      ) : null}
                      <Text style={styles.evidenceQuote}>{`“${item.evidence.quote}”`}</Text>
                    </View>
                  ) : null}
                </View>
              ))}
            </View>
            <Text style={styles.note}>아이가 한 말과 행동을 적었어요. 발달이나 성격을 평가한 내용이 아니에요.</Text>
          </>
        ) : (
          <View style={styles.pending}>
            <Text style={styles.pendingTitle}>큐돌이가 이번 주 이야기를 정리하고 있어요</Text>
            <Text style={styles.note}>아이가 한 말과 작품은 위의 ‘우리 아이의 일주일’에서 먼저 볼 수 있어요.</Text>
          </View>
        )}
      </Section>

      {insights.talk ? (
        <Section id="rpt-talk" num={5} title="우리 아이와 나눠 볼 이야기" compact={compact}>
          <View style={[styles.talk, compact && styles.talkCompact]}>
            <View style={styles.talkText}>
              <Text style={styles.talkChip}>오늘 건네 볼 한마디</Text>
              <Text style={[styles.talkQuote, compact && styles.talkQuoteCompact]}>{`“${insights.talk.opener}”`}</Text>
              {insights.talk.hint ? <Text style={styles.talkHint}>{insights.talk.hint}</Text> : null}
            </View>
            {insights.talk.imageUrl ? <Image source={{ uri: insights.talk.imageUrl }} style={[styles.talkImage, compact && styles.talkImageCompact]} resizeMode="cover" /> : null}
          </View>
          {insights.talk.prompts.length ? (
            <View style={[styles.pair, styles.pairPrompt, compact && styles.pairStacked]}>
              {insights.talk.prompts.slice(0, 2).map((prompt) => (
                <View key={prompt.text} style={styles.prompt}>
                  <View style={styles.promptChip}>
                    <Text style={styles.promptChipText}>{prompt.kind}</Text>
                  </View>
                  <Text style={styles.promptText}>{`“${prompt.text}”`}</Text>
                </View>
              ))}
            </View>
          ) : null}
          {insights.talk.together ? (
            <View style={[styles.together, compact && styles.togetherCompact]}>
              <View style={styles.togetherChip}>
                <Text style={styles.togetherChipText}>{`함께하기${insights.talk.together.minutes ? ` · ${insights.talk.together.minutes}분` : ''}`}</Text>
              </View>
              <View style={styles.flex}>
                <Text style={styles.togetherTitle}>{insights.talk.together.title}</Text>
                {insights.talk.together.body ? <Text style={styles.togetherBody}>{insights.talk.together.body}</Text> : null}
              </View>
            </View>
          ) : null}
        </Section>
      ) : null}

      <Section
        id="rpt-book"
        num={insights.talk ? 6 : 5}
        title={bookSectionTitle(book.kind)}
        compact={compact}
      >
        {book.kind === 'filled' ? (
          <View style={[styles.bookRow, compact && styles.bookRowCompact]}>
            <View style={[styles.spread, compact && styles.spreadCompact]}>
              <Image source={{ uri: story?.coverImageUrl ?? book.leftImage ?? DAY_ART.READ }} style={[styles.page2, compact && styles.page2Compact, styles.pageLeft]} resizeMode="cover" />
              <Image source={{ uri: book.rightImage }} style={[styles.page2, compact && styles.page2Compact, styles.pageRight]} resizeMode="cover" />
            </View>
            <View style={styles.flex}>
              <Text style={styles.bookHint}>아이와 함께 두 쪽을 펼쳐 보세요</Text>
              <Text style={styles.bookName}>{book.title}</Text>
            </View>
            <Pressable accessibilityRole="button" onPress={() => { forgetPinUnlock(); navigate(adventureBookPath(childId, report.week)); }} style={({ pressed }) => [styles.cta, pressed && styles.pressed]}>
              <Text style={styles.ctaText}>모험록 펼쳐 보기</Text>
              <Icon name="next" size={22} color={C.white} strokeWidth={2.4} />
            </Pressable>
          </View>
        ) : (
          <View style={[styles.bookRow, compact && styles.bookRowCompact]}>
            <Image
              source={{ uri: book.kind === 'notSaved' ? DAY_ART.CREATE : story?.coverImageUrl ?? DAY_ART[book.next] }}
              style={[styles.bookThumb, compact && styles.bookThumbCompact]}
              resizeMode="cover"
            />
            <View style={styles.flex}>
              <Text style={styles.bookHint}>{book.kind === 'notSaved' ? '내가 더한 이야기' : '내가 만난 이야기'}</Text>
              <Text style={styles.bookName}>{book.kind === 'notSaved' ? book.title ?? '금요일 작품' : story?.title ?? `${report.week}주차 그림책`}</Text>
            </View>
            {expired ? null : (
            <Pressable
              accessibilityRole="link"
              onPress={() => navigate(adventureStepPath(report.week, book.kind === 'notSaved' ? 'CREATE' : book.next, childId))}
              style={({ pressed }) => [styles.textLink, pressed && styles.pressed]}
            >
              <Text style={styles.textLinkText}>{book.kind === 'notSaved' ? '다시 담기' : `${ADVENTURE_DAY[book.next].weekday} 모험 이어 하기`}</Text>
              <Icon name="next" size={22} color={C.purple600} strokeWidth={2.4} />
            </Pressable>
            )}
          </View>
        )}
        {report.nextWeek && !expired ? (
          <View style={[styles.next, compact && styles.nextCompact]}>
            <Text style={styles.nextTitle}>{`다음 모험: ${adventureWeekName(report.nextWeek.week)}`}</Text>
            <Text style={styles.nextDate}>{`${monthDay(report.nextWeek.opensOn)} 월요일에 열려요`}</Text>
          </View>
        ) : (
          <View style={[styles.next, compact && styles.nextCompact]}>
            <Text style={styles.nextTitle}>{expired ? '이용 기간이 끝났어요' : '네 주의 모험을 모두 지나왔어요'}</Text>
            <Text style={styles.nextDate}>모험록은 이용 기간이 끝나도 볼 수 있어요</Text>
          </View>
        )}
      </Section>
    </>
  );
}

/* ------------------------------------------------------------ 조각 */

function Section({ id, num, title, compact, children }: { id: string; num: number; title: string; compact: boolean; children: ReactNode }) {
  return (
    <View nativeID={id} style={[styles.section, compact && styles.sectionCompact]}>
      <View style={styles.sectionHead}>
        <View style={styles.num}>
          <Text style={styles.numText}>{String(num).padStart(2, '0')}</Text>
        </View>
        <Text accessibilityRole="header" style={[styles.sectionTitle, compact && styles.sectionTitleCompact]}>
          {title}
        </Text>
      </View>
      {children}
    </View>
  );
}

function Cover({ uri, style, label }: { uri: string | null; style: object; label?: string }) {
  return uri ? (
    <Image source={{ uri }} style={style} resizeMode="cover" accessibilityLabel={label ? `${label} 표지 그림` : undefined} />
  ) : (
    <View style={[style, styles.coverEmpty]} />
  );
}

/** 01 그림. 한 날만 했으면 한 장을 크게(RPT-18), 두 날 이상이면 두 장을 나란히 둔다. */
function Shot({ uri, day, title, single }: { uri: string; day: string; title: string; single: boolean }) {
  return (
    <View style={styles.shot}>
      <Image source={{ uri }} style={[styles.shotImage, single && styles.shotSingle]} resizeMode="cover" />
      <View style={styles.shotText}>
        <Text style={styles.shotDay}>{day}</Text>
        <Text style={styles.shotTitle}>{title}</Text>
      </View>
    </View>
  );
}

const STAT_TONE: Record<ReportStat['key'], { bg: string; fg: string; icon: (color: string, empty: boolean) => ReactNode }> = {
  read: { bg: C.skyblue100, fg: SKY800, icon: (color) => <Icon name="book" size={24} color={color} /> },
  questions: { bg: C.purple100, fg: '#40278a', icon: (color) => <Icon name="chat" size={24} color={color} /> },
  talk: { bg: '#ffe0e8', fg: '#922742', icon: (color, empty) => <Image source={{ uri: `${ART}/icon-mail.svg` }} style={[styles.statIcon, empty && { tintColor: color }]} /> },
  gifts: { bg: '#ffe5d4', fg: '#8c3a09', icon: (color, empty) => <Image source={{ uri: `${ART}/icon-gift.svg` }} style={[styles.statIcon, empty && { tintColor: color }]} /> },
  minutes: { bg: '#dcf7e8', fg: '#317553', icon: (color) => <Icon name="clock" size={24} color={color} /> },
};

/** 02 타일. 기록이 없으면 회색 바탕에 neutral600 글자다(RPT-18 · 23 · 24의 '0개' · '참여 전'). */
function StatTile({ stat, compact }: { stat: ReportStat; compact: boolean }) {
  const tone = STAT_TONE[stat.key];
  const fg = stat.empty ? C.neutral600 : tone.fg;
  return (
    <View style={[styles.stat, { backgroundColor: stat.empty ? C.neutral100 : tone.bg }, compact && styles.statCompact]}>
      <View style={styles.statHead}>
        {tone.icon(fg, stat.empty)}
        <Text style={styles.statLabel}>{stat.label}</Text>
      </View>
      <Text style={[styles.statValue, { color: fg }, compact && styles.statValueCompact]}>{stat.value}</Text>
    </View>
  );
}

/**
 * 03 한 날. 접힌 줄(그림 · 대표 말 · 펼쳐 보기)이 기본이다.
 * - 안 한 날은 회색 줄에 '아직 참여하지 않았어요'와 주말 안내만 쓴다(RPT-18 · 23 · 24). 이어 하기는 06 칸이 맡는다.
 * - 월요일 · 수요일을 펼치면 장면별 대화와 한 줄 정리(3144:18324), 금요일을 펼치면 생각이 작품이 되기까지(3219:11428).
 */
function TimelineRow({
  day,
  childName,
  last,
  expired,
  compact,
  narrow,
  open,
  onToggle,
}: {
  day: ReportDay;
  childName: string;
  last: boolean;
  expired: boolean;
  compact: boolean;
  narrow: boolean;
  open: boolean;
  onToggle: () => void;
}) {
  const line = timelineLine(day, expired);
  const color = STEP_COLOR[day.step];
  return (
    <View style={[styles.tlRow, compact && styles.tlRowCompact]}>
      <View style={styles.tlRail}>
        <View style={[styles.tlDot, { borderColor: DOT_COLOR[day.step] }]} />
        {!last ? <View style={styles.tlLine} /> : null}
      </View>
      <View style={[styles.tlBody, (compact || narrow) && styles.tlBodyCompact, !last && (open ? styles.tlGapOpen : styles.tlGap)]}>
        <View style={[styles.tlStep, (compact || narrow) && styles.tlStepCompact]}>
          <Text style={[styles.tlDay, { color }]}>{ADVENTURE_DAY[day.step].weekday}</Text>
          <Text style={styles.tlTitle}>{STEP_TITLE[day.step]}</Text>
        </View>
        <View style={styles.tlRecord}>
          {line.missing ? (
            <View style={[styles.record, styles.recordMissing]}>
              <Text style={styles.recordContext}>{line.context}</Text>
              <Text style={styles.recordMissingText}>{line.text}</Text>
            </View>
          ) : open ? (
            <View style={styles.expanded}>
              {day.step === 'CREATE' ? <CreateDetail day={day} childName={childName} compact={compact || narrow} /> : <DialogueDetail day={day} />}
              <Pressable accessibilityRole="button" accessibilityState={{ expanded: true }} onPress={onToggle} style={({ pressed }) => [styles.fold, pressed && styles.pressed]}>
                <Text style={styles.foldText}>접기</Text>
                <View style={styles.flip}>
                  <Icon name="chevronDown" size={16} color={C.neutral700} strokeWidth={2.4} />
                </View>
              </Pressable>
            </View>
          ) : (
            <View style={[styles.record, styles.recordRow, compact && styles.recordRowCompact]}>
              <Image source={{ uri: day.record.imageUrl ?? DAY_ART[day.step] }} style={[styles.recordImage, compact && styles.recordImageCompact]} resizeMode="cover" />
              <View style={styles.flex}>
                <Text style={styles.recordContext}>{line.context}</Text>
                <Text style={styles.recordQuote}>{!(day.record.quote || day.record.title) || (day.step === 'CREATE' && day.record.title) ? line.text : `“${line.text}”`}</Text>
              </View>
              <Pressable accessibilityRole="button" accessibilityState={{ expanded: false }} onPress={onToggle} style={({ pressed }) => [styles.textLink, pressed && styles.pressed]}>
                <Text style={styles.textLinkText}>펼쳐 보기</Text>
                <Icon name="chevronDown" size={16} color={C.purple600} strokeWidth={2.4} />
              </Pressable>
            </View>
          )}
          {open && !line.missing && day.record.summary ? (
            <View style={styles.summary}>
              <Text style={[styles.summaryArrow, { color: SUMMARY_ARROW[day.step] }]}>→</Text>
              <Text style={styles.summaryText}>{day.record.summary}</Text>
            </View>
          ) : null}
        </View>
      </View>
    </View>
  );
}

/** 월요일은 큐돌이, 수요일은 동글이와 나눈 말. 아이 말은 오른쪽 색 말풍선이다. */
function DialogueDetail({ day }: { day: ReportDay }) {
  const scenes = dialogueScenes(day);
  const guide = day.step === 'TALK' ? 'donggle' : 'qdori';
  if (!scenes.length) {
    return (
      <View style={styles.dialogScene}>
        <Text style={[styles.moreText, styles.dialogPad]}>더 남긴 대화는 없어요.</Text>
      </View>
    );
  }
  return (
    <>
      {scenes.map((scene, index) => (
        <View key={`${scene.scene ?? ''}-${index}`} style={styles.dialogScene}>
          {scene.scene ? <Text style={[styles.dialogSceneTitle, styles.dialogPad]}>{scene.scene}</Text> : null}
          {scene.turns.map((turn, turnIndex) =>
            turn.from === 'guide' ? (
              <View key={turnIndex} style={[styles.dialogLine, styles.dialogPad]}>
                <View style={[styles.avatar, guide === 'donggle' ? styles.avatarDonggle : styles.avatarQdori]}>
                  <Image source={{ uri: kidAsset(`adventure/${guide}-face.png`) }} style={styles.avatarImage} resizeMode="cover" />
                </View>
                <View style={[styles.bubble, styles.bubbleGuide]}>
                  <Text style={styles.bubbleGuideText}>{`“${turn.text}”`}</Text>
                </View>
              </View>
            ) : (
              <View key={turnIndex} style={[styles.dialogLine, styles.dialogChild, styles.dialogPad]}>
                <View style={[styles.bubble, styles.bubbleChild, { backgroundColor: CHILD_BUBBLE[day.step] }]}>
                  <Text style={styles.bubbleChildText}>{`“${turn.text}”`}</Text>
                </View>
              </View>
            ),
          )}
        </View>
      ))}
    </>
  );
}

/** 금요일 설계 노트 세 칸과 완성한 작품. */
function CreateDetail({ day, childName, compact }: { day: ReportDay; childName: string; compact: boolean }) {
  const { steps, ideas, added } = createProcess(day);
  return (
    <View style={styles.process}>
      <Text style={styles.processTitle}>생각이 작품이 되기까지</Text>
      {steps.map((item, index) => (
        <View key={item.question} style={styles.processStep}>
          <View style={styles.processNum}>
            <Text style={styles.processNumText}>{index + 1}</Text>
          </View>
          <View style={styles.flex}>
            <Text style={styles.processQuestion}>{item.question}</Text>
            <Text style={styles.processAnswer}>{item.answer}</Text>
          </View>
        </View>
      ))}
      <View style={[styles.work, compact && styles.workCompact]}>
        {day.record.imageUrl ? <Image source={{ uri: day.record.imageUrl }} style={[styles.workImage, compact && styles.workImageCompact]} resizeMode="cover" /> : null}
        <View style={styles.workInfo}>
          <View style={styles.workChip}>
            <Text style={styles.workChipText}>완성한 작품</Text>
          </View>
          <Text style={styles.workTitle}>{day.record.title ?? '동글이에게 줄 여름'}</Text>
          {ideas.length || added.length ? (
            <View style={styles.facts}>
              {ideas.length ? <WorkFact label={`${childOwn(childName)} 생각`} value={ideas.join(', ')} /> : null}
              {added.length ? <WorkFact label="그림에 더해진 것" value={added.join(', ')} /> : null}
            </View>
          ) : null}
        </View>
      </View>
    </View>
  );
}

function WorkFact({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.fact}>
      <Text style={styles.factLabel}>{label}</Text>
      <Text style={styles.factValue}>{value}</Text>
    </View>
  );
}

function EmptyBox({ title, body }: { title: string; body: string }) {
  return (
    <View style={styles.emptyBox}>
      <Text style={styles.pendingTitle}>{title}</Text>
      <Text style={styles.note}>{body}</Text>
    </View>
  );
}

function StateCard({
  load,
  noChild,
  onRetry,
  onWeek,
  onLibrary,
}: {
  load: Load;
  noChild: boolean;
  onRetry: () => void;
  onWeek: () => void;
  onLibrary: () => void;
}) {
  if (noChild) return <EmptyCard title="아이를 먼저 골라 주세요" body="아이 프로필이 있어야 리포트를 볼 수 있어요." action="서재로 가기" onPress={onLibrary} />;
  switch (load.status) {
    case 'loading':
    case 'ready':
      return <LoadingState label="리포트를 불러오는 중이에요…" />;
    case 'notOpen':
      return <EmptyCard title="리포트가 아직 열리지 않았어요" body={load.message} action="이번 주 모험 보기" onPress={onWeek} />;
    case 'noPass':
      return <EmptyCard title="그림책 모험대 이용권이 필요해요" body="이용권이 있는 계정에서 주간 리포트를 볼 수 있어요." action="서재로 가기" onPress={onLibrary} />;
    case 'missing':
      return <EmptyCard title="이 리포트를 찾지 못했어요" body="주차나 아이 정보가 맞는지 확인해 주세요." action="서재로 가기" onPress={onLibrary} />;
    case 'error':
      return <EmptyCard title="리포트를 불러오지 못했어요" body={load.message} action="다시 불러오기" onPress={onRetry} />;
  }
}

function EmptyCard({ title, body, action, onPress }: { title: string; body: string; action: string; onPress: () => void }) {
  return (
    <View style={styles.section}>
      <Text style={styles.pendingTitle}>{title}</Text>
      <Text style={styles.lead}>{body}</Text>
      <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.cta, styles.ctaStart, pressed && styles.pressed]}>
        <Text style={styles.ctaText}>{action}</Text>
        <Icon name="next" size={22} color={C.white} strokeWidth={2.4} />
      </Pressable>
    </View>
  );
}

/* ------------------------------------------------------------ 스타일 */

const B17 = { fontSize: 17, lineHeight: 26, fontWeight: '700' as const };
const R17 = { fontSize: 17, lineHeight: 26, fontWeight: '400' as const };
const B20 = { fontSize: 20, lineHeight: 30, fontWeight: '700' as const };
const R20 = { fontSize: 20, lineHeight: 30, fontWeight: '400' as const };

const styles = StyleSheet.create({
  // 화면 - 하늘색 바탕, 위 48, 사이 40. 가로 여백은 대시보드 공통값을 쓴다.
  // 시안 배경은 하늘색이다. 공용 셸은 그대로 두고 이 화면 본문만 칠한다.
  backdrop: { flex: 1, width: '100%', backgroundColor: C.skyblue100 },
  page: { flex: 1, width: '100%', maxWidth: DASHBOARD_CONTENT_MAX, alignSelf: 'center', paddingHorizontal: DASHBOARD_CONTENT_PADDING, paddingTop: 48, paddingBottom: 80 },
  pageCompact: { paddingTop: 24 },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 40 },
  rowStacked: { flexDirection: 'column', alignItems: 'stretch' },
  flex: { flex: 1, minWidth: 0, gap: 4 },
  pressed: { opacity: 0.85 },

  // 왼쪽 - 너비 360, 스크롤해도 따라온다.
  side: { width: 360, flexShrink: 0, gap: 20, ...(Platform.OS === 'web' ? ({ position: 'sticky', top: 24 } as object) : null) },
  bookCard: { backgroundColor: C.white, borderRadius: 32, padding: 20, paddingBottom: 24, gap: 16 },
  sideCover: { width: '100%', height: 270, borderRadius: 16 },
  coverEmpty: { backgroundColor: C.skyblue100 },
  bookText: { gap: 4, paddingHorizontal: 4 },
  bookTitle: { fontSize: 22, lineHeight: 32, fontWeight: '700', color: C.neutral900 },
  bookDate: { ...R17, color: C.neutral700 },
  toc: { backgroundColor: C.white, borderRadius: 32, padding: 16, gap: 4 },
  tocItem: { flexDirection: 'row', gap: 16, padding: 16, borderRadius: 16 },
  tocActive: { backgroundColor: C.purple50 },
  tocNum: { ...B17, color: C.neutral500 },
  tocLabel: { ...B17, color: C.neutral700 },
  tocTextActive: { color: C.purple600 },

  main: { flex: 1, minWidth: 0, gap: 24 },
  heading: { gap: 32, paddingBottom: 8 },
  back: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start' },
  backIcon: { width: 20, height: 20 },
  backText: { ...B17, color: C.neutral700 },
  headingText: { gap: 8 },
  eyebrow: { ...B17, color: C.purple600 },
  title: { fontSize: 32, lineHeight: 42, fontWeight: '800', color: C.neutral900 },
  titleCompact: { fontSize: 26, lineHeight: 34 },

  // 칸 - 흰 카드, 모서리 32, 안쪽 40/44/44, 사이 28.
  section: { backgroundColor: C.white, borderRadius: 32, paddingTop: 40, paddingHorizontal: 44, paddingBottom: 44, gap: 28 },
  sectionCompact: { borderRadius: 24, paddingTop: 24, paddingHorizontal: 20, paddingBottom: 24, gap: 20 },
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  num: { width: 43, height: 43, borderRadius: 16, backgroundColor: C.neutral800, alignItems: 'center', justifyContent: 'center' },
  numText: { ...B17, color: C.neutral50 },
  sectionTitle: { flex: 1, fontSize: 26, lineHeight: 36, fontWeight: '800', color: C.neutral900 },
  sectionTitleCompact: { fontSize: 22, lineHeight: 30 },
  lead: { ...R20, color: C.neutral700 },
  note: { ...R17, color: C.neutral600 },
  pending: { gap: 16 },
  pendingTitle: { fontSize: 22, lineHeight: 32, fontWeight: '700', color: C.neutral900 },
  emptyBox: { backgroundColor: C.neutral50, borderRadius: 24, padding: 28, gap: 8 },

  // 01 한 장면.
  scene: { backgroundColor: C.purple500, borderRadius: 40, paddingVertical: 40, paddingHorizontal: 48, gap: 10 },
  sceneCompact: { borderRadius: 28, paddingVertical: 28, paddingHorizontal: 24 },
  sceneContext: { ...B20, color: C.purple100 },
  sceneQuote: { fontSize: 44, lineHeight: 56, fontWeight: '700', color: C.white },
  sceneQuoteCompact: { fontSize: 28, lineHeight: 38 },
  sceneBody: { ...R20, color: C.white },
  pair: { flexDirection: 'row', gap: 24 },
  pairInsight: { gap: 20 },
  pairPrompt: { gap: 16 },
  pairStacked: { flexDirection: 'column' },
  shot: { flex: 1, minWidth: 0, gap: 14 },
  shotImage: { width: '100%', height: 310, borderRadius: 24, backgroundColor: C.neutral100 },
  shotSingle: { height: 560 },
  shotText: { alignItems: 'center', gap: 2 },
  shotDay: { ...B17, color: SKY800 },
  shotTitle: { ...B20, color: C.neutral900 },

  // 02 타일 다섯.
  stats: { flexDirection: 'row', gap: 16 },
  statsCompact: { flexWrap: 'wrap', gap: 12 },
  stat: { flex: 1, minWidth: 0, borderRadius: 40, paddingVertical: 28, paddingHorizontal: 16, gap: 8, alignItems: 'center' },
  statCompact: { flexBasis: '45%', borderRadius: 28, paddingVertical: 20 },
  statHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  statIcon: { width: 24, height: 24 },
  statLabel: { ...B17, color: C.neutral800 },
  statValue: { fontSize: 32, lineHeight: 42, fontWeight: '800', textAlign: 'center' },
  statValueCompact: { fontSize: 24, lineHeight: 32 },

  // 03 타임라인 - 축 19, 축과 요일 칸과 기록 사이 28, 날 사이 36.
  tlRow: { flexDirection: 'row', gap: 28 },
  tlRowCompact: { gap: 16 },
  tlRail: { width: 19, alignItems: 'center' },
  tlDot: { width: 19, height: 19, borderRadius: 10, borderWidth: 5, backgroundColor: C.white, marginTop: 4 },
  tlLine: { flex: 1, width: 2, backgroundColor: C.neutral200 },
  tlBody: { flex: 1, minWidth: 0, flexDirection: 'row', gap: 28 },
  tlBodyCompact: { flexDirection: 'column', gap: 12 },
  tlGap: { paddingBottom: 20 },
  tlGapOpen: { paddingBottom: 36 },
  tlStep: { width: 180, gap: 4 },
  tlStepCompact: { width: '100%' },
  tlDay: { ...B17 },
  tlTitle: { ...B20, color: C.neutral900 },
  tlRecord: { flex: 1, minWidth: 0, gap: 10 },
  record: { backgroundColor: C.neutral50, borderRadius: 24, paddingVertical: 18, paddingLeft: 18, paddingRight: 24, gap: 2 },
  recordMissing: { paddingVertical: 24, paddingHorizontal: 18 },
  recordMissingText: { ...B20, color: C.neutral700 },
  recordRow: { flexDirection: 'row', alignItems: 'center', gap: 20 },
  recordRowCompact: { flexDirection: 'column', alignItems: 'stretch', gap: 12 },
  recordImageCompact: { width: '100%', height: 160 },
  recordImage: { width: 160, height: 96, borderRadius: 14, backgroundColor: C.neutral100 },
  recordContext: { ...B17, color: C.neutral700 },
  recordQuote: { fontSize: 22, lineHeight: 32, fontWeight: '700', color: C.neutral900 },
  moreText: { ...R17, color: C.neutral800 },
  flip: { transform: [{ rotate: '180deg' }] },
  textLink: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 8, flexShrink: 0 },
  textLinkText: { ...B17, color: C.purple600 },
  // 펼친 기록 - 회색 카드, 아래 접기 줄(위 테두리 neutral200, 안쪽 16/20).
  expanded: { backgroundColor: C.neutral50, borderRadius: 24, overflow: 'hidden' },
  fold: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 16, paddingHorizontal: 20, borderTopWidth: 1, borderTopColor: C.neutral200 },
  foldText: { ...B17, color: C.neutral700 },
  summary: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  summaryArrow: { ...B17 },
  summaryText: { ...R17, flex: 1, minWidth: 0, color: C.neutral700 },
  // 대화 - 장면마다 위 20 아래 14, 줄마다 위아래 6, 좌우 24.
  dialogScene: { paddingTop: 20, paddingBottom: 14, gap: 2 },
  dialogPad: { paddingHorizontal: 24 },
  dialogSceneTitle: { ...B17, color: C.neutral900, paddingBottom: 8 },
  dialogLine: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, paddingVertical: 6 },
  dialogChild: { justifyContent: 'flex-end' },
  avatar: { width: 36, height: 36, borderRadius: 999, borderWidth: 1, overflow: 'hidden', flexShrink: 0 },
  avatarQdori: { backgroundColor: C.purple50, borderColor: C.purple200 },
  avatarDonggle: { backgroundColor: C.skyblue100, borderColor: C.skyblue200 },
  avatarImage: { position: 'absolute', left: -3, top: -3, width: 40, height: 40 },
  bubble: { paddingHorizontal: 18, paddingVertical: 12, maxWidth: '80%', borderRadius: 24 },
  bubbleGuide: { backgroundColor: C.white, borderTopLeftRadius: 8 },
  bubbleChild: { borderTopRightRadius: 8 },
  bubbleGuideText: { ...R17, color: C.neutral900 },
  bubbleChildText: { ...B17, color: C.neutral900 },
  // 금요일 펼침 - 안쪽 28/28/24, 사이 18.
  process: { paddingTop: 28, paddingHorizontal: 28, paddingBottom: 24, gap: 18 },
  processTitle: { ...B20, color: C.neutral900 },
  processStep: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  processNum: { width: 36, height: 36, borderRadius: 999, backgroundColor: C.orange100, alignItems: 'center', justifyContent: 'center' },
  processNumText: { ...B17, color: C.orange700 },
  processQuestion: { ...B17, color: C.orange700 },
  processAnswer: { ...B20, color: C.neutral900 },
  work: { flexDirection: 'row', alignItems: 'center', gap: 24, paddingTop: 6 },
  workCompact: { flexDirection: 'column', alignItems: 'stretch', gap: 16 },
  workImage: { width: 320, height: 200, borderRadius: 16 },
  workImageCompact: { width: '100%', height: 180 },
  workInfo: { flex: 1, minWidth: 0, gap: 10 },
  workChip: { alignSelf: 'flex-start', backgroundColor: C.orange100, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  workChipText: { ...B17, color: C.orange700 },
  workTitle: { fontSize: 24, lineHeight: 34, fontWeight: '800', color: C.neutral900 },
  facts: { gap: 4 },
  fact: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  factLabel: { ...B17, width: 128, color: C.neutral700 },
  factValue: { ...R17, flex: 1, minWidth: 0, color: C.neutral700 },

  // 04 큐돌이 생각.
  insight: { flex: 1, minWidth: 0, backgroundColor: C.neutral50, borderRadius: 24, padding: 28, gap: 12 },
  insightTitle: { fontSize: 24, lineHeight: 34, fontWeight: '700', color: C.neutral900 },
  insightBody: { ...R20, color: C.neutral800 },
  evidence: { backgroundColor: C.white, borderRadius: 20, paddingHorizontal: 20, paddingVertical: 18, gap: 10 },
  evidenceChip: { alignSelf: 'flex-start', backgroundColor: C.purple50, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  evidenceChipText: { ...B17, color: C.purple600 },
  evidenceQuote: { ...B20, color: C.neutral900 },

  // 05 주말 이야기.
  talk: { flexDirection: 'row', alignItems: 'center', gap: 36, backgroundColor: C.purple50, borderRadius: 32, paddingVertical: 36, paddingLeft: 40, paddingRight: 36 },
  talkCompact: { flexDirection: 'column', alignItems: 'stretch', gap: 20, padding: 24 },
  talkText: { flex: 1, minWidth: 0, gap: 16 },
  talkChip: { ...B20, color: C.purple600 },
  talkQuote: { fontSize: 32, lineHeight: 46, fontWeight: '800', color: C.neutral900 },
  talkQuoteCompact: { fontSize: 24, lineHeight: 34 },
  talkHint: { ...R20, color: C.neutral800 },
  talkImage: { width: 400, height: 300, borderRadius: 24 },
  talkImageCompact: { width: '100%', height: 220 },
  prompt: { flex: 1, minWidth: 0, backgroundColor: C.neutral50, borderRadius: 24, padding: 24, gap: 8 },
  promptChip: { alignSelf: 'flex-start', backgroundColor: C.purple100, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  promptChipText: { ...B17, color: C.purple600 },
  promptText: { fontSize: 22, lineHeight: 32, fontWeight: '700', color: C.neutral900 },
  together: { flexDirection: 'row', alignItems: 'center', gap: 20, backgroundColor: C.neutral50, borderRadius: 24, padding: 24 },
  togetherCompact: { flexDirection: 'column', alignItems: 'flex-start' },
  togetherChip: { backgroundColor: C.white, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  togetherChipText: { ...B17, color: C.neutral900 },
  togetherTitle: { fontSize: 22, lineHeight: 32, fontWeight: '700', color: C.neutral900 },
  togetherBody: { ...R20, color: C.neutral800 },

  // 06 모험록.
  bookRow: { flexDirection: 'row', alignItems: 'center', gap: 24, backgroundColor: C.neutral50, borderRadius: 24, padding: 18, paddingRight: 28 },
  bookRowCompact: { flexDirection: 'column', alignItems: 'stretch', gap: 16, paddingRight: 18 },
  spreadCompact: { width: '100%' },
  page2Compact: { flex: 1, width: 'auto', height: 110 },
  bookThumbCompact: { width: '100%', height: 150 },
  spread: { flexDirection: 'row', gap: 4 },
  page2: { width: 200, height: 120 },
  pageLeft: { borderTopLeftRadius: 14, borderBottomLeftRadius: 14 },
  pageRight: { borderTopRightRadius: 14, borderBottomRightRadius: 14 },
  bookThumb: { width: 200, height: 120, borderRadius: 14 },
  bookHint: { ...B17, color: C.neutral700 },
  bookName: { fontSize: 24, lineHeight: 34, fontWeight: '800', color: C.neutral900 },
  cta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, height: 64, paddingHorizontal: 32, borderRadius: 999, backgroundColor: C.purple500 },
  ctaStart: { alignSelf: 'flex-start' },
  ctaText: { ...B20, color: C.white },
  next: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, backgroundColor: C.neutral50, borderRadius: 24, paddingVertical: 24, paddingHorizontal: 28 },
  nextCompact: { flexDirection: 'column', alignItems: 'flex-start' },
  nextTitle: { ...B20, color: C.neutral900 },
  nextDate: { ...B17, color: C.purple600 },
});
