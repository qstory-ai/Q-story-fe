import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/shared/ui';
import { reportPalette as RP, reportType as RT } from '@/widgets/session-report';

import { sameLocalDay, visibleMonthCells } from '../model/report-home';

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'] as const;

/**
 * PAR-10A 독서 달력. 기록이 있는 날에 점을 찍고, 고른 날은 보라 원, 오늘은 테두리 원으로 표시한다.
 * 고른 날의 기록은 달력 옆(넓은 화면) 또는 아래 카드가 그린다 - 이 컴포넌트는 날짜만 고른다.
 */
export function ReportCalendar({
  recordDates,
  selected,
  onSelect,
  initialMonth,
}: {
  recordDates: Date[];
  selected: Date;
  onSelect: (day: Date) => void;
  initialMonth: Date;
}) {
  const [month, setMonth] = useState(() => new Date(initialMonth.getFullYear(), initialMonth.getMonth(), 1));
  const cells = useMemo(() => visibleMonthCells(month), [month]);
  const today = new Date();
  const hasRecord = (day: Date) => recordDates.some((date) => sameLocalDay(date, day));
  const move = (delta: number) => setMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() + delta, 1));

  return (
    <View style={styles.box}>
      <View style={styles.header}>
        <Pressable accessibilityRole="button" accessibilityLabel="이전 달" onPress={() => move(-1)} style={({ pressed }) => [styles.nav, pressed && styles.pressed]}>
          <Icon name="back" size={16} color={RP.neutral700} />
        </Pressable>
        <Text style={styles.month} accessibilityRole="header" aria-live="polite">{`${month.getFullYear()}년 ${month.getMonth() + 1}월`}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="다음 달" onPress={() => move(1)} style={({ pressed }) => [styles.nav, pressed && styles.pressed]}>
          <Icon name="chevronRight" size={16} color={RP.neutral700} />
        </Pressable>
      </View>
      <View style={styles.week}>
        {WEEKDAYS.map((label, index) => (
          <Text key={label} style={[styles.weekday, index === 0 && styles.sunday, index === 6 && styles.saturday]}>{label}</Text>
        ))}
      </View>
      <View style={styles.grid}>
        {cells.map((day) => {
          const inMonth = day.getMonth() === month.getMonth();
          const isSelected = sameLocalDay(day, selected);
          const isToday = sameLocalDay(day, today);
          const dot = hasRecord(day);
          const weekday = day.getDay();
          return (
            <Pressable
              key={day.toISOString()}
              accessibilityRole="button"
              accessibilityLabel={`${day.getMonth() + 1}월 ${day.getDate()}일${dot ? ', 기록 있음' : ''}`}
              aria-selected={isSelected}
              onPress={() => {
                onSelect(day);
                if (!inMonth) setMonth(new Date(day.getFullYear(), day.getMonth(), 1));
              }}
              style={styles.cell}
            >
              <View style={[styles.day, isToday && styles.today, isSelected && styles.selected]}>
                <Text
                  style={[
                    styles.dayText,
                    weekday === 0 && styles.sunday,
                    weekday === 6 && styles.saturday,
                    !inMonth && styles.outside,
                    isSelected && styles.selectedText,
                  ]}
                >
                  {day.getDate()}
                </Text>
              </View>
              <View style={[styles.dot, dot && (inMonth ? styles.dotOn : styles.dotDim)]} />
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { borderWidth: 1.5, borderColor: RP.neutral200, borderRadius: 24, padding: 16, paddingTop: 20, gap: 8 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 2 },
  nav: { width: 34, height: 34, borderRadius: 17, backgroundColor: RP.neutral100, alignItems: 'center', justifyContent: 'center' },
  month: { ...RT.bodyM, fontWeight: '400', color: RP.neutral900 },
  week: { flexDirection: 'row' },
  weekday: { flex: 1, textAlign: 'center', ...RT.caption, fontWeight: '400', color: RP.neutral500, paddingVertical: 6 },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: `${100 / 7}%`, alignItems: 'center', paddingVertical: 4, gap: 4 },
  day: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  today: { borderWidth: 1.5, borderColor: RP.purple500 },
  selected: { backgroundColor: RP.purple500, borderColor: RP.purple500 },
  dayText: { ...RT.caption, fontSize: 15, fontWeight: '400', color: RP.neutral900 },
  selectedText: { color: RP.white, fontWeight: '700' },
  sunday: { color: RP.pink500 },
  saturday: { color: RP.sky500 },
  outside: { color: RP.neutral200 },
  dot: { width: 5, height: 5, borderRadius: 3 },
  dotOn: { backgroundColor: RP.purple500 },
  dotDim: { backgroundColor: RP.purple200 },
  pressed: { opacity: 0.85 },
});
