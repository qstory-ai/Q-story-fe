import type { Dispatch } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { KID_BUDDY_NAME, KidBuddyButton, KidIcon, KidMicButton, kidColor, useKidScale } from '@/shared/ui';

import { blueprintRobot, blueprintRows, isNoteComplete, noteItems, type RobotAction, type RobotState } from '../model/flow';
import { COPY, QUESTIONS } from '../model/script';
import { BlueprintPanel } from './blueprint-panel';
import { BuddyBubble, ListeningBubble, PastAnswerBubble, ThoughtBubble } from './bubbles';
import { NoteCard } from './note-card';
import { CoverBackground, LabTag, PillButton } from './parts';
import { kidType, robotColor, robotIcon } from './tokens';

type Props = { state: RobotState; dispatch: Dispatch<RobotAction>; onHelp?: () => void };

/**
 * 로봇 연구소 방 화면(03~08). 설계도·설계 노트 버튼·큐돌이는 그대로 두고
 * 단계에 따라 말풍선과 아래 조작(마이크, 고르기 버튼)만 바꾼다.
 */
export function InterviewScreen({ state, dispatch, onHelp }: Props) {
  const { k, border } = useKidScale();
  const { step } = state;
  const question = QUESTIONS[state.question];
  const review = step === 'review';
  const listening = step === 'listening' || step === 'more';
  const noteVisible = review || state.noteOpen;
  const mic = () => dispatch({ type: 'mic' });

  return (
    <View style={styles.fill}>
      <CoverBackground image="bg-room.png" blur={2.5} />

      <View style={[styles.body, { paddingTop: k(210), paddingHorizontal: k(90), gap: k(60) }]}>
        <BlueprintPanel rows={blueprintRows(state)} robot={blueprintRobot(state)} />
        <View style={[styles.talk, { gap: k(20) }]}>
          {step === 'reply' ? <PastAnswerBubble text={QUESTIONS[0].spoken.replace('\n', ' ')} /> : null}
          {listening ? <ListeningBubble /> : null}
          {step === 'listening' ? <ThoughtBubble text={question.spoken} /> : null}
          {step === 'ask' || review ? <BuddyBubble text={question.ask} /> : null}
          {step === 'reply' ? <BuddyBubble text={COPY.replyText} /> : null}
        </View>
      </View>

      <View style={{ position: 'absolute', left: k(90), bottom: k(90) }}>
        <PillButton label={COPY.note} icon="icon-note" tone="white" onPress={() => dispatch({ type: 'openNote' })}>
          {state.answered > 0 ? (
            <View
              pointerEvents="none"
              style={[
                styles.badge,
                { right: k(-15), top: k(-16), width: k(48), height: k(48), borderRadius: k(24), borderWidth: border(2.4) },
              ]}
            >
              <Text style={[styles.badgeText, kidType(k, 25.6)]}>{state.answered}</Text>
            </View>
          ) : null}
        </PillButton>
      </View>

      {/* 듣는 중에는 후광(248)이 붙어 시안에서도 아래 여백이 조금 다르다. */}
      {step === 'ask' || listening ? (
        <View pointerEvents="box-none" style={[styles.bottomCenter, { bottom: k(listening ? 107 : 90), gap: k(24) }]}>
          <KidMicButton listening={listening} onPress={mic} />
          {listening ? null : <Text style={[styles.hint, kidType(k, 26)]}>{COPY.micHint}</Text>}
        </View>
      ) : null}

      {step === 'reply' ? (
        <View pointerEvents="box-none" style={[styles.bottomCenter, styles.row, { bottom: k(90), gap: k(24) }]}>
          <PillButton label={COPY.speakMore} icon="icon-speak" tone="purple" minWidth={250} onPress={() => dispatch({ type: 'speakMore' })} />
          <PillButton
            label={COPY.nextQuestion}
            icon="icon-next"
            tone="orange"
            minWidth={250}
            onPress={() => dispatch({ type: 'nextQuestion' })}
          />
        </View>
      ) : null}

      <View style={[styles.buddy, { right: k(90), bottom: k(120) }]}>
        <KidBuddyButton label={`${KID_BUDDY_NAME}, ${COPY.help}`} onPress={() => onHelp?.()} />
        {/* 공통 버튼은 꼬리표를 위에 얹는데 이 시안은 아래에 걸쳐 있어 따로 놓는다. */}
        <View pointerEvents="none" style={{ position: 'absolute', top: k(137) }}>
          <LabTag label={COPY.help} borderColor={robotColor.purple400} />
        </View>
      </View>

      {noteVisible ? (
        <>
          {review ? (
            <View style={[StyleSheet.absoluteFill, styles.dim]} />
          ) : (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${COPY.note} 닫기`}
              onPress={() => dispatch({ type: 'closeNote' })}
              style={[StyleSheet.absoluteFill, styles.dim]}
            />
          )}
          <View pointerEvents="box-none" style={[styles.noteLayer, { paddingTop: k(210), paddingHorizontal: k(90) }]}>
            <NoteCard items={noteItems(state)} complete={isNoteComplete(state)} />
          </View>
        </>
      ) : null}

      {review ? (
        <View pointerEvents="box-none" style={[styles.bottomCenter, styles.row, { bottom: k(90), gap: k(24) }]}>
          <PillButton label={COPY.speakMore} icon="icon-speak" tone="purple" minWidth={282} onPress={() => dispatch({ type: 'speakMore' })} />
          <PillButton label={COPY.build} icon="icon-build" tone="orange" minWidth={282} onPress={() => dispatch({ type: 'build' })} />
        </View>
      ) : null}
    </View>
  );
}

/** 설계 노트가 다 찼을 때 위에 뜨는 질문 띠(08, 상단 바 가운데 자리) */
export function ReviewChip() {
  const { k, border } = useKidScale();
  return (
    <View pointerEvents="none" style={styles.chipSlot}>
      <View
        style={[
          styles.chip,
          { height: k(72), gap: k(12), paddingLeft: k(12), paddingRight: k(32), borderRadius: k(36), borderWidth: border(3) },
        ]}
      >
        <View style={[styles.chipIcon, { width: k(48), height: k(48), borderRadius: k(24) }]}>
          <KidIcon name={robotIcon('icon-heart')} size={k(30)} />
        </View>
        <Text numberOfLines={1} style={[styles.chipLabel, kidType(k, 28)]}>
          {COPY.reviewChipLabel}
        </Text>
        <Text numberOfLines={1} style={[styles.chipText, kidType(k, 28)]}>
          {COPY.reviewChipText}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: robotColor.skyblue50 },
  body: { flex: 1, flexDirection: 'row', alignItems: 'flex-start' },
  talk: { flex: 1, minWidth: 0 },
  row: { flexDirection: 'row', justifyContent: 'center' },
  bottomCenter: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  hint: { fontWeight: '700', color: kidColor.neutral900, textAlign: 'center' },
  buddy: { position: 'absolute', alignItems: 'center' },
  badge: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: robotColor.pink500,
    borderColor: kidColor.white,
  },
  badgeText: { fontWeight: '800', color: kidColor.white },
  dim: { backgroundColor: robotColor.dim, opacity: 0.25 },
  noteLayer: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center' },
  chipSlot: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  chip: { flexDirection: 'row', alignItems: 'center', backgroundColor: kidColor.white, borderColor: kidColor.purple500 },
  chipIcon: { alignItems: 'center', justifyContent: 'center', backgroundColor: kidColor.purple500 },
  chipLabel: { fontWeight: '800', color: kidColor.purple500 },
  chipText: { fontWeight: '700', color: kidColor.neutral900 },
});
