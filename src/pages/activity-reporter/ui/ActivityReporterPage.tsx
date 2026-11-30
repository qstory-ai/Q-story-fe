import { useCallback, useEffect, useReducer } from 'react';
import { StyleSheet, View } from 'react-native';
import { useLocation, useNavigate, useParams } from 'react-router-dom';

import { libraryPathForAuth, useAuth } from '@/entities/auth';
import { ActivitySaveError, useSaveStoryActivity } from '@/features/save-story-activity';
import { KidChoiceButton, KidScope, kidAsset, kidColor, useKidScale } from '@/shared/ui';

import { licenseScript, passScript, reporterArt, requestScript, thoughtScript } from '../model/script';
import { initialReporterState, reporterPayload, reporterReducer, type ReporterAction } from '../model/steps';
import { DoneScreen, NewspaperScreen, WritingScreen } from './article-screens';
import { BuddyChoiceCard } from './buddy-card';
import { InterviewStage } from './interview-stage';
import { PressCardScreen } from './press-card-screen';
import { PhotoBackdrop, ReporterShell, fill } from './reporter-parts';
import { IntervieweeScreen } from './select-screens';

/**
 * 꼬마 기자단(피그마 「수정안」 1184:2986). 독서 후 활동으로 아이가 기자가 되어 두두를 인터뷰하고 신문을 받는다.
 * 라우트는 /stories/:storyId/activities/reporter다. 대본은 고정이고 storyId는 끝났을 때 결과를 남기는 데만 쓴다.
 * 화면 전환은 model/steps.ts의 리듀서가 정하고 여기서는 버튼과 타이머를 이어 주기만 한다.
 */

/** 회색 기자증이 보라로 바뀌기까지, 기사 만드는 단계 하나가 끝나기까지의 시간(ms). */
const PASS_ISSUE_DELAY = 1200;
const WRITING_STEP_DELAY = 1400;

export function ActivityReporterPage() {
  const navigate = useNavigate();
  const { state: auth } = useAuth();
  const { k } = useKidScale();
  const [state, dispatch] = useReducer(reporterReducer, initialReporterState);
  const send = useCallback((type: ReporterAction['type']) => () => dispatch({ type }), []);
  const goLibrary = useCallback(() => navigate(libraryPathForAuth(auth)), [auth, navigate]);

  const { screen, passIssued, writingDone, paused } = state;

  // 취재를 마치면 선택한 아이의 기록으로 저장하고 실패 시 다시 시도할 수 있게 한다.
  const { storyId } = useParams<{ storyId: string }>();
  const { search } = useLocation();
  const activitySave = useSaveStoryActivity(storyId, 'REPORTER', new URLSearchParams(search).get('childId'));
  const { save: saveActivity } = activitySave;
  useEffect(() => {
    if (screen === 'done') saveActivity(reporterPayload(state));
  }, [screen, state, saveActivity]);

  // 멈춘 동안에는 타이머를 걸지 않는다. 이어 하면 처음부터 다시 센다.
  useEffect(() => {
    if (paused) return undefined;
    if (screen === 'pass' && !passIssued) {
      const timer = setTimeout(() => dispatch({ type: 'issuePass' }), PASS_ISSUE_DELAY);
      return () => clearTimeout(timer);
    }
    if (screen === 'writing') {
      const timer = setTimeout(() => dispatch({ type: 'tick' }), WRITING_STEP_DELAY);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [screen, passIssued, writingDone, paused]);

  const chrome = { onHome: goLibrary, onPause: send('pause') };
  const next = send('next');
  // 음성이 아직 없어 다시 듣기 · 다시 말하기 · 신문 읽어 주기는 같은 화면에 머문다.
  const stay = () => undefined;

  let content;
  switch (screen) {
    case 'request':
      content = (
        <ReporterShell
          label={requestScript.eyebrow}
          background={kidColor.neutral900}
          backdrop={<PhotoBackdrop uri={kidAsset(reporterArt.requestBackdrop)} blur={2.5} />}
          {...chrome}
        >
          <BuddyChoiceCard script={requestScript} onPrimary={next} onSecondary={stay} />
        </ReporterShell>
      );
      break;
    case 'pass':
      content = <PressCardScreen script={passScript} look={passIssued ? 'issued' : 'pending'} onNext={next} {...chrome} />;
      break;
    case 'who':
      content = <IntervieweeScreen onNext={next} {...chrome} />;
      break;
    case 'interview':
      content = (
        <InterviewStage
          state={state}
          onMic={send('mic')}
          onAskMore={send('askMore')}
          onOpenHint={send('openHint')}
          onOpenNote={send('openNote')}
          onCloseOverlay={send('closeOverlay')}
          onWriteArticle={send('writeArticle')}
          onFinish={send('finishInterview')}
          {...chrome}
        />
      );
      break;
    case 'thought':
      content = (
        <ReporterShell
          label={thoughtScript.eyebrow}
          background={kidColor.neutral900}
          backdrop={<PhotoBackdrop uri={kidAsset(reporterArt.roomBackdrop)} blur={10} />}
          {...chrome}
        >
          <BuddyChoiceCard script={thoughtScript} onPrimary={next} onSecondary={stay} />
        </ReporterShell>
      );
      break;
    case 'writing':
      content = <WritingScreen done={writingDone} {...chrome} />;
      break;
    case 'paper':
      content = <NewspaperScreen onRead={stay} onDone={next} {...chrome} />;
      break;
    case 'license':
      content = <PressCardScreen script={licenseScript} look="license" onNext={next} {...chrome} />;
      break;
    default:
      content = <DoneScreen onBack={goLibrary} {...chrome} />;
  }

  return (
    <View style={styles.root}>
      <ActivitySaveError result={activitySave} />
      {content}
      {paused ? (
        <KidScope style={[fill, styles.pauseLayer]} accessibilityLabel="일시정지">
          <View style={[fill, styles.pauseDim]} />
          <View style={[styles.pauseButtons, { gap: k(24) }]}>
            <KidChoiceButton label="이어 하기" icon="choice-continue" tone="purple" onPress={send('resume')} />
            <KidChoiceButton label="서재로" icon="choice-stop" tone="white" onPress={goLibrary} />
          </View>
        </KidScope>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  pauseLayer: { alignItems: 'center', justifyContent: 'center' },
  pauseDim: { backgroundColor: kidColor.neutral900, opacity: 0.5 },
  pauseButtons: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center' },
});
