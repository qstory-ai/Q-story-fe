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
          <Icon name="chevronLeft" size={20} color={RP.neutral700} />
        </Pressable>
        <Text style={styles.month} accessibilityRole="header" aria-live="polite">{`${month.getFullYear()}년 ${month.getMonth() + 1}월`}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="다음 달" onPress={() => move(1)} style={({ pressed }) => [styles.nav, pressed && styles.pressed]}>
          <Icon name="chevronRight" size={20} color={RP.neutral700} />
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
  box: { borderWidth: 1, borderColor: RP.neutral200, borderRadius: 24, padding: 20, gap: 8 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingBottom: 12 },
  nav: { width: 40, height: 40, borderRadius: 20, backgroundColor: RP.neutral100, alignItems: 'center', justifyContent: 'center' },
  month: { ...RT.bodyL, color: RP.neutral900 },
  week: { flexDirection: 'row' },
  weekday: { flex: 1, textAlign: 'center', ...RT.bodyS, fontSize: 15, lineHeight: 24, color: RP.neutral500, paddingVertical: 6 },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: `${100 / 7}%`, alignItems: 'center', paddingVertical: 4, gap: 4 },
  day: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  today: { borderWidth: 1.5, borderColor: RP.purple500 },
  selected: { backgroundColor: RP.purple500, borderColor: RP.purple500 },
  dayText: { ...RT.bodyS, color: RP.neutral900 },
  selectedText: { color: RP.white },
  sunday: { color: RP.pink500 },
  saturday: { color: RP.sky600 },
  outside: { color: RP.neutral300 },
  dot: { width: 6, height: 6, borderRadius: 3 },
  dotOn: { backgroundColor: RP.purple500 },
  dotDim: { backgroundColor: RP.purple200 },
  pressed: { opacity: 0.85 },
});
