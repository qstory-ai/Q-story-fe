import { useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';

import { kidAsset } from '@/shared/ui';

import type { JourneyLine, JourneyPhase, JourneyPhaseKey } from '../lib/report-document';
import type { ReadingActivity } from '../lib/reading-activities';
import { RP, RT, reportAsset } from './report-palette';

/** 단계별 색 - 시안의 skyblue(읽기 전) · pink(읽는 중) · orange(읽은 후). 멈춘 자리는 흐린 회색. */
const PHASE_TONE: Record<JourneyPhaseKey, { label: string; bubble: string; dot: string | null }> = {
  before: { label: RP.sky500, bubble: RP.sky300, dot: 'dot-before.svg' },
  during: { label: RP.pink500, bubble: RP.pink300, dot: 'dot-during.svg' },
  after: { label: RP.orange500, bubble: RP.orange300, dot: 'dot-after.svg' },
  stopped: { label: RP.neutral200, bubble: RP.neutral200, dot: null },
};

const QDORI_AVATAR = kidAsset('activity-author/qdori-avatar.png');

/**
 * 02 아이의 독서 여정 - 왼쪽 세로 축에 단계 점, 가운데 단계 이름, 오른쪽에 큐돌이와 아이가 주고받은 말.
 * 접힌 상태에서는 앞 몇 줄만 보이고 "대화 N개 더 보기"로 펼친다(시안 1917:719 펼친 상태).
 * 중간에 멈춘 회차는 마지막에 흐린 "여기까지" 단계를 둔다(시안 1917:834).
 * 말 없이 고른 것은 "'X'를 골랐어요"로 아이 쪽 말풍선에 넣는다(시안 1917:949).
 */
export function ReportJourney({
  phases,
  stacked,
  locked,
  onExpand,
  onOpenResult,
}: {
  phases: JourneyPhase[];
  /** 좁은 화면 - 단계 이름을 대화 위로 올린다. */
  stacked: boolean;
  /** 가입 전 체험 - 펼치기 대신 가입 안내. */
  locked: boolean;
  onExpand: () => void;
  onOpenResult: (activity: ReadingActivity) => void;
}) {
  return (
    <View>
      {phases.map((phase, index) => (
        <PhaseRow
          key={phase.id}
          phase={phase}
          last={index === phases.length - 1}
          stacked={stacked}
          locked={locked}
          onExpand={onExpand}
          onOpenResult={onOpenResult}
        />
      ))}
    </View>
  );
}

function PhaseRow({
  phase,
  last,
  stacked,
  locked,
  onExpand,
  onOpenResult,
}: {
  phase: JourneyPhase;
  last: boolean;
  stacked: boolean;
  locked: boolean;
  onExpand: () => void;
  onOpenResult: (activity: ReadingActivity) => void;
}) {
  const tone = PHASE_TONE[phase.key];
  const muted = phase.key === 'stopped';
  const stage = (
    <View style={[styles.stage, stacked && styles.stageStacked]}>
      <Text style={[styles.stageLabel, { color: muted ? RP.neutral500 : tone.label }, muted && styles.mutedText]}>{phase.stage}</Text>
      <Text style={[styles.stageTitle, muted && styles.stageTitleMuted]}>{phase.title}</Text>
    </View>
  );
  return (
    <View style={styles.row}>
      <View style={styles.axis}>
        {tone.dot ? (
          <Image source={{ uri: reportAsset(tone.dot) }} style={styles.dot} accessibilityElementsHidden importantForAccessibility="no" />
        ) : (
          <View style={styles.dotMuted} />
        )}
        <View style={[styles.axisLine, last && styles.axisLineLast]} />
      </View>
      <View style={[styles.rowBody, stacked && styles.rowBodyStacked]}>
        {stage}
        <View style={[styles.records, last && styles.recordsLast]}>
          {phase.lines.length > 0 ? (
            <ChatBox phase={phase} locked={locked} onExpand={onExpand} />
          ) : null}
          {phase.note ? (
            <View style={[styles.noteRow, muted && phase.lines.length === 0 && styles.noteRowTop]}>
              <Text style={[styles.noteArrow, { color: muted ? RP.neutral500 : tone.label }]}>→</Text>
              <Text style={[styles.noteText, muted && styles.noteTextMuted]}>{phase.note}</Text>
            </View>
          ) : null}
          {phase.results.map((activity) => (
            <ResultCard key={activity.id} activity={activity} onOpen={() => onOpenResult(activity)} />
          ))}
        </View>
      </View>
    </View>
  );
}

function ChatBox({ phase, locked, onExpand }: { phase: JourneyPhase; locked: boolean; onExpand: () => void }) {
  const [open, setOpen] = useState(false);
  const hidden = Math.max(0, phase.lines.length - phase.previewCount);
  const shown = open ? phase.lines : phase.lines.slice(0, phase.previewCount);
  const bubble = PHASE_TONE[phase.key].bubble;
  return (
    <View style={styles.chat}>
      <View style={styles.chatLines}>
        {shown.map((line) => (
          <ChatLine key={line.key} line={line} bubble={bubble} />
        ))}
      </View>
      {hidden > 0 ? (
        locked ? (
          <View style={styles.chatFooter}>
            <Text style={styles.chatFooterMuted}>{`나머지 대화 ${hidden}개는 가입하면 모두 볼 수 있어요`}</Text>
          </View>
        ) : (
          <Pressable
            accessibilityRole="button"
            aria-expanded={open}
            onPress={() => {
              if (!open) onExpand();
              setOpen(!open);
            }}
            style={({ pressed }) => [styles.chatFooter, pressed && styles.pressed]}
          >
            <Text style={styles.chatFooterText}>{open ? '대화 접기' : `대화 ${hidden}개 더 보기`}</Text>
            <Image
              source={{ uri: reportAsset('chevron-down.svg') }}
              style={[styles.chevron, open && styles.chevronOpen]}
              accessibilityElementsHidden
              importantForAccessibility="no"
            />
          </Pressable>
        )
      ) : null}
    </View>
  );
}

function ChatLine({ line, bubble }: { line: JourneyLine; bubble: string }) {
  if (line.who === 'qdori') {
    return (
      <View style={styles.qdoriRow}>
        <View style={styles.avatar}>
          {line.speaker ? (
            <Text style={styles.speakerInitial} accessibilityLabel={line.speaker}>{line.speaker.slice(0, 1)}</Text>
          ) : (
            <Image source={{ uri: QDORI_AVATAR }} style={styles.avatarImage} accessibilityLabel="큐돌이" />
          )}
        </View>
        <View style={styles.qdoriBubble}>
          {line.speaker ? <Text style={styles.speakerName}>{line.speaker}</Text> : null}
          <Text style={styles.qdoriText}>{line.text}</Text>
        </View>
      </View>
    );
  }
  return (
    <View style={styles.childRow}>
      <View style={[styles.childBubble, { backgroundColor: bubble }]}>
        <Text style={styles.childText}>{line.chosen ? line.text : `“${line.text}”`}</Text>
      </View>
    </View>
  );
}

function ResultCard({ activity, onOpen }: { activity: ReadingActivity; onOpen: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${activity.title} 작품 자세히 보기`}
      onPress={onOpen}
      style={({ pressed }) => [styles.result, pressed && styles.pressed]}
    >
      <View style={styles.resultText}>
        <Text style={styles.resultLabel}>결과물</Text>
        <Text style={styles.resultName} numberOfLines={2}>{activity.title}</Text>
      </View>
      <Text style={styles.resultLink}>작품 자세히 보기 →</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 28 },
  axis: { width: 19.2, alignItems: 'center' },
  dot: { width: 19.2, height: 19.2 },
  dotMuted: { width: 19.2, height: 19.2, borderRadius: 9.6, borderWidth: 5, borderColor: RP.neutral200, backgroundColor: RP.white },
  axisLine: { flex: 1, width: 2.4, backgroundColor: RP.neutral200 },
  axisLineLast: { backgroundColor: RP.white },
  rowBody: { flex: 1, minWidth: 0, flexDirection: 'row', gap: 28 },
  rowBodyStacked: { flexDirection: 'column', gap: 12 },
  stage: { width: 180, gap: 4 },
  stageStacked: { width: '100%' },
  stageLabel: { ...RT.bodySRegular, fontWeight: '700' },
  stageTitle: { ...RT.bodyM, color: RP.neutral900 },
  stageTitleMuted: { color: RP.neutral500 },
  mutedText: { color: RP.neutral500 },
  records: { flex: 1, minWidth: 0, gap: 8, paddingBottom: 40 },
  recordsLast: { paddingBottom: 0 },
  chat: { backgroundColor: RP.white, borderWidth: 2, borderColor: RP.neutral200, borderRadius: 24, overflow: 'hidden' },
  chatLines: { padding: 24, gap: 12 },
  qdoriRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, paddingRight: 48 },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: RP.purple50,
    borderWidth: 1.4,
    borderColor: RP.purple200,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImage: { width: 39.6, height: 39.6 },
  speakerInitial: { ...RT.bodyS, color: RP.purple600 },
  speakerName: { ...RT.caption, color: RP.purple600, marginBottom: 2 },
  qdoriBubble: {
    flexShrink: 1,
    backgroundColor: RP.white,
    borderWidth: 1,
    borderColor: RP.neutral200,
    borderTopLeftRadius: 6,
    borderTopRightRadius: 24,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
    paddingHorizontal: 18,
    paddingVertical: 12,
  },
  qdoriText: { ...RT.bodySRegular, color: RP.neutral700 },
  childRow: { flexDirection: 'row', justifyContent: 'flex-end', paddingLeft: 48 },
  childBubble: {
    flexShrink: 1,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 6,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
    paddingHorizontal: 18,
    paddingVertical: 12,
  },
  childText: { ...RT.bodyS, color: RP.neutral900 },
  chatFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderTopWidth: 1.2,
    borderTopColor: RP.neutral200,
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  chatFooterText: { ...RT.bodyS, color: RP.neutral700 },
  chatFooterMuted: { ...RT.bodySRegular, color: RP.neutral500, textAlign: 'center' },
  chevron: { width: 16, height: 16 },
  chevronOpen: { transform: [{ rotate: '180deg' }] },
  noteRow: { flexDirection: 'row', gap: 8, paddingHorizontal: 4 },
  noteRowTop: { paddingTop: 0 },
  noteArrow: { ...RT.bodySRegular },
  noteText: { ...RT.bodySRegular, color: RP.neutral800, flexShrink: 1 },
  noteTextMuted: { color: RP.neutral800 },
  result: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 20,
    backgroundColor: RP.white,
    borderWidth: 2,
    borderColor: RP.neutral200,
    borderRadius: 20,
    padding: 20,
  },
  resultText: { flex: 1, minWidth: 0, gap: 4 },
  resultLabel: { ...RT.caption, color: RP.orange600 },
  resultName: { ...RT.bodyM, color: RP.neutral900 },
  resultLink: { ...RT.bodyS, color: RP.neutral700 },
  pressed: { opacity: 0.85 },
});
