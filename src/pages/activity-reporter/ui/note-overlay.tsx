import { StyleSheet, Text, View } from 'react-native';

import { KidIcon, kidColor, useKidScale } from '@/shared/ui';

import { interviewScript, noteScript, oneLine } from '../model/script';
import { DimOverlay, ReporterChoiceButton, hardShadow, kidText, reporterColor } from './reporter-parts';

/** 취재 노트 덮개(피그마 1193:3360). 지금까지 적힌 발견을 count개까지 보여 준다. */
const RING_COUNT = 12;

export function NoteOverlay({ count, onMore, onWrite }: { count: number; onMore: () => void; onWrite: () => void }) {
  const { k, border } = useKidScale();
  const line = border(6);
  const notes = interviewScript.turns.slice(0, count);
  const dot = k(28);
  return (
    <DimOverlay onClose={onMore} closeLabel={noteScript.more.label}>
      <View style={[styles.layer, { paddingTop: k(210) }]} pointerEvents="box-none">
        <View
          accessibilityLabel={`${noteScript.title} ${count}${noteScript.countSuffix}`}
          style={[
            styles.card,
            {
              width: k(1400),
              minHeight: k(550),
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
            <Text style={kidText(k, 44, '800')}>{noteScript.title}</Text>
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
          <View style={{ gap: k(20) }}>
            {notes.map((note, index) => (
              <View key={note.question} style={{ gap: k(20) }}>
                {index > 0 ? <View style={{ height: border(3), backgroundColor: kidColor.orange100 }} /> : null}
                <View>
                  <Text style={kidText(k, 26, '700', reporterColor.neutral600)}>{oneLine(note.question)}</Text>
                  <View style={[styles.row, { gap: k(14) }]}>
                    <View style={[styles.center, { width: dot, height: dot, borderRadius: dot / 2, backgroundColor: reporterColor.yellow400 }]}>
                      <KidIcon name="activity-reporter/icon-found" size={k(16)} />
                    </View>
                    <Text style={[kidText(k, 30, '800'), styles.shrink]}>{note.finding}</Text>
                  </View>
                </View>
              </View>
            ))}
          </View>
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
