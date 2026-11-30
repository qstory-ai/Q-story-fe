import { useEffect, useReducer } from 'react';
import { StyleSheet } from 'react-native';
import { useLocation, useNavigate, useParams } from 'react-router-dom';

import { libraryPathForAuth, useAuth } from '@/entities/auth';
import { ActivitySaveError, useSaveStoryActivity } from '@/features/save-story-activity';
import { KidCircleButton, KidCtaButton, KidScope, KidTopBar } from '@/shared/ui';

import { activityPath, createRobotState, isInterviewStep, robotPayload, robotReducer, type RobotStart } from '../model/flow';
import { CERT_FIELDS, COPY } from '../model/script';
import { useRobotChildName } from '../model/use-robot-child-name';
import { InterviewScreen, ReviewChip } from './interview-screen';
import { PauseOverlay } from './pause-overlay';
import { BuildingScreen, CertificateScreen, ConfirmButtons, DoneScreen, LabCardScreen, PickScreen, SheetScreen } from './screens';

/** 만드는 중 화면을 보여 주는 시간. 실제 생성이 붙으면 그 응답으로 바꾼다. */
const BUILDING_MS = 2600;

export type ActivityRobotPageProps = {
  /** 'pick'이면 활동 고르기(01)부터, 기본은 소개(02)부터 시작한다. */
  startAt?: RobotStart;
  /** "도와줘!" 큐돌이를 눌렀을 때. 시안에 도움말 화면이 없어 밖에서 받는다. */
  onHelp?: () => void;
  /** "활동지 읽어줘"를 눌렀을 때. 읽어 주기(TTS)는 아직 붙이지 않았다. */
  onReadAloud?: () => void;
};

/**
 * 독후활동 「로봇 만들기」(피그마 1193:4490, 13장).
 * 큐돌이가 생김새·하는 일·이유를 차례로 묻고 답을 설계 노트에 모아 활동지와 자격증을 보여 준다.
 */
export function ActivityRobotPage({ startAt = 'intro', onHelp, onReadAloud }: ActivityRobotPageProps) {
  const { storyId } = useParams<{ storyId: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const { state: auth } = useAuth();
  const { name: childName, isGroup } = useRobotChildName(location.search);
  const [state, dispatch] = useReducer(robotReducer, startAt, createRobotState);
  const { step, paused } = state;

  // 활동을 마치면 선택한 아이의 설계 노트를 저장하고 실패 시 다시 시도할 수 있게 한다.
  const activitySave = useSaveStoryActivity(storyId, 'ROBOT', new URLSearchParams(location.search).get('childId'));
  const { save: saveActivity } = activitySave;
  useEffect(() => {
    if (step === 'done') saveActivity(robotPayload(state));
  }, [step, state, saveActivity]);

  const goLibrary = () => navigate(libraryPathForAuth(auth));

  useEffect(() => {
    // 멈춘 동안에는 넘어가지 않게 타이머를 걸지 않는다.
    if (step !== 'building' || paused) return undefined;
    const timer = setTimeout(() => dispatch({ type: 'built' }), BUILDING_MS);
    return () => clearTimeout(timer);
  }, [step, paused]);

  const onPickStart = () => {
    if (state.selected === 'robot') {
      dispatch({ type: 'start' });
      return;
    }
    // 다른 활동은 그 활동 페이지로 보낸다. 주소에 이야기 id가 없으면 갈 곳이 없어 서재로 간다.
    if (storyId) navigate(activityPath(storyId, state.selected, location.search));
    else goLibrary();
  };

  return (
    <KidScope style={styles.root}>
      <ActivitySaveError result={activitySave} />
      {step === 'pick' ? (
        <PickScreen selected={state.selected} onSelect={(id) => dispatch({ type: 'select', id })} onStart={onPickStart} />
      ) : null}
      {step === 'intro' ? (
        <LabCardScreen
          heading={COPY.introHeading}
          text={COPY.introText(childName, isGroup)}
          textSize={44}
          tag={COPY.labTag}
          cta={<KidCtaButton label={COPY.start} onPress={() => dispatch({ type: 'start' })} />}
        />
      ) : null}
      {isInterviewStep(step) ? <InterviewScreen state={state} dispatch={dispatch} onHelp={onHelp} /> : null}
      {step === 'building' ? <BuildingScreen /> : null}
      {step === 'sheet' ? <SheetScreen onRead={() => onReadAloud?.()} onDone={() => dispatch({ type: 'sheetDone' })} /> : null}
      {step === 'confirm' ? (
        <LabCardScreen heading={COPY.labTag} text={COPY.confirmText} textSize={46}>
          <ConfirmButtons onKeep={() => dispatch({ type: 'keep' })} onFix={() => dispatch({ type: 'fix' })} />
        </LabCardScreen>
      ) : null}
      {step === 'certificate' ? <CertificateScreen fields={CERT_FIELDS} onReceive={() => dispatch({ type: 'receive' })} /> : null}
      {step === 'done' ? <DoneScreen onLibrary={goLibrary} /> : null}

      <KidTopBar
        left={<KidCircleButton icon="home" label="서재로 가기" onPress={goLibrary} />}
        center={step === 'review' ? <ReviewChip /> : undefined}
        right={<KidCircleButton icon="pause" label="일시정지" onPress={() => dispatch({ type: 'pause' })} />}
      />

      {paused ? <PauseOverlay onResume={() => dispatch({ type: 'resume' })} onLibrary={goLibrary} /> : null}
    </KidScope>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, overflow: 'hidden' },
});
