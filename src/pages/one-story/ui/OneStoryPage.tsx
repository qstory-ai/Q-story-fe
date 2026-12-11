import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { ScrollView, View } from 'react-native';

import { SafeAreaView, ThemeModeProvider } from '@/shared/ui';
import type { StoryRuntimePackage } from '@/entities/story';
import type { PlayEntrySource, PlaySetting } from '@/entities/play-session';
import { useTrialSession, type TrialResult } from '@/entities/trial-session';
import { toReadingActivity } from '@/widgets/session-report';
import { CompletionSurveyModal } from '@/features/completion-survey-modal';
import { StoryReadingGate } from '@/features/reading-flow';
import { useQaRuntime, useQaSession } from '@/shared/qa';

import { useDialogue, useOneStoryRuntime } from '../model';
import { qaReaderStep } from '../model/qa';
import {
  loadTextScale,
  nextTextScale,
  ReaderTextScaleContext,
  saveTextScale,
  textScaleFactor,
} from '../lib/reader-text-scale';
import { ChapterSidebar } from './chapter-sidebar';
import { ConversationSavedToast } from './conversation-saved-toast';
import { DialoguePanel } from './dialogue-panel';
import { HomeMenuModal } from './modals/home-menu-modal';
import { IllustrationBackdrop } from './illustration-backdrop';
import { ResumeModal } from './modals/resume-modal';
import { PlayerCaption, PlayerChrome } from './player-chrome';
import { QuestionInviteSpace } from './question-invite-space';
import { SceneEndSpace } from './scene-end-space';
import { ReaderCard } from './reader-card/reader-card';
import { SceneProgressBar } from './scene-progress-bar';
import { styles } from './styles';
import { TopBar } from './top-bar';

export function OneStoryPage(props: Parameters<typeof StoryReader>[0]) {
  // QA 작업 공간은 독서 전 활동을 따로 확인하므로 곧장 플레이어를 연다.
  const qa = useQaSession();
  if (qa?.activity === 'reading') return <StoryReader {...props} />;
  return <StoryReadingGate storyId={props.storyPackage.storyId}>
    <StoryReader {...props} />
  </StoryReadingGate>;
}

function StoryReader({
  storyPackage,
  tutorStudentId,
  lessonId,
  entry,
  utContext,
  kiosk,
  startSceneId,
}: {
  storyPackage: StoryRuntimePackage;
  /** 선생님이 자신이 등록한 학생과 진행하는 세션일 때만 넘긴다(StoryPlayerRoute 참고). */
  tutorStudentId?: string;
  /** 수업 상세에서 시작한 세션이면 그 수업 id - 완주 기록이 수업과 참여 학생 전원에 연결된다. */
  lessonId?: string;
  /** 홈에서 바로 들어온 재생(Q-36) - use-one-story-runtime의 entry 참고. */
  entry?: 'resume' | 'start';
  /** Q-40 UT - 회차를 시작한 곳과 진행 형태(StoryPlayerRoute가 주소에서 정한다). */
  utContext?: { entrySource?: PlayEntrySource; playSetting?: PlaySetting };
  /** 체험 모드에서 아이가 이름을 눌러 시작한 재생 - use-one-story-runtime의 kiosk 참고. */
  kiosk?: { childName: string; exitPath: string };
  /** 책 상세에서 고른 장(장면 id) - use-one-story-runtime의 startSceneId 참고. */
  startSceneId?: string;
}) {
  // conversationId는 회차 하나 = 하나. runtime의 완주 저장·대화 기록과 chat의 대화 요청이 같은 id를
  // 공유해야 서버가 companion_chat_turn 태그와 대화 줄을 story_completion에 붙일 수 있다. 처음 값만 여기서
  // 만들고, 처음부터 다시 읽기·이어서 읽기로 바뀌는 지금 회차 id는 runtime.sessionId가 갖는다(Q-39).
  const [companionConversationId] = useState(() => crypto.randomUUID());
  const runtime = useOneStoryRuntime(storyPackage, tutorStudentId, companionConversationId, lessonId, entry, utContext, kiosk, startSceneId);
  const {
    isWide,
    isShort,
    isNarrow,
    isCompact,
    isPlaybackDockState,
    isParentReport,
    scene,
    illustration,
  } = runtime;
  const { chaptersOpen, setChaptersOpen } = runtime;
  // QA 작업 공간에서만 지금 어느 단계 화면인지 상단 바에 알린다.
  const qaReportStep = useQaRuntime()?.reportStep;
  // QA 상단 도구 막대 아래 남은 칸만 채운다(화면 높이로 고정하면 아래 자막 카드가 잘린다).
  const qaEmbedded = useQaSession()?.activity === 'reading';
  const qaSceneId = 'sceneId' in runtime.runtimeState ? String(runtime.runtimeState.sceneId) : null;
  const qaStep = qaReaderStep(storyPackage.presentation.scenes, runtime.runtimeState.status, qaSceneId);
  useEffect(() => {
    if (qaStep) qaReportStep?.(qaStep, `${runtime.runtimeState.status}:${qaSceneId ?? ''}`);
  }, [qaReportStep, qaStep, qaSceneId, runtime.runtimeState.status]);
  // 홈 버튼 메뉴(player-chrome) - 여는 동안은 대화 음성도 멈춘다.
  const [playerMenuOpen, setPlayerMenuOpen] = useState(false);
  const dialogue = useDialogue({ runtime, paused: runtime.homeMenuVisible || chaptersOpen || playerMenuOpen });
  // 이야기 중(시작 전·리포트 제외)에는 피그마 플레이어 틀을 쓴다. 시작 화면과 리포트는 예전 상단 바를 그대로 둔다.
  const inStory = runtime.runtimeState.status !== 'idle' && !isParentReport;
  // 체험 후기 뒤 기록 저장 권유(FB-05) 카드 - 방금 읽은 이야기 제목·첫 그림·아이가 처음 남긴 말.
  // 로봇 만들기를 했으면 로봇 이름도 넘겨 설계도 카드를 함께 그린다(리포트 패널과 같은 체험 결과를 읽는다).
  const trial = useTrialSession();
  const trialResults = useSyncExternalStore(trial?.subscribe ?? noSubscribe, () => JSON.stringify(trial?.results() ?? []));
  const robotTitle = useMemo(
    () => (JSON.parse(trialResults) as TrialResult[]).flatMap((row) => toReadingActivity(row) ?? []).find((a) => a.activityType === 'ROBOT')?.title ?? null,
    [trialResults],
  );
  const surveyPreview = useMemo(() => ({
    title: storyPackage.manifest.title,
    imageUri: Object.values(storyPackage.imageAssets)[0]?.uri ?? null,
    childQuestion: runtime.liveTurns.find((turn) => turn.role === 'CHILD' && turn.text?.trim())?.text?.trim() ?? null,
    robotTitle,
  }), [storyPackage, runtime.liveTurns, robotTitle]);
  const closeChapters = useCallback(() => setChaptersOpen(false), [setChaptersOpen]);
  // 글씨 크기(lib/reader-text-scale) - 반 수업은 "크게"로 시작한다. 상단 [글씨] 버튼이 돌아가며 바꾼다.
  const isClassLesson = runtime.isClassLesson;
  const [textScaleKey, setTextScaleKey] = useState(() => loadTextScale(isClassLesson));
  // 대화 패널 실제 높이 - 그림을 그 위 영역에 맞춘다(PC처럼 패널이 낮으면 그림도 크게).
  const [panelHeight, setPanelHeight] = useState<number | null>(null);
  const cycleTextScale = useCallback(() => {
    setTextScaleKey((key) => {
      const next = nextTextScale(key);
      saveTextScale(isClassLesson, next);
      return next;
    });
  }, [isClassLesson]);

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={qaEmbedded ? [styles.safeArea, styles.qaEmbedded] : styles.safeArea}>
      {/* 리더 캔버스만 Semantic Dark 범위(data-theme="dark"). 포털로 뜨는 흰 모달·로딩·오류 화면은 범위 밖이라 밝게 남는다. */}
      <ThemeModeProvider mode="dark" style={styles.app}>
        <ReaderTextScaleContext.Provider value={textScaleFactor(textScaleKey)}>
          <IllustrationBackdrop
            illustration={illustration}
            attempt={runtime.attemptBackdrop}
            // 대화 패널이 아래를 덮는 동안 그림을 패널 위 영역에 맞추고 여백은 흐린 그림으로 채운다.
            // 대화창이 그림 위에 뜨므로 그림은 늘 화면을 채운다.
            fitted={false}
            fitBottomInset={panelHeight}
            hidden={isParentReport}
            accessibilityLabel={`${scene?.title ?? runtime.storyPackage.manifest.title} 삽화`}
          />
          <View
            style={[
              styles.imageShade,
              // 읽는 동안은 그림을 어둡게 덮지 않는다(흰 자막 카드가 글씨를 받친다).
              inStory && isPlaybackDockState && styles.imageShadeNone,
              isParentReport && styles.reportPageBackground,
            ]}
          />

          {/* onOpenChapters를 항상 넘겨도 된다 - TopBar 자신이 이미 같은 조건(idle 아님 && 리포트
              아님)으로 다른 버튼들과 함께 보임/숨김을 판단한다. */}
          {!inStory && (
            <>
              <TopBar
                runtime={runtime}
                dialogue={dialogue}
                onOpenChapters={() => setChaptersOpen(true)}
                textScaleKey={textScaleKey}
                onCycleTextScale={cycleTextScale}
              />
              <SceneProgressBar runtime={runtime} />
            </>
          )}

          <ScrollView
            contentContainerStyle={[
              styles.scrollContent,
              isWide && styles.scrollContentWide,
              isShort && styles.scrollContentShort,
              isPlaybackDockState && styles.scrollContentPlayback,
              isNarrow && !isParentReport && styles.scrollContentNarrow,
              !isPlaybackDockState && styles.scrollContentCentered,
              isShort && !isPlaybackDockState && styles.scrollContentShortCentered,
              isCompact && !isPlaybackDockState && !isParentReport && styles.scrollContentCompact,
              isParentReport && styles.reportScrollContent,
              isParentReport && isWide && styles.reportScrollContentWide,
            ]}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {isPlaybackDockState && (
              <View
                style={[
                  styles.spacer,
                  styles.playbackSpacer,
                  isNarrow && styles.playbackSpacerCompact,
                ]}
              />
            )}
            {!dialogue.open && <ReaderCard runtime={runtime} dialogue={dialogue} />}
          </ScrollView>

          {inStory && !dialogue.open && <PlayerCaption runtime={runtime} dialogue={dialogue} />}
          {inStory && <QuestionInviteSpace runtime={runtime} dialogue={dialogue} />}
          {inStory && <SceneEndSpace runtime={runtime} dialogue={dialogue} />}
          {inStory && <ConversationSavedToast dialogue={dialogue} storyId={storyPackage.storyId} />}
          {inStory && (
            <PlayerChrome
              runtime={runtime}
              menuOpen={playerMenuOpen}
              onMenuOpenChange={setPlayerMenuOpen}
              onOpenChapters={() => void runtime.openStoryChapters()}
              textScaleKey={textScaleKey}
              onCycleTextScale={cycleTextScale}
              // 대화창·질문 카드가 떠 있는 동안은 상단 바가 어두운 바탕 뒤에 그림처럼 남는다.
              inert={
                dialogue.open ||
                runtime.isQuestionInvitePlayback ||
                runtime.runtimeState.status === 'awaiting-question' ||
                runtime.sceneEndActive
              }
            />
          )}
          <DialoguePanel
            dialogue={dialogue}
            hidden={runtime.homeMenuVisible || chaptersOpen}
            onHeightChange={setPanelHeight}
          />

          <ChapterSidebar
            runtime={runtime}
            open={chaptersOpen}
            onClose={closeChapters}
          />

          <ResumeModal runtime={runtime} />
          <HomeMenuModal runtime={runtime} />
          <CompletionSurveyModal
            visible={runtime.completionSurveyVisible}
            storyId={storyPackage.storyId}
            onClose={runtime.closeCompletionSurvey}
            preview={surveyPreview}
          />
        </ReaderTextScaleContext.Provider>
      </ThemeModeProvider>
    </SafeAreaView>
  );
}

const noSubscribe = () => () => {};
