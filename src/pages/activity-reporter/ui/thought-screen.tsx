import { StyleSheet, TextInput, View } from 'react-native';

import type { WorkshopState } from '@/widgets/activity-workshop';
import { KidHintButton, KidMicButton, kidAsset, kidColor, useKidScale } from '@/shared/ui';

import { reporterArt } from '../model/script';
import { useReporterScripts } from './reporter-scripts';
import { BuddyCard, BuddyCardLayer } from './buddy-card';
import { PhotoBackdrop, ReporterChoiceButton, ReporterShell, kidText } from './reporter-parts';

/**
 * 기자의 생각 한마디(독서 후 12 · 13). 인터뷰와 같은 대화 상태로 마이크를 쓰지만 받아 적기까지만 하고
 * 인물에게 보내지는 않는다. 넣기로 한 생각은 기사 만들 때 서버로 같이 가서 원장에 남는다.
 */
export function ThoughtScreen({ guestName, workshop, partial, onMic, onType, onEdit, onKeep, onSkip, onHome, onPause }: {
  guestName: string; workshop: WorkshopState; partial: string;
  onMic: () => void; onType: () => void; onEdit: (text: string) => void; onKeep: () => void; onSkip: () => void;
  onHome: () => void; onPause: () => void;
}) {
  const { thoughtScript } = useReporterScripts();
  const { k } = useKidScale();
  const { stage, draft } = workshop;
  const listening = stage === 'listening' || stage === 'requesting';
  const editing = stage === 'heard' || stage === 'error';
  const text = editing ? thoughtScript.confirm
    : stage === 'transcribing' ? thoughtScript.transcribing
      : listening ? (partial || thoughtScript.listening) : thoughtScript.ask(guestName);

  const actions = editing ? (
    <>
      <ReporterChoiceButton label={thoughtScript.keep.label} icon={thoughtScript.keep.icon} tone={thoughtScript.keep.tone} disabled={!draft.trim()} onPress={onKeep} />
      <ReporterChoiceButton label={thoughtScript.redo.label} icon={thoughtScript.redo.icon} tone={thoughtScript.redo.tone} onPress={onMic} />
    </>
  ) : (
    <View style={[styles.column, { gap: k(24) }]}>
      <KidMicButton listening={listening} disabled={stage === 'requesting' || stage === 'transcribing'} onPress={onMic} label={listening ? '다 말했어요' : '눌러서 말해줘!'} />
      {listening ? null : (
        <View style={[styles.row, { gap: k(24) }]}>
          <ReporterChoiceButton label="글로 쓰기" icon="activity-reporter/icon-write" tone="white" onPress={onType} />
          <ReporterChoiceButton label={thoughtScript.skip} icon="activity-reporter/icon-keep" tone="white" onPress={onSkip} />
        </View>
      )}
    </View>
  );

  return (
    <ReporterShell
      label={thoughtScript.eyebrow}
      background={kidColor.neutral900}
      backdrop={<PhotoBackdrop uri={kidAsset(reporterArt.roomBackdrop)} blur={10} />}
      onHome={onHome}
      onPause={onPause}
    >
      <BuddyCardLayer actions={actions}>
        <BuddyCard eyebrow={thoughtScript.eyebrow} text={text} textSize={40}>
          {editing ? (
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
  column: { alignItems: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', flexWrap: 'wrap' },
  input: { alignSelf: 'stretch', minHeight: 80, backgroundColor: kidColor.purple50 },
});
