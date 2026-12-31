import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { webColors as C } from '@/shared/ui';
import { useChildren } from '@/entities/child';
import {
  fetchAdventureProgress,
  todayKst,
  winterScheduleGrid,
  winterScheduleSummary,
  type AdventureChildProgress,
  type MyWinterPass,
  type WinterScheduleCell,
} from '@/entities/winter-order';
import { MT, MyCard, useCompact } from '@/widgets/mypage-layout';

import { GREEN_900, ORANGE_900, SKY_900 } from './winter-pass-kit';

/**
 * 우리 집 모험 일정(시안 MY-22). 이용 시작일부터 4주 달력을 그린다.
 * 날짜는 주문의 이용 기간과 서버 오늘(schedule.today)로 계산하고, 마친 표시는 지금 보는 아이의 기록이다.
 */

const CELL_TONE: Record<string, { bg: string; fg: string }> = {
  READ: { bg: C.pink100, fg: C.pink800 },
  TALK: { bg: C.skyblue100, fg: SKY_900 },
  CREATE: { bg: '#ffe5d4', fg: ORANGE_900 },
  REPORT: { bg: C.green100, fg: GREEN_900 },
};

const GRID_MIN_WIDTH = 860;

export function WinterScheduleView({ pass, token }: { pass: MyWinterPass; token: string }) {
  const compact = useCompact();
  const { selectedChild } = useChildren();
  const [progress, setProgress] = useState<AdventureChildProgress[] | null>(null);
  const { order } = pass;
  const today = pass.schedule?.today ?? todayKst();

  useEffect(() => {
    let alive = true;
    fetchAdventureProgress(token)
      .then((result) => { if (alive) setProgress(result.children); })
      .catch(() => { if (alive) setProgress([]); });
    return () => { alive = false; };
  }, [token]);

  // 지금 보는 아이의 기록. 없으면 첫 아이다.
  const row = progress?.find((item) => item.childId === selectedChild?.id) ?? progress?.[0];
  const grid = winterScheduleGrid(order.accessStartsOn, order.accessEndsOn, today, row?.done ?? []);
  const summary = winterScheduleSummary(order.accessStartsOn, order.accessEndsOn, today);
  const boxes = [
    { label: '오늘', ...summary.today },
    { label: '다음 모험', ...summary.next },
    { label: '주간 리포트', ...summary.report },
  ];

  const table = (
    <View style={[styles.table, compact && { minWidth: GRID_MIN_WIDTH }]}>
      <View style={styles.weekRow}>
        <View style={styles.weekHead} />
        {grid.weekdays.map((day, index) => (
          <Text key={`${day}-${index}`} style={styles.weekday}>{day}</Text>
        ))}
      </View>
      {grid.rows.map((week) => (
        <View key={week.week} style={styles.weekRow}>
          <View style={[styles.weekHead, styles.weekHeadCell]}>
            <Text style={[styles.weekLabel, week.current && styles.weekLabelCurrent]}>{`${week.week}주차`}</Text>
            <Text style={styles.weekName}>{week.name}</Text>
          </View>
          {week.cells.map((cell) => <DayCell key={cell.date} cell={cell} />)}
        </View>
      ))}
    </View>
  );

  return (
    <>
      <View style={[styles.boxes, compact && styles.boxesStack]}>
        {boxes.map((box) => (
          <View key={box.label} style={styles.box}>
            <Text style={styles.boxLabel}>{box.label}</Text>
            <Text style={styles.boxValue}>{box.value}</Text>
            <Text style={styles.boxSub}>{box.sub}</Text>
          </View>
        ))}
      </View>

      <MyCard>
        <View style={styles.heading}>
          <Text style={styles.title} accessibilityRole="header">4주 일정</Text>
          <Text style={styles.subtle}>
            {`우리 집 아이들은 같은 날 새 모험을 만나요. 마친 표시는 ${row?.name ?? selectedChild?.name ?? '아이'}의 기록이에요.`}
          </Text>
        </View>
        {/* 좁은 화면에서는 달력을 줄이지 않고 옆으로 밀어 본다. */}
        {compact ? <ScrollView horizontal showsHorizontalScrollIndicator>{table}</ScrollView> : table}
        <View style={styles.note}>
          <Text style={styles.noteTitle}>놓친 날이 있어도 괜찮아요</Text>
          <Text style={styles.noteBody}>{`이미 열린 모험은 ${pass.summary.untilLabel} 언제든 할 수 있어요.`}</Text>
        </View>
      </MyCard>
    </>
  );
}

function DayCell({ cell }: { cell: WinterScheduleCell }) {
  const tone = cell.kind === 'EMPTY' ? null : CELL_TONE[cell.kind];
  return (
    <View
      style={[styles.cell, tone ? { backgroundColor: tone.bg } : styles.cellEmpty, cell.today && styles.cellToday]}
      accessibilityLabel={[cell.date, cell.label, cell.done ? '마침' : null, cell.today ? '오늘' : null].filter(Boolean).join(' ')}
    >
      <View style={styles.cellTop}>
        <Text style={[styles.cellDate, tone ? { color: tone.fg } : styles.cellDateEmpty, cell.today && styles.cellDateToday]}>{cell.dateLabel}</Text>
        {cell.done ? <Text style={[styles.cellDone, tone ? { color: tone.fg } : null]}>마침</Text> : null}
      </View>
      {cell.label ? (
        <Text style={[styles.cellLabel, tone ? { color: tone.fg } : null]} numberOfLines={2}>{cell.label}</Text>
      ) : cell.today ? (
        <Text style={[styles.cellLabel, styles.cellDateToday]}>오늘</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  boxes: { flexDirection: 'row', gap: 16 },
  boxesStack: { flexDirection: 'column', gap: 12 },
  box: {
    flex: 1,
    gap: 6,
    backgroundColor: C.white,
    borderWidth: 1,
    borderColor: C.neutral300,
    borderRadius: 24,
    paddingHorizontal: 32,
    paddingVertical: 28,
  },
  boxLabel: { ...MT.bodySBold, color: C.neutral600 },
  boxValue: { fontSize: 26, lineHeight: 36, fontWeight: '800', color: C.neutral900 },
  boxSub: { ...MT.bodyS, color: C.neutral700 },

  heading: { gap: 6 },
  title: { fontSize: 26, lineHeight: 34, fontWeight: '700', color: C.neutral900 },
  subtle: { ...MT.bodyS, color: C.neutral700 },

  table: { gap: 24 },
  weekRow: { flexDirection: 'row', gap: 8 },
  weekHead: { width: 132 },
  weekHeadCell: { justifyContent: 'center', gap: 2 },
  weekday: { flex: 1, ...MT.bodySBold, color: C.neutral600, textAlign: 'center' },
  weekLabel: { fontSize: 20, lineHeight: 30, fontWeight: '700', color: C.neutral900 },
  weekLabelCurrent: { color: C.purple600 },
  weekName: { ...MT.bodyS, color: C.neutral700 },
  cell: { flex: 1, minWidth: 0, height: 124, borderRadius: 16, paddingHorizontal: 10, paddingVertical: 12, justifyContent: 'space-between' },
  cellEmpty: { backgroundColor: C.neutral50 },
  cellToday: { backgroundColor: C.white, borderWidth: 2, borderColor: C.purple500 },
  cellTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 4 },
  cellDate: { fontSize: 20, lineHeight: 30, fontWeight: '700' },
  cellDateEmpty: { color: C.neutral600 },
  cellDateToday: { color: C.purple600 },
  cellDone: { ...MT.caption, fontWeight: '700' },
  cellLabel: { ...MT.bodySBold },

  note: { gap: 4, backgroundColor: C.skyblue50, borderWidth: 1, borderColor: C.skyblue200, borderRadius: 16, paddingHorizontal: 24, paddingVertical: 20 },
  noteTitle: { fontSize: 20, lineHeight: 30, fontWeight: '700', color: C.neutral900 },
  noteBody: { ...MT.bodyS, color: C.neutral700 },
});
