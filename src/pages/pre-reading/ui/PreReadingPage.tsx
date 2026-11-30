import { useEffect, useReducer, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useLocation, useNavigate, useParams } from 'react-router-dom';

import { libraryPathForAuth, useAuth } from '@/entities/auth';
import { useChildren } from '@/entities/child';
import { fetchStoryEntry, type StoryCatalogEntry } from '@/entities/story';
import { KidChoiceButton, KidCircleButton, KidScope, KidTopBar, kidColor, useKidScale } from '@/shared/ui';

import { ActivitySaveError, useSaveStoryActivity } from '@/features/save-story-activity';

import { autoAdvanceMs, chatMessages, initialPreReadingState, isChatStage, preReadingPayload, preReadingReducer } from '../model/flow';
import { askLine, preReadingScript as script } from '../model/script';
import { ChatWindow } from './chat-window';
import { Backdrop, ClosingScene, DoneSparkles, PauseOverlay, TalkScene, TitleScene } from './scenes';

/**
 * 독서 전 활동(피그마 「수정안」 독서 전01~10). 표지를 보며 큐돌이와 한마디 나눈 뒤 책 읽기로 넘어간다.
 * 대본은 고정이고 음성 인식·TTS는 아직 붙이지 않았다.
 */
export function PreReadingPage() {
  const { storyId } = useParams<{ storyId: string }>();
  const navigate = useNavigate();
  const { search } = useLocation();
  const { k } = useKidScale();
  const { state: auth } = useAuth();
  const { children, selectedChild } = useChildren();
  const requestedChildId = new URLSearchParams(search).get('childId');
  const activityChild = requestedChildId ? children.find((child) => child.id === requestedChildId) : selectedChild;
  const [state, dispatch] = useReducer(preReadingReducer, initialPreReadingState);
  const [loaded, setLoaded] = useState<StoryCatalogEntry | null>(null);
  const { stage, paused } = state;

  const authReady = auth.status !== 'loading';
  useEffect(() => {
    // 이야기 상세와 같이 로그인 확인이 끝난 뒤에 불러온다(이용권 이야기가 익명 요청으로 막히지 않게).
    if (!storyId || !authReady) return;
    let cancelled = false;
    fetchStoryEntry(storyId)
      .then((story) => {
        if (!cancelled) setLoaded(story);
      })
      // 표지를 못 불러와도 활동은 그대로 진행한다. 표지 자리만 비워 둔다.
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [storyId, authReady]);

  // 다른 이야기로 바뀌었는데 앞 이야기 표지가 남아 보이지 않게 한다.
  const story = loaded && loaded.storyId === storyId ? loaded : null;

  useEffect(() => {
    const wait = paused ? null : autoAdvanceMs(stage);
    if (wait === null) return;
    const timer = setTimeout(() => dispatch({ type: 'tick' }), wait);
    return () => clearTimeout(timer);
  }, [stage, paused]);

  // 활동이 끝나면 선택한 아이와 나눈 대화를 저장하고 실패 시 다시 시도할 수 있게 한다.
  // 상세에서 고른 아이는 주소의 childId로 실려 온다.
  const activitySave = useSaveStoryActivity(storyId, 'PRE_READING', requestedChildId);
  const { save: saveActivity } = activitySave;
  useEffect(() => {
    if (stage === 'done') saveActivity(preReadingPayload(state));
  }, [stage, state, saveActivity]);

  const goLibrary = () => navigate(libraryPathForAuth(auth));
  const cover ={ coverUrl: story?.coverImageUrl ?? null, title: story?.title ?? null };
  const backdrop = stage === 'intro' ? 'start' : stage === 'done' ? 'done' : 'room';

  return (
    <KidScope style={styles.root}>
      <ActivitySaveError result={activitySave} />
      <Backdrop kind={backdrop} />
      {/* 화면이 시안 비율보다 넓으면 가운데 1920 폭 안에 장면을 둔다. */}
      <View style={[styles.stage, { maxWidth: k(1920) }]}>
        {stage === 'done' ? <DoneSparkles /> : null}

        {stage === 'intro' ? (
          <TitleScene
            title={script.introTitle}
            guide={script.introGuide}
            pose="reading"
            poseTop={27}
            ctaLabel={script.startLabel}
            onCta={() => dispatch({ type: 'start' })}
          />
        ) : null}

        {stage === 'ask' ? (
          <TalkScene line={askLine(activityChild?.name)} mic="idle" onMic={() => dispatch({ type: 'mic' })} {...cover} />
        ) : null}
        {stage === 'prompt' ? (
          <TalkScene line={script.prompt} mic="idle" micHint={script.micHint} onMic={() => dispatch({ type: 'mic' })} {...cover} />
        ) : null}
        {stage === 'listening' ? (
          <TalkScene line={script.prompt} mic="listening" micHint={script.listeningHint} onMic={() => dispatch({ type: 'mic' })} {...cover} />
        ) : null}
        {isChatStage(stage) ? <TalkScene {...cover} /> : null}

        {stage === 'closing1' ? (
          <ClosingScene line={script.closing1} pose="agree" nextLabel="다음으로" onNext={() => dispatch({ type: 'next' })} />
        ) : null}
        {stage === 'closing2' ? (
          <ClosingScene line={script.closing2} pose="guide" nextLabel="다음으로" onNext={() => dispatch({ type: 'next' })} />
        ) : null}

        {stage === 'done' ? (
          <TitleScene
            title={script.doneTitle}
            guide={script.doneGuide}
            pose="cheer"
            poseTop={71}
            ctaLabel={script.readLabel}
            onCta={() => navigate(`/stories/${storyId}/play${search}`)}
          />
        ) : null}

        <KidTopBar
          left={<KidCircleButton icon="home" label="서재로 가기" onPress={goLibrary} />}
          right={<KidCircleButton icon="pause" label="잠깐 멈추기" onPress={() => dispatch({ type: 'pause' })} />}
        />
      </View>

      {isChatStage(stage) ? (
        <ChatWindow
          subtitle={script.prompt}
          messages={chatMessages(state)}
          footer={
            <>
              <KidChoiceButton
                label={script.speakLabel}
                icon="choice-speak"
                // 큐돌이가 대답하기 전에는 다시 말할 수 없다.
                disabled={stage !== 'reply'}
                onPress={() => dispatch({ type: 'speak' })}
              />
              <KidChoiceButton label={script.stopLabel} icon="choice-stop" tone="orange" onPress={() => dispatch({ type: 'stop' })} />
            </>
          }
        />
      ) : null}

      {paused ? (
        <PauseOverlay>
          <KidChoiceButton label={script.resumeLabel} icon="choice-continue" onPress={() => dispatch({ type: 'resume' })} />
          <KidChoiceButton label={script.libraryLabel} tone="white" onPress={goLibrary} />
        </PauseOverlay>
      ) : null}
    </KidScope>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: kidColor.ivory, overflow: 'hidden' },
  stage: { flex: 1, width: '100%', alignSelf: 'center' },
});
