import { Fragment } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { KidChoiceButton, KidIcon, kidColor, kidModalSurface, useKidScale } from '@/shared/ui';

import type { NoteItem } from '../model/flow';
import { COPY } from '../model/script';
import { useRobotCopy } from './robot-copy';
import { LabTag } from './parts';
import { kidType, robotColor, robotIcon } from './tokens';

const RINGS = Array.from({ length: 12 }, (_, index) => index);

/** 스프링 공책 모양의 설계 노트(08, 너비 1400). 답이 다 모였을 때만 "설계 완료"가 붙는다. */
export function NoteCard({ items, complete, onEdit }: { items: NoteItem[]; complete: boolean; onEdit: (index: number) => void }) {
  const { k, border } = useKidScale();
  const copy = useRobotCopy();
  return (
    <View
      style={[
        kidModalSurface(k, border),
        styles.card,
        {
          width: k(1400),
          gap: k(24),
          paddingTop: k(48),
          paddingBottom: k(44),
          paddingHorizontal: k(60),
        },
      ]}
    >
      <View style={[styles.header, { gap: k(20) }]}>
        <Text accessibilityRole="header" style={[styles.title, kidType(k, 44)]}>
          {copy.noteTitle}
        </Text>
        {complete ? (
          <LabTag label={COPY.noteDone} color={robotColor.yellow600} borderColor={kidColor.white} paddingLeft={20} />
        ) : null}
      </View>

      <View style={{ gap: k(20) }}>
        {items.map((item, index) => (
          <Fragment key={item.question}>
            {index > 0 ? <View style={{ height: k(3), backgroundColor: kidColor.orange100 }} /> : null}
            {/* 시안에 없는 고치기 버튼은 항목 오른쪽에 둔다. 항목 높이(90)가 시안과 같게 유지된다. */}
            <View style={[styles.header, { gap: k(24) }]}>
              <View style={[styles.item, { gap: k(6) }]}>
                <Text style={[styles.question, kidType(k, 26)]}>{item.question}</Text>
                <View style={[styles.header, { gap: k(14) }]}>
                  <View style={[styles.pencil, { width: k(28), height: k(28), borderRadius: k(14) }]}>
                    <KidIcon name={robotIcon('icon-pencil')} size={k(16)} />
                  </View>
                  <Text style={[styles.answer, kidType(k, 30)]}>{item.answer || '아직 이야기하지 않았어요'}</Text>
                </View>
              </View>
              <KidChoiceButton label={copy.questions[index].stepLabel + (item.answer ? ' 고치기' : ' 말하기')} icon={robotIcon(item.answer ? 'icon-bg-pencil' : 'icon-bg-mic')} tone="white" onPress={() => onEdit(index)} />
            </View>
          </Fragment>
        ))}
      </View>

      {RINGS.map((index) => (
        <View
          key={index}
          pointerEvents="none"
          style={[
            styles.ring,
            // 시안 좌표는 테두리 안쪽 기준이라 테두리만큼 당긴다.
            {
              left: k(80 + 112 * index) - border(6),
              top: k(-26) - border(6),
              width: k(26),
              height: k(56),
              borderRadius: k(24),
              borderWidth: border(3),
            },
          ]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { maxWidth: '100%', backgroundColor: kidColor.ivory },
  header: { flexDirection: 'row', alignItems: 'center' },
  item: { flex: 1, minWidth: 0 },
  title: { fontWeight: '800', color: kidColor.neutral900, flexShrink: 1 },
  question: { fontWeight: '700', color: robotColor.neutral600 },
  answer: { fontWeight: '800', color: kidColor.neutral900, flexShrink: 1 },
  pencil: { alignItems: 'center', justifyContent: 'center', backgroundColor: robotColor.yellow500 },
  ring: { position: 'absolute', backgroundColor: kidColor.white, borderColor: kidColor.neutral400 },
});
