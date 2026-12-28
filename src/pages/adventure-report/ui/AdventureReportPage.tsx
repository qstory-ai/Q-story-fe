import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Image, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';

import { AppNavShell, Icon, LoadingState, webColors as C } from '@/shared/ui';
import { messageForError } from '@/shared/api';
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
  WinterOrderApiError,
  type AdventureReport,
  type AdventureStep,
} from '@/entities/winter-order';
import { DASHBOARD_CONTENT_MAX, DASHBOARD_CONTENT_PADDING, useDashboardWidth } from '@/widgets/parent-dashboard-kit';

import {
  fallbackHighlight,
  reportBookState,
  reportDays,
  reportStats,
  reportSummaryLine,
  timelineLine,
  type ReportDay,
  type ReportStat,
} from '../model/adventure-report';

const ART = '/guardian/winter/adventure';
const DAY_ART: Record<AdventureStep, string> = {
  READ: `${ART}/day-read.webp`,
  TALK: `${ART}/day-talk.webp`,
  CREATE: `${ART}/day-create.webp`,
};
const STEP_TITLE: Record<AdventureStep, string> = { READ: '그림책 세계로 출발!', TALK: '비밀 우체국', CREATE: '상상력 연구소' };
const STEP_COLOR: Record<AdventureStep, string> = { READ: C.skyblue700, TALK: C.pink700, CREATE: C.orange700 };
const SKY800 = '#236089';

const TOC = [
  { id: 'rpt-scene', label: '이번 주 아이의 한 장면' },
  { id: 'rpt-stats', label: '이번 주 모험 기록' },
  { id: 'rpt-week', label: '아이의 일주일' },
  { id: 'rpt-insight', label: '큐돌이가 발견한 생각' },
  { id: 'rpt-talk', label: '이번 주말에 나눌 이야기' },
  { id: 'rpt-book', label: '모험록에 담겼어요' },
] as const;

type Load =
  | { status: 'loading' }
  | { status: 'ready'; report: AdventureReport }
  | { status: 'notOpen'; message: string }
  | { status: 'noPass' }
  | { status: 'missing' }
  | { status: 'error'; message: string };

/**
 * 주간 보호자 리포트(시안 RPT-15). 그 주 일요일 오전 9시에 열린다. PIN 화면(RPT-14)은 라우터의 ParentPinGate가 맡는다.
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
  const childName = report?.name ?? children.find((child) => child.id === childId)?.name ?? '아이';
  const story = report?.storyId ? stories?.find((item) => item.storyId === report.storyId) ?? null : null;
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
          {`${childName}의 ${adventureOrdinal(weekNumber)} 그림책 모험`}
        </Text>
      </View>
    </View>
  );

  return (
    <AppNavShell tone="warm" items={dashboardNavItems(state.user, navigate, '/reports')}>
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
                  {TOC.map((item, index) => (
                    <Pressable key={item.id} accessibilityRole="link" onPress={() => jump(item.id)} style={[styles.tocItem, active === item.id && styles.tocActive]}>
                      <Text style={[styles.tocNum, active === item.id && styles.tocTextActive]}>{String(index + 1).padStart(2, '0')}</Text>
                      <Text style={[styles.tocLabel, active === item.id && styles.tocTextActive]}>{item.label}</Text>
                    </Pressable>
                  ))}
                </View>
              </View>
            ) : null}
            <View style={styles.main}>
              {heading}
              <ReportBody report={report} childName={childName} compact={compact} navigate={navigate} childId={childId} />
            </View>
          </View>
        )}
      </View>
    </AppNavShell>
  );
}

/* ------------------------------------------------------------ 본문 */

function ReportBody({
  report,
  childName,
  compact,
  navigate,
  childId,
}: {
  report: AdventureReport;
  childName: string;
  compact: boolean;
  navigate: (to: string) => void;
  childId: string | null;
}) {
  const days = useMemo(() => reportDays(report), [report]);
  const insights = useMemo(() => readReportInsights(report.insights), [report.insights]);
  const highlight = insights.highlight ?? fallbackHighlight(days);
  const book = reportBookState(days);
  const read = days.find((day) => day.step === 'READ');
  const create = days.find((day) => day.step === 'CREATE');
  const [open, setOpen] = useState<AdventureStep | null>(null);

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
        <View style={[styles.pair, compact && styles.pairStacked]}>
          <Shot uri={read?.record.imageUrl ?? (read?.done ? DAY_ART.READ : null)} day="월요일" title={read?.done ? '동글이가 선물한 겨울' : '아직 펼치지 않았어요'} />
          <Shot uri={create?.record.imageUrl ?? null} day="금요일" title={create?.done ? `${childCalled(childName)} 선물한 여름` : '아직 만들지 않았어요'} />
        </View>
      </Section>

      <Section id="rpt-stats" num={2} title="이번 주 모험 기록" compact={compact}>
        <Text style={styles.lead}>{reportSummaryLine(days)}</Text>
        <View style={[styles.stats, compact && styles.statsCompact]}>
          {reportStats(days).map((stat) => (
            <StatTile key={stat.key} stat={stat} compact={compact} />
          ))}
        </View>
      </Section>

      <Section id="rpt-week" num={3} title="아이의 일주일" compact={compact}>
        <View>
          {days.map((day, index) => (
            <TimelineRow
              key={day.step}
              day={day}
              last={index === days.length - 1}
              compact={compact}
              open={open === day.step}
              onToggle={() => setOpen(open === day.step ? null : day.step)}
              onResume={() => navigate(adventureStepPath(report.week, day.step, childId))}
            />
          ))}
        </View>
      </Section>

      <Section id="rpt-insight" num={4} title="큐돌이가 발견한 생각" compact={compact}>
        {insights.observations.length ? (
          <>
            <View style={[styles.pair, compact && styles.pairStacked]}>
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
            <Text style={styles.note}>아이가 한 말과 작품은 위의 ‘아이의 일주일’에서 먼저 볼 수 있어요.</Text>
          </View>
        )}
      </Section>

      {insights.talk ? (
        <Section id="rpt-talk" num={5} title="이번 주말, 이렇게 이야기해 보세요" compact={compact}>
          <View style={[styles.talk, compact && styles.talkCompact]}>
            <View style={styles.talkText}>
              <Text style={styles.talkChip}>오늘 건네 볼 한마디</Text>
              <Text style={[styles.talkQuote, compact && styles.talkQuoteCompact]}>{`“${insights.talk.opener}”`}</Text>
              {insights.talk.hint ? <Text style={styles.talkHint}>{insights.talk.hint}</Text> : null}
            </View>
            {insights.talk.imageUrl ? <Image source={{ uri: insights.talk.imageUrl }} style={[styles.talkImage, compact && styles.talkImageCompact]} resizeMode="cover" /> : null}
          </View>
          {insights.talk.prompts.length ? (
            <View style={[styles.pair, compact && styles.pairStacked]}>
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
        num={6}
        title={book.kind === 'filled' ? '모험록에 담겼어요' : book.kind === 'notSaved' ? '모험록에 아직 담지 못했어요' : '모험록을 채우고 있어요'}
        compact={compact}
      >
        {book.kind === 'filled' ? (
          <View style={[styles.bookRow, compact && styles.bookRowCompact]}>
            <View style={[styles.spread, compact && styles.spreadCompact]}>
              <Image source={{ uri: book.leftImage ?? DAY_ART.READ }} style={[styles.page2, compact && styles.page2Compact, styles.pageLeft]} resizeMode="cover" />
              <Image source={{ uri: book.rightImage }} style={[styles.page2, compact && styles.page2Compact, styles.pageRight]} resizeMode="cover" />
            </View>
            <View style={styles.flex}>
              <Text style={styles.bookHint}>아이와 함께 두 쪽을 펼쳐 보세요</Text>
              <Text style={styles.bookName}>{book.title}</Text>
            </View>
            <Pressable accessibilityRole="button" onPress={() => navigate(adventureBookPath(childId, report.week))} style={({ pressed }) => [styles.cta, pressed && styles.pressed]}>
              <Text style={styles.ctaText}>모험록 펼쳐 보기</Text>
              <Icon name="next" size={22} color={C.white} strokeWidth={2.4} />
            </Pressable>
          </View>
        ) : (
          <View style={[styles.bookRow, compact && styles.bookRowCompact]}>
            <Image source={{ uri: DAY_ART[book.kind === 'notSaved' ? 'CREATE' : book.next] }} style={[styles.bookThumb, compact && styles.bookThumbCompact]} resizeMode="cover" />
            <View style={styles.flex}>
              <Text style={styles.bookHint}>{book.kind === 'notSaved' ? '내가 더한 이야기' : '금요일 작품을 만들면 두 쪽으로 담겨요'}</Text>
              <Text style={styles.bookName}>{book.kind === 'notSaved' ? book.title ?? '금요일 작품' : `${ADVENTURE_DAY[book.next].weekday} 모험이 남았어요`}</Text>
            </View>
            <Pressable
              accessibilityRole="link"
              onPress={() => navigate(adventureStepPath(report.week, book.kind === 'notSaved' ? 'CREATE' : book.next, childId))}
              style={({ pressed }) => [styles.textLink, pressed && styles.pressed]}
            >
              <Text style={styles.textLinkText}>{book.kind === 'notSaved' ? '다시 담기' : `${ADVENTURE_DAY[book.next].weekday} 모험 이어 하기`}</Text>
              <Icon name="next" size={20} color={C.purple600} strokeWidth={2.4} />
            </Pressable>
          </View>
        )}
        {report.nextWeek ? (
          <View style={[styles.next, compact && styles.nextCompact]}>
            <Text style={styles.nextTitle}>{`다음 모험 : ${adventureWeekName(report.nextWeek.week)}`}</Text>
            <Text style={styles.nextDate}>{`${monthDay(report.nextWeek.opensOn)} 월요일에 열려요`}</Text>
          </View>
        ) : (
          <View style={[styles.next, compact && styles.nextCompact]}>
            <Text style={styles.nextTitle}>네 주의 모험을 모두 지나왔어요</Text>
            <Text style={styles.nextDate}>모험록은 이용 기간이 끝나도 볼 수 있어요</Text>
          </View>
        )}
      </Section>
    </>
  );
}

/* ------------------------------------------------------------ 조각 */

/** "아름이가", "하루가". 이름 끝 글자에 받침이 있으면 '이'를 붙인다. */
function childCalled(name: string): string {
  const code = name.charCodeAt(name.length - 1) - 0xac00;
  return code >= 0 && code <= 11171 && code % 28 !== 0 ? `${name}이가` : `${name}가`;
}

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

function Shot({ uri, day, title }: { uri: string | null; day: string; title: string }) {
  return (
    <View style={styles.shot}>
      {uri ? (
        <Image source={{ uri }} style={styles.shotImage} resizeMode="cover" />
      ) : (
        <View style={[styles.shotImage, styles.shotEmpty]}>
          <Text style={styles.shotEmptyText}>아직 그림이 없어요</Text>
        </View>
      )}
      <View style={styles.shotText}>
        <Text style={styles.shotDay}>{day}</Text>
        <Text style={[styles.shotTitle, !uri && styles.muted]}>{title}</Text>
      </View>
    </View>
  );
}

const STAT_TONE: Record<ReportStat['key'], { bg: string; fg: string; icon: ReactNode }> = {
  read: { bg: C.skyblue100, fg: SKY800, icon: <Icon name="book" size={24} color={SKY800} /> },
  questions: { bg: C.purple100, fg: '#40278a', icon: <Icon name="chat" size={24} color="#40278a" /> },
  talk: { bg: '#ffe0e8', fg: '#922742', icon: <Image source={{ uri: `${ART}/icon-mail.svg` }} style={{ width: 24, height: 24 }} /> },
  gifts: { bg: '#ffe5d4', fg: '#8c3a09', icon: <Image source={{ uri: `${ART}/icon-gift.svg` }} style={{ width: 24, height: 24 }} /> },
  minutes: { bg: '#dcf7e8', fg: '#317553', icon: <Icon name="clock" size={24} color="#317553" /> },
};

function StatTile({ stat, compact }: { stat: ReportStat; compact: boolean }) {
  const tone = STAT_TONE[stat.key];
  return (
    <View style={[styles.stat, { backgroundColor: stat.empty ? C.neutral100 : tone.bg }, compact && styles.statCompact]}>
      <View style={[styles.statHead, stat.empty && styles.dim]}>
        {tone.icon}
        <Text style={styles.statLabel}>{stat.label}</Text>
      </View>
      <Text style={[styles.statValue, { color: stat.empty ? C.neutral500 : tone.fg }, compact && styles.statValueCompact]}>{stat.value}</Text>
    </View>
  );
}

function TimelineRow({
  day,
  last,
  compact,
  open,
  onToggle,
  onResume,
}: {
  day: ReportDay;
  last: boolean;
  compact: boolean;
  open: boolean;
  onToggle: () => void;
  onResume: () => void;
}) {
  const line = timelineLine(day);
  const color = STEP_COLOR[day.step];
  const extra = day.record.questions.filter((q) => q !== line.text);
  return (
    <View style={styles.tlRow}>
      <View style={styles.tlRail}>
        <View style={[styles.tlDot, { borderColor: line.missing ? C.neutral300 : color }]} />
        {!last ? <View style={styles.tlLine} /> : null}
      </View>
      <View style={[styles.tlBody, compact && styles.tlBodyCompact, !last && styles.tlGap]}>
        <View style={[styles.tlStep, compact && styles.tlStepCompact]}>
          <Text style={[styles.tlDay, { color: line.missing ? C.neutral500 : color }]}>{ADVENTURE_DAY[day.step].weekday}</Text>
          <Text style={styles.tlTitle}>{STEP_TITLE[day.step]}</Text>
        </View>
        <View style={[styles.record, line.missing && styles.recordMissing]}>
          <View style={[styles.recordRow, compact && styles.recordRowCompact]}>
            {!line.missing ? <Image source={{ uri: day.record.imageUrl ?? DAY_ART[day.step] }} style={[styles.recordImage, compact && styles.recordImageCompact]} resizeMode="cover" /> : null}
            <View style={styles.flex}>
              <Text style={styles.recordContext}>{line.context}</Text>
              <Text style={[styles.recordQuote, line.missing && styles.recordQuoteMissing]}>
                {line.missing || !(day.record.quote || day.record.title) ? line.text : day.step === 'CREATE' && day.record.title ? line.text : `“${line.text}”`}
              </Text>
            </View>
            {line.missing ? (
              <Pressable accessibilityRole="link" onPress={onResume} style={({ pressed }) => [styles.textLink, pressed && styles.pressed]}>
                <Text style={styles.textLinkText}>이어 하기</Text>
                <Icon name="next" size={18} color={C.purple600} strokeWidth={2.4} />
              </Pressable>
            ) : (
              <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={onToggle} style={({ pressed }) => [styles.textLink, pressed && styles.pressed]}>
                <Text style={styles.textLinkText}>{open ? '접기' : '펼쳐 보기'}</Text>
                <View style={open ? styles.flip : null}>
                  <Icon name="chevronDown" size={18} color={C.purple600} strokeWidth={2.4} />
                </View>
              </Pressable>
            )}
          </View>
          {open && !line.missing ? (
            <View style={styles.more}>
              {day.record.imageUrl ? <Image source={{ uri: day.record.imageUrl }} style={styles.moreImage} resizeMode="contain" /> : null}
              {extra.length ? (
                <>
                  <Text style={styles.recordContext}>아이의 질문</Text>
                  {extra.map((q) => (
                    <Text key={q} style={styles.moreText}>{`· ${q}`}</Text>
                  ))}
                </>
              ) : null}
              {!day.record.imageUrl && !extra.length ? <Text style={styles.moreText}>더 남긴 기록은 없어요.</Text> : null}
            </View>
          ) : null}
        </View>
      </View>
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
  page: { flex: 1, width: '100%', maxWidth: DASHBOARD_CONTENT_MAX, alignSelf: 'center', paddingHorizontal: DASHBOARD_CONTENT_PADDING, paddingTop: 48, paddingBottom: 80 },
  pageCompact: { paddingTop: 24 },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 40 },
  rowStacked: { flexDirection: 'column', alignItems: 'stretch' },
  flex: { flex: 1, minWidth: 0, gap: 4 },
  pressed: { opacity: 0.85 },
  muted: { color: C.neutral500 },
  dim: { opacity: 0.6 },

  // 왼쪽 - 너비 360, 스크롤해도 따라온다.
  side: { width: 360, flexShrink: 0, gap: 20, ...(Platform.OS === 'web' ? ({ position: 'sticky', top: 24 } as object) : null) },
  bookCard: { backgroundColor: C.white, borderRadius: 32, padding: 20, paddingBottom: 28, gap: 20 },
  sideCover: { width: '100%', height: 270, borderRadius: 16 },
  coverEmpty: { backgroundColor: C.skyblue100 },
  bookText: { gap: 4 },
  bookTitle: { fontSize: 22, lineHeight: 32, fontWeight: '700', color: C.neutral900 },
  bookDate: { ...R17, color: C.neutral700 },
  toc: { backgroundColor: C.white, borderRadius: 32, padding: 16 },
  tocItem: { flexDirection: 'row', gap: 12, padding: 16, borderRadius: 16 },
  tocActive: { backgroundColor: C.purple50 },
  tocNum: { ...B17, color: C.neutral500 },
  tocLabel: { ...B17, color: C.neutral700 },
  tocTextActive: { color: C.purple600 },

  main: { flex: 1, minWidth: 0, gap: 24 },
  heading: { gap: 24, paddingBottom: 16 },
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
  scene: { backgroundColor: C.purple500, borderRadius: 40, paddingVertical: 48, paddingHorizontal: 40, gap: 10 },
  sceneCompact: { borderRadius: 28, paddingVertical: 28, paddingHorizontal: 24 },
  sceneContext: { ...B20, color: C.purple100 },
  sceneQuote: { fontSize: 44, lineHeight: 56, fontWeight: '700', color: C.white },
  sceneQuoteCompact: { fontSize: 28, lineHeight: 38 },
  sceneBody: { ...R20, color: C.white },
  pair: { flexDirection: 'row', gap: 24 },
  pairStacked: { flexDirection: 'column' },
  shot: { flex: 1, minWidth: 0, gap: 16 },
  shotImage: { width: '100%', height: 310, borderRadius: 24 },
  shotEmpty: { backgroundColor: C.neutral100, alignItems: 'center', justifyContent: 'center' },
  shotEmptyText: { ...B17, color: C.neutral500 },
  shotText: { alignItems: 'center', gap: 2 },
  shotDay: { ...B17, color: SKY800 },
  shotTitle: { ...B20, color: C.neutral900 },

  // 02 타일 다섯.
  stats: { flexDirection: 'row', gap: 16 },
  statsCompact: { flexWrap: 'wrap', gap: 12 },
  stat: { flex: 1, minWidth: 0, borderRadius: 40, paddingVertical: 28, paddingHorizontal: 16, gap: 8, alignItems: 'center' },
  statCompact: { flexBasis: '45%', borderRadius: 28, paddingVertical: 20 },
  statHead: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  statLabel: { ...B17, color: C.neutral800 },
  statValue: { fontSize: 32, lineHeight: 42, fontWeight: '800', textAlign: 'center' },
  statValueCompact: { fontSize: 24, lineHeight: 32 },

  // 03 타임라인.
  tlRow: { flexDirection: 'row', gap: 16 },
  tlRail: { width: 19, alignItems: 'center' },
  tlDot: { width: 19, height: 19, borderRadius: 10, borderWidth: 5, backgroundColor: C.white, marginTop: 4 },
  tlLine: { flex: 1, width: 2, backgroundColor: C.neutral200 },
  tlBody: { flex: 1, minWidth: 0, flexDirection: 'row', gap: 24 },
  tlBodyCompact: { flexDirection: 'column', gap: 12 },
  tlGap: { paddingBottom: 28 },
  tlStep: { width: 180, gap: 2 },
  tlStepCompact: { width: '100%' },
  tlDay: { ...B17 },
  tlTitle: { ...B20, color: C.neutral900 },
  record: { flex: 1, minWidth: 0, backgroundColor: C.neutral50, borderRadius: 24, paddingTop: 18, paddingHorizontal: 18, paddingBottom: 18, paddingRight: 24, gap: 16 },
  recordMissing: { borderWidth: 1, borderStyle: 'dashed', borderColor: C.neutral300, backgroundColor: C.white },
  recordRow: { flexDirection: 'row', alignItems: 'center', gap: 20 },
  recordRowCompact: { flexDirection: 'column', alignItems: 'stretch', gap: 12 },
  recordImageCompact: { width: '100%', height: 160 },
  recordImage: { width: 160, height: 96, borderRadius: 14 },
  recordContext: { ...B17, color: C.neutral700 },
  recordQuote: { fontSize: 22, lineHeight: 32, fontWeight: '700', color: C.neutral900 },
  recordQuoteMissing: { ...R17, color: C.neutral600 },
  more: { gap: 8, paddingTop: 4 },
  moreImage: { width: '100%', height: 280, borderRadius: 16, backgroundColor: C.white },
  moreText: { ...R17, color: C.neutral800 },
  flip: { transform: [{ rotate: '180deg' }] },
  textLink: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 8, flexShrink: 0, alignSelf: 'flex-start' },
  textLinkText: { ...B17, color: C.purple600 },

  // 04 큐돌이 생각.
  insight: { flex: 1, minWidth: 0, backgroundColor: C.neutral50, borderRadius: 24, padding: 28, gap: 12 },
  insightTitle: { fontSize: 24, lineHeight: 34, fontWeight: '700', color: C.neutral900 },
  insightBody: { ...R20, color: C.neutral800 },
  evidence: { backgroundColor: C.white, borderRadius: 20, padding: 20, gap: 10, marginTop: 8 },
  evidenceChip: { alignSelf: 'flex-start', backgroundColor: C.purple50, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 4 },
  evidenceChipText: { ...B17, color: C.purple600 },
  evidenceQuote: { ...B20, color: C.neutral900 },

  // 05 주말 이야기.
  talk: { flexDirection: 'row', alignItems: 'center', gap: 36, backgroundColor: C.purple50, borderRadius: 32, paddingTop: 36, paddingHorizontal: 36, paddingBottom: 40 },
  talkCompact: { flexDirection: 'column', alignItems: 'stretch', gap: 20, padding: 24 },
  talkText: { flex: 1, minWidth: 0, gap: 12 },
  talkChip: { ...B20, color: C.purple600 },
  talkQuote: { fontSize: 32, lineHeight: 46, fontWeight: '800', color: C.neutral900 },
  talkQuoteCompact: { fontSize: 24, lineHeight: 34 },
  talkHint: { ...R20, color: C.neutral700 },
  talkImage: { width: 400, height: 300, borderRadius: 24 },
  talkImageCompact: { width: '100%', height: 220 },
  prompt: { flex: 1, minWidth: 0, backgroundColor: C.neutral50, borderRadius: 24, padding: 24, gap: 12 },
  promptChip: { alignSelf: 'flex-start', backgroundColor: C.purple100, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 4 },
  promptChipText: { ...B17, color: C.purple600 },
  promptText: { fontSize: 22, lineHeight: 32, fontWeight: '700', color: C.neutral900 },
  together: { flexDirection: 'row', alignItems: 'center', gap: 20, backgroundColor: C.neutral50, borderRadius: 24, padding: 24 },
  togetherCompact: { flexDirection: 'column', alignItems: 'flex-start' },
  togetherChip: { backgroundColor: C.white, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 6 },
  togetherChipText: { ...B17, color: C.neutral800 },
  togetherTitle: { fontSize: 22, lineHeight: 32, fontWeight: '700', color: C.neutral900 },
  togetherBody: { ...R20, color: C.neutral700 },

  // 06 모험록.
  bookRow: { flexDirection: 'row', alignItems: 'center', gap: 24, backgroundColor: C.neutral50, borderRadius: 24, padding: 18, paddingRight: 28 },
  bookRowCompact: { flexDirection: 'column', alignItems: 'stretch', gap: 16, paddingRight: 18 },
  spreadCompact: { width: '100%' },
  page2Compact: { flex: 1, width: 'auto', height: 110 },
  bookThumbCompact: { width: '100%', height: 150 },
  spread: { flexDirection: 'row' },
  page2: { width: 200, height: 120 },
  pageLeft: { borderTopLeftRadius: 14, borderBottomLeftRadius: 14 },
  pageRight: { borderTopRightRadius: 14, borderBottomRightRadius: 14 },
  bookThumb: { width: 200, height: 120, borderRadius: 14 },
  bookHint: { ...B17, color: C.neutral700 },
  bookName: { fontSize: 24, lineHeight: 34, fontWeight: '800', color: C.neutral900 },
  cta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, height: 64, paddingHorizontal: 32, borderRadius: 999, backgroundColor: C.purple500 },
  ctaStart: { alignSelf: 'flex-start' },
  ctaText: { ...B20, color: C.white },
  next: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, backgroundColor: C.neutral50, borderRadius: 24, paddingVertical: 22, paddingHorizontal: 28 },
  nextCompact: { flexDirection: 'column', alignItems: 'flex-start' },
  nextTitle: { ...B20, color: C.neutral900 },
  nextDate: { ...B17, color: C.purple600 },
});
