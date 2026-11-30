import { useEffect, useReducer, type ReactNode } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { useLocation, useNavigate, useParams } from 'react-router-dom';

import { libraryPathForAuth, useAuth } from '@/entities/auth';
import { useChildren } from '@/entities/child';
import { ActivitySaveError, useSaveStoryActivity } from '@/features/save-story-activity';
import { KidCircleButton, KidCtaButton, KidScope, KidTopBar, kidColor, useKidScale } from '@/shared/ui';

import { authorPayload, authorReducer, initialAuthorState, isWorkStep, type AuthorState } from '../model/flow';
import {
  ACTIVITY_OPTIONS,
  COPY,
  DEFAULT_CHILD_NAME,
  GENERATING_STEPS,
  ISLAND_OPTIONS,
  MADE_OPTIONS,
  SPOT_OPTIONS,
  WORK_SCREENS,
  doneCaption,
  generatingCaption,
  type WorkStep,
} from '../model/script';
import { NotesOverlay } from './notes-overlay';
import { CardArt, CardIcon, OptionCard } from './option-card';
import { BuddyFigure, PauseOverlay, PillButton, TitleScreen, authorAsset, authorColor } from './parts';
import { BuddyCardScreen, SceneViewScreen } from './story-screens';
import { WorkScreen } from './work-screen';

/** 그리는 중 화면에 머무는 시간. 실제 생성이 붙으면 응답을 기다리는 것으로 바꾼다. */
const GENERATING_MS = 3000;

/** 활동 고르기(01)는 독서 후 화면에서 이미 했으므로 큐돌이의 부탁(02)부터 시작한다. */
const START_STATE: AuthorState = { ...initialAuthorState, step: 'intro' };

export type ActivityAuthorPageProps = {
  /** 글에 들어가는 아이 이름. 시안의 예시 이름이 기본값이다. */
  childName?: string;
  /** 장면 그림 주소. 이야기 데이터로 오는 그림이라 자산으로 두지 않는다. */
  sceneImages?: { scene1?: string; scene2?: string };
};

/**
 * 독서 후 활동 「오늘은 내가 동화작가」(피그마 1193:3795, 프레임 01~14).
 * 아이가 큐돌이와 이야기하며 새 장면 두 개를 짓고, 만들어진 장면을 본 뒤 서재로 돌아간다.
 */
export function ActivityAuthorPage({ childName: childNameProp, sceneImages }: ActivityAuthorPageProps) {
  const navigate = useNavigate();
  const { state: auth } = useAuth();
  const { search } = useLocation();
  const requestedChildId = new URLSearchParams(search).get('childId');
  const { children, selectedChild } = useChildren();
  const activityChild = requestedChildId ? children.find((child) => child.id === requestedChildId) : selectedChild;
  const childName = childNameProp ?? activityChild?.name ?? DEFAULT_CHILD_NAME;
  const { k, border } = useKidScale();
  const [state, dispatch] = useReducer(authorReducer, START_STATE);
  const { step } = state;

  // 활동을 마치면 선택한 아이가 지은 장면을 저장하고 실패 시 다시 시도할 수 있게 한다.
  const { storyId } = useParams<{ storyId: string }>();
  const activitySave = useSaveStoryActivity(storyId, 'AUTHOR', requestedChildId);
  const { save: saveActivity } = activitySave;
  useEffect(() => {
    if (step === 'done') saveActivity(authorPayload(state));
  }, [step, state, saveActivity]);

  const goLibrary = () => navigate(libraryPathForAuth(auth));
  const next = () => dispatch({ type: 'next' });

  // 일시정지 중에는 멈추고, 이어 하면 처음부터 다시 센다.
  const generating = step === 'generating' && !state.paused;
  useEffect(() => {
    if (!generating) return undefined;
    const timer = setTimeout(() => dispatch({ type: 'generated' }), GENERATING_MS);
    return () => clearTimeout(timer);
  }, [generating]);

  const cardRow = { paddingHorizontal: k(90), gap: k(40) };

  const renderScreen = (): ReactNode => {
    switch (step) {
      case 'pickActivity':
        return (
          <TitleScreen
            backgroundColor={authorColor.green100}
            title={COPY.pickActivityTitle}
            subtitle={COPY.pickActivitySubtitle}
            footer={<KidCtaButton label={COPY.start} onPress={next} />}
          >
            <View style={[styles.cards, cardRow, { marginTop: k(40), gap: k(41) }]}>
              {ACTIVITY_OPTIONS.map((option) => (
                <OptionCard
                  key={option.id}
                  option={option}
                  kind="activity"
                  media={<CardArt uri={option.art ? authorAsset(option.art) : undefined} ratio={493 / 260} />}
                />
              ))}
            </View>
          </TitleScreen>
        );
      case 'intro':
        return (
          <BuddyCardScreen
            eyebrow={COPY.introEyebrow}
            text={COPY.introText}
            tag={COPY.introTag}
            textSize={44}
            footer={<KidCtaButton label={COPY.start} onPress={next} />}
          />
        );
      case 'pickSpot':
        return (
          <TitleScreen
            backgroundColor={authorColor.green100}
            title={COPY.pickSpotTitle}
            subtitle={COPY.pickSpotSubtitle}
            footer={<KidCtaButton label={COPY.start} onPress={next} />}
          >
            <View style={[styles.cards, styles.cardsCentered, cardRow]}>
              {SPOT_OPTIONS.map((option) => (
                <OptionCard
                  key={option.id}
                  option={option}
                  kind="scene"
                  media={<CardIcon icon={option.art ?? ''} selected={option.selected} />}
                />
              ))}
            </View>
          </TitleScreen>
        );
      case 'recall':
        return (
          <BuddyCardScreen
            eyebrow={COPY.recallEyebrow}
            text={COPY.recallText}
            textSize={46}
            actions={
              <>
                <PillButton label={COPY.recallYes} glyph="glyph-check.svg" tone="purple" width={300} onPress={() => dispatch({ type: 'confirmRecall' })} />
                <PillButton label={COPY.recallRetry} glyph="glyph-mic.svg" tone="orange" width={300} onPress={() => dispatch({ type: 'retryRecall' })} />
              </>
            }
          />
        );
      case 'pickIsland':
        return (
          <TitleScreen backgroundColor={authorColor.green100} title={COPY.pickIslandTitle} subtitle={COPY.pickIslandSubtitle}>
            <View style={[styles.cards, cardRow, { marginTop: k(40), gap: k(41) }]}>
              {ISLAND_OPTIONS.map((option) => (
                <OptionCard
                  key={option.id}
                  option={option}
                  kind="scene"
                  media={<CardIcon icon={option.art ?? ''} selected={option.selected} />}
                  // 대본이 있는 섬만 고를 수 있다.
                  onPress={option.selected ? () => dispatch({ type: 'pickIsland' }) : undefined}
                />
              ))}
            </View>
            <View style={{ marginTop: k(38) }}>
              <PillButton label={COPY.speakFreely} glyph="glyph-mic.svg" tone="orange" onPress={() => dispatch({ type: 'speakFreely' })} />
            </View>
          </TitleScreen>
        );
      case 'generating':
        return (
          <TitleScreen title={COPY.generatingTitle}>
            <View style={{ marginTop: k(24) }}>
              <BuddyFigure art="qdori-author.png" size={589} shadowCenterY={529} />
            </View>
            <Text style={[styles.caption, { marginTop: k(24), fontSize: k(26), lineHeight: k(39), letterSpacing: k(-0.52), paddingHorizontal: k(90) }]}>
              {generatingCaption(childName)}
            </Text>
            <View style={[styles.chips, { marginTop: k(24), gap: k(24), paddingHorizontal: k(40) }]}>
              {GENERATING_STEPS.map((item) => (
                <View
                  key={item.label}
                  style={[
                    styles.chip,
                    {
                      minHeight: k(72),
                      borderRadius: k(36),
                      borderWidth: border(3),
                      paddingLeft: k(28),
                      paddingRight: k(32),
                      gap: k(12),
                      backgroundColor: item.done ? kidColor.purple500 : kidColor.white,
                    },
                  ]}
                >
                  <Image source={{ uri: authorAsset(item.done ? 'step-done.svg' : 'step-wait.svg') }} style={{ width: k(30), height: k(30) }} />
                  <Text
                    style={[
                      styles.chipText,
                      { fontSize: k(30), lineHeight: k(45), letterSpacing: k(-0.6), color: item.done ? kidColor.white : kidColor.purple500 },
                    ]}
                  >
                    {item.label}
                  </Text>
                </View>
              ))}
            </View>
          </TitleScreen>
        );
      case 'made':
        return (
          <TitleScreen
            backgroundColor={authorColor.green100}
            title={COPY.madeTitle}
            subtitle={COPY.madeSubtitle}
            footer={<KidCtaButton label={COPY.madeCta} onPress={next} />}
          >
            <View style={[styles.cards, styles.cardsCentered, cardRow]}>
              {MADE_OPTIONS.map((option) => (
                <OptionCard
                  key={option.id}
                  option={option}
                  kind="thumb"
                  media={<CardArt uri={option.scene === 1 ? sceneImages?.scene1 : sceneImages?.scene2} ratio={493 / 176} />}
                />
              ))}
            </View>
          </TitleScreen>
        );
      case 'view':
        return <SceneViewScreen sceneImage={sceneImages?.scene2} onLike={() => dispatch({ type: 'like' })} onFix={() => dispatch({ type: 'fix' })} />;
      case 'done':
        return (
          <TitleScreen
            backgroundColor={authorColor.green100}
            title={COPY.doneTitle}
            footer={<KidCtaButton label={COPY.doneCta} onPress={goLibrary} />}
          >
            <View style={{ marginTop: k(24) }}>
              <BuddyFigure art="qdori-celebrate.png" size={640} shadowCenterY={515} />
            </View>
            {/* 시안에서 글이 그림 아래쪽 빈 곳에 겹쳐 놓인다. */}
            <Text style={[styles.caption, { marginTop: k(-35), fontSize: k(26), lineHeight: k(39), letterSpacing: k(-0.52), paddingHorizontal: k(90) }]}>
              {doneCaption(childName)}
            </Text>
          </TitleScreen>
        );
      default: {
        const screen = WORK_SCREENS[step as WorkStep];
        return (
          <WorkScreen
            screen={screen}
            childName={childName}
            sceneImage={screen.scene === 1 ? sceneImages?.scene1 : sceneImages?.scene2}
            // 고치는 화면(13)에는 숫자가 없다.
            noteCount={step === 'fixAsk' || step === 'fixListen' ? 0 : state.noteCount}
            toast={state.toast}
            onMic={() => dispatch({ type: 'mic' })}
            onSayMore={() => dispatch({ type: 'sayMore' })}
            onSayDone={() => dispatch({ type: 'sayDone' })}
            onOpenNotes={() => dispatch({ type: 'openNotes' })}
          />
        );
      }
    }
  };

  return (
    <KidScope style={styles.root}>
      <ActivitySaveError result={activitySave} />
      {step === 'generating' ? <WavePattern /> : null}
      {renderScreen()}

      <KidTopBar
        left={<KidCircleButton icon="home" label="서재로 가기" onPress={goLibrary} />}
        center={<TopChip state={state} />}
        right={<KidCircleButton icon="pause" label="일시정지" onPress={() => dispatch({ type: 'pause' })} />}
      />

      {state.notesOpen ? <NotesOverlay childName={childName} count={state.noteCount} onClose={() => dispatch({ type: 'closeNotes' })} /> : null}
      {state.paused ? (
        <PauseOverlay resumeLabel={COPY.resume} libraryLabel={COPY.toLibrary} onResume={() => dispatch({ type: 'resume' })} onLibrary={goLibrary} />
      ) : null}
    </KidScope>
  );
}

/** 그리는 중 바탕의 물결 무늬(10). 2520 정사각을 화면 가운데에 맞춘다. */
function WavePattern() {
  const { k } = useKidScale();
  const size = k(2520);
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.wave]}>
      <Image source={{ uri: authorAsset('wave-pattern.svg') }} style={{ width: size, height: size, flexShrink: 0 }} />
    </View>
  );
}

/** 상단 가운데 칩(높이 72). 작업 화면과 새 장면 보기에만 있다. 노트에 적고 나면 장면 제목까지 보여 준다(09). */
function TopChip({ state }: { state: AuthorState }) {
  const { k, border } = useKidScale();
  const { step } = state;
  const label = step === 'view' ? COPY.viewChip : isWorkStep(step) ? WORK_SCREENS[step as WorkStep].chip : null;
  if (!label) return null;

  const text = { fontSize: k(28), lineHeight: k(42), letterSpacing: k(-0.56) };
  if (step === 'scene2Followup' && (state.toast || state.notesOpen)) {
    const circle = k(48);
    return (
      <View
        style={[
          styles.topChip,
          styles.topChipDetail,
          { minHeight: k(72), borderRadius: k(36), borderWidth: border(3), paddingLeft: k(12), paddingRight: k(32), gap: k(12) },
        ]}
      >
        <View style={[styles.topChipCircle, { width: circle, height: circle, borderRadius: circle / 2 }]}>
          <Image source={{ uri: authorAsset('chip-island.svg') }} style={{ width: k(30), height: k(30) }} />
        </View>
        <Text style={[styles.topChipScene, text]}>{COPY.noteChipScene}</Text>
        <Text style={[styles.topChipTitle, text]}>{COPY.noteChipTitle}</Text>
      </View>
    );
  }
  return (
    <View style={[styles.topChip, styles.topChipFilled, { minHeight: k(72), borderRadius: k(36), paddingHorizontal: k(32) }]}>
      <Text style={[styles.topChipFilledText, text]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, overflow: 'hidden', backgroundColor: authorColor.green100 },
  cards: { width: '100%', flexDirection: 'row', justifyContent: 'center', alignItems: 'stretch' },
  // flex: 1은 높이 기준을 0으로 잡아 카드가 위 글자를 덮는다. 카드 높이를 지키고 남는 자리만 나눠 가진다.
  cardsCentered: { flexGrow: 1, flexShrink: 0, flexBasis: 'auto', alignItems: 'center' },
  caption: { fontWeight: '700', textAlign: 'center', color: kidColor.neutral900 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center' },
  chip: { flexDirection: 'row', alignItems: 'center', borderColor: kidColor.purple500 },
  chipText: { fontWeight: '700' },
  wave: { alignItems: 'center', justifyContent: 'center', backgroundColor: authorColor.skyblue50 },
  topChip: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', alignSelf: 'center' },
  topChipFilled: { backgroundColor: kidColor.purple500 },
  topChipFilledText: { fontWeight: '800', color: kidColor.white },
  topChipDetail: { backgroundColor: kidColor.white, borderColor: kidColor.purple500 },
  topChipCircle: { alignItems: 'center', justifyContent: 'center', backgroundColor: kidColor.purple500 },
  topChipScene: { fontWeight: '800', color: kidColor.purple500 },
  topChipTitle: { fontWeight: '700', color: kidColor.neutral900 },
});
