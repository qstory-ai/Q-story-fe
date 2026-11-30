import { Image, Pressable, StyleSheet, Text, View } from 'react-native';

import { kidColor, useKidScale } from '@/shared/ui';

import { NOTES, notesCount, notesTitle } from '../model/script';
import { authorAsset, authorColor, fill } from './parts';

const SPRINGS = Array.from({ length: 12 }, (_, index) => index);

/** 이야기 노트(09). 화면을 25% 어둡게 덮고 지금까지 적힌 장면을 보여 준다. 바깥을 누르면 닫힌다. */
export function NotesOverlay({ childName, count, onClose }: { childName: string; count: number; onClose: () => void }) {
  const { k, border } = useKidScale();
  const notes = NOTES.slice(0, count);
  return (
    <View accessibilityViewIsModal style={[fill, styles.layer, { paddingTop: k(210), paddingHorizontal: k(40) }]}>
      <Pressable accessibilityRole="button" accessibilityLabel="이야기 노트 닫기" onPress={onClose} style={[fill, styles.dim]} />
      <View
        style={[
          styles.panel,
          {
            maxWidth: k(1400),
            borderRadius: k(36),
            borderWidth: border(6),
            paddingTop: k(48),
            paddingBottom: k(44),
            paddingHorizontal: k(60),
            gap: k(24),
            boxShadow: `0px ${k(10)}px 0px ${kidColor.hardShadow}`,
          } as never,
        ]}
      >
        <View pointerEvents="none" style={[styles.springs, { top: k(-38), left: k(68), right: k(62) }]}>
          {SPRINGS.map((index) => (
            <View key={index} style={[styles.spring, { width: k(26), height: k(56), borderRadius: k(24), borderWidth: border(3) }]} />
          ))}
        </View>

        <View style={[styles.header, { gap: k(20) }]}>
          <Text accessibilityRole="header" style={[styles.title, { fontSize: k(44), lineHeight: k(66), letterSpacing: k(-0.88) }]}>
            {notesTitle(childName)}
          </Text>
          <View style={[styles.countTag, { borderWidth: border(3), paddingLeft: k(20), paddingRight: k(24), paddingVertical: k(8) }]}>
            <Text style={[styles.countText, { fontSize: k(26), lineHeight: k(39), letterSpacing: k(-0.52) }]}>{notesCount(count)}</Text>
          </View>
        </View>

        {notes.map((note, index) => (
          <View key={note.head} style={{ gap: k(24) }}>
            {index > 0 ? <View style={[styles.divider, { height: border(3) }]} /> : null}
            <View style={{ gap: k(8) }}>
              <Text style={[styles.head, { fontSize: k(26), lineHeight: k(39), letterSpacing: k(-0.52) }]}>{note.head}</Text>
              <View style={[styles.line, { gap: k(12) }]}>
                <View style={[styles.pencil, { width: k(28), height: k(28), borderRadius: k(14) }]}>
                  <Image source={{ uri: authorAsset('glyph-pencil-small.svg') }} style={{ width: k(16), height: k(16) }} />
                </View>
                <Text style={[styles.lineText, { fontSize: k(30), lineHeight: k(45), letterSpacing: k(-0.6) }]}>{note.line}</Text>
              </View>
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  layer: { alignItems: 'center' },
  dim: { backgroundColor: authorColor.dim },
  panel: { width: '100%', backgroundColor: kidColor.ivory, borderColor: kidColor.purple500 },
  springs: { position: 'absolute', flexDirection: 'row', justifyContent: 'space-between' },
  spring: { backgroundColor: kidColor.white, borderColor: kidColor.neutral400 },
  header: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' },
  title: { flexShrink: 1, fontWeight: '800', color: kidColor.neutral900 },
  countTag: { borderRadius: 999, borderColor: kidColor.white, backgroundColor: authorColor.yellow600 },
  countText: { fontWeight: '800', color: kidColor.white },
  divider: { backgroundColor: kidColor.orange100 },
  head: { fontWeight: '700', color: authorColor.neutral600 },
  line: { flexDirection: 'row', alignItems: 'center' },
  pencil: { alignItems: 'center', justifyContent: 'center', backgroundColor: authorColor.yellow500 },
  lineText: { flexShrink: 1, fontWeight: '800', color: kidColor.neutral900 },
});
