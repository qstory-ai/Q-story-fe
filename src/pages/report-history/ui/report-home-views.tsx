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
import { ActionNote, CardHeading, Chip, CoverThumb, HomeCard, InfoNote, OutlineButton, PrimaryButton, RecordRow, RecordStatusChips, StatusChip, homeStyles } from './report-home-parts';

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

  return (
    <>
      <HomeCard>
        <CardHeading icon="calendarDays" title="독서 달력" />
        <View style={[styles.calendarRow, !wide && styles.calendarStack]}>
          <View style={wide ? styles.calendarCol : null}>
            <ReportCalendar
              recordDates={sorted.map((record) => new Date(record.completedAt))}
              selected={selected}
              onSelect={setSelected}
              initialMonth={latest ? new Date(latest.completedAt) : new Date()}
            />
          </View>
          <View style={[styles.dayCol, wide && styles.dayColWide]}>
            <Text style={styles.dayTitle} accessibilityRole="header">{formatMonthDayWeek(selected.toISOString())}</Text>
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
        <CardHeading icon="report" title="지난 리포트" />
        <View style={styles.list}>
          {sorted.slice(0, shown).map((record) => (
            <RecordRow
              key={record.id}
              cover={stories.cover(record.storyId)}
              title={stories.title(record.storyId)}
              meta={[formatMonthDayWeek(record.completedAt), formatClock(record.completedAt), formatMinutes(record.durationSeconds)].filter(Boolean).join(' · ')}
              chips={<RecordStatusChips record={record} activities={activities} />}
              selected={record.id === selectedId}
              compact={!wide}
              accessibilityLabel={`${stories.title(record.storyId)} ${formatMonthDay(record.completedAt)} 리포트 열기`}
              onPress={() => onOpen(record.id)}
            />
          ))}
        </View>
        {sorted.length > shown ? (
          <Pressable accessibilityRole="button" onPress={() => setShown((value) => value + PAST_PAGE)} style={({ pressed }) => [styles.more, pressed && styles.pressed]}>
            <Text style={styles.moreText}>이전 기록 더 보기</Text>
            <Icon name="chevronDown" size={16} color={RP.neutral700} />
          </Pressable>
        ) : null}
      </HomeCard>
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
  return (
    <View style={styles.dayCard}>
      <View style={styles.dayHead}>
        <CoverThumb uri={stories.cover(record.storyId)} width={176} height={99} radius={16} />
        <View style={styles.dayHeadText}>
          <Text style={styles.dayStory} numberOfLines={2}>{title}</Text>
          <Text style={styles.dayMeta}>{[formatClock(record.completedAt), formatMinutes(record.durationSeconds) && `${formatMinutes(record.durationSeconds)} 이용`].filter(Boolean).join(' · ')}</Text>
          <View style={styles.chipRow}>
            <RecordStatusChips record={record} activities={activities} />
          </View>
        </View>
      </View>
      {todayLine ? (
        <View style={styles.todayLine}>
          <Icon name="sparkles" size={20} color={RP.purple500} />
          <Text style={styles.todayText}>{todayLine}</Text>
        </View>
      ) : null}
      <View style={styles.dayStats}>
        {questions !== null ? <DayStat label="질문" value={`${questions}개`} color={RP.sky600} bg={RP.sky50} /> : null}
        <DayStat label="독후활동" value={`${after.length}개`} color={RP.green600} bg={RP.green50} />
        <DayStat label="결과물" value={resultTitle ?? '없음'} color={RP.orange600} bg={RP.orange50} />
      </View>
      <PrimaryButton label="리포트 열어 보기" onPress={onOpen} />
    </View>
  );
}

function DayStat({ label, value, color, bg }: { label: string; value: string; color: string; bg: string }) {
  return (
    <View style={[styles.dayStat, { backgroundColor: bg }]}>
      <Text style={styles.dayStatLabel}>{label}</Text>
      <Text style={[styles.dayStatValue, { color }]} numberOfLines={1}>{value}</Text>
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
  onActivity,
}: {
  records: StoryCompletionSummary[];
  activities: StoryActivityRecord[];
  stories: StoryLookup;
  wide: boolean;
  onOpen: (id: string) => void;
  onReread: (storyId: string) => void;
  /** 독후활동 고르기로 간다. 끝까지 읽은 회차(가장 최근 것)를 넘긴다. */
  onActivity: (record: StoryCompletionSummary) => void;
}) {
  const groups = groupByStory(records);
  const works = worksFrom(activities, records);
  return (
    <>
      {groups.map((group) => {
        const storyWorks = works.filter((work) => work.storyId === group.storyId);
        // 작품 머리 칩은 "다 읽음"과 "독후활동 N개 완료"만. 결과물 수는 아래 결과물 목록에서 바로 보인다.
        const activityCount = new Set(group.records.flatMap(({ record }) => afterActivitiesFor(record, activities).map((activity) => activity.id))).size;
        const lastFinished = group.records.find(({ record }) => recordStatus(record, activities) !== 'exited')?.record ?? null;
        const title = stories.title(group.storyId);
        return (
          <HomeCard key={group.storyId}>
            <View style={[styles.storyHead, !wide && styles.storyHeadStack]}>
              <CoverThumb uri={stories.cover(group.storyId)} width={240} height={135} radius={24} />
              <View style={styles.storyHeadText}>
                <Text style={styles.storyTitle} accessibilityRole="header">{title}</Text>
                <Text style={homeStyles.muted}>{`읽은 횟수 ${group.records.length}회 · 마지막으로 읽은 날 ${formatMonthDay(group.lastReadAt)}`}</Text>
                <View style={styles.chipRow}>
                  {lastFinished ? <StatusChip status="completed" /> : null}
                  {activityCount > 0 ? <StatusChip status="activity" count={activityCount} /> : null}
                </View>
              </View>
              <OutlineButton label="이 이야기 다시 읽기" icon="replay" onPress={() => onReread(group.storyId)} />
            </View>

            <Text style={homeStyles.subheading} accessibilityRole="header">회차별 리포트</Text>
            <View style={styles.roundList}>
              {group.records.map(({ record, round }) => (
                <Pressable
                  key={record.id}
                  accessibilityRole="button"
                  accessibilityLabel={`${title} ${round}회차 리포트 열기`}
                  onPress={() => onOpen(record.id)}
                  style={({ pressed }) => [styles.round, pressed && styles.pressed]}
                >
                  <View style={styles.roundBadge}>
                    <Text style={styles.roundBadgeText}>{`${round}회차`}</Text>
                  </View>
                  <Text style={styles.roundText} numberOfLines={1}>
                    {[formatMonthDayWeek(record.completedAt), formatMinutes(record.durationSeconds)].filter(Boolean).join(' · ')}
                  </Text>
                  <RecordStatusChips record={record} activities={activities} />
                  <Icon name="chevronRight" size={18} color={RP.neutral500} />
                </Pressable>
              ))}
            </View>

            <Text style={homeStyles.subheading} accessibilityRole="header">이 작품의 결과물</Text>
            {storyWorks.length > 0 ? (
              <WorkGrid works={storyWorks} caption={(work) => [formatMonthDay(work.activity.createdAt), work.round ? `${work.round}회차` : ''].filter(Boolean).join(' · ')} onOpen={onOpen} />
            ) : lastFinished ? (
              <ActionNote
                text="아직 이 작품으로 만든 결과물이 없어요. 본편을 끝까지 읽었으니 독후활동을 바로 해 볼 수 있어요."
                action={{ label: '독후활동 하러 가기', onPress: () => onActivity(lastFinished) }}
              />
            ) : (
              <InfoNote text="아직 이 작품의 독후활동 결과물이 없어요. 본편을 끝까지 읽으면 독후활동을 해 볼 수 있어요." />
            )}
          </HomeCard>
        );
      })}
    </>
  );
}

function WorkGrid({ works, caption, onOpen }: { works: Work[]; caption: (work: Work) => string; onOpen: (id: string) => void }) {
  return (
    <View style={styles.workGrid}>
      {works.map((work) => {
        const tone = WORK_TONE[work.activity.activityType] ?? WORK_TONE.ROBOT;
        const record = work.record;
        const body = (
          <>
            <View style={[styles.workArt, { backgroundColor: tone.bg }]}>
              <Icon name={tone.icon} size={28} color={tone.color} />
            </View>
            <View style={styles.workText}>
              <Chip label={work.activity.label} color={tone.color} bg={tone.chipBg} />
              <Text style={styles.workTitle} numberOfLines={2}>{work.activity.title}</Text>
              <Text style={styles.workMeta} numberOfLines={1}>{caption(work)}</Text>
            </View>
          </>
        );
        return record ? (
          <Pressable
            key={work.activity.id}
            accessibilityRole="button"
            accessibilityLabel={`${work.activity.title} 리포트 열기`}
            onPress={() => onOpen(record.id)}
            style={({ pressed }) => [styles.work, pressed && styles.pressed]}
          >
            {body}
          </Pressable>
        ) : (
          <View key={work.activity.id} style={styles.work}>{body}</View>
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

  return (
    <>
      <HomeCard>
        <CardHeading number={1} title="최근 독서 한눈에" />
        <View style={[styles.metricRow, !wide && styles.wrapRow]}>
          <Metric icon="book" label="독서" value={`${summary.readCount}회`} color={RP.purple500} bg={RP.purple50} />
          <Metric icon="check" label="본편 완료" value={`${summary.completedCount}회`} color={RP.sky600} bg={RP.sky50} />
          <Metric icon="sparkles" label="독후 결과물" value={`${summary.resultCount}개`} color={RP.green600} bg={RP.green50} />
          <Metric icon="clock" label="총 이용 시간" value={`${summary.totalMinutes}분`} color={RP.orange500} bg={RP.orange50} />
        </View>
      </HomeCard>

      <HomeCard>
        <CardHeading number={2} title="요즘 관심을 보이는 주제" />
        {interests.length > 0 ? (
          <View style={styles.list}>
            {interests.map((entry) => (
              <View key={entry.text} style={[styles.interest, !wide && styles.interestStack]}>
                <View style={styles.interestIcon}>
                  <Icon name="searchCheck" size={18} color={RP.purple500} />
                </View>
                <Text style={styles.interestText} numberOfLines={2}>{`‘${entry.text}’`}</Text>
                <View style={styles.bar}>
                  <View style={[styles.barFill, { width: `${Math.round((entry.count / maxCount) * 100)}%` }]} />
                </View>
                <Text style={styles.interestCount}>{`${entry.count}회 기록에서 관찰`}</Text>
              </View>
            ))}
          </View>
        ) : (
          <Text style={homeStyles.muted}>아직 아이가 표현한 궁금증이 쌓이지 않았어요.</Text>
        )}
      </HomeCard>

      <HomeCard>
        <CardHeading number={3} title="아이에게서 발견한 생각의 모습" />
        <View style={[styles.thoughtRow, !wide && styles.thoughtStack]}>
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
  return (
    <View style={[styles.metric, { backgroundColor: bg }]}>
      <View style={styles.metricLabelRow}>
        <View style={styles.metricIcon}>
          <Icon name={icon} size={13} color={color} />
        </View>
        <Text style={styles.metricLabel}>{label}</Text>
      </View>
      <Text style={[styles.metricValue, { color }]}>{value}</Text>
    </View>
  );
}

function Thought({ icon, tag, title, body, color, bg }: { icon: IconName; tag: string; title: string; body: string; color: string; bg: string }) {
  return (
    <View style={[styles.thought, { backgroundColor: bg }]}>
      <View style={styles.thoughtTag}>
        <Icon name={icon} size={13} color={color} />
        <Text style={[styles.thoughtTagText, { color }]}>{tag}</Text>
      </View>
      <Text style={styles.thoughtTitle}>{title}</Text>
      <Text style={styles.thoughtBody}>{body}</Text>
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
            <View style={styles.teacher}>
              <View style={styles.teacherAvatar}>
                <Text style={styles.teacherInitial}>{group.teacher.slice(0, 1)}</Text>
              </View>
              <View style={styles.teacherText}>
                <Text style={homeStyles.subheading}>{group.teacher}</Text>
                <Text style={styles.teacherPlace}>{group.place}</Text>
              </View>
            </View>
            <View style={styles.list}>
              {group.reports.map((report) => {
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
  return (
    <View style={styles.empty}>
      <Image source={{ uri: QDORI }} style={styles.emptyArt} resizeMode="contain" accessibilityElementsHidden importantForAccessibility="no" />
      <Text style={styles.emptyTitle} accessibilityRole="header">{title}</Text>
      <Text style={styles.emptyBody}>{body}</Text>
      {cta ? <PrimaryButton label={cta.label} icon="book" onPress={cta.onPress} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  pressed: { opacity: 0.85 },
  list: { gap: 12 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  wrapRow: { flexWrap: 'wrap' },
  calendarRow: { flexDirection: 'row', gap: 32, alignItems: 'flex-start' },
  calendarStack: { flexDirection: 'column', alignItems: 'stretch' },
  calendarCol: { flex: 1, minWidth: 0 },
  dayCol: { gap: 16 },
  dayColWide: { flex: 1, minWidth: 0 },
  dayTitle: { ...RT.bodyL, color: RP.neutral900 },
  dayEmpty: { borderWidth: 1.5, borderStyle: 'dashed', borderColor: RP.neutral200, borderRadius: 20, padding: 24 },
  dayCard: { backgroundColor: RP.white, borderWidth: 1, borderColor: RP.purple500, borderRadius: 24, padding: 24, gap: 20 },
  dayHead: { flexDirection: 'row', gap: 20, alignItems: 'flex-start' },
  dayHeadText: { flex: 1, minWidth: 0, gap: 6 },
  dayStory: { ...RT.bodyL, color: RP.neutral900 },
  dayMeta: { ...RT.bodySRegular, fontSize: 14, lineHeight: 21, color: RP.neutral500 },
  todayLine: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: RP.purple50, borderRadius: 14, paddingHorizontal: 18, paddingVertical: 14 },
  todayText: { ...RT.bodyS, color: RP.neutral900, flex: 1 },
  dayStats: { flexDirection: 'row', gap: 8 },
  dayStat: { flex: 1, minWidth: 0, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 12, gap: 2 },
  dayStatLabel: { ...RT.caption, color: RP.neutral700 },
  dayStatValue: { ...RT.bodyS },
  more: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: RP.neutral50, borderRadius: 16, minHeight: 48 },
  moreText: { ...RT.bodySRegular, fontSize: 15, color: RP.neutral700 },
  storyHead: { flexDirection: 'row', alignItems: 'center', gap: 24 },
  storyHeadStack: { flexDirection: 'column', alignItems: 'flex-start', gap: 14 },
  storyHeadText: { flex: 1, minWidth: 0, gap: 8 },
  storyTitle: { ...RT.bodyL, fontSize: 26, lineHeight: 34, color: RP.neutral900 },
  roundList: { gap: 10, marginTop: -10 },
  round: { flexDirection: 'row', alignItems: 'center', gap: 16, backgroundColor: RP.neutral50, borderRadius: 16, paddingHorizontal: 20, minHeight: 64 },
  roundBadge: { backgroundColor: RP.white, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 4 },
  roundBadgeText: { ...RT.caption, color: RP.neutral700 },
  roundText: { ...RT.bodyS, color: RP.neutral900, flex: 1, minWidth: 0 },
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
  empty: { alignItems: 'center', gap: 20, paddingVertical: 56, paddingHorizontal: 16 },
  emptyArt: { width: 168, height: 168, marginBottom: 20 },
  emptyTitle: { ...RT.h4, fontWeight: '700', color: RP.neutral900, textAlign: 'center' },
  emptyBody: { ...RT.bodySRegular, color: RP.neutral700, textAlign: 'center', marginBottom: 20 },
});
