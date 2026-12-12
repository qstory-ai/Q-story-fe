import { useMemo, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';

import { HexagonStatChart, Icon, kidAsset, type IconName } from '@/shared/ui';
import type { ComprehensiveReport, RecentApproachTrend } from '@/entities/report';
import type { StoryActivityRecord } from '@/entities/story-activity';
import type { StoryCompletionDetail, StoryCompletionSummary } from '@/entities/story-completion';
import type { TutorReportSummary } from '@/entities/tutor';
import { teacherTitle } from '@/shared/lib';
import {
  askedCount,
  formatClock,
  formatMinutes,
  formatMonthDay,
  formatMonthDayWeek,
  reportPalette as RP,
  reportType as RT,
  toReadingActivity,
  type ReadingActivity,
} from '@/widgets/session-report';

import { afterActivitiesFor, groupByStory, readingSummary, recordStatus, sameLocalDay } from '../model/report-home';
import { newestFirst } from '../model/report-order';
import { ReportCalendar } from './report-calendar';
import { CardHeading, Chip, CoverThumb, HomeCard, InfoNote, OutlineButton, PrimaryButton, RecordRow, StatusChip, homeStyles, useReportLarge } from './report-home-parts';

/** 지난 리포트 목록을 처음에 몇 개까지 보여 줄지. */
const PAST_PAGE = 5;

export type StoryLookup = { title: (storyId: string) => string; cover: (storyId: string) => string | null };

type Work = { activity: ReadingActivity; storyId: string; record: StoryCompletionSummary | null; round: number | null };

/** 결과물 카드 모양(아이콘·색) - 활동 종류마다. */
const WORK_TONE: Record<string, { icon: IconName; color: string; bg: string; chipBg: string }> = {
  ROBOT: { icon: 'sparkles', color: RP.orange500, bg: RP.orange50, chipBg: RP.orange50 },
  REPORTER: { icon: 'report', color: RP.sky500, bg: RP.sky50, chipBg: RP.sky50 },
  AUTHOR: { icon: 'pencil', color: RP.pink500, bg: RP.pink50, chipBg: RP.pink50 },
};

function toWorkActivity(record: StoryActivityRecord): ReadingActivity | null {
  return toReadingActivity({ id: record.id, activityType: record.activityType, createdAt: record.createdAt, payload: record.payload as Record<string, unknown> });
}

/** 활동 기록을 결과물로 - 읽기 전 활동은 빼고, 이어진 회차(있으면)를 붙인다. */
export function worksFrom(activities: StoryActivityRecord[], records: StoryCompletionSummary[]): Work[] {
  const groups = groupByStory(records);
  return activities
    .filter((activity) => activity.activityType !== 'PRE_READING')
    .flatMap((activity) => {
      const reading = toWorkActivity(activity);
      if (!reading) return [];
      const group = groups.find((item) => item.storyId === activity.storyId);
      const match = group?.records.find(({ record }) => afterActivitiesFor(record, [activity]).length > 0) ?? null;
      return [{ activity: reading, storyId: activity.storyId, record: match?.record ?? null, round: match?.round ?? null }];
    })
    .sort((a, b) => Date.parse(b.activity.createdAt) - Date.parse(a.activity.createdAt));
}

/* ------------------------------------------------------------------ PAR-10A 독서 기록 */

export function CalendarView({
  records,
  details,
  activities,
  stories,
  wide,
  onOpen,
}: {
  records: StoryCompletionSummary[];
  details: StoryCompletionDetail[];
  activities: StoryActivityRecord[];
  stories: StoryLookup;
  wide: boolean;
  onOpen: (id: string) => void;
}) {
  const sorted = useMemo(() => newestFirst(records), [records]);
  const latest = sorted[0];
  const [selected, setSelected] = useState(() => (latest ? new Date(latest.completedAt) : new Date()));
  const [shown, setShown] = useState(PAST_PAGE);
  const dayRecords = sorted.filter((record) => sameLocalDay(new Date(record.completedAt), selected));
  const selectedId = dayRecords[0]?.id ?? null;
  const large = useReportLarge();

  return (
    <>
      <HomeCard>
        <CardHeading icon="calendarDays" title="독서 달력" />
        <View style={[styles.calendarRow, large && styles.calendarRowLarge, !wide && styles.calendarStack]}>
          <View style={wide ? (large ? styles.calendarColLarge : styles.calendarCol) : null}>
            <ReportCalendar
              recordDates={sorted.map((record) => new Date(record.completedAt))}
              selected={selected}
              onSelect={setSelected}
              initialMonth={latest ? new Date(latest.completedAt) : new Date()}
            />
          </View>
          <View style={[styles.dayCol, wide && styles.dayColWide, large && styles.dayColLarge]}>
            <Text style={[styles.dayTitle, large && styles.dayTitleLarge]} accessibilityRole="header">{formatMonthDayWeek(selected.toISOString())}</Text>
            {dayRecords.length === 0 ? (
              <View style={styles.dayEmpty}>
                <Text style={homeStyles.muted}>이 날에는 리포트가 없어요. 점이 있는 날을 눌러 보세요.</Text>
              </View>
            ) : (
              dayRecords.map((record) => (
                <DayCard
                  key={record.id}
                  record={record}
                  detail={details.find((item) => item.id === record.id) ?? null}
                  activities={activities}
                  stories={stories}
                  onOpen={() => onOpen(record.id)}
                />
              ))
            )}
          </View>
        </View>
      </HomeCard>

      <HomeCard>
        <CardHeading icon="report" title="지난 리포트" right={<Text style={large ? homeStyles.mutedLarge : homeStyles.muted}>{`${sorted.length}개 · 최신순`}</Text>} />
        <View style={styles.list}>
          {sorted.slice(0, shown).map((record) => (
            <RecordRow
              key={record.id}
              cover={stories.cover(record.storyId)}
              title={stories.title(record.storyId)}
              meta={[formatMonthDayWeek(record.completedAt), formatClock(record.completedAt), formatMinutes(record.durationSeconds)].filter(Boolean).join(' · ')}
              chips={<RecordChips status={recordStatus(record, activities)} />}
              selected={record.id === selectedId}
              compact={!wide}
              accessibilityLabel={`${stories.title(record.storyId)} ${formatMonthDay(record.completedAt)} 리포트 열기`}
              onPress={() => onOpen(record.id)}
            />
          ))}
        </View>
        {sorted.length > shown ? (
          <Pressable accessibilityRole="button" onPress={() => setShown((value) => value + PAST_PAGE)} style={({ pressed }) => [styles.more, large && styles.moreLarge, pressed && styles.pressed]}>
            <Text style={[styles.moreText, large && styles.moreTextLarge]}>이전 기록 더 보기</Text>
            <Icon name="chevronDown" size={large ? 20 : 16} color={RP.neutral700} />
          </Pressable>
        ) : null}
      </HomeCard>
    </>
  );
}

/** 지난 리포트 줄의 칩. 중도 종료는 시안처럼 "읽은 데까지 기록"을 앞에 붙여 리포트가 남아 있음을 알린다. */
function RecordChips({ status }: { status: ReturnType<typeof recordStatus> }) {
  return (
    <>
      {status === 'exited' ? <Chip icon="clock" label="읽은 데까지 기록" color={RP.neutral700} bg={RP.neutral50} /> : null}
      <StatusChip status={status} />
    </>
  );
}

function DayCard({
  record,
  detail,
  activities,
  stories,
  onOpen,
}: {
  record: StoryCompletionSummary;
  detail: StoryCompletionDetail | null;
  activities: StoryActivityRecord[];
  stories: StoryLookup;
  onOpen: () => void;
}) {
  const after = afterActivitiesFor(record, activities);
  const resultTitle = after.map(toWorkActivity).find(Boolean)?.title ?? null;
  const todayLine = detail?.analysis?.status === 'READY' ? detail.analysis.personal?.todayLine?.trim() : null;
  const questions = detail ? askedCount(detail.analysis, detail.outcomes.length) : null;
  const title = stories.title(record.storyId);
  const large = useReportLarge();
  return (
    <View style={[styles.dayCard, large && styles.dayCardLarge]}>
      <View style={[styles.dayHead, large && styles.dayHeadLarge]}>
        <CoverThumb uri={stories.cover(record.storyId)} width={large ? 176 : 152} height={large ? 99 : 86} radius={large ? 16 : 12} />
        <View style={styles.dayHeadText}>
          <Text style={[styles.dayStory, large && styles.dayStoryLarge]} numberOfLines={2}>{title}</Text>
          <Text style={[styles.dayMeta, large && styles.dayMetaLarge]}>{[formatClock(record.completedAt), formatMinutes(record.durationSeconds) && `${formatMinutes(record.durationSeconds)} 이용`].filter(Boolean).join(' · ')}</Text>
          <View style={styles.chipRow}>
            <StatusChip status={recordStatus(record, activities)} />
          </View>
        </View>
      </View>
      {todayLine ? (
        <View style={[styles.todayLine, large && styles.todayLineLarge]}>
          <Icon name="sparkles" size={large ? 20 : 16} color={RP.purple500} />
          <Text style={[styles.todayText, large && styles.todayTextLarge]}>{todayLine}</Text>
        </View>
      ) : null}
      <View style={styles.dayStats}>
        {questions !== null ? <DayStat label="질문" value={`${questions}개`} color={RP.sky600} bg={RP.sky50} /> : null}
        <DayStat label="독후 활동" value={`${after.length}개`} color={RP.green600} bg={RP.green50} />
        <DayStat label="결과물" value={resultTitle ?? '없음'} color={RP.orange600} bg={RP.orange50} />
      </View>
      <PrimaryButton label="리포트 열어 보기" onPress={onOpen} />
    </View>
  );
}

function DayStat({ label, value, color, bg }: { label: string; value: string; color: string; bg: string }) {
  const large = useReportLarge();
  return (
    <View style={[styles.dayStat, large && styles.dayStatLarge, { backgroundColor: bg }]}>
      <Text style={[styles.dayStatLabel, large && styles.dayStatLabelLarge]}>{label}</Text>
      <Text style={[styles.dayStatValue, large && styles.dayStatValueLarge, { color }]} numberOfLines={1}>{value}</Text>
    </View>
  );
}

/* ------------------------------------------------------------------ PAR-10B 작품별 */

export function ByStoryView({
  records,
  activities,
  stories,
  wide,
  onOpen,
  onReread,
}: {
  records: StoryCompletionSummary[];
  activities: StoryActivityRecord[];
  stories: StoryLookup;
  wide: boolean;
  onOpen: (id: string) => void;
  onReread: (storyId: string) => void;
}) {
  const groups = groupByStory(records);
  const works = worksFrom(activities, records);
  const large = useReportLarge();
  return (
    <>
      {groups.map((group) => {
        const storyWorks = works.filter((work) => work.storyId === group.storyId);
        const activityRounds = group.records.filter(({ record }) => recordStatus(record, activities) === 'activity').length;
        const completedRounds = group.records.filter(({ record }) => recordStatus(record, activities) !== 'exited').length;
        const title = stories.title(group.storyId);
        return (
          <HomeCard key={group.storyId}>
            <View style={[styles.storyHead, large && styles.storyHeadLarge, !wide && styles.storyHeadStack]}>
              <CoverThumb uri={stories.cover(group.storyId)} width={large ? 240 : 200} height={large ? 135 : 112} radius={large ? 20 : 16} />
              <View style={styles.storyHeadText}>
                <Text style={[styles.storyTitle, large && styles.storyTitleLarge]} accessibilityRole="header">{title}</Text>
                <Text style={large ? styles.storyMetaLarge : homeStyles.muted}>{`읽은 횟수 ${group.records.length}회 · 마지막으로 읽은 날 ${formatMonthDay(group.lastReadAt)}`}</Text>
                <View style={styles.chipRow}>
                  {activityRounds > 0 ? <StatusChip status="activity" suffix={`${activityRounds}회`} /> : null}
                  {storyWorks.length > 0 ? <Chip label={`결과물 ${storyWorks.length}개`} color={RP.orange600} bg={RP.orange50} /> : null}
                  {activityRounds === 0 && completedRounds > 0 ? <StatusChip status="completed" suffix={`${completedRounds}회`} /> : null}
                </View>
              </View>
              <OutlineButton label="이 이야기 다시 읽기" icon="replay" onPress={() => onReread(group.storyId)} />
            </View>

            <Text style={[homeStyles.subheading, large && homeStyles.subheadingLarge]} accessibilityRole="header">회차별 리포트</Text>
            <View style={[styles.roundList, large && styles.sectionBodyLarge]}>
              {group.records.map(({ record, round }, index) => (
                <Pressable
                  key={record.id}
                  accessibilityRole="button"
                  accessibilityLabel={`${title} ${round}회차 리포트 열기`}
                  onPress={() => onOpen(record.id)}
                  style={({ pressed }) => [styles.round, large && styles.roundLarge, large && index === 0 && styles.roundLatestLarge, pressed && styles.pressed]}
                >
                  <View style={[styles.roundBadge, large && styles.roundBadgeLarge]}>
                    <Text style={[styles.roundBadgeText, large && (index === 0 ? styles.roundBadgeTextLatestLarge : styles.roundBadgeTextLarge)]}>{`${round}회차`}</Text>
                  </View>
                  <Text style={[styles.roundText, large && styles.roundTextLarge]} numberOfLines={1}>
                    {[formatMonthDayWeek(record.completedAt), formatMinutes(record.durationSeconds)].filter(Boolean).join(' · ')}
                  </Text>
                  <StatusChip status={recordStatus(record, activities)} />
                  <Icon name="chevronRight" size={large ? 22 : 18} color={RP.neutral500} />
                </Pressable>
              ))}
            </View>

            <Text style={[homeStyles.subheading, large && homeStyles.subheadingLarge]} accessibilityRole="header">이 작품의 결과물</Text>
            {storyWorks.length > 0 ? (
              <WorkGrid works={storyWorks} caption={(work) => [formatMonthDay(work.activity.createdAt), work.round ? `${work.round}회차` : ''].filter(Boolean).join(' · ')} onOpen={onOpen} />
            ) : (
              <InfoNote style={large ? styles.sectionBodyLarge : undefined} text="아직 이 작품의 독후 활동 결과물이 없어요. 본편을 끝까지 읽으면 독후 활동을 해볼 수 있어요." />
            )}
          </HomeCard>
        );
      })}
    </>
  );
}

function WorkGrid({ works, caption, onOpen }: { works: Work[]; caption: (work: Work) => string; onOpen: (id: string) => void }) {
  const large = useReportLarge();
  return (
    <View style={[styles.workGrid, large && styles.workGridLarge]}>
      {works.map((work) => {
        const tone = WORK_TONE[work.activity.activityType] ?? WORK_TONE.ROBOT;
        const record = work.record;
        const body = (
          <>
            <View style={[styles.workArt, large && styles.workArtLarge, { backgroundColor: tone.bg }]}>
              <Icon name={tone.icon} size={large ? 48 : 28} color={tone.color} />
            </View>
            <View style={[styles.workText, large && styles.workTextLarge]}>
              {large ? (
                <View style={[styles.workTag, { backgroundColor: tone.chipBg }]}>
                  <Text style={[styles.workTagText, { color: tone.color }]} numberOfLines={1}>{work.activity.label}</Text>
                </View>
              ) : (
                <Chip label={work.activity.label} color={tone.color} bg={tone.chipBg} />
              )}
              <Text style={[styles.workTitle, large && styles.workTitleLarge]} numberOfLines={2}>{work.activity.title}</Text>
              <Text style={[styles.workMeta, large && styles.workMetaLarge]} numberOfLines={1}>{caption(work)}</Text>
            </View>
          </>
        );
        return record ? (
          <Pressable
            key={work.activity.id}
            accessibilityRole="button"
            accessibilityLabel={`${work.activity.title} 리포트 열기`}
            onPress={() => onOpen(record.id)}
            style={({ pressed }) => [styles.work, large && styles.workLarge, pressed && styles.pressed]}
          >
            {body}
          </Pressable>
        ) : (
          <View key={work.activity.id} style={[styles.work, large && styles.workLarge]}>{body}</View>
        );
      })}
    </View>
  );
}

/* ------------------------------------------------------------------ PAR-10C 종합 리포트 */

export function ComprehensiveSection({
  report,
  recentTrend,
  records,
  activities,
  stories,
  wide,
  onOpen,
  onShowWorks,
}: {
  report: ComprehensiveReport;
  recentTrend: RecentApproachTrend | null;
  records: StoryCompletionSummary[];
  activities: StoryActivityRecord[];
  stories: StoryLookup;
  wide: boolean;
  onOpen: (id: string) => void;
  onShowWorks: () => void;
}) {
  const summary = readingSummary(records, activities);
  const works = worksFrom(activities, records);
  const interests = report.interest.topExpressions.length > 0
    ? report.interest.topExpressions.map((entry) => ({ text: entry.text, count: entry.count }))
    : report.interest.recentExpressions.slice(0, 3).map((text) => ({ text, count: 1 }));
  const maxCount = Math.max(1, ...interests.map((entry) => entry.count));
  const q = report.question;
  const g = report.growth;
  const large = useReportLarge();

  return (
    <>
      <HomeCard>
        <CardHeading number={1} title="최근 독서 한눈에" />
        <View style={[styles.metricRow, large && styles.metricRowLarge, !wide && styles.wrapRow]}>
          <Metric icon="book" label="독서" value={`${summary.readCount}회`} color={RP.purple500} bg={RP.purple50} />
          <Metric icon="check" label="본편 완료" value={`${summary.completedCount}회`} color={RP.sky600} bg={RP.sky50} />
          <Metric icon="sparkles" label="독후 결과물" value={`${summary.resultCount}개`} color={RP.green600} bg={RP.green50} />
          <Metric icon="clock" label="총 이용 시간" value={`${summary.totalMinutes}분`} color={RP.orange500} bg={RP.orange50} />
        </View>
      </HomeCard>

      <HomeCard>
        <CardHeading number={2} title="요즘 관심을 보이는 주제" />
        {interests.length > 0 ? (
          <View style={[styles.list, large && styles.listLarge]}>
            {interests.map((entry) => (
              <View key={entry.text} style={[styles.interest, large && styles.interestLarge, !wide && styles.interestStack]}>
                <View style={[styles.interestIcon, large && styles.interestIconLarge]}>
                  <Icon name="searchCheck" size={large ? 24 : 18} color={RP.purple500} />
                </View>
                <Text style={[styles.interestText, large && styles.interestTextLarge]} numberOfLines={2}>{`‘${entry.text}’`}</Text>
                <View style={[styles.bar, large && styles.barLarge]}>
                  <View style={[styles.barFill, large && styles.barFillLarge, { width: `${Math.round((entry.count / maxCount) * 100)}%` }]} />
                </View>
                <Text style={[styles.interestCount, large && styles.interestCountLarge]}>{`${entry.count}회 기록에서 관찰`}</Text>
              </View>
            ))}
          </View>
        ) : (
          <Text style={homeStyles.muted}>아직 아이가 표현한 궁금증이 쌓이지 않았어요.</Text>
        )}
      </HomeCard>

      <HomeCard>
        <CardHeading number={3} title="아이에게서 발견한 생각의 모습" />
        <View style={[styles.thoughtRow, large && styles.thoughtRowLarge, !wide && styles.thoughtStack]}>
          <Thought
            icon="replay"
            tag="자주 나타난 모습"
            color={RP.purple500}
            bg={RP.purple50}
            title={recentTrend?.repeatedApproach ? `요즘 자주 쓰는 접근: ‘${recentTrend.repeatedApproach.label}’` : '여러 방식으로 이야기에 다가서고 있어요.'}
            body={recentTrend?.repeatedApproach
              ? `최근 ${recentTrend.sessionCount}편에서 이 방법을 ${recentTrend.repeatedApproach.count}번 골랐어요.`
              : report.thought.strategies.slice(0, 3).map((row) => `${row.label} ${row.count}회`).join(' · ') || '이번 기록에는 특정 전략이 반복해서 나타나지 않았어요.'}
          />
          <Thought
            icon="sparkles"
            tag="새롭게 나타난 모습"
            color={RP.green600}
            bg={RP.green50}
            title={!g ? '아직 변화 흐름을 보여주기엔 이야기가 부족해요.' : g.broadening === true ? '요즘 접근이 다양해지고 있어요.' : g.broadening === false ? '요즘은 한두 가지 방법에 집중하고 있어요.' : '앞과 최근의 접근 다양성이 비슷하게 유지되고 있어요.'}
            body={!g ? '네 편 이상 마치면 여기에서 흐름이 보여요.' : `앞의 ${g.early.sessionCount}편은 ${g.early.diversity}가지, 최근 ${g.recent.sessionCount}편은 ${g.recent.diversity}가지 접근이었어요.`}
          />
          <Thought
            icon="chat"
            tag="앞으로 함께 지켜볼 모습"
            color={RP.orange600}
            bg={RP.orange50}
            title={q.totalQuestions > 0 ? `최근 ${q.sessionCount}편에서 ${q.totalQuestions}번 질문했어요.` : '아직 질문을 만들지 않고 이야기를 감상만 한 편이 대부분이에요.'}
            body={q.byType.length > 0 ? `한 편당 평균 ${q.averagePerSession}번 · ${q.byType.slice(0, 3).map((row) => `${row.label} ${row.count}회`).join(' · ')}` : '오늘 아이와 나눠볼 이야기에서 이어져요.'}
          />
        </View>
        {report.hexStats.length > 0 ? (
          <View style={styles.hex}>
            <HexagonStatChart data={report.hexStats} />
          </View>
        ) : null}
        <InfoNote text="여러 회차에서 확인된 기록을 모은 관찰이며, 성장·발달 평가가 아니에요. 근거가 충분할 때만 관찰을 보여드려요." />
      </HomeCard>

      <HomeCard>
        <CardHeading
          number={4}
          title="아이의 작품 모음"
          right={works.length > 0 ? (
            <Pressable accessibilityRole="button" onPress={onShowWorks} hitSlop={6} style={({ pressed }) => [styles.link, pressed && styles.pressed]}>
              <Text style={styles.linkText}>작품별에서 모두 보기</Text>
              <Icon name="chevronRight" size={14} color={RP.purple500} />
            </Pressable>
          ) : undefined}
        />
        {works.length > 0 ? (
          <WorkGrid works={works.slice(0, 6)} caption={(work) => [stories.title(work.storyId), formatMonthDay(work.activity.createdAt)].join(' · ')} onOpen={onOpen} />
        ) : (
          <InfoNote text="아직 독후 활동 결과물이 없어요. 본편을 끝까지 읽으면 독후 활동을 해볼 수 있어요." />
        )}
      </HomeCard>
    </>
  );
}

function Metric({ icon, label, value, color, bg }: { icon: IconName; label: string; value: string; color: string; bg: string }) {
  const large = useReportLarge();
  return (
    <View style={[styles.metric, large && styles.metricLarge, { backgroundColor: bg }]}>
      <View style={styles.metricLabelRow}>
        <View style={[styles.metricIcon, large && styles.metricIconLarge]}>
          <Icon name={icon} size={large ? 17 : 13} color={color} />
        </View>
        <Text style={[styles.metricLabel, large && styles.metricLabelLarge]}>{label}</Text>
      </View>
      <Text style={[styles.metricValue, large && styles.metricValueLarge, { color }]}>{value}</Text>
    </View>
  );
}

function Thought({ icon, tag, title, body, color, bg }: { icon: IconName; tag: string; title: string; body: string; color: string; bg: string }) {
  const large = useReportLarge();
  return (
    <View style={[styles.thought, large && styles.thoughtLarge, { backgroundColor: bg }]}>
      <View style={[styles.thoughtTag, large && styles.thoughtTagLarge]}>
        <Icon name={icon} size={large ? 16 : 13} color={color} />
        <Text style={[styles.thoughtTagText, large && styles.thoughtTagTextLarge, { color }]}>{tag}</Text>
      </View>
      <Text style={[styles.thoughtTitle, large && styles.thoughtTitleLarge]}>{title}</Text>
      <Text style={[styles.thoughtBody, large && styles.thoughtBodyLarge]}>{body}</Text>
    </View>
  );
}

/* ------------------------------------------------------------------ PAR-10D 반·수업 리포트 */

export type ClassGroup = { key: string; title: string; teacher: string; place: string; reports: TutorReportSummary[] };

/** 반 수업은 반별로, 선생님 개별 수업은 선생님별로 묶는다. 목록이 최신순이라 가장 최근에 수업한 묶음이 먼저 온다. */
export function groupTutorReports(reports: TutorReportSummary[]): ClassGroup[] {
  const groups = new Map<string, ClassGroup>();
  for (const report of reports) {
    const isClass = report.sessionKind === 'CLASS';
    const key = isClass ? `class:${report.organizationName ?? ''}:${report.className ?? ''}` : `tutor:${report.tutorDisplayName}`;
    let group = groups.get(key);
    if (!group) {
      group = {
        key,
        title: isClass ? report.className ?? report.organizationName ?? '반 수업' : `${teacherTitle(report.tutorDisplayName)} 개별 수업`,
        teacher: teacherTitle(report.tutorDisplayName),
        place: isClass ? report.organizationName ?? '반 수업' : '개인 선생님',
        reports: [],
      };
      groups.set(key, group);
    }
    group.reports.push(report);
  }
  return [...groups.values()];
}

export function ClassView({
  groups,
  stories,
  wide,
  onOpen,
}: {
  groups: ClassGroup[];
  stories: StoryLookup;
  wide: boolean;
  onOpen: (id: string) => void;
}) {
  const large = useReportLarge();
  if (groups.length === 0) {
    return (
      <HomeCard>
        <EmptyBlock title="아직 도착한 반 리포트가 없어요" body="반 수업이 끝나면 우리 반이 읽은 동화와 나눈 이야기가 여기에 도착해요." />
      </HomeCard>
    );
  }
  return (
    <>
      {groups.map((group, index) => (
        <View key={group.key} nativeID={`class-group-${index}`}>
          <HomeCard>
            <CardHeading number={index + 1} title={group.title} right={<Chip icon="check" label="연결됨" color={RP.green600} bg={RP.green50} />} />
            <View style={[styles.teacher, large && styles.teacherLarge]}>
              <View style={[styles.teacherAvatar, large && styles.teacherAvatarLarge]}>
                <Text style={[styles.teacherInitial, large && styles.teacherInitialLarge]}>{group.teacher.slice(0, 1)}</Text>
              </View>
              <View style={styles.teacherText}>
                <Text style={[homeStyles.subheading, large && styles.teacherNameLarge]}>{group.teacher}</Text>
                <Text style={[styles.teacherPlace, large && styles.teacherPlaceLarge]}>{group.place}</Text>
              </View>
            </View>
            <View style={styles.list}>
              {group.reports.map((report, reportIndex) => {
                const isClass = report.sessionKind === 'CLASS';
                const people = isClass
                  ? report.participantCount && report.participantCount > 0 ? `${report.participantCount}명 참여` : null
                  : report.studentName || null;
                return (
                  <RecordRow
                    key={report.id}
                    cover={stories.cover(report.storyId)}
                    title={stories.title(report.storyId)}
                    meta={[formatMonthDayWeek(report.completedAt), formatClock(report.completedAt), formatMinutes(report.durationSeconds)].filter(Boolean).join(' · ')}
                    compact={!wide}
                    selected={large && index === 0 && reportIndex === 0}
                    chips={
                      <>
                        {people ? <Chip icon="users" label={people} color={RP.neutral700} bg={RP.neutral100} /> : null}
                        {report.endStatus === 'EXITED' ? <StatusChip status="exited" /> : null}
                        <Chip label={isClass ? '전체 반 수업' : '개별 수업'} color={RP.purple500} bg={RP.purple50} />
                      </>
                    }
                    accessibilityLabel={`${stories.title(report.storyId)} ${formatMonthDay(report.completedAt)} 수업 리포트 열기`}
                    onPress={() => onOpen(report.id)}
                  />
                );
              })}
            </View>
          </HomeCard>
        </View>
      ))}
      <InfoNote text="반 전체 수업에서 나온 말은 우리 아이가 한 말인지 알 수 없어 개인 기록으로 나누지 않아요. 개별 수업은 우리 아이의 기록으로 확인된 내용만 보여 드려요." />
    </>
  );
}

/* ------------------------------------------------------------------ PAR-10E 빈 상태 */

const QDORI = kidAsset('activity-author/qdori-celebrate.png');

export function EmptyBlock({ title, body, cta }: { title: string; body: string; cta?: { label: string; onPress: () => void } }) {
  const large = useReportLarge();
  return (
    <View style={[styles.empty, large && styles.emptyLarge]}>
      <Image source={{ uri: QDORI }} style={[styles.emptyArt, large && styles.emptyArtLarge]} resizeMode="contain" accessibilityElementsHidden importantForAccessibility="no" />
      <Text style={[styles.emptyTitle, large && styles.emptyTitleLarge]} accessibilityRole="header">{title}</Text>
      <Text style={[styles.emptyBody, large && styles.emptyBodyLarge]}>{body}</Text>
      {cta ? (
        <View style={large ? styles.emptyCtaLarge : undefined}>
          <PrimaryButton label={cta.label} icon="book" onPress={cta.onPress} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  pressed: { opacity: 0.85 },
  list: { gap: 12 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  wrapRow: { flexWrap: 'wrap' },
  calendarRow: { flexDirection: 'row', gap: 28, alignItems: 'flex-start' },
  calendarStack: { flexDirection: 'column', alignItems: 'stretch' },
  calendarCol: { flex: 1, minWidth: 0 },
  dayCol: { gap: 14 },
  dayColWide: { flex: 1, minWidth: 0 },
  dayTitle: { ...RT.bodyM, fontWeight: '400', color: RP.neutral900 },
  dayEmpty: { borderWidth: 1.5, borderStyle: 'dashed', borderColor: RP.neutral200, borderRadius: 20, padding: 24 },
  dayCard: { borderWidth: 1.5, borderColor: RP.purple500, borderRadius: 24, padding: 20, gap: 16 },
  dayHead: { flexDirection: 'row', gap: 16, alignItems: 'flex-start' },
  dayHeadText: { flex: 1, minWidth: 0, gap: 6 },
  dayStory: { ...RT.bodyM, fontWeight: '400', color: RP.neutral900 },
  dayMeta: { ...RT.caption, fontWeight: '400', color: RP.neutral500 },
  todayLine: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: RP.purple50, borderRadius: 14, paddingHorizontal: 18, paddingVertical: 12 },
  todayText: { ...RT.bodySRegular, fontSize: 15, lineHeight: 22, color: RP.neutral900, flex: 1 },
  dayStats: { flexDirection: 'row', gap: 8 },
  dayStat: { flex: 1, minWidth: 0, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 10, gap: 2 },
  dayStatLabel: { ...RT.caption, fontWeight: '400', fontSize: 13, color: RP.neutral700 },
  dayStatValue: { ...RT.bodyS, fontSize: 15, fontWeight: '400' },
  more: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: RP.neutral50, borderRadius: 16, minHeight: 48 },
  moreText: { ...RT.bodySRegular, fontSize: 15, color: RP.neutral700 },

  // 넓은 화면(시안 PAR-10A) 값.
  calendarRowLarge: { gap: 32 },
  calendarColLarge: { width: 560, flexShrink: 1, minWidth: 0 },
  dayColLarge: { gap: 16 },
  dayTitleLarge: { ...RT.bodyL },
  dayCardLarge: { borderWidth: 1, padding: 24, gap: 20 },
  dayHeadLarge: { gap: 20 },
  dayStoryLarge: { ...RT.bodyL },
  dayMetaLarge: { fontSize: 15, lineHeight: 24 },
  todayLineLarge: { gap: 12, borderRadius: 16, paddingVertical: 14 },
  todayTextLarge: { fontSize: 17, lineHeight: 26 },
  dayStatLarge: { borderRadius: 16, paddingHorizontal: 14, paddingVertical: 12 },
  dayStatLabelLarge: { fontSize: 15, lineHeight: 24 },
  dayStatValueLarge: { fontSize: 17, lineHeight: 26, fontWeight: '700' },
  moreLarge: { gap: 8, minHeight: 58, paddingVertical: 16, paddingHorizontal: 20 },
  moreTextLarge: { ...RT.bodyS },

  // 넓은 화면(시안 PAR-10B) 값. 카드 간격이 28이라 소제목과 목록 사이는 -16으로 12를 만든다.
  sectionBodyLarge: { marginTop: -16 },
  storyHeadLarge: { gap: 28 },
  storyTitleLarge: { ...RT.h4, fontWeight: '700' },
  storyMetaLarge: { ...RT.bodySRegular, color: RP.neutral700 },
  roundLarge: { gap: 16, borderRadius: 16, paddingHorizontal: 20, paddingVertical: 16, minHeight: 64 },
  roundLatestLarge: { backgroundColor: RP.purple50 },
  roundBadgeLarge: { paddingHorizontal: 14, paddingVertical: 4 },
  roundBadgeTextLarge: { fontSize: 15, lineHeight: 24, color: RP.neutral700 },
  roundBadgeTextLatestLarge: { fontSize: 15, lineHeight: 24, color: RP.purple600 },
  roundTextLarge: { ...RT.bodyS },
  workGridLarge: { gap: 16, marginTop: -16 },
  workLarge: { width: 300, borderWidth: 1, borderRadius: 24, padding: 16, gap: 12 },
  workArtLarge: { height: 150, borderRadius: 16 },
  workTextLarge: { gap: 4 },
  workTag: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 2 },
  workTagText: { fontSize: 13, lineHeight: 20, fontWeight: '700' },
  workTitleLarge: { ...RT.bodyS },
  workMetaLarge: { fontSize: 15, lineHeight: 24 },

  // 넓은 화면(시안 PAR-10C) 값.
  metricRowLarge: { gap: 16 },
  metricLarge: { paddingVertical: 24, gap: 16 },
  metricIconLarge: { width: 31, height: 31, borderRadius: 16 },
  metricLabelLarge: { fontSize: 17, lineHeight: 26 },
  metricValueLarge: { ...RT.h3, fontWeight: '400' },
  listLarge: { gap: 12 },
  interestLarge: { minHeight: 100, gap: 24, borderWidth: 1, borderRadius: 20, paddingHorizontal: 24, paddingVertical: 21 },
  interestIconLarge: { width: 48, height: 48, borderRadius: 16 },
  interestTextLarge: { ...RT.bodyM, width: 300 },
  barLarge: { height: 14, borderRadius: 7 },
  barFillLarge: { height: 14, borderRadius: 7 },
  interestCountLarge: { fontSize: 17, lineHeight: 26, fontWeight: '700', color: RP.purple600 },
  thoughtRowLarge: { gap: 16 },
  thoughtLarge: { borderRadius: 24, padding: 24, gap: 14 },
  thoughtTagLarge: { gap: 6, paddingHorizontal: 14, paddingVertical: 4 },
  thoughtTagTextLarge: { fontSize: 15, lineHeight: 24, fontWeight: '700' },
  thoughtTitleLarge: { ...RT.bodyM, fontWeight: '700' },
  thoughtBodyLarge: { fontSize: 15, lineHeight: 24 },

  // 넓은 화면(시안 PAR-10D) 값.
  teacherLarge: { gap: 16, borderRadius: 20, paddingHorizontal: 20, paddingVertical: 16 },
  teacherAvatarLarge: { width: 40, height: 40, borderRadius: 20 },
  teacherInitialLarge: { fontSize: 17, lineHeight: 26, fontWeight: '700' },
  teacherNameLarge: { ...RT.bodyS },
  teacherPlaceLarge: { fontSize: 15, lineHeight: 24 },
  storyHead: { flexDirection: 'row', alignItems: 'center', gap: 24 },
  storyHeadStack: { flexDirection: 'column', alignItems: 'flex-start', gap: 14 },
  storyHeadText: { flex: 1, minWidth: 0, gap: 8 },
  storyTitle: { ...RT.bodyL, fontSize: 24, lineHeight: 34, color: RP.neutral900 },
  roundList: { gap: 10, marginTop: -10 },
  round: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: RP.neutral50, borderRadius: 14, paddingHorizontal: 20, minHeight: 54 },
  roundBadge: { backgroundColor: RP.white, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 4 },
  roundBadgeText: { ...RT.caption, fontSize: 13, color: RP.purple500 },
  roundText: { ...RT.bodySRegular, fontSize: 16, color: RP.neutral900, flex: 1, minWidth: 0 },
  workGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 14, marginTop: -10 },
  work: { width: 250, borderWidth: 1.5, borderColor: RP.neutral200, borderRadius: 20, padding: 14, gap: 12, backgroundColor: RP.white },
  workArt: { height: 124, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  workText: { gap: 6, alignItems: 'flex-start' },
  workTitle: { ...RT.bodyS, fontSize: 16, lineHeight: 23, fontWeight: '400', color: RP.neutral900 },
  workMeta: { ...RT.caption, fontSize: 13, fontWeight: '400', color: RP.neutral500 },
  metricRow: { flexDirection: 'row', gap: 12 },
  metric: { flex: 1, minWidth: 150, borderRadius: 28, paddingVertical: 22, alignItems: 'center', gap: 8 },
  metricLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  metricIcon: { width: 22, height: 22, borderRadius: 11, backgroundColor: RP.white, alignItems: 'center', justifyContent: 'center' },
  metricLabel: { ...RT.caption, fontWeight: '400', fontSize: 15, color: RP.neutral700 },
  metricValue: { ...RT.h4, fontWeight: '400' },
  interest: { flexDirection: 'row', alignItems: 'center', gap: 16, borderWidth: 1.5, borderColor: RP.neutral200, borderRadius: 16, paddingHorizontal: 18, paddingVertical: 16 },
  interestStack: { flexWrap: 'wrap' },
  interestIcon: { width: 36, height: 36, borderRadius: 12, backgroundColor: RP.purple50, alignItems: 'center', justifyContent: 'center' },
  interestText: { ...RT.bodyS, fontWeight: '400', color: RP.neutral900, width: 220, flexShrink: 1 },
  bar: { flex: 1, minWidth: 120, height: 10, borderRadius: 5, backgroundColor: RP.neutral100, overflow: 'hidden' },
  barFill: { height: 10, borderRadius: 5, backgroundColor: RP.purple500, opacity: 0.75 },
  interestCount: { ...RT.caption, fontWeight: '400', color: RP.purple500 },
  thoughtRow: { flexDirection: 'row', gap: 12 },
  thoughtStack: { flexDirection: 'column' },
  thought: { flex: 1, minWidth: 0, borderRadius: 20, padding: 18, gap: 10 },
  thoughtTag: { flexDirection: 'row', alignSelf: 'flex-start', alignItems: 'center', gap: 4, backgroundColor: RP.white, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  thoughtTagText: { ...RT.caption, fontSize: 13, fontWeight: '400' },
  thoughtTitle: { ...RT.bodyS, color: RP.neutral900 },
  thoughtBody: { ...RT.caption, fontWeight: '400', color: RP.neutral700 },
  hex: { alignItems: 'center' },
  link: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 32 },
  linkText: { ...RT.caption, fontSize: 15, fontWeight: '400', color: RP.purple500 },
  teacher: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: RP.neutral50, borderRadius: 16, paddingHorizontal: 18, paddingVertical: 14 },
  teacherAvatar: { width: 34, height: 34, borderRadius: 17, backgroundColor: RP.sky100, alignItems: 'center', justifyContent: 'center' },
  teacherInitial: { ...RT.caption, fontSize: 15, color: RP.sky600 },
  teacherText: { flex: 1, minWidth: 0, gap: 2 },
  teacherPlace: { ...RT.caption, fontWeight: '400', color: RP.neutral500 },
  empty: { alignItems: 'center', gap: 16, paddingVertical: 48, paddingHorizontal: 16 },
  emptyArt: { width: 140, height: 140 },
  emptyTitle: { ...RT.bodyL, fontSize: 24, lineHeight: 34, fontWeight: '400', color: RP.neutral900, textAlign: 'center' },
  emptyBody: { ...RT.bodySRegular, fontSize: 15, lineHeight: 22, color: RP.neutral700, textAlign: 'center' },
  // 넓은 화면(시안 PAR-10E) 값. 간격이 제각각이라 gap 대신 위 여백으로 둔다.
  emptyLarge: { gap: 0, paddingTop: 60, paddingBottom: 36 },
  emptyArtLarge: { width: 160, height: 160 },
  emptyTitleLarge: { ...RT.h4, fontWeight: '700', marginTop: 56 },
  emptyBodyLarge: { ...RT.bodySRegular, marginTop: 20 },
  emptyCtaLarge: { marginTop: 48 },
});
