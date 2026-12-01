import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { KidIcon, kidColor, useKidScale } from '@/shared/ui';

import { oneLine } from '../model/script';
import { useReporterScripts } from './reporter-scripts';
import type { NoteLine } from '../model/steps';
import { DimOverlay, ReporterChoiceButton, hardShadow, kidText, reporterColor } from './reporter-parts';

/**
 * 취재 노트 덮개(피그마 1193:3360 · 2차 수정안 31). 이 세션에서 실제로 묻고 들은 인터뷰를 보여 준다. 많으면 안에서 넘겨 본다.
 * 답은 서버가 줄인 한 줄(summary)을 쓰고, 아직 없거나 줄이지 못했으면 들은 답 그대로다.
 */
const RING_COUNT = 12;

export function NoteOverlay({ reporter, notes, onMore, onWrite }: { reporter: string; notes: NoteLine[]; onMore: () => void; onWrite: () => void }) {
  const { noteScript } = useReporterScripts();
  const { k, border } = useKidScale();
  const line = border(6);
  const count = notes.length;
  const title = noteScript.title(reporter);
  const dot = k(28);
  return (
    <DimOverlay onClose={onMore} closeLabel={noteScript.more.label}>
      <View style={[styles.layer, { paddingTop: k(210) }]} pointerEvents="box-none">
        <View
          accessibilityLabel={`${title} ${count}${noteScript.countSuffix}`}
          style={[
            styles.card,
            {
              width: k(1400),
              borderWidth: line,
              borderRadius: k(40),
              paddingTop: k(48) - line,
              paddingBottom: k(44) - line,
              paddingHorizontal: k(60) - line,
              gap: k(24),
            },
            hardShadow(k),
          ]}
        >
          <View style={[styles.row, { gap: k(20) }]}>
            <Text style={kidText(k, 44, '800')}>{title}</Text>
            <View
              style={{
                borderRadius: 999,
                borderWidth: border(3),
                borderColor: reporterColor.yellow400,
                backgroundColor: reporterColor.yellow100,
                paddingLeft: k(20) - border(3),
                paddingRight: k(24) - border(3),
                paddingVertical: k(8) - border(3),
              }}
            >
              <Text style={kidText(k, 28, '800')}>{`${count}${noteScript.countSuffix}`}</Text>
            </View>
          </View>
          <ScrollView style={{ maxHeight: k(420) }} contentContainerStyle={{ gap: k(20) }}>
            {notes.map((note, index) => (
              <View key={`${index}:${note.question}`} style={{ gap: k(20) }}>
                {index > 0 ? <View style={{ height: border(3), backgroundColor: kidColor.orange100 }} /> : null}
                <View>
                  <Text style={kidText(k, 26, '700', reporterColor.neutral600)}>{oneLine(note.question)}</Text>
                  <View style={[styles.row, { gap: k(14) }]}>
                    <View style={[styles.center, { width: dot, height: dot, borderRadius: dot / 2, backgroundColor: reporterColor.yellow400 }]}>
                      <KidIcon name="activity-reporter/icon-found" size={k(16)} />
                    </View>
                    <Text style={[kidText(k, 30, '800'), styles.shrink]}>{oneLine(note.summary ?? note.answer)}</Text>
                  </View>
                </View>
              </View>
            ))}
          </ScrollView>
          {/* 공책 스프링 고리. 시안: 왼쪽 74에서 112 간격, 카드 위로 32 올라온다. */}
          {Array.from({ length: RING_COUNT }, (_, index) => (
            <View
              key={index}
              pointerEvents="none"
              style={[
                styles.ring,
                { left: k(74 + index * 112) - line, top: -k(32) - line, width: k(26), height: k(56), borderWidth: border(3), borderRadius: k(13) },
              ]}
            />
          ))}
        </View>
      </View>
      <View style={[styles.actions, { bottom: k(90), gap: k(24) }]} pointerEvents="box-none">
        <ReporterChoiceButton label={noteScript.more.label} icon={noteScript.more.icon} tone="purple" onPress={onMore} />
        <ReporterChoiceButton label={noteScript.write.label} icon={noteScript.write.icon} tone="orangeSoft" disabled={count === 0} onPress={onWrite} />
      </View>
    </DimOverlay>
  );
}

const styles = StyleSheet.create({
  layer: { position: 'absolute', top: 0, left: 0, right: 0, alignItems: 'center' },
  card: { backgroundColor: kidColor.ivory, borderColor: kidColor.purple500 },
  row: { flexDirection: 'row', alignItems: 'center' },
  center: { alignItems: 'center', justifyContent: 'center' },
  shrink: { flexShrink: 1 },
  ring: { position: 'absolute', backgroundColor: kidColor.white, borderColor: kidColor.neutral400 },
  actions: { position: 'absolute', left: 0, right: 0, flexDirection: 'row', justifyContent: 'center' },
});
