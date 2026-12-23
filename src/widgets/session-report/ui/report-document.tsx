import { useCallback, useState, type ReactNode } from 'react';
import { Image, Platform, Pressable, StyleSheet, Text, View, type ImageSourcePropType, type LayoutChangeEvent } from 'react-native';

import { ActionButton } from '@/shared/ui';
import type { ParentReport } from '@/entities/report';
import type { StoryRuntimePackage } from '@/entities/story';
import type { ReportFollowUp } from '@/entities/story-completion';

import type { ReadingActivity } from '../lib/reading-activities';
import {
  askedCount,
  formatMinutes,
  formatReportDate,
  journeyPhases,
  reportChips,
  reportMetrics,
} from '../lib/report-document';
import { evidenceTurns, hasChildLines, reportTalk, sceneNumberOf, sceneTitleOf, storyChanges } from '../lib/session-report';
import type { SessionReportAction } from '../lib/report-tracking';
import { AttemptPictures } from './attempt-pictures';
import { ActivityCard } from './reading-activities';
import { RP, RT, reportAsset, webOnly } from './report-palette';
import { ReportJourney } from './report-journey';
import { ReportMask } from './report-mask';
import { RobotBlueprint } from './robot-blueprint';
import { AnalysisState, FOLLOW_UP_LABEL, SavedQuestions, type SessionReportData } from './session-report';

/** 목차와 본문 구역 - 목차를 누르면 nativeID로 그 구역까지 내려간다. */
const SECTIONS = [
  { no: '01', id: 'report-section-today', toc: '오늘의 독서', title: '오늘의 독서' },
  { no: '02', id: 'report-section-journey', toc: '아이의 독서 여정', title: '아이의 독서 여정' },
  { no: '03', id: 'report-section-thoughts', toc: '큐돌이가 발견한 생각', title: '큐돌이가 발견한 아이의 생각' },
  { no: '04', id: 'report-section-talk', toc: '오늘 나눠볼 이야기', title: '오늘 아이와 나눠볼 이야기' },
] as const;

/** 사이드바를 옆에 둘 수 있는 최소 폭. 더 좁으면 사이드바를 본문 위로 올린다. */
const SIDEBAR_MIN = 1080;
const SIDEBAR_W = 360;

export type ReportDocumentProps = {
  /** trial: 가입 전 체험(TR-06, 보라 한 줄 요약). saved: 가입 회원의 저장된 기록(PAR-11, 연보라 요약 상자). */
  variant: 'trial' | 'saved';
  /** 첫 칩 - "체험 리포트" / "우리 아이 리포트". */
  kindChip: string;
  heading: string;
  subline?: string | null;
  data: SessionReportData;
  storyPackage: StoryRuntimePackage;
  summary: ParentReport;
  cover: ImageSourcePropType | null;
  activities: ReadingActivity[];
  activityStatus: 'loading' | 'error' | 'ready';
  onRetryActivities?: () => void;
  /** 02 아래 "독서 후 활동 하러 가기" 같은 이어 가기 버튼. */
  activityAction?: ReactNode;
  onAction?: (action: SessionReportAction) => void;
  onRetryAnalysis?: () => void;
  /** 가입 전 체험 잠금 - 03·04 자리에 이 안내를 넣고 대화는 미리보기만 한다. */
  lockedSlot?: ReactNode;
  /**
   * 가입 전 체험 가림막 안내(12-23). 있으면 03은 관찰 제목만, 04는 첫 대화 카드의 첫 줄만 또렷하게 두고
   * 나머지는 흐리게 가린 뒤 이 글을 띄운다. lockedSlot(전체 잠금)이 있으면 그쪽이 먼저다.
   */
  maskLabel?: string | null;
  /** 사이드바 마지막 상자(체험 안내·보관 안내). */
  sideBox?: ReactNode;
  /** 본문 위 줄(리포트 목록으로 · 경로). */
  topBar?: ReactNode;
  /** 본문 아래(이전·다음 기록, 세션 코드 등). */
  footer?: ReactNode;
};

/**
 * 보호자 리포트 문서(Figma TR-06 · PAR-11) - 왼쪽 사이드바(작품 정보 · 목차 · 안내 상자)와
 * 오른쪽 본문(머리 카드 · 01 오늘의 독서 · 02 아이의 독서 여정 · 03 큐돌이가 발견한 생각 · 04 나눠볼 이야기).
 * 아이 말·큐돌이 말·활동 결과는 저장값 그대로 쓰고, 분석이 아직이거나 실패해도 기본 기록은 먼저 보여 준다.
 */
export function ReportDocument(props: ReportDocumentProps) {
  const { data, storyPackage, summary, activities, lockedSlot, onAction } = props;
  const [width, setWidth] = useState(0);
  const [activeSection, setActiveSection] = useState<string>(SECTIONS[0].id);
  const [robot, setRobot] = useState<ReadingActivity | null>(null);
  const [openWorkId, setOpenWorkId] = useState<string | null>(null);
  const onLayout = useCallback((event: LayoutChangeEvent) => setWidth(event.nativeEvent.layout.width), []);
  const sideBySide = width >= SIDEBAR_MIN;
  const mainWidth = sideBySide ? width - SIDEBAR_W - 40 : width;
  const narrow = mainWidth > 0 && mainWidth < 760;
  const locked = Boolean(lockedSlot);

  const ready = data.analysis?.status === 'READY' && !locked;
  const personal = ready ? (data.analysis?.personal ?? null) : null;
  const asked = askedCount(data.analysis, summary.questionCount);
  const phases = journeyPhases({
    storyPackage,
    turns: data.turns,
    activities,
    endStatus: data.endStatus,
    readThroughSceneId: data.readThroughSceneId,
    askedQuestions: asked,
  });
  const metrics = reportMetrics({ endStatus: data.endStatus, askedQuestions: asked, activities, durationSeconds: data.durationSeconds });
  const chips = reportChips(data.endStatus, activities);
  const oneLine = personal?.todayLine || summary.participationSummary || summary.completedStory;
  const changes = storyChanges(storyPackage, data.turns, data.outcomes);
  const openWork = activities.find((activity) => activity.id === openWorkId) ?? null;

  const scrollTo = (id: string) => {
    setActiveSection(id);
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const sidebar = (
    <View style={[s.sidebar, sideBySide ? s.sidebarSide : s.sidebarTop, sideBySide && webOnly({ position: 'sticky', top: 24 })]}>
      {/* 표지는 세로(3:4) 그림이다. 가로로 긴 칸에 채우면 인물 머리가 잘려서(12-12 토니) 세로 썸네일로 제목 옆에 둔다. */}
      <View style={[s.sideCard, s.coverCard]}>
        {props.cover ? (
          <Image source={props.cover} style={s.cover} resizeMode="cover" accessibilityLabel={`${storyPackage.reportCopy.storyTitle} 표지`} />
        ) : null}
        <View style={s.coverText}>
          <Text style={s.coverTitle} numberOfLines={2}>{storyPackage.reportCopy.storyTitle}</Text>
          <Text style={s.coverMeta}>
            {[formatReportDate(data.completedAt), formatMinutes(data.durationSeconds) && `${formatMinutes(data.durationSeconds)} 이용`]
              .filter(Boolean)
              .join(' · ')}
          </Text>
        </View>
      </View>
      {sideBySide ? (
        <View style={[s.sideCard, s.toc]} accessibilityRole="list" aria-label="리포트 목차">
          {SECTIONS.map((section) => {
            const active = activeSection === section.id;
            return (
              <Pressable
                key={section.id}
                accessibilityRole="link"
                aria-current={active ? 'location' : undefined}
                onPress={() => scrollTo(section.id)}
                style={({ pressed }) => [s.tocItem, active && s.tocItemActive, pressed && s.pressed]}
              >
                <Text style={[s.tocNo, active && s.tocActiveText]}>{section.no}</Text>
                <Text style={[s.tocLabel, active && s.tocActiveText]}>{section.toc}</Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}
      {props.sideBox}
    </View>
  );

  return (
    <View onLayout={onLayout} style={[s.root, sideBySide && s.rootSide]}>
      {width > 0 ? sidebar : null}
      <View style={[s.main, sideBySide && s.mainSide]}>
        {props.topBar}
        <View style={[s.card, s.headCard, narrow && s.cardNarrow]}>
          {/* 12-13 무료체험 03 시안은 칩 줄 없이 제목부터 시작한다. 저장된 기록(리포트 01)만 칩을 둔다. */}
          {props.variant === 'saved' ? (
            <View style={s.chips}>
              <View style={[s.chip, s.chipKind]}>
                <Text style={[s.chipText, s.chipKindText]}>{props.kindChip}</Text>
              </View>
              {chips.map((chip) => (
                <View key={chip} style={s.chip}>
                  <Text style={s.chipText}>{chip}</Text>
                </View>
              ))}
            </View>
          ) : null}
          <View style={[s.headingBlock, props.variant !== 'saved' && s.headingBlockTop]}>
            <Text style={[s.heading, narrow && s.headingNarrow]} accessibilityRole="header">{props.heading}</Text>
            {props.subline ? <Text style={s.subline}>{props.subline}</Text> : null}
          </View>
          {/* 12-13 시안: 체험·저장 기록 모두 보라 한 줄 요약(아바타 없이). */}
          <View style={[s.bannerSolid, narrow && s.bannerNarrow]}>
            <Text style={s.bannerSolidLabel}>한 줄 요약</Text>
            <Text style={[s.bannerSolidText, narrow && s.bannerTextNarrow]}>{oneLine}</Text>
          </View>
        </View>

        <Section index={0} narrow={narrow}>
          <View style={s.metrics}>
            <Metric icon="metric-story.svg" label="동화 본편" value={metrics.storyValue} bg={RP.pink50} iconBg={RP.pink100} color={RP.pink600} />
            <Metric icon="metric-question.svg" label="기록된 질문" value={metrics.askedValue} bg={RP.sky50} iconBg={RP.sky100} color={RP.sky600} />
            <Metric icon="metric-activity.svg" label="독후 활동" value={metrics.activityValue} bg={RP.green50} iconBg={RP.green100} color={RP.green600} />
            <Metric icon="metric-time.svg" label="플레이 시간" value={metrics.timeValue} bg={RP.orange50} iconBg={RP.orange100} color={RP.orange600} />
          </View>
        </Section>

        <Section index={1} narrow={narrow}>
          {data.turnsAvailable === false ? <SavedQuestions summary={summary} /> : null}
          {phases.length > 0 ? (
            <ReportJourney
              phases={phases}
              stacked={narrow}
              locked={locked}
              onExpand={() => onAction?.('expand_dialogue')}
              onOpenResult={(activity) => {
                if (activity.activityType === 'ROBOT') setRobot(activity);
                else setOpenWorkId(openWorkId === activity.id ? null : activity.id);
              }}
            />
          ) : (
            <Text style={s.empty}>
              {data.turnsAvailable === false ? '대화 원문은 보관되어 있지 않아요.' : '이번 회차에는 아이가 남긴 말이 없어요.'}
            </Text>
          )}
          {openWork ? <ActivityCard activity={openWork} audience="parent" /> : null}
          {props.activityStatus === 'loading' ? <Text style={s.muted}>활동 기록을 불러오고 있어요…</Text> : null}
          {props.activityStatus === 'error' ? (
            <View style={s.inlineRow}>
              <Text style={s.muted}>활동 기록을 불러오지 못했어요. 다시 확인해 주세요.</Text>
              {props.onRetryActivities ? (
                <ActionButton label="활동 기록 다시 불러오기" variant="secondary" size="sm" onPress={props.onRetryActivities} />
              ) : null}
            </View>
          ) : null}
          {changes.length > 0 ? (
            <View style={s.subBlock}>
              <Text style={s.subTitle}>아이가 바꾼 이야기</Text>
              {changes.map((change) => (
                <View key={change.familyId} style={[s.change, narrow && s.changeNarrow]}>
                  {change.resultVisualId ? (
                    <Image
                      source={storyPackage.illustrationForAssetId(change.resultVisualId)}
                      style={[s.changeThumb, narrow && s.changeThumbNarrow]}
                      resizeMode="cover"
                      accessibilityLabel={change.meaning}
                    />
                  ) : null}
                  <View style={s.changeText}>
                    <Text style={s.changeTitle}>{change.meaning}</Text>
                    {change.summary && !locked ? <Text style={s.body}>{change.summary}</Text> : null}
                    <Text style={s.muted}>
                      {change.viaSuggestion
                        ? `큐돌이의 도움 예시 "${change.suggestionLabel ?? change.meaning}"를 보고 고른 방법이에요.`
                        : '아이가 말한 방법을 큐돌이가 확인하고 실행했어요.'}
                    </Text>
                  </View>
                </View>
              ))}
            </View>
          ) : null}
          <AttemptPictures turns={data.turns} storyPackage={storyPackage} />
          {props.activityAction}
        </Section>

        <Section index={2} narrow={narrow}>
          <Thoughts {...props} locked={locked} personal={personal} />
        </Section>

        <Section index={3} narrow={narrow}>
          <TalkTopics {...props} locked={locked} personal={personal} narrow={narrow} />
        </Section>

        {props.footer}
      </View>
      {robot ? <RobotBlueprint activity={robot} designerFallback={data.childName} onClose={() => setRobot(null)} /> : null}
    </View>
  );
}

function Section({ index, narrow, children }: { index: number; narrow: boolean; children: ReactNode }) {
  const section = SECTIONS[index];
  return (
    <View nativeID={section.id} style={[s.card, narrow && s.cardNarrow, webOnly({ scrollMarginTop: 24 })]}>
      <View style={s.sectionHead}>
        <View style={s.sectionNo}>
          <Text style={s.sectionNoText}>{section.no}</Text>
        </View>
        <Text style={s.sectionTitle} accessibilityRole="header">{section.title}</Text>
      </View>
      {children}
    </View>
  );
}

/** 01 오늘의 독서 숫자 칸 - 선생님·반 수업 리포트 문서(LessonReportDocument)도 같은 칸을 쓴다. */
export function Metric({
  icon,
  label,
  value,
  bg,
  color,
  iconBg,
}: {
  icon: string;
  label: string;
  value: string;
  bg: string;
  color: string;
  /** 아이콘 뒤 동그라미 색(시안 100 단계). 없으면 칸 색과 같게 둔다. */
  iconBg?: string;
}) {
  return (
    <View style={[s.metric, { backgroundColor: bg }]}>
      <View style={s.metricLabelRow}>
        <View style={[s.metricIconWrap, { backgroundColor: iconBg ?? bg }]}>
          <Image source={{ uri: reportAsset(icon) }} style={s.metricIcon} accessibilityElementsHidden importantForAccessibility="no" />
        </View>
        <Text style={s.metricLabel}>{label}</Text>
      </View>
      <Text style={[s.metricValue, { color }]}>{value}</Text>
    </View>
  );
}

type Personal = NonNullable<NonNullable<SessionReportData['analysis']>['personal']> | null;

/** 03 큐돌이가 발견한 아이의 생각 - 관찰마다 번호, 설명, 근거가 된 아이 말. */
function Thoughts({ data, locked, lockedSlot, maskLabel, personal, onRetryAnalysis, onAction }: ReportDocumentProps & { locked: boolean; personal: Personal }) {
  if (locked) return <>{lockedSlot}</>;
  if (data.turnsAvailable === false) {
    return <Text style={s.empty}>대화 원문이 보관되어 있지 않아 이번에는 관심을 추측하지 않았어요.</Text>;
  }
  if (!hasChildLines(reportTalk(data))) {
    return <Text style={s.empty}>아이가 남긴 말이 없어 이번에는 관심을 추측하지 않았어요.</Text>;
  }
  const retry = onRetryAnalysis
    ? () => {
        onAction?.('retry_analysis');
        onRetryAnalysis();
      }
    : undefined;
  const analysis = data.analysis;
  const observations = analysis?.status === 'READY' ? analysis.observations : [];
  const extra = [
    personal?.changeLine ? { label: '지난번과 달라진 점', text: personal.changeLine } : null,
    personal?.interestLine ? { label: '관심이 머문 곳', text: personal.interestLine } : null,
  ].filter((item): item is { label: string; text: string } => Boolean(item));
  return (
    <View style={s.thoughts}>
      <AnalysisState analysis={analysis} onRetry={retry} personal />
      {analysis?.status === 'READY' && observations.length === 0 ? (
        <Text style={s.empty}>관심이나 생각을 판단할 만한 말이 없어 이번에는 개인 분석을 하지 않았어요.</Text>
      ) : null}
      {observations.map((observation, index) => {
        const evidence = evidenceTurns(reportTalk(data), observation.evidenceSeqs);
        const explanation = analysis?.cards.find((card) => card.key === observation.key)?.explanation?.trim();
        return (
          <View key={observation.key} style={[s.observation, index > 0 && s.observationRule]}>
            <View style={s.obsNo}>
              <Text style={s.obsNoText}>{String(index + 1).padStart(2, '0')}</Text>
            </View>
            <View style={s.obsBody}>
              <Text style={s.obsTitle}>{observation.observation}</Text>
              <ReportMask label={maskLabel}>
              {explanation ? <Text style={s.obsText}>{explanation}</Text> : null}
              {evidence.length > 0 ? (
                <View style={s.evidence}>
                  <View style={s.evidenceChip}>
                    <Text style={s.evidenceChipText}>근거 · 읽는 중</Text>
                  </View>
                  <View style={s.evidenceQuotes}>
                    {evidence.map((turn) => (
                      <Text key={turn.seq} style={s.evidenceQuote}>{`“${turn.text}”`}</Text>
                    ))}
                  </View>
                </View>
              ) : null}
              </ReportMask>
            </View>
          </View>
        );
      })}
      {extra.map((item) => (
        <View key={item.label} style={s.extraLine}>
          <Text style={s.extraLabel}>{item.label}</Text>
          <ReportMask label={maskLabel}>
            <Text style={s.body}>{item.text}</Text>
          </ReportMask>
        </View>
      ))}
      {observations.length > 0 ? (
        <View style={s.infoNote}>
          <Text style={s.infoNoteText}>ⓘ 이번 독서에서 확인된 기록을 바탕으로 한 관찰이며, 발달·성격 평가가 아니에요.</Text>
        </View>
      ) : null}
    </View>
  );
}

/** 04 대화 카드 칩 - 시안(TR-06)의 이름. 다른 리포트 화면은 FOLLOW_UP_LABEL을 그대로 쓴다. */
const TOPIC_CHIP: Record<string, string> = { ...FOLLOW_UP_LABEL, EXPERIENCE: '경험 연결', POSSIBILITY: '상상 확장' };

type Topic = { key: string; chip: string; text: string; sub: string; followUps: ReportFollowUp[] };

/** 04 오늘 아이와 나눠볼 이야기 - 오늘 밤 질문, 대화 카드, 장면 카드, 함께하기. */
function TalkTopics({
  data,
  storyPackage,
  summary,
  locked,
  maskLabel,
  personal,
  narrow,
  onRetryAnalysis,
}: ReportDocumentProps & { locked: boolean; personal: Personal; narrow: boolean }) {
  const together = summary.togetherActivity;
  const togetherBox = together.title ? (
    <View style={[s.together, narrow && s.togetherNarrow]}>
      <View style={s.togetherChip}>
        <Text style={s.togetherChipText}>함께하기</Text>
      </View>
      <View style={s.togetherBody}>
        <Text style={s.togetherTitle}>{together.title}</Text>
        {together.description ? <Text style={s.togetherText}>{together.description}</Text> : null}
      </View>
    </View>
  ) : null;
  if (locked) {
    return (
      <View style={s.thoughts}>
        <Text style={s.empty}>아이 반응에 맞춘 대화 카드도 가입하면 함께 만들어져요.</Text>
        {togetherBox}
      </View>
    );
  }
  const analysis = data.analysis;
  const topics: Topic[] = [];
  if (personal?.tonightQuestion) {
    topics.push({
      key: 'tonight',
      chip: '오늘 밤 이어갈 질문',
      text: personal.tonightQuestion.text,
      sub: `아이가 물은 말 “${personal.tonightQuestion.childQuestion}”에서 이어져요`,
      followUps: [],
    });
  }
  for (const card of analysis?.cards ?? []) {
    topics.push({
      key: card.key,
      chip: card.followUps[0] ? TOPIC_CHIP[card.followUps[0].type] ?? '아이가 남긴 말에서' : '아이가 남긴 말에서',
      text: card.openingLine,
      sub: card.headline,
      followUps: card.followUps,
    });
  }
  for (const scene of analysis?.commonScenes ?? []) {
    const sceneNo = sceneNumberOf(storyPackage, scene.sceneId);
    topics.push({
      key: scene.sceneId,
      chip: '함께 살펴보기',
      text: scene.openingLine,
      sub: sceneNo ? `${sceneNo}화 ${sceneTitleOf(storyPackage, scene.sceneId)} 장면에서 이어져요` : '읽은 장면에서 이어져요',
      followUps: scene.followUps,
    });
  }
  if (analysis?.status === 'SKIPPED' && topics.length === 0) {
    for (const question of summary.followUpQuestions) {
      topics.push({ key: question, chip: '함께 생각해 볼 질문', text: question, sub: '오늘 읽은 이야기에서 이어져요', followUps: [] });
    }
  }
  return (
    <View style={s.thoughts}>
      {!analysis || analysis.status === 'PENDING' || analysis.status === 'FAILED' ? (
        <AnalysisState analysis={analysis} onRetry={onRetryAnalysis} personal={false} />
      ) : null}
      {topics.length > 0 ? (
        <View style={s.topics}>
          {topics.map((topic, index) => {
            const body = (
              <>
                <Text style={s.topicSub}>{topic.sub}</Text>
                {topic.followUps.length > 0 ? (
                  <View style={s.followUps}>
                    <Text style={s.followUpsLabel}>아이 반응에 따라 이어서</Text>
                    {topic.followUps.map((followUp) => (
                      <Text key={followUp.text} style={s.followUp}>{`· ${followUp.text}`}</Text>
                    ))}
                  </View>
                ) : null}
              </>
            );
            const head = (
              <>
                <View style={s.topicChip}>
                  <Text style={s.topicChipText}>{topic.chip}</Text>
                </View>
                <Text style={s.topicText}>{`“${topic.text}”`}</Text>
              </>
            );
            // 가림막: 첫 카드는 질문 한 줄까지 보이고 나머지 카드는 통째로 가린다.
            return (
              <View key={topic.key} style={[s.topic, narrow && s.topicNarrow]}>
                {maskLabel && index > 0 ? (
                  <ReportMask label={maskLabel}>{head}{body}</ReportMask>
                ) : (
                  <>
                    {head}
                    <ReportMask label={maskLabel}>{body}</ReportMask>
                  </>
                )}
              </View>
            );
          })}
        </View>
      ) : null}
      {togetherBox}
    </View>
  );
}

const s = StyleSheet.create({
  root: { width: '100%', gap: 24 },
  rootSide: { flexDirection: 'row', alignItems: 'flex-start', gap: 40 },
  sidebar: { gap: 20 },
  sidebarSide: { width: SIDEBAR_W },
  sidebarTop: { width: '100%' },
  main: { gap: 24, minWidth: 0 },
  mainSide: { flex: 1 },
  sideCard: { backgroundColor: RP.white, borderWidth: 1, borderColor: RP.neutral200, borderRadius: 32, padding: 20, gap: 16 },
  coverCard: { flexDirection: 'row', alignItems: 'center', paddingBottom: 24 },
  cover: { width: 96, aspectRatio: 3 / 4, borderRadius: 16, backgroundColor: RP.neutral100 },
  coverText: { flex: 1, minWidth: 0, gap: 4, paddingHorizontal: 4 },
  coverTitle: { ...RT.bodyL, color: RP.neutral900 },
  coverMeta: { ...RT.bodySRegular, color: RP.neutral700 },
  toc: { padding: 16, gap: 4 },
  tocItem: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingHorizontal: 16, paddingVertical: 16, borderRadius: 16 },
  tocItemActive: { backgroundColor: RP.purple50 },
  tocNo: { ...RT.bodyS, color: RP.neutral500 },
  tocLabel: { ...RT.bodyS, color: RP.neutral700 },
  tocActiveText: { color: RP.purple600 },
  card: { backgroundColor: RP.white, borderWidth: 1, borderColor: RP.neutral200, borderRadius: 32, paddingHorizontal: 44, paddingTop: 40, paddingBottom: 44, gap: 28 },
  headCard: { paddingTop: 44, paddingBottom: 40 },
  cardNarrow: { paddingHorizontal: 24, paddingTop: 24, paddingBottom: 24, gap: 20, borderRadius: 24 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { backgroundColor: RP.neutral100, borderRadius: 999, paddingHorizontal: 16, paddingVertical: 4 },
  chipText: { ...RT.bodyS, color: RP.neutral700 },
  chipKind: { backgroundColor: RP.purple500 },
  chipKindText: { color: RP.white },
  headingBlock: { gap: 8, marginTop: -12 },
  headingBlockTop: { marginTop: 0 },
  heading: { ...RT.h3, color: RP.neutral900 },
  headingNarrow: { fontSize: 26, lineHeight: 36 },
  subline: { ...RT.bodySRegular, color: RP.neutral700 },
  bannerSolid: {
    backgroundColor: RP.purple500,
    borderRadius: 48,
    paddingHorizontal: 48,
    paddingVertical: 24,
    gap: 4,
    ...webOnly({ boxShadow: '0 8px 24px rgba(117, 80, 211, 0.16)' }),
  },
  bannerNarrow: { borderRadius: 32, paddingHorizontal: 28, paddingVertical: 20 },
  bannerSolidLabel: { ...RT.bodyS, color: RP.purple50 },
  bannerSolidText: { ...RT.h4, color: RP.purple50 },
  bannerTextNarrow: { fontSize: 22, lineHeight: 32 },
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  sectionNo: { width: 43.2, height: 43.2, borderRadius: 16, backgroundColor: RP.neutral800, alignItems: 'center', justifyContent: 'center' },
  sectionNoText: { ...RT.bodyS, color: RP.neutral50 },
  sectionTitle: { ...RT.h4, color: RP.neutral900, flexShrink: 1 },
  metrics: { flexDirection: 'row', flexWrap: 'wrap', gap: 16 },
  metric: { flexGrow: 1, flexBasis: 180, minHeight: 140, borderRadius: 48, padding: 24, alignItems: 'center', justifyContent: 'center', gap: 16 },
  metricLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  metricIconWrap: { width: 31.2, height: 31.2, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  metricIcon: { width: 17, height: 17 },
  metricLabel: { ...RT.bodyS, color: RP.neutral700 },
  metricValue: { ...RT.h3 },
  empty: { ...RT.bodyM, fontWeight: '400', color: RP.neutral500 },
  muted: { ...RT.bodySRegular, fontSize: 15, lineHeight: 22, color: RP.neutral500 },
  body: { ...RT.bodySRegular, color: RP.neutral800 },
  inlineRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12 },
  subBlock: { gap: 12, borderTopWidth: 2, borderTopColor: RP.neutral100, paddingTop: 24 },
  subTitle: { ...RT.bodyM, color: RP.neutral900 },
  change: { flexDirection: 'row', gap: 16, alignItems: 'flex-start' },
  changeNarrow: { flexDirection: 'column' },
  changeThumb: { width: 200, height: 120, borderRadius: 16 },
  changeThumbNarrow: { width: '100%', height: 180 },
  changeText: { flex: 1, minWidth: 0, gap: 4 },
  changeTitle: { ...RT.bodyS, color: RP.neutral900 },
  thoughts: { gap: 20 },
  observation: { flexDirection: 'row', gap: 20, alignItems: 'flex-start' },
  observationRule: { borderTopWidth: 2, borderTopColor: RP.neutral100, paddingTop: 28 },
  obsNo: { width: 44, height: 44, borderRadius: 22, backgroundColor: RP.neutral800, alignItems: 'center', justifyContent: 'center' },
  obsNoText: { ...RT.bodyS, color: RP.white },
  obsBody: { flex: 1, minWidth: 0, gap: 8 },
  obsTitle: { ...RT.bodyL, color: RP.neutral900 },
  obsText: { ...RT.bodySRegular, fontSize: 16, lineHeight: 24, color: RP.neutral700 },
  evidence: { flexDirection: 'row', flexWrap: 'wrap', gap: 16, alignItems: 'flex-start', backgroundColor: RP.purple50, borderRadius: 16, padding: 18, marginTop: 4 },
  evidenceChip: { backgroundColor: RP.white, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 3 },
  evidenceChipText: { ...RT.caption, fontSize: 13, color: RP.purple500 },
  evidenceQuotes: { flex: 1, minWidth: 200, gap: 2 },
  evidenceQuote: { ...RT.bodyS, fontSize: 16, lineHeight: 24, color: RP.neutral800 },
  extraLine: { gap: 4, backgroundColor: RP.neutral50, borderRadius: 16, padding: 18 },
  extraLabel: { ...RT.caption, color: RP.purple500 },
  infoNote: { backgroundColor: RP.neutral50, borderRadius: 16, paddingHorizontal: 20, paddingVertical: 14 },
  infoNoteText: { ...RT.bodySRegular, fontSize: 15, lineHeight: 22, color: RP.neutral500 },
  topics: { flexDirection: 'row', flexWrap: 'wrap', gap: 16 },
  topic: { flexGrow: 1, flexBasis: 360, backgroundColor: RP.white, borderWidth: 1, borderColor: RP.neutral200, borderRadius: 20, padding: 24, gap: 8 },
  topicNarrow: { flexBasis: '100%' },
  topicChip: { alignSelf: 'flex-start', backgroundColor: RP.purple50, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 4 },
  topicChipText: { ...RT.caption, color: RP.purple600 },
  topicText: { ...RT.bodyL, color: RP.neutral900 },
  topicSub: { ...RT.bodySRegular, color: RP.neutral500 },
  followUps: { gap: 4, borderTopWidth: 1, borderTopColor: RP.neutral200, paddingTop: 12, marginTop: 4 },
  followUpsLabel: { ...RT.caption, color: RP.neutral500 },
  followUp: { ...RT.bodySRegular, fontSize: 16, lineHeight: 24, color: RP.neutral700 },
  together: { flexDirection: 'row', alignItems: 'center', gap: 20, backgroundColor: RP.yellow100, borderRadius: 20, padding: 24 },
  togetherNarrow: { flexDirection: 'column', alignItems: 'flex-start' },
  togetherChip: { backgroundColor: RP.yellow500, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 4 },
  togetherChipText: { ...RT.caption, color: RP.white },
  togetherBody: { flex: 1, minWidth: 0, gap: 4 },
  togetherTitle: { ...RT.bodyM, color: RP.neutral900 },
  togetherText: { ...RT.bodySRegular, color: RP.neutral700 },
  pressed: { opacity: 0.85 },
});
