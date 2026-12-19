import { StyleSheet, Text, TextInput, View } from 'react-native';

import type { WorkshopState } from '@/widgets/activity-workshop';
import { useGuideVoice } from '@/features/narrate-story';
import { KidHintButton, KidMicButton, kidAsset, kidColor, useKidScale } from '@/shared/ui';

import { reporterArt } from '../model/script';
import { thoughtCardMode, type ThoughtRecap } from '../model/steps';
import { useReporterScripts } from './reporter-scripts';
import { BuddyCard, BuddyCardLayer } from './buddy-card';
import { PhotoBackdrop, ReporterChoiceButton, ReporterShell, kidText } from './reporter-parts';

/**
 * 기자의 생각 한마디(독서 후 12 · 13). 인터뷰와 같은 대화 상태로 마이크를 쓰지만 받아 적기까지만 하고
 * 인물에게 보내지는 않는다. 넣기로 한 생각은 기사 만들 때 서버로 같이 가서 원장에 남는다.
 * 말로 들려준 생각은 큐돌이가 "아까 ~했지?"로 되짚는다(2차 수정안 32, 서버 요약). 되짚을 말이 없으면
 * 예전처럼 받아 적은 글을 고쳐 쓰는 칸을 보인다. 되짚은 뒤에도 고쳐 쓰기로 칸을 열 수 있다.
 */
export function ThoughtScreen({ storyId, speakerId, guestName, workshop, partial, recap, onMic, onType, onEdit, onRewrite, onKeep, onSkip, onHome, onPause }: {
  storyId: string | undefined; speakerId: string | null;
  guestName: string; workshop: WorkshopState; partial: string; recap: ThoughtRecap | null;
  onMic: () => void; onType: () => void; onEdit: (text: string) => void; onRewrite: () => void; onKeep: () => void; onSkip: () => void;
  onHome: () => void; onPause: () => void;
}) {
  const { thoughtScript } = useReporterScripts();
  const { k } = useKidScale();
  const { stage, draft } = workshop;
  const listening = stage === 'listening' || stage === 'requesting';
  const editing = stage === 'heard' || stage === 'error';
  const mode = thoughtCardMode(editing, recap);
  const text = mode === 'recap' ? `${recap?.text} ${thoughtScript.recapAsk}`
    : mode === 'offTopic' ? thoughtScript.offTopic(guestName)
    : mode === 'loading' ? thoughtScript.recapping
    : editing ? thoughtScript.confirm
    : stage === 'transcribing' ? thoughtScript.transcribing
      : listening ? (partial || thoughtScript.listening) : thoughtScript.ask(guestName);
  useGuideVoice({ storyId, speakerId, text: text.replaceAll('\n', ' '), lineKey: `${stage}:${mode}:${text}`,
    active: !workshop.paused && !listening && !['transcribing', 'thinking'].includes(stage) && mode !== 'loading' });

  // 생각이 아닌 말이면 넣기 버튼 없이 다시 말하기, 글로 쓰기, 넘어가기만 둔다.
  const actions = mode === 'offTopic' ? (
    <>
      <ReporterChoiceButton label={thoughtScript.redo.label} icon={thoughtScript.redo.icon} tone={thoughtScript.redo.tone} onPress={onMic} />
      <ReporterChoiceButton label={thoughtScript.type.label} icon={thoughtScript.type.icon} tone="white" onPress={onType} />
      <ReporterChoiceButton label={thoughtScript.skip} icon={thoughtScript.skipIcon} tone="white" onPress={onSkip} />
    </>
  ) : editing ? (
    <>
      <ReporterChoiceButton label={thoughtScript.keep.label} icon={thoughtScript.keep.icon} tone={thoughtScript.keep.tone} disabled={!draft.trim()} onPress={onKeep} />
      <ReporterChoiceButton label={thoughtScript.redo.label} icon={thoughtScript.redo.icon} tone={thoughtScript.redo.tone} onPress={onMic} />
      {mode === 'recap' ? <ReporterChoiceButton label={thoughtScript.rewrite.label} icon={thoughtScript.rewrite.icon} tone="white" onPress={onRewrite} /> : null}
    </>
  ) : (
    <View style={[styles.column, { gap: k(24) }]}>
      <KidMicButton listening={listening} disabled={stage === 'requesting' || stage === 'transcribing'} onPress={onMic} label={listening ? '다 말했어요' : '눌러서 말해줘!'} />
      {listening ? null : (
        <View style={[styles.row, { gap: k(24) }]}>
          <ReporterChoiceButton label={thoughtScript.type.label} icon={thoughtScript.type.icon} tone="white" onPress={onType} />
          <ReporterChoiceButton label={thoughtScript.skip} icon={thoughtScript.skipIcon} tone="white" onPress={onSkip} />
        </View>
      )}
    </View>
  );

  return (
    <ReporterShell
      label={thoughtScript.eyebrow}
      background={kidColor.neutral900}
      backdrop={<PhotoBackdrop uri={kidAsset(reporterArt.roomBackdrop)} blur={5} />}
      onHome={onHome}
      onPause={onPause}
    >
      <BuddyCardLayer actions={actions}>
        <BuddyCard eyebrow={thoughtScript.eyebrow} text={text} textSize={40}>
          {editing && mode !== 'input' && mode !== 'offTopic' && <View style={[styles.preview, { padding: k(20), borderRadius: k(20) }]}>
            <Text style={kidText(k, 24, '700', kidColor.neutral700)}>신문에는 이렇게 들어가</Text>
            <Text style={kidText(k, 32, '800', kidColor.purple500)}>{draft.trim()}</Text>
          </View>}
          {mode === 'input' ? (
            <TextInput
              value={draft}
              onChangeText={onEdit}
              maxLength={240}
              multiline
              autoFocus={!draft}
              placeholder={thoughtScript.placeholder}
              placeholderTextColor={kidColor.neutral500}
              accessibilityLabel={thoughtScript.eyebrow}
              style={[kidText(k, 36, '800', kidColor.purple500), styles.input, { borderRadius: k(24), padding: k(20) }]}
            />
          ) : null}
          {stage === 'error' && workshop.error ? <KidHintButton label={workshop.error} onPress={onMic} /> : null}
        </BuddyCard>
      </BuddyCardLayer>
    </ReporterShell>
  );
}

const styles = StyleSheet.create({
  preview: { alignSelf: 'stretch', gap: 8, backgroundColor: kidColor.purple50 },
  column: { alignItems: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', flexWrap: 'wrap' },
  input: { alignSelf: 'stretch', minHeight: 80, backgroundColor: kidColor.purple50 },
});
