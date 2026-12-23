import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';

import { Icon, modalBackdropStyle, modalSurfaceStyle, storybookTheme } from '@/shared/ui';
import type { ParentReport, QuestionOutcome } from '@/entities/report';
import type { PlayTurn } from '@/entities/play-session';
import type { StoryRuntimePackage } from '@/entities/story';
import type { ReportAnalysis, ReportFollowUp, StoryEndStatus, TeacherNote } from '@/entities/story-completion';

import {
  askedQuestionGroups,
  childReplyPairs,
  childTalkLine,
  classSceneRows,
  evidenceTurns,
  groupExchanges,
  hasChildLines,
  reportTalk,
  inputTags,
  previewExchanges,
  readRangeLabel,
  sceneDialogue,
  sceneNumberOf,
  sceneTitleOf,
  skippedInviteScenes,
  storyChanges,
  type ClassLine,
  type ClassSceneRow,
  type SceneExchange,
} from '../lib/session-report';
import type { SessionReportAction } from '../lib/report-tracking';
import { formatReportDuration } from '../lib/format-report-duration';
import { styles } from './styles';
import { RP, RT, webOnly } from './report-palette';
import { AttemptPictures } from './attempt-pictures';

export type { SessionReportAction };

/** 리포트 한 회차에 필요한 저장값 - 상세 API 응답이나 방금 끝난 회차의 화면 상태에서 만든다. */
export type SessionReportData = {
  sessionKind: 'HOME' | 'CLASS' | 'TUTOR';
  childName?: string | null;
  className?: string | null;
  tutorDisplayName?: string | null;
  completedAt?: string | null;
  endStatus?: StoryEndStatus | null;
  readFromSceneId?: string | null;
  readThroughSceneId?: string | null;
  turns: PlayTurn[];
  /** 읽기 전후 활동에서 아이와 캐릭터가 나눈 말. 아이의 생각 근거로만 쓴다. */
  activityTurns?: readonly PlayTurn[] | null;
  /** 과거 기록·보관 기간 만료는 발화가 없었던 회차와 구분한다. */
  turnsAvailable?: boolean;
  outcomes: QuestionOutcome[];
  analysis?: ReportAnalysis | null;
  teacherNote?: TeacherNote | null;
  /** 이야기 진행 시간(초) - "아이가 말한 횟수와 시간" 줄에서 스크린 시간과 나란히 보여 준다(Q-58). 없으면 그 부분만 뺀다. */
  durationSeconds?: number | null;
};

/**
 * home: 아이 한 명의 기록(가정·개별 수업) - 오늘 한 줄·물은 것·달라진 점부터 대화 전체까지(보고서 개편 v1).
 * teacher: 반·개별 수업을 선생님(기관 관리자)이 볼 때 - 장면별 수업 기록·교사 메모·다음 행동.
 * class-parent: 반 수업을 부모가 볼 때 - 어느 아이 말인지 모르니 아이 말 없이 진행된 이야기와 대화 거리만.
 */
export type SessionReportView = 'home' | 'teacher' | 'class-parent';

export const FOLLOW_UP_LABEL: Record<ReportFollowUp['type'], string> = {
  RECALL: '이야기 돌아보기',
  REASON: '이유 살펴보기',
  POSSIBILITY: '다른 가능성',
  EXPERIENCE: '자기 경험',
  LOOK_TOGETHER: '함께 살펴보기',
};

export type LessonReportSection = { key: string; no: string; id: string; title: string };

/**
 * 선생님·반 수업 리포트의 번호 구역 - 본문 Section 번호와 문서 목차가 같은 목록을 쓴다.
 * 가정 기록(home)은 번호 없이 예전 순서를 그대로 둔다.
 */
export function lessonReportSections(view: SessionReportView, data: Pick<SessionReportData, 'teacherNote'>): LessonReportSection[] {
  const items: { key: string; title: string }[] =
    view === 'teacher'
      ? [
          { key: 'basic', title: '기본 정보' },
          { key: 'content', title: '수업 내용' },
          { key: 'note', title: '교사 메모' },
          { key: 'next', title: '다음 행동' },
          { key: 'talk', title: '보호자에게 가는 대화 거리' },
        ]
      : view === 'class-parent'
        ? [
            { key: 'story', title: '오늘 기관에서 읽은 이야기' },
            { key: 'progress', title: '실제로 진행된 이야기' },
            ...(data.teacherNote?.forParents ? [{ key: 'note', title: '선생님 한마디' }] : []),
            { key: 'talk', title: '집에서 나눌 대화 거리' },
          ]
        : [];
  return items.map((item, index) => ({ ...item, no: String(index + 1).padStart(2, '0'), id: `lesson-report-${item.key}` }));
}

function formatDate(value: string | null | undefined) {
  const date = value ? new Date(value) : new Date();
  if (Number.isNaN(date.getTime())) return '';
  return `${date.getFullYear()}년 ${date.getMonth() + 1}월 ${date.getDate()}일`;
}

/**
 * Q-39 리포트(보고서 개편 v1 순서) - 오늘 한 줄 → 아이가 물은 것 → 지난번과 달라진 점 → 관심과 생각 → 이어갈 대화 → 대화 전체. 그림·아이 말·큐돌이 답·실행
 * 결과는 저장값을 그대로 쓰고, 분석이 아직이거나 실패해도 기본 기록은 먼저 보여 준다.
 */
export function SessionReport({
  data,
  storyPackage,
  view,
  isWide,
  onRetryAnalysis,
  teacherNoteSlot,
  readAgainSlot,
  lockedAnalysisSlot,
  onAction,
  summary,
}: {
  data: SessionReportData;
  storyPackage: StoryRuntimePackage;
  view: SessionReportView;
  isWide: boolean;
  onRetryAnalysis?: () => void;
  /** 선생님 화면의 메모 편집기(저장은 부모 화면이 맡는다). */
  teacherNoteSlot?: ReactNode;
  /** "아이랑 다시 읽기" 버튼 묶음. */
  readAgainSlot?: ReactNode;
  /** 로그인하지 않은 데모 - ④·⑤ 자리에 "로그인하면 볼 수 있어요" 안내를 넣는다(서버 분석은 계정 기록에만 만든다). */
  lockedAnalysisSlot?: ReactNode;
  /** 리포트에서 누른 것(Q-40 UT 통계) - 펼치기는 열 때만 알린다. */
  onAction?: (action: SessionReportAction) => void;
  /** 대화 원문이 없는 과거 회차도 저장된 질문·선택 요약을 같은 양식에 담는다. */
  summary?: ParentReport;
}) {
  // 크게 펼친 장면 대화 - 한 번에 하나만.
  const [openSceneId, setOpenSceneId] = useState<string | null>(null);
  const closeSheet = useCallback(() => setOpenSceneId(null), []);
  const retryAnalysis = onRetryAnalysis
    ? () => {
        onAction?.('retry_analysis');
        onRetryAnalysis();
      }
    : undefined;
  const changes = storyChanges(storyPackage, data.turns, data.outcomes);
  const range = readRangeLabel(storyPackage, data.readFromSceneId, data.readThroughSceneId, data.endStatus);
  const title = storyPackage.reportCopy.storyTitle;
  const numbered = lessonReportSections(view, data);
  /** 번호 구역의 배지·목차 자리. */
  const at = (key: string) => {
    const section = numbered.find((item) => item.key === key);
    return section ? { no: section.no, id: section.id } : {};
  };

  if (view === 'teacher') {
    const rows = classSceneRows(storyPackage, data.turns);
    const skipped = skippedInviteScenes(storyPackage, data.turns);
    return (
      <View style={sr.stack}>
        <Section title="기본 정보" {...at('basic')}>
          <Text style={sr.body}>
            {[formatDate(data.completedAt), data.className, title, range].filter(Boolean).join(' · ')}
          </Text>
          {(() => {
            const line = childTalkLine(data.turns, data.durationSeconds, data.sessionKind === 'CLASS' ? 'class' : 'child');
            return line ? <Text style={sr.muted}>{line}</Text> : null;
          })()}
        </Section>
        <Section
          {...at('content')}
          title="수업 내용"
          description={
            data.sessionKind === 'CLASS'
              ? '앱에 전달한 말과 큐돌이의 답을 주고받은 순서대로, 그 뒤 이야기가 어떻게 이어졌는지와 함께 보여 줘요. 반 수업에서는 누가 말했는지 앱이 알 수 없어 아이별로 나누지 않아요.'
              : '이 아이와 한 개별 수업에서 주고받은 말을 순서대로, 그 뒤 이야기가 어떻게 이어졌는지와 함께 보여 줘요.'
          }
        >
          {data.turnsAvailable === false ? (
            <SavedQuestions summary={summary} />
          ) : rows.length === 0 ? (
            <Text style={sr.empty}>이번 수업에서는 질문 초대에 답하거나 큐돌이와 이야기한 기록이 없어요.</Text>
          ) : (
            <ClassTable
              rows={rows}
              storyPackage={storyPackage}
              isWide={isWide}
              childLabel={data.sessionKind === 'CLASS' ? '전달한 말' : '아이'}
            />
          )}
        </Section>
        <AttemptPictures turns={data.turns} storyPackage={storyPackage} />
        <Section title="교사 메모" {...at('note')}>{teacherNoteSlot ?? <TeacherNoteView note={data.teacherNote} showInternal />}</Section>
        <Section title="다음 행동" {...at('next')}>
          <Text style={sr.body}>
            {skipped.length > 0
              ? `건너뛴 질문: ${skipped.join(', ')}. 다음 수업에서 이어 볼 수 있어요.`
              : '이번 수업의 질문 초대는 모두 진행했어요.'}
            {' '}보호자에게는 선생님 한마디(교사 메모)와 아래 대화 거리가 함께 가요.
          </Text>
        </Section>
        {/* 보호자 리포트와 같은 대화 거리 - 선생님도 보호자에게 무엇이 가는지 알고 다음 수업에 이어 쓸 수 있게(10/19 QA). */}
        <Section title="보호자에게 가는 대화 거리" {...at('talk')}>
          <AnalysisState analysis={data.analysis} onRetry={retryAnalysis} personal={false} />
          <TalkCards analysis={data.analysis} storyPackage={storyPackage} isWide={isWide} />
        </Section>
      </View>
    );
  }

  if (view === 'class-parent') {
    return (
      <View style={sr.stack}>
        <Section title="오늘 기관에서 읽은 이야기" {...at('story')}>
          <Text style={sr.body}>
            {[formatDate(data.completedAt), data.className, title, range].filter(Boolean).join(' · ')}
          </Text>
        </Section>
        <Section title="실제로 진행된 이야기" {...at('progress')}>
          <ProgressedStory storyPackage={storyPackage} turns={data.turns} changes={changes} isWide={isWide} />
        </Section>
        {data.teacherNote?.forParents ? (
          <Section title="선생님 한마디" {...at('note')}>
            <Text style={sr.memo}>{data.teacherNote.forParents}</Text>
          </Section>
        ) : null}
        <Section
          {...at('talk')}
          title="집에서 나눌 대화 거리"
          description="반 수업에서 나온 말은 우리 아이 말인지 알 수 없어 넣지 않았어요. 실제로 읽은 장면으로만 만들었어요."
        >
          <AnalysisState analysis={data.analysis} onRetry={retryAnalysis} personal={false} />
          <TalkCards analysis={data.analysis} storyPackage={storyPackage} isWide={isWide} />
        </Section>
        {readAgainSlot}
      </View>
    );
  }

  const exchanges = groupExchanges(storyPackage, data.turns);
  // 가입 전 체험(lockedAnalysisSlot)은 상세 내용을 미리보기만 하고 나머지는 가입하면 볼 수 있다고 알린다.
  const locked = Boolean(lockedAnalysisSlot);
  const { visible: shownExchanges, hiddenCount: hiddenExchanges } = previewExchanges(exchanges, locked);
  const openExchange = shownExchanges.find((exchange) => exchange.sceneId === openSceneId) ?? null;
  const spoke = hasChildLines(reportTalk(data));
  const talkLine = childTalkLine(data.turns, data.durationSeconds);
  // 보고서 개편 v1 - 분석이 끝났고 새 필드가 있을 때만. 옛 분석·데모 잠금이면 아래 칸들은 그리지 않는다.
  const ready = data.analysis?.status === 'READY' && !lockedAnalysisSlot;
  const personal = ready ? (data.analysis?.personal ?? null) : null;
  const asked = ready ? askedQuestionGroups(data.turns, data.analysis?.questions) : [];
  return (
    <View style={sr.stack}>
      <Section title="오늘 읽은 이야기">
        <Text style={sr.body}>
          {[data.childName, title, formatDate(data.completedAt), range].filter(Boolean).join(' · ')}
        </Text>
        {/* 스크린 시간이 아니라 "말한 시간"이 보이게 - 점수·등급은 쓰지 않는다(Q-58). */}
        {talkLine ? <Text style={sr.muted}>{talkLine}</Text> : data.durationSeconds ? <Text style={sr.muted}>이야기 진행 시간 · {formatReportDuration(data.durationSeconds)}</Text> : null}
        {personal?.todayLine ? <Text style={sr.lead}>{personal.todayLine}</Text> : null}
      </Section>

      <Section title="오늘 아이가 물은 것" description="저장된 질문과 선택을 모았어요. 질문의 뜻을 정리한 요약과 아이가 한 말은 구분해서 표시해요.">
          {asked.length === 0 ? <SavedQuestions summary={summary} pending={spoke && (!data.analysis || data.analysis.status === 'PENDING')} /> : null}
          {asked.map((group) => (
            <View key={group.category} style={sr.askedGroup}>
              <Text style={sr.askedLabel}>{group.label}</Text>
              {group.items.map((item) => (
                <View key={item.seq} style={[sr.line, sr.childLine]}>
                  <Text style={sr.lineText}>{item.text}</Text>
                  {item.depthLabel || item.followUp ? (
                    <View style={sr.tagRow}>
                      {item.depthLabel ? <Tag label={item.depthLabel} /> : null}
                      {item.followUp ? <Tag label="이어서 물음" /> : null}
                    </View>
                  ) : null}
                </View>
              ))}
            </View>
          ))}
      </Section>

      {personal?.changeLine ? (
        <Section title="지난번과 달라진 점">
          <Text style={sr.body}>{personal.changeLine}</Text>
        </Section>
      ) : null}

      {personal?.interestLine ? (
        <Section title="관심이 머문 곳">
          <Text style={sr.body}>{personal.interestLine}</Text>
        </Section>
      ) : null}

      <Section title="이번에 드러난 관심과 생각">
        {lockedAnalysisSlot ? (
          lockedAnalysisSlot
        ) : data.turnsAvailable === false ? (
          <Text style={sr.empty}>대화 원문이 보관되어 있지 않아 이번에는 관심을 추측하지 않았어요. 저장된 질문과 선택 요약은 위에서 볼 수 있어요.</Text>
        ) : !spoke ? (
          <Text style={sr.empty}>아이가 남긴 말이 없어 이번에는 관심을 추측하지 않았어요.</Text>
        ) : (
          <>
            <AnalysisState analysis={data.analysis} onRetry={retryAnalysis} personal />
            {data.analysis?.status === 'READY' && data.analysis.observations.length === 0 && (
              <Text style={sr.empty}>관심이나 생각을 판단할 만한 말이 없어 이번에는 개인 분석을 하지 않았어요.</Text>
            )}
            {data.analysis?.status === 'READY' &&
              data.analysis.observations.map((observation) => (
                <ObservationItem
                  key={observation.key}
                  observation={observation.observation}
                  evidence={evidenceTurns(reportTalk(data), observation.evidenceSeqs)}
                  explanation={data.analysis?.cards.find((card) => card.key === observation.key)?.explanation ?? null}
                  onExpand={() => onAction?.('expand_reason')}
                />
              ))}
          </>
        )}
      </Section>

      {personal?.tonightQuestion && !lockedAnalysisSlot ? (
        <Section title="오늘 밤 이어갈 질문" description="아이가 오늘 직접 물은 것에서 골랐어요.">
          <Text style={sr.muted}>아이가 물은 말 “{personal.tonightQuestion.childQuestion}”</Text>
          <SayLine label="이렇게 다시 물어봐 주세요" text={personal.tonightQuestion.text} tone="lead" />
        </Section>
      ) : null}

      <Section title="함께 이야기할 카드" description="질문을 순서대로 다 묻기보다, 아이 반응에 맞춰 골라 써 보세요.">
        {lockedAnalysisSlot ? (
          <Text style={sr.empty}>아이 반응에 맞춘 대화 카드도 로그인하면 함께 만들어져요.</Text>
        ) : (
          <>
            {!data.analysis || data.analysis.status === 'PENDING' ? (
              <AnalysisState analysis={data.analysis} onRetry={retryAnalysis} personal={false} />
            ) : null}
            <TalkCards analysis={data.analysis} storyPackage={storyPackage} isWide={isWide} />
            {data.analysis?.status === 'SKIPPED' && !data.analysis.cards.length && !data.analysis.commonScenes.length && summary ? <>
              {summary.followUpQuestions.map(question => <SayLine key={question} label="함께 생각해 볼 질문" text={question} tone="lead" />)}
              <Text style={sr.strong}>{summary.togetherActivity.title}</Text>
              <Text style={sr.body}>{summary.togetherActivity.description}</Text>
            </> : null}
          </>
        )}
      </Section>
      {changes.length > 0 && (
        <Section title="아이가 바꾼 이야기">
          {changes.map((change) => (
            <View key={change.familyId} style={[sr.change, isWide && sr.changeWide]}>
              {change.resultVisualId ? (
                <Image
                  source={storyPackage.illustrationForAssetId(change.resultVisualId)}
                  style={[sr.thumb, isWide && sr.thumbWide]}
                  resizeMode="cover"
                  accessibilityLabel={change.meaning}
                />
              ) : null}
              <View style={sr.changeText}>
                <View style={sr.tagRow}>
                  <Text style={sr.strong}>{change.meaning}</Text>
                  {change.viaSuggestion && <Tag label="예시 보고 고름" />}
                </View>
                {change.summary && !locked ? <Text style={sr.body}>{change.summary}</Text> : null}
                <Text style={sr.muted}>
                  {change.viaSuggestion
                    ? `큐돌이의 도움 예시 "${change.suggestionLabel ?? change.meaning}"를 보고 고른 방법이에요. 아이 스스로 낸 생각과 구분해 표시해요.`
                    : '아이가 말한 방법을 큐돌이가 확인하고 실행했어요.'}
                </Text>
              </View>
            </View>
          ))}
        </Section>
      )}

      <AttemptPictures turns={data.turns} storyPackage={storyPackage} />
      <Section title="대화 전체" description="아이가 한 말과 큐돌이의 답을 그대로 담았어요. 장면을 누르면 그 장면에서 나눈 대화 전체를 크게 볼 수 있어요. 말로 한 것은 앱이 받아 적은 문장이에요.">
        {exchanges.length === 0 ? (
          <Text style={sr.empty}>{data.turnsAvailable === false ? '대화 원문은 보관되어 있지 않아요. 저장된 질문과 선택 요약을 확인해 주세요.' : '이번 회차에는 아이가 남긴 말이 없어요.'}</Text>
        ) : (
          <View style={[sr.sceneGrid, isWide && sr.sceneGridWide]}>
            {shownExchanges.map((exchange) => (
              <SceneTalkCard
                key={exchange.sceneId}
                storyPackage={storyPackage}
                exchange={exchange}
                isWide={isWide}
                onOpen={() => {
                  onAction?.('expand_dialogue');
                  setOpenSceneId(exchange.sceneId);
                }}
              />
            ))}
          </View>
        )}
        {hiddenExchanges > 0 ? (
          <Text style={sr.empty}>{`나머지 ${hiddenExchanges}개 장면의 대화는 가입하면 모두 볼 수 있어요.`}</Text>
        ) : null}
        {openExchange ? (
          <SceneDialogueSheet storyPackage={storyPackage} exchange={openExchange} onClose={closeSheet} />
        ) : null}
      </Section>

      {readAgainSlot}
    </View>
  );
}

export function SavedQuestions({ summary, pending }: { summary?: ParentReport; pending?: boolean }) {
  if (!summary?.questionRecords.length) return <Text style={sr.empty}>{pending ? '질문을 정리하고 있어요. 아래 대화 전체에서 아이가 한 말을 먼저 볼 수 있어요.' : '저장된 질문과 선택 요약이 없어요. 이야기를 따라 읽은 기록은 그대로 남아 있어요.'}</Text>;
  return <>
    <Text style={sr.muted}>질문과 선택의 뜻을 정리한 요약이에요. 아이가 한 말 그대로는 대화 전체에서 확인할 수 있어요.</Text>
    {summary.questionRecords.map(record => <View key={record.anchorId} style={sr.changeText}>
      <Text style={sr.strong}>{record.questionMeaning}</Text>
      <Text style={sr.body}>{record.selectedPathTitle} · {record.selectedPathSummary}</Text>
    </View>)}
  </>;
}

function Section({ title, description, children, no, id }: {
  title: string;
  description?: string;
  children: ReactNode;
  /** 수업 리포트 문서의 번호 배지("01") - 있으면 PAR-11 보호자 리포트처럼 번호와 제목을 한 줄에 둔다. */
  no?: string;
  /** 목차에서 내려갈 자리(nativeID). */
  id?: string;
}) {
  const { width } = useWindowDimensions();
  return (
    <View nativeID={id} style={[styles.reportPanel, width < 640 && sr.panelNarrow, id ? webOnly({ scrollMarginTop: 24 }) : null]}>
      {no ? (
        <View style={sr.sectionHead}>
          <View style={sr.sectionNo}>
            <Text style={sr.sectionNoText}>{no}</Text>
          </View>
          <Text style={[styles.reportPanelTitle, sr.sectionTitle]} accessibilityRole="header">{title}</Text>
        </View>
      ) : (
        <Text style={styles.reportPanelTitle} accessibilityRole="header">{title}</Text>
      )}
      {description ? <Text style={styles.reportPanelDescription}>{description}</Text> : null}
      <View style={sr.sectionBody}>{children}</View>
    </View>
  );
}

function Tag({ label }: { label: string }) {
  return (
    <View style={sr.tag}>
      <Text style={sr.tagText}>{label}</Text>
    </View>
  );
}

/**
 * 선생님 수업 기록 표 - 화 · 주고받은 말 · 이어진 이야기. 넓은 화면은 머리줄이 있는 세 칸 표, 좁은 화면은
 * 장면마다 위에서 아래로 쌓고 칸 이름을 각 묶음 위에 둔다. 주고받은 말은 기록 순서대로 한 줄씩 보여 줘서
 * 어느 답이 어느 말에 대한 것인지 바로 보인다.
 */
function ClassTable({
  rows,
  storyPackage,
  isWide,
  childLabel,
}: {
  rows: ClassSceneRow[];
  storyPackage: StoryRuntimePackage;
  isWide: boolean;
  childLabel: string;
}) {
  return (
    <View>
      {isWide && (
        <View style={[sr.tableRowWide, sr.tableHead]}>
          <Text style={[sr.tableHeadText, sr.tableSceneCol]}>화</Text>
          <Text style={[sr.tableHeadText, sr.tableTalkCol]}>주고받은 말</Text>
          <Text style={[sr.tableHeadText, sr.tableResultCol]}>이어진 이야기</Text>
        </View>
      )}
      {rows.map((row, index) => (
        <View
          key={row.sceneId}
          style={[sr.tableRow, isWide && sr.tableRowWide, index === rows.length - 1 && sr.tableRowLast]}
        >
          <Text style={[sr.tableScene, isWide && sr.tableSceneCol]}>
            {sceneNumberOf(storyPackage, row.sceneId)}화 {row.sceneTitle}
          </Text>
          <View style={[sr.tableCell, isWide && sr.tableTalkCol]}>
            {!isWide && <Text style={sr.tableLabel}>주고받은 말</Text>}
            {row.lines.length > 0 ? (
              row.lines.map((line) => <ClassLineView key={line.seq} line={line} childLabel={childLabel} />)
            ) : (
              <Text style={sr.muted}>주고받은 말 없이 지나갔어요.</Text>
            )}
          </View>
          <View style={[sr.tableCell, isWide && sr.tableResultCol]}>
            {!isWide && <Text style={sr.tableLabel}>이어진 이야기</Text>}
            <Text style={sr.tableResult}>{row.result}</Text>
          </View>
        </View>
      ))}
    </View>
  );
}

/** 표 안 대화 한 줄 - 아이 말·큐돌이 말은 이름 붙은 띠, 시도 장면 서술은 이름 없이 기울인 흐린 글씨. */
function ClassLineView({ line, childLabel }: { line: ClassLine; childLabel: string }) {
  if (line.who === 'NARRATION') {
    return <Text style={sr.tableNarration}>{line.text}</Text>;
  }
  const isChild = line.who === 'CHILD';
  return (
    <View style={[sr.tableLine, isChild ? sr.childLine : sr.characterLine]}>
      <Text style={[sr.who, isChild ? sr.childWho : sr.characterWho]}>{isChild ? childLabel : '큐돌이'}</Text>
      <Text style={sr.tableLineText}>{line.text}</Text>
    </View>
  );
}

/** 시스템 줄(행동 실행·건너뜀 등)을 부모가 읽을 문장으로. 보여 줄 게 없으면 빈 문자열. */
function systemLineText(turn: PlayTurn) {
  if (turn.event === 'ACTION_CONFIRMED') return `행동 실행${turn.viaSuggestion ? ' · 예시 보고 고름' : ''}`;
  if (turn.event === 'ACTION_DECLINED') return '제안한 행동은 하지 않고 이야기를 이어 감';
  if (turn.event === 'INVITE_SKIPPED') return '질문 초대를 건너뜀';
  if (turn.event === 'INVITE_CLOSED') return '대화를 마치고 이야기로 돌아감';
  if (turn.event === 'TRY_FAILED') return `시도 장면 - ‘${turn.text ?? ''}’ 해 보기`;
  if (turn.event === 'TRY_ENDED') {
    const talk = turn.attemptTurns ? ` (장면 안 대화 ${turn.attemptTurns}번)` : '';
    return `시도 장면을 마치고 다른 방법 찾기${talk}`;
  }
  return '';
}

function speakerLabel(turn: PlayTurn) {
  if (turn.role === 'CHILD') return '아이';
  if (turn.helpStep && turn.fixed) return `큐돌이 · 도움 ${turn.helpStep}단계`;
  if (turn.fixed) return '큐돌이 · 준비된 말';
  if (turn.replyKind === 'ATTEMPT_SCENE') return turn.characterSpeakerId?.endsWith('NARRATOR') ? '이야기 장면' : '큐돌이 · 장면';
  if (turn.replyKind === 'TRY_FAIL' || turn.replyKind === 'ATTEMPT_END') return '큐돌이 · 시도 장면';
  return '큐돌이';
}

/**
 * 대화 한 줄 - 말한 사람 이름을 줄 위에 두고, 아이 말은 따뜻한 색·큐돌이 말은 푸른 색 띠로 구분한다.
 * 말풍선 좌우 정렬 대신 한쪽 정렬로 둬서 긴 대화도 위에서 아래로 끊김 없이 읽힌다.
 */
function DialogueLine({ turn, large }: { turn: PlayTurn; large?: boolean }) {
  if (turn.role === 'SYSTEM') {
    const text = systemLineText(turn);
    return text ? (
      <View style={sr.systemRow}>
        <Text style={sr.systemText}>{text}</Text>
      </View>
    ) : null;
  }
  const isChild = turn.role === 'CHILD';
  return (
    <View style={[sr.line, isChild ? sr.childLine : sr.characterLine]}>
      <View style={sr.tagRow}>
        <Text style={[sr.who, isChild ? sr.childWho : sr.characterWho]}>{speakerLabel(turn)}</Text>
        {inputTags(turn).map((tag) => (
          <Tag key={tag} label={tag} />
        ))}
      </View>
      <Text style={[sr.lineText, large && sr.lineTextLarge]}>{turn.text ?? ''}</Text>
    </View>
  );
}

/** 장면 카드에 바로 보여 줄 아이 말 수 - 나머지는 "전체 대화 보기"에서. */
const CARD_PAIR_LIMIT = 2;

/**
 * "아이가 남긴 말"의 장면 하나 - 삽화와 화 제목, 아이 말과 큐돌이의 바로 다음 답만 짧게 보여 주고,
 * 카드를 누르면 그 장면 대화 전체를 큰 글씨로 연다.
 */
function SceneTalkCard({
  storyPackage,
  exchange,
  isWide,
  onOpen,
}: {
  storyPackage: StoryRuntimePackage;
  exchange: SceneExchange;
  isWide: boolean;
  onOpen: () => void;
}) {
  const sceneNo = sceneNumberOf(storyPackage, exchange.sceneId);
  const pairs = childReplyPairs(exchange);
  const shown = pairs.slice(0, CARD_PAIR_LIMIT);
  const hiddenCount = pairs.length - shown.length;
  const lineCount = sceneDialogue(exchange).filter((turn) => turn.role !== 'SYSTEM' || systemLineText(turn)).length;
  const sceneLabel = `${sceneNo ? `${sceneNo}화 · ` : ''}${exchange.sceneTitle}`;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${sceneLabel} 대화 전체 보기`}
      onPress={onOpen}
      style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
        sr.sceneCard,
        isWide && sr.sceneCardWide,
        hovered && sr.sceneCardHover,
        pressed && sr.pressed,
      ]}
    >
      {exchange.visualId ? (
        <Image
          source={storyPackage.illustrationForAssetId(exchange.visualId)}
          style={[sr.sceneImage, isWide && sr.sceneImageWide]}
          resizeMode="cover"
          accessibilityLabel={`${exchange.sceneTitle} 삽화`}
        />
      ) : null}
      <View style={sr.sceneBody}>
        <Text style={sr.sceneTitle}>{sceneLabel}</Text>
        {shown.map((pair) => (
          <View key={pair.child.seq} style={sr.pair}>
            <DialogueLine turn={pair.child} />
            {pair.reply ? <DialogueLine turn={pair.reply} /> : null}
          </View>
        ))}
        {hiddenCount > 0 ? <Text style={sr.muted}>아이 말 {hiddenCount}개가 더 있어요.</Text> : null}
        <View style={sr.openRow}>
          <Text style={sr.openText}>장면 대화 전체 보기 · {lineCount}줄</Text>
          <Icon name="chevronRight" size={18} color={ACCENT} />
        </View>
      </View>
    </Pressable>
  );
}

/**
 * 장면 대화 전체를 크게 - 큐돌이가 먼저 건넨 말부터 이야기로 돌아갈 때까지 순서대로. 바깥을 누르거나
 * Esc·닫기 버튼으로 닫는다(읽기 전용 화면이라 실수로 닫혀도 잃는 것이 없다).
 */
function SceneDialogueSheet({
  storyPackage,
  exchange,
  onClose,
}: {
  storyPackage: StoryRuntimePackage;
  exchange: SceneExchange;
  onClose: () => void;
}) {
  const { width } = useWindowDimensions();
  const narrow = width < 640;
  const closeRef = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const previous = document.activeElement as HTMLElement | null;
    closeRef.current?.focus?.();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = overflow;
      previous?.focus?.();
    };
  }, [onClose]);
  const sceneNo = sceneNumberOf(storyPackage, exchange.sceneId);
  const sheet = (
    <View
      style={[sr.scrim, narrow && sr.scrimNarrow, { position: 'fixed' } as never]}
      {...({ role: 'dialog', 'aria-modal': true } as object)}
      accessibilityLabel={`${exchange.sceneTitle} 대화`}
    >
      <Pressable accessibilityLabel="닫기" style={StyleSheet.absoluteFill} onPress={onClose} />
      <View style={[sr.sheet, narrow && sr.sheetNarrow]}>
        <View style={sr.sheetHeader}>
          {exchange.visualId ? (
            <Image
              source={storyPackage.illustrationForAssetId(exchange.visualId)}
              style={sr.sheetThumb}
              resizeMode="cover"
              accessibilityLabel={`${exchange.sceneTitle} 삽화`}
            />
          ) : null}
          <View style={sr.sheetHeading}>
            <Text style={sr.sheetEyebrow}>{sceneNo ? `${sceneNo}화` : '장면'} 대화 전체</Text>
            <Text style={sr.sheetTitle} accessibilityRole="header">
              {exchange.sceneTitle}
            </Text>
          </View>
          <Pressable
            ref={closeRef as never}
            accessibilityRole="button"
            accessibilityLabel="대화 닫기"
            onPress={onClose}
            hitSlop={8}
            style={({ pressed }) => [sr.closeButton, pressed && sr.pressed]}
          >
            <Icon name="close" size={22} color={RP.neutral900} />
          </Pressable>
        </View>
        <ScrollView style={sr.sheetScroll} contentContainerStyle={sr.sheetLines}>
          {sceneDialogue(exchange).map((turn) => (
            <DialogueLine key={turn.seq} turn={turn} large />
          ))}
        </ScrollView>
      </View>
    </View>
  );
  if (typeof document === 'undefined') return sheet;
  return createPortal(sheet, document.body);
}

function ObservationItem({
  observation,
  evidence,
  explanation,
  onExpand,
}: {
  observation: string;
  evidence: PlayTurn[];
  explanation: string | null;
  onExpand?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const reason = explanation?.trim() ?? '';
  return (
    <View style={sr.observation}>
      <Text style={sr.observationText}>{observation}</Text>
      {evidence.length > 0 && (
        <View style={sr.evidence}>
          <Text style={sr.evidenceLabel}>아이가 한 말</Text>
          {evidence.map((turn) => (
            <Text key={turn.seq} style={sr.evidenceQuote}>
              “{turn.text}”
            </Text>
          ))}
        </View>
      )}
      {reason ? (
        <>
          <Pressable
            accessibilityRole="button"
            aria-expanded={open}
            onPress={() => {
              if (!open) onExpand?.();
              setOpen(!open);
            }}
            hitSlop={6}
            style={({ pressed }) => [sr.reasonToggle, pressed && sr.pressed]}
          >
            <Text style={sr.reasonToggleText}>{open ? '이유 접기' : '이렇게 본 이유 보기'}</Text>
            <View style={open ? sr.chevronOpen : undefined}>
              <Icon name="chevronDown" size={16} color={ACCENT} />
            </View>
          </Pressable>
          {open && (
            <View style={sr.reasonBox}>
              <Text style={sr.body}>{reason}</Text>
            </View>
          )}
        </>
      ) : null}
    </View>
  );
}

/** 분석 상태 안내 - 기다리는 중·실패(다시 시도)·생략. 완료면 아무것도 그리지 않는다. */
export function AnalysisState({
  analysis,
  onRetry,
  personal,
}: {
  analysis: ReportAnalysis | null | undefined;
  onRetry?: () => void;
  personal: boolean;
}) {
  if (!analysis || analysis.status === 'PENDING') {
    return (
      <View style={sr.tagRow}>
        <ActivityIndicator size="small" color={RP.neutral500} />
        <Text style={sr.muted}>{personal ? '아이 말을 살펴보는 중이에요. 기본 기록은 위에서 먼저 볼 수 있어요.' : '대화 거리를 만드는 중이에요.'}</Text>
      </View>
    );
  }
  if (analysis.status === 'FAILED') {
    return (
      <View style={sr.failed}>
        <Text style={sr.body}>분석을 만들지 못했어요. 기록은 그대로 있어요.</Text>
        {onRetry && (
          <Pressable accessibilityRole="button" onPress={onRetry} style={sr.retry}>
            <Text style={sr.retryText}>분석 다시 시도</Text>
          </Pressable>
        )}
      </View>
    );
  }
  if (analysis.status === 'SKIPPED' && personal) {
    return <Text style={sr.empty}>이번에는 아이가 이야기 중에 따로 한 말이 없어서 찾은 생각이 없어요. 아래 질문으로 함께 이야기해 보세요.</Text>;
  }
  return null;
}

function TalkCards({
  analysis,
  storyPackage,
  isWide,
}: {
  analysis: ReportAnalysis | null | undefined;
  storyPackage: StoryRuntimePackage;
  isWide: boolean;
}) {
  if (!analysis || (analysis.cards.length === 0 && analysis.commonScenes.length === 0)) return null;
  return (
    <View style={[sr.cards, isWide && sr.cardsWide]}>
      {analysis.cards.map((card) => (
        <View key={card.key} style={[sr.card, isWide ? sr.cardWide : sr.cardNarrow]}>
          <Text style={sr.cardEyebrow}>아이가 남긴 말에서</Text>
          <Text style={sr.cardHeadline}>{card.headline}</Text>
          {card.acknowledge ? <SayLine label="먼저 받아주기" text={card.acknowledge} tone="soft" /> : null}
          <SayLine label="처음 꺼낼 말" text={card.openingLine} tone="lead" />
          <FollowUpList followUps={card.followUps} />
        </View>
      ))}
      {analysis.commonScenes.map((scene) => {
        const sceneNo = sceneNumberOf(storyPackage, scene.sceneId);
        return (
          <View key={scene.sceneId} style={[sr.card, sr.commonCard, isWide ? sr.cardWide : sr.cardNarrow]}>
            <Text style={sr.cardEyebrow}>
              이 장면으로 나눌 수 있는 이야기{sceneNo ? ` · ${sceneNo}화 ${sceneTitleOf(storyPackage, scene.sceneId)}` : ''}
            </Text>
            <SayLine label="처음 꺼낼 말" text={scene.openingLine} tone="lead" />
            <FollowUpList followUps={scene.followUps} />
          </View>
        );
      })}
    </View>
  );
}

/** 부모가 아이에게 건넬 말 - "처음 꺼낼 말"은 카드에서 가장 먼저 눈에 들어오도록 색 상자로 둔다. */
function SayLine({ label, text, tone }: { label: string; text: string; tone: 'lead' | 'soft' }) {
  return (
    <View style={[sr.say, tone === 'lead' ? sr.sayLead : sr.saySoft]}>
      <Text style={[sr.sayLabel, tone === 'lead' && sr.sayLabelLead]}>{label}</Text>
      <Text style={[sr.sayText, tone === 'lead' && sr.sayTextLead]}>“{text}”</Text>
    </View>
  );
}

/** 이어서 골라 쓸 질문 - 갈래 표시를 질문 위 한 줄에 두어 질문 글이 늘 같은 왼쪽 선에서 시작한다. */
function FollowUpList({ followUps }: { followUps: ReportFollowUp[] }) {
  if (followUps.length === 0) return null;
  return (
    <View style={sr.followUps}>
      <Text style={sr.followUpsLabel}>아이 반응에 따라 이어서</Text>
      {followUps.map((followUp) => (
        <View key={followUp.text} style={sr.followUp}>
          <Tag label={FOLLOW_UP_LABEL[followUp.type] ?? followUp.type} />
          <Text style={sr.followUpText}>{followUp.text}</Text>
        </View>
      ))}
    </View>
  );
}

/** 반 수업에서 실제로 진행된 이야기 - 질문 지점마다 실행된 행동이나 원래 이야기. 아이 말은 넣지 않는다. */
function ProgressedStory({
  storyPackage,
  turns,
  changes,
  isWide,
}: {
  storyPackage: StoryRuntimePackage;
  turns: PlayTurn[];
  changes: ReturnType<typeof storyChanges>;
  isWide: boolean;
}) {
  const anchors = storyPackage.manifest.questionAnchors.filter((anchor) =>
    turns.some((turn) => turn.sceneId === anchor.sceneId) || changes.some((change) => change.sceneId === anchor.sceneId),
  );
  if (anchors.length === 0) {
    return <Text style={sr.empty}>이번 수업은 원래 이야기대로 진행됐어요.</Text>;
  }
  return (
    <>
      {anchors.map((anchor) => {
        const change = changes.find((candidate) => candidate.sceneId === anchor.sceneId);
        const talked = turns.some((turn) => turn.sceneId === anchor.sceneId && turn.role === 'CHILD');
        const imageId = change?.resultVisualId ?? storyPackage.reportCopy.anchors?.[anchor.id]?.reportImageAssetId ?? null;
        const text = change
          ? (change.summary ?? change.meaning)
          : talked
            ? '큐돌이와 이야기를 나눈 뒤 이야기가 이어졌어요.'
            : '이 장면은 원래 이야기대로 이어졌어요.';
        return (
          <View key={anchor.id} style={[sr.change, isWide && sr.changeWide]}>
            {imageId ? (
              <Image
                source={storyPackage.illustrationForAssetId(imageId)}
                style={[sr.thumb, isWide && sr.thumbWide]}
                resizeMode="cover"
                accessibilityLabel={sceneTitleOf(storyPackage, anchor.sceneId)}
              />
            ) : null}
            <View style={sr.changeText}>
              <Text style={sr.strong}>
                {sceneNumberOf(storyPackage, anchor.sceneId)}화 · {sceneTitleOf(storyPackage, anchor.sceneId)}
              </Text>
              <Text style={sr.body}>{text}</Text>
            </View>
          </View>
        );
      })}
    </>
  );
}

/** 교사 메모를 읽기 전용으로 - 관리자 화면이나 편집기가 없을 때. */
export function TeacherNoteView({ note, showInternal }: { note: TeacherNote | null | undefined; showInternal: boolean }) {
  if (!note || (!note.forParents && !(showInternal && note.internal))) {
    return <Text style={sr.empty}>아직 남긴 메모가 없어요.</Text>;
  }
  return (
    <View style={sr.memoBox}>
      {showInternal && note.internal ? (
        <View style={sr.tagRow}>
          <Tag label="나만 보기" />
          <Text style={sr.body}>{note.internal}</Text>
        </View>
      ) : null}
      {note.forParents ? (
        <View style={sr.tagRow}>
          <Tag label="보호자에게 공유" />
          <Text style={sr.body}>{note.forParents}</Text>
        </View>
      ) : null}
    </View>
  );
}

// 아이 줄은 보라(키 컬러), 등장인물 줄은 하늘색 - 리포트 팔레트(RP)를 쓴다. 하늘색 바탕 위 글자는 Neutral 700.
const CHILD_TINT = RP.purple50;
const CHILD_RULE = RP.purple500;
const CHILD_LABEL = RP.purple500;
const CHARACTER_TINT = RP.sky50;
const CHARACTER_RULE = RP.sky300;
const TAG_BACKGROUND = RP.neutral100;
const TAG_TEXT = RP.neutral700;
// '열기'·'이유 보기' 같은 눌리는 글자 - 본문 회색과 구분되는 보라(흰 바탕 6.94:1).
const ACCENT = RP.purple500;
const LEAD_BACKGROUND = RP.yellow50;
const LEAD_BORDER = RP.yellow200;

// 보호자가 태블릿으로 읽는 화면 - 본문 16px·줄간격 26px을 기준으로 두고, 보조 글도 14px 밑으로 내리지 않는다.
const sr = StyleSheet.create({
  stack: { gap: 24 },
  lead: { color: RP.neutral900, fontSize: 17, lineHeight: 26, fontWeight: storybookTheme.type.weight.semibold },
  askedGroup: { gap: 8 },
  askedLabel: { color: RP.neutral500, fontSize: storybookTheme.type.sm, lineHeight: 20, fontWeight: storybookTheme.type.weight.bold },
  panelNarrow: { padding: 24, borderRadius: 24 },
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  sectionNo: { width: 40, height: 40, borderRadius: 20, backgroundColor: RP.neutral800, alignItems: 'center', justifyContent: 'center' },
  sectionNoText: { ...RT.caption, color: RP.white },
  sectionTitle: { flexShrink: 1 },
  sectionBody: { gap: 16, marginTop: 6 },
  body: { color: RP.neutral800, fontSize: storybookTheme.type.md, lineHeight: 26 },
  strong: { color: RP.neutral900, fontSize: storybookTheme.type.md, lineHeight: 26, fontWeight: storybookTheme.type.weight.bold },
  muted: { color: RP.neutral500, fontSize: storybookTheme.type.sm, lineHeight: 21 },
  empty: { color: RP.neutral500, fontSize: storybookTheme.type.md, lineHeight: 26 },
  memo: { color: RP.neutral800, fontSize: storybookTheme.type.md, lineHeight: 26 },
  memoBox: { gap: 8 },
  pressed: { opacity: 0.85 },
  tag: { alignSelf: 'flex-start', borderRadius: 999, backgroundColor: TAG_BACKGROUND, paddingHorizontal: 10, paddingVertical: 3 },
  tagText: { color: TAG_TEXT, fontSize: storybookTheme.type.xs, lineHeight: 16, fontWeight: storybookTheme.type.weight.semibold },
  tagRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },

  // ② 장면 카드
  sceneGrid: { gap: 14 },
  sceneGridWide: { gap: 16 },
  sceneCard: {
    borderRadius: 18,
    borderWidth: 1,
    borderColor: RP.neutral200,
    backgroundColor: RP.neutral50,
    padding: 14,
    gap: 14,
  },
  sceneCardWide: { flexDirection: 'row', alignItems: 'flex-start', padding: 18, gap: 20 },
  sceneCardHover: { borderColor: CHARACTER_RULE },
  sceneImage: { width: '100%', aspectRatio: 16 / 10, borderRadius: 12, backgroundColor: RP.neutral100 },
  sceneImageWide: { width: 220 },
  sceneBody: { flex: 1, minWidth: 0, gap: 12 },
  sceneTitle: { color: RP.neutral900, fontSize: 17, lineHeight: 24, fontWeight: storybookTheme.type.weight.bold },
  pair: { gap: 6 },
  openRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
  openText: { color: ACCENT, fontSize: storybookTheme.type.sm, lineHeight: 20, fontWeight: storybookTheme.type.weight.bold },

  // 대화 한 줄
  line: { borderLeftWidth: 4, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 10, gap: 4 },
  childLine: { backgroundColor: CHILD_TINT, borderLeftColor: CHILD_RULE },
  characterLine: { backgroundColor: CHARACTER_TINT, borderLeftColor: CHARACTER_RULE },
  who: { fontSize: storybookTheme.type.sm, lineHeight: 18, fontWeight: storybookTheme.type.weight.bold },
  childWho: { color: CHILD_LABEL },
  characterWho: { color: TAG_TEXT },
  lineText: { color: RP.neutral900, fontSize: storybookTheme.type.md, lineHeight: 25 },
  lineTextLarge: { fontSize: 18, lineHeight: 29 },
  systemRow: { alignItems: 'center', paddingVertical: 2 },
  systemText: {
    color: RP.neutral500,
    fontSize: storybookTheme.type.sm,
    lineHeight: 20,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: RP.neutral200,
    paddingHorizontal: 12,
    paddingVertical: 3,
    textAlign: 'center',
  },

  // 장면 대화 전체 보기
  scrim: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    zIndex: storybookTheme.zIndex.overlay,
    ...modalBackdropStyle,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  scrimNarrow: { padding: 0, justifyContent: 'flex-end' },
  sheet: {
    width: '100%',
    maxWidth: 760,
    maxHeight: '90%',
    ...modalSurfaceStyle,
    overflow: 'hidden',
  },
  sheetNarrow: { maxHeight: '92%', borderBottomLeftRadius: 0, borderBottomRightRadius: 0 },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: RP.neutral200,
  },
  sheetThumb: { width: 88, aspectRatio: 16 / 10, borderRadius: 10, backgroundColor: RP.neutral100 },
  sheetHeading: { flex: 1, minWidth: 0, gap: 2 },
  sheetEyebrow: { color: RP.neutral500, fontSize: storybookTheme.type.sm, fontWeight: storybookTheme.type.weight.semibold },
  sheetTitle: { color: RP.neutral900, fontSize: 20, lineHeight: 27, fontWeight: storybookTheme.type.weight.bold },
  closeButton: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: TAG_BACKGROUND },
  sheetScroll: { flexGrow: 0 },
  sheetLines: { padding: 20, gap: 12 },

  // ③ 바뀐 이야기·반 수업 진행
  thumb: { width: '100%', aspectRatio: 16 / 10, borderRadius: 12, backgroundColor: RP.neutral100 },
  thumbWide: { width: 200 },
  change: { gap: 12 },
  changeWide: { flexDirection: 'row', alignItems: 'flex-start', gap: 20 },
  changeText: { flex: 1, gap: 6, minWidth: 0 },

  // ④ 관심과 생각
  observation: { borderLeftWidth: 4, borderLeftColor: TAG_TEXT, paddingLeft: 16, paddingVertical: 2, gap: 10 },
  observationText: { color: RP.neutral900, fontSize: 17, lineHeight: 26, fontWeight: storybookTheme.type.weight.bold },
  evidence: { gap: 4 },
  evidenceLabel: { color: RP.neutral500, fontSize: storybookTheme.type.sm, fontWeight: storybookTheme.type.weight.semibold },
  evidenceQuote: { color: RP.neutral800, fontSize: storybookTheme.type.md, lineHeight: 25 },
  reasonToggle: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 40,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: CHARACTER_RULE,
    paddingHorizontal: 14,
  },
  reasonToggleText: { color: ACCENT, fontSize: storybookTheme.type.sm, fontWeight: storybookTheme.type.weight.bold },
  chevronOpen: { transform: [{ rotate: '180deg' }] },
  reasonBox: { borderRadius: 12, backgroundColor: CHARACTER_TINT, padding: 14 },

  failed: { gap: 8, alignItems: 'flex-start' },
  retry: { borderRadius: 999, borderWidth: 1, borderColor: TAG_TEXT, paddingHorizontal: 16, paddingVertical: 8 },
  retryText: { color: TAG_TEXT, fontSize: storybookTheme.type.sm, fontWeight: storybookTheme.type.weight.semibold },

  // ⑤ 함께 이야기할 카드
  cards: { gap: 14 },
  cardsWide: { flexDirection: 'row', flexWrap: 'wrap', gap: 16 },
  card: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: RP.neutral200,
    backgroundColor: RP.neutral50,
    padding: 18,
    gap: 12,
  },
  cardWide: { flexBasis: '48%', flexGrow: 1 },
  cardNarrow: { padding: 14 },
  commonCard: { backgroundColor: RP.white },
  cardEyebrow: { color: RP.neutral500, fontSize: storybookTheme.type.sm, lineHeight: 20 },
  cardHeadline: { color: RP.neutral900, fontSize: 17, lineHeight: 26, fontWeight: storybookTheme.type.weight.bold },
  say: { borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, gap: 4 },
  sayLead: { backgroundColor: LEAD_BACKGROUND, borderWidth: 1, borderColor: LEAD_BORDER },
  saySoft: { backgroundColor: CHARACTER_TINT },
  sayLabel: { color: TAG_TEXT, fontSize: storybookTheme.type.sm, fontWeight: storybookTheme.type.weight.bold },
  sayLabelLead: { color: RP.purple500 },
  sayText: { color: RP.neutral800, fontSize: storybookTheme.type.md, lineHeight: 26 },
  sayTextLead: { color: RP.neutral900, fontWeight: storybookTheme.type.weight.semibold },
  followUps: { gap: 14, marginTop: 2 },
  followUpsLabel: { color: RP.neutral500, fontSize: storybookTheme.type.sm, fontWeight: storybookTheme.type.weight.semibold },
  followUp: { gap: 6 },
  followUpText: { color: RP.neutral800, fontSize: storybookTheme.type.md, lineHeight: 26 },

  // 선생님 표
  tableHead: { paddingBottom: 8, borderBottomWidth: 2, borderBottomColor: RP.neutral200 },
  tableHeadText: { color: RP.neutral500, fontSize: storybookTheme.type.sm, lineHeight: 20, fontWeight: storybookTheme.type.weight.bold },
  tableRow: { gap: 10, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: RP.neutral200 },
  tableRowWide: { flexDirection: 'row', alignItems: 'flex-start', gap: 20 },
  tableRowLast: { borderBottomWidth: 0 },
  tableScene: { color: RP.neutral900, fontSize: storybookTheme.type.md, lineHeight: 24, fontWeight: storybookTheme.type.weight.bold },
  tableSceneCol: { width: 150, flexShrink: 0 },
  tableTalkCol: { flex: 2, minWidth: 0 },
  tableResultCol: { flex: 1, minWidth: 0 },
  tableCell: { gap: 6 },
  tableLabel: { color: RP.neutral500, fontSize: storybookTheme.type.sm, lineHeight: 20, fontWeight: storybookTheme.type.weight.semibold },
  tableLine: { borderLeftWidth: 3, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 7, gap: 2 },
  tableLineText: { color: RP.neutral900, fontSize: storybookTheme.type.md, lineHeight: 24 },
  tableNarration: {
    color: RP.neutral500,
    fontSize: storybookTheme.type.sm,
    lineHeight: 22,
    fontStyle: 'italic',
    paddingHorizontal: 15,
  },
  tableResult: { color: RP.neutral800, fontSize: storybookTheme.type.md, lineHeight: 25 },
});
