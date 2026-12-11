import { useTrialSession, useTrialCheckpoint } from '@/entities/trial-session';
import { activityCardPayload, activityGuideVoice, activityNoteContext } from '@/entities/story-activity';
import { useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { Image, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocation, useNavigate, useParams } from 'react-router-dom';

import { useAuth } from '@/entities/auth';
import { qaPath, useQaSession, useQaCurrentStep } from '@/shared/qa';
import { robotQaState } from '../model/qa';
import { useActivityExit, useGoHome } from '@/features/reading-flow';
import { useChildren } from '@/entities/child';
import { pickCopy } from '@/entities/story-activity';
import { downloadActivityWork, SavedActivities, useActivityWork } from '@/features/activity-work';
import { useActivityQuestion } from '@/features/activity-question';
import { useGuideVoice, useLoadingGuideVoice } from '@/features/narrate-story';
import { useActivityConversation } from '@/features/record-question';
import { ActivitySaveError, useSaveStoryActivity } from '@/features/save-story-activity';
import { KidChoiceButton, KidCtaButton, KidScope, KidWebIconButton, KidWebTopBar, kidColor } from '@/shared/ui';
import { useCredentialPhoto } from '@/widgets/credential';

import { activityPath, canSpeak, generatingRows, generatingStep, isInterviewStep, robotAnswers, robotHistory, robotPayload, robotReducer, type RobotStart } from '../model/flow';
import { COPY, pickActivities, robotCopy, robotCredential } from '../model/script';
import { useRobotChildName } from '../model/use-robot-child-name';
import { useRobotHelp } from '../model/use-robot-help';
import { RobotCertificatePhoto } from './robot-certificate-photo';
import { InterviewScreen, ReviewChip } from './interview-screen';
import { PauseOverlay } from './pause-overlay';
import { RobotCopyContext } from './robot-copy';
import { robotIcon } from './tokens';
import { ConfirmButtons, DoneScreen, GeneratingScreen, LabCardScreen, PickScreen, SheetScreen } from './screens';

export type ActivityRobotPageProps = {
  /** 'pick'이면 활동 고르기(01)부터, 기본은 소개(02)부터 시작한다. */
  startAt?: RobotStart;
  /** "도와줘!" 큐돌이를 눌렀을 때 따로 할 일. 없으면 서버 힌트(robot-hints) 카드를 연다. */
  onHelp?: () => void;
  /** 활동지 낭독을 별도로 제공할 때. 기본은 실제 TTS API를 사용한다. */
  onReadAloud?: () => void;
};

/**
 * 독후활동 「로봇 만들기」(피그마 1193:4490, 13장).
 * 큐돌이가 생김새·하는 일·이유를 차례로 묻고 답을 설계 노트에 모아 활동지와 자격증을 보여 준다.
 */
export function ActivityRobotPage(props: ActivityRobotPageProps) {
  const { storyId } = useParams<{ storyId: string }>();
  const { search } = useLocation();
  const { state: auth } = useAuth();
  const { selectedChild } = useChildren();
  const userId = auth.status === 'authenticated' ? auth.user.id : auth.status;
  return <RobotActivity key={[storyId, search, userId, selectedChild?.id].join(':')} {...props} />;
}

function RobotActivity({ startAt = 'intro', onHelp, onReadAloud }: ActivityRobotPageProps) {
  const qa = useQaSession();
  const trial = useTrialSession();
  const [initial] = useState(() => robotQaState(qa, startAt));
  const exit = useActivityExit();
  const goHome = useGoHome(exit.home);
  const { storyId } = useParams<{ storyId: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const { state: auth } = useAuth();
  const { name: childName, isGroup } = useRobotChildName(location.search);
  const [state, dispatch] = useReducer(robotReducer, trial?.read('ROBOT', 'state', initial.state) ?? initial.state);
  useTrialCheckpoint('ROBOT', { state });
  const { stage: step, paused } = state;
  useQaCurrentStep('robot', step, state.question, `${step}:${state.question + 1}`);
  // 서버가 질문과 함께 알려 준 큐돌이 목소리. 받기 전에는 활동 정보의 안내자 화자로 읽는다.
  const [questionVoice, setQuestionVoice] = useState<string | null>(null);
  const work = useActivityWork(storyId, 'ROBOT', initial.work);
  const generatedNotes = useRef(work.work ? JSON.stringify(robotAnswers(state)) : '');
  const answersKey = JSON.stringify(robotAnswers(state));
  const generatedWork = work.work;
  const { generate } = work;
  // 안내 글은 activity-context로 받은 DB 활동 문구(ROBOT · PICK). 받기 전에는 기본 문구다.
  const content = work.context?.content ?? null;
  const copy = useMemo(() => robotCopy(content, { childName, isGroup }), [content, childName, isGroup]);
  const pick = useMemo(() => pickCopy(content), [content]);
  const { designer } = copy;
  const { children, selectedChild } = useChildren();
  const params = new URLSearchParams(location.search);
  const requestedChildId = params.get('childId');
  const child = requestedChildId ? children.find(value => value.id === requestedChildId) : selectedChild;
  const parentChildId = auth.status === 'authenticated' && auth.user.role === 'PARENT' ? child?.id : undefined;
  const tutorStudentId = params.get('tutorStudentId') ?? undefined;
  const lessonId = params.get('lessonId') ?? undefined;
  const attribution = useMemo(() => ({ childId: parentChildId, tutorStudentId, lessonId }), [parentChildId, tutorStudentId, lessonId]);
  const photoStorage = useCredentialPhoto({ child: parentChildId ? child : null, tutorStudentId, lessonId });

  // 작품과 함께 자격증을 받는다. 이름 칸(owner)과 아이 정보를 같이 보내야 서재 자격증 모음에 그 아이 몫으로 남는다.
  const workExtra = useMemo(() => ({ ...attribution, owner: designer }), [attribution, designer]);
  useEffect(() => {
    if (step !== 'sheet' || generatedNotes.current === answersKey) return;
    generatedNotes.current = answersKey;
    void generate((JSON.parse(answersKey) as string[]).filter(Boolean), workExtra);
  }, [step, answersKey, generate, workExtra]);
  const question = useActivityQuestion({ record: { ...attribution, sessionId: work.sessionId }, storyId, activity: 'ROBOT', topic: copy.questions[state.question].topic,
    notes: robotAnswers(state), slot: `${state.question}:${state.promptRound}`,
    participantKey: [auth.status === 'authenticated' ? auth.user.id : auth.status, child?.id, location.search].join(':'),
    enabled: step === 'ask' && !paused && !state.noteOpen && !state.adding,
    onQuestion: (text, speakerId) => {
      dispatch({ type: 'question', text });
      if (speakerId) setQuestionVoice(speakerId);
    },
  });
  const conversation = useActivityConversation({
    storyId, activity: 'ROBOT', history: robotHistory(state),
    voiceSpeakerId: activityGuideVoice(work.context),
    robot: { topic: copy.questions[state.question].topic, notes: robotAnswers(state).map(note => activityNoteContext([note], 1, 722)[0] ?? '') },
    state, dispatch, canSpeak: canSpeak(state), autoSubmitVoice: !state.noteOpen,
    attribution, sessionId: work.sessionId,
  });

  // 활동을 마치면 선택한 아이의 설계 노트를 저장하고 실패 시 다시 시도할 수 있게 한다.
  const activitySave = useSaveStoryActivity(storyId, 'ROBOT', new URLSearchParams(location.search).get('childId'));
  const { save: saveActivity } = activitySave;
  useEffect(() => {
    if (step === 'done') saveActivity(activityCardPayload({ ...robotPayload(state, designer, copy), work: generatedWork, sessionId: work.sessionId }));
  }, [step, state, designer, copy, generatedWork, work.sessionId, saveActivity]);

  const { finish: finishWork } = work;
  useEffect(() => { if (step === 'done' && generatedWork) void finishWork(); }, [step, generatedWork, finishWork]);

  const help = useRobotHelp(storyId, { topic: copy.questions[state.question].topic, question: step === 'review' ? copy.moreTalkPrompt : state.prompt || copy.questions[state.question].ask,
    notes: robotAnswers(state), ...attribution });

  // 09 만드는 중. 글을 받는 동안(설계 노트 정리)과 그림 작업이 끝날 때까지(로봇 그리기 · 활동지 꾸미기) 보여 준다.
  // 그림이 90초 넘게 걸리면 활동지를 먼저 보여 주고 그림은 활동지 안에서 계속 기다린다.
  const requesting = work.status === 'generating' || (work.status === 'idle' && !generatedWork);
  const imageJob = work.status === 'ready' && generatedWork?.imageJobId && !generatedWork.imageUrl && work.imageWaiting ? generatedWork.imageJobId : null;
  const [cappedJob, setCappedJob] = useState<string | null>(null);
  useEffect(() => {
    if (!imageJob) return;
    const timer = setTimeout(() => setCappedJob(imageJob), 90_000);
    return () => clearTimeout(timer);
  }, [imageJob]);
  const loading = requesting || (Boolean(imageJob) && cappedJob !== imageJob);
  // 만드는 중 안내는 따로 읽는다. 로딩이 일찍 끝나도 안내를 다 들려준 뒤(최대 10초) 활동지로 넘어간다(QA 12-07).
  const { showLoading: making } = useLoadingGuideVoice({
    storyId, speakerId: activityGuideVoice(work.context), text: copy.generatingText.replaceAll('\n', ' '), loading: step === 'sheet' && loading,
    active: !paused && !help.open && !work.reading && !state.noteOpen,
  });
  const makingRows = generatingRows(copy.generatingSteps, generatingStep(requesting, work.imageProgress?.stage));
  const picked = pickActivities(pick).find(item => item.id === state.selected);
  const voiceLine = state.noteOpen || step === 'review' ? copy.reviewChipText
    : step === 'pick' ? picked ? `${picked.title}. ${picked.description}` : pick.pickSubtitle
    : step === 'intro' ? copy.introText
    : step === 'ask' ? state.prompt
    : step === 'heard' ? state.inputMode === 'VOICE' ? '이렇게 들었어. 맞으면 보내 줘! 틀린 말은 고칠 수 있어.' : copy.typeGuide
    : step === 'sheet' ? making ? '' : copy.madeTitle
    : step === 'confirm' ? copy.confirmText
    : step === 'done' ? `${copy.doneTitle} ${copy.doneText}` : '';
  useGuideVoice({
    storyId, speakerId: step === 'ask' ? questionVoice ?? activityGuideVoice(work.context) : activityGuideVoice(work.context),
    text: voiceLine.replaceAll('\n', ' '),
    lineKey: `${step}:${state.noteOpen}:${state.question}:${state.promptRound}:${voiceLine}`,
    active: Boolean(voiceLine) && !paused && !help.open && !work.reading,
  });
  const goLibrary = () => { conversation.cancel(); work.cancel(); help.close(); navigate(exit.path); };
  /** 홈 버튼·덮개의 나가기. 비로그인 체험은 홈페이지로, 그 밖에는 goLibrary와 같은 곳으로 간다. */
  const leaveHome = () => { conversation.cancel(); work.cancel(); help.close(); goHome(); };

  const onPickStart = () => {
    if (state.selected === 'robot') {
      dispatch({ type: 'start' });
      return;
    }
    // 다른 활동은 그 활동 페이지로 보낸다. 주소에 이야기 id가 없으면 갈 곳이 없어 서재로 간다.
    if (storyId) navigate(qa ? qaPath(storyId, state.selected) : activityPath(storyId, state.selected, location.search), { state: location.state });
    else goLibrary();
  };

  return (
    <RobotCopyContext.Provider value={copy}>
    <KidScope style={styles.root}>
      <ActivitySaveError result={activitySave} />
      {step === 'pick' ? (
        <PickScreen copy={pick} selected={state.selected} onSelect={(id) => dispatch({ type: 'select', id })} onStart={onPickStart} />
      ) : null}
      {step === 'intro' ? (
        <LabCardScreen
          heading={copy.introHeading}
          text={copy.introText}
          textSize={44}
          tag={copy.labTag}
          cta={<View style={{ gap: 16 }}><KidCtaButton label={COPY.start} onPress={() => dispatch({ type: 'start' })} /><SavedActivities storyId={storyId} activity="ROBOT" onOpen={value => { work.open(value); dispatch({ type: 'viewSaved' }); }} /></View>}
        />
      ) : null}
      {isInterviewStep(step) ? <InterviewScreen question={question} state={state} dispatch={dispatch} conversation={conversation} help={help} onHelp={onHelp} /> : null}
      {/* 09 활동지 글과 그림을 받는 동안은 만드는 중 화면, 다 받으면 10 로봇 만듦 화면이다. */}
      {/* 요청을 보내기 전 첫 그림(idle)도 만드는 중으로 보여 활동지가 잠깐 비어 보이지 않게 한다. */}
      {step === 'sheet' && making ? <GeneratingScreen rows={makingRows} /> : null}
      {step === 'sheet' && !making ? <SheetScreen answers={robotAnswers(state)} title={generatedWork?.title}
        imageUrl={generatedWork?.imageUrl} imageMessage={work.imageStatus || work.error}
        onRead={onReadAloud ?? (() => void work.read(`${generatedWork?.title || copy.robotName}. ${robotAnswers(state).map((answer, index) => `${copy.questions[index].stepLabel}. ${answer}`).join('. ')}`))}
        error={work.error}
        readLabel={work.reading ? '읽기 멈추기' : COPY.sheetRead}
        onGenerate={() => void work.generate(robotAnswers(state).filter(Boolean), workExtra)}
        onDownload={() => downloadActivityWork(generatedWork ?? { title: copy.robotName, body: robotAnswers(state).join('\n\n'), imageJobId: null }, designer)} generating={work.status === 'generating'}
        onCheckImage={generatedWork?.imageJobId && !generatedWork.imageUrl ? work.retryImage : undefined}
        onDone={() => { work.pause(); dispatch({ type: 'sheetDone' }); }} /> : null}
      {step === 'saved' && generatedWork ? <ScrollView contentContainerStyle={{ padding: 30, paddingTop: 130, gap: 20, backgroundColor: kidColor.ivory }}>
        {generatedWork.imageUrl ? <Image source={{ uri: generatedWork.imageUrl }} accessibilityLabel={copy.imageLabel} style={{ width: '100%', height: 300 }} resizeMode="contain" /> : null}
        <Text style={{ fontSize: 28, fontWeight: '800' }}>{generatedWork.title}</Text><Text style={{ fontSize: 20, lineHeight: 32 }}>{generatedWork.body}</Text>
        {work.error ? <Text accessibilityLiveRegion="assertive" style={{ fontSize: 18, color: kidColor.neutral900 }}>{work.error}</Text> : null}
        <KidChoiceButton label={work.reading ? '읽기 멈추기' : '활동지 읽어줘'} onPress={() => void work.read(`${generatedWork.title}. ${generatedWork.body}`)} /><KidChoiceButton label="PDF로 저장 / 인쇄" icon={robotIcon('icon-bg-download')} tone="white" onPress={() => downloadActivityWork(generatedWork, designer)} /><KidChoiceButton label={exit.label} onPress={goLibrary} />
      </ScrollView> : null}
      {step === 'confirm' ? (
        <LabCardScreen heading={copy.labTag} text={copy.confirmText} textSize={46} lab>
          <ConfirmButtons onKeep={() => dispatch({ type: 'keep' })} onFix={() => dispatch({ type: 'fix' })} />
        </LabCardScreen>
      ) : null}
      {step === 'certificate' ? <RobotCertificatePhoto storyId={storyId} speakerId={activityGuideVoice(work.context)} paused={paused} storage={photoStorage} credential={robotCredential(generatedWork?.credential, designer, copy.robotName, copy)} photoLabel={`${designer} 사진`} onReceive={() => dispatch({ type: 'receive' })} /> : null}
      {step === 'done' ? <DoneScreen onLibrary={goLibrary} /> : null}

      {/* 홈 버튼 하나만 둔다. 활동 중에는 바로 나가지 않고 이어하기/마치기 덮개를 띄운다. 예전엔 홈(바로 나감)과 일시정지(덮개)가 따로 있어 겹쳤다(QA 12-02). */}
      <KidWebTopBar
        left={<KidWebIconButton icon="home" label={exit.home.label} onPress={() => {
          if (['pick', 'intro', 'saved', 'done'].includes(step)) { leaveHome(); return; }
          work.pause(); conversation.pause(); help.close();
        }} />}
        center={step === 'review' ? <ReviewChip /> : undefined}
      />

      {paused ? <PauseOverlay onResume={() => dispatch({ type: 'resume' })} onLibrary={leaveHome} /> : null}
    </KidScope>
    </RobotCopyContext.Provider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, overflow: 'hidden' },
});
