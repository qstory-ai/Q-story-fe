import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { RP, RT } from './report-palette';

/**
 * 회차 리포트 맨 위 흰 카드 - 어떤 기록인지(집/반 수업), 동화 제목, 한 줄 설명. 이야기 직후 리포트와 리포트 탭이 같이 쓴다
 * (10/24 QA: 두 화면이 같은 리포트인데 머리·폭·버튼이 달라 다른 화면처럼 보였다).
 */
export function ReportHeader({
  kindLabel,
  title,
  description,
  note,
  children,
}: {
  kindLabel: string;
  title: string;
  description: string;
  /** 설명 아래 작은 안내(예: "이 기록은 리포트 탭에서 다시 볼 수 있어요"). */
  note?: string;
  /** 카드 아래쪽에 붙는 행동(예: 다시 읽기). */
  children?: ReactNode;
}) {
  return (
    <View style={styles.header}>
      <View style={styles.chip}>
        <Text style={styles.chipText}>{kindLabel}</Text>
      </View>
      <Text style={styles.headerTitle}>{title}</Text>
      <Text style={styles.headerBody}>{description}</Text>
      {note ? <Text style={styles.headerNote}>{note}</Text> : null}
      {children ? <View style={styles.headerAction}>{children}</View> : null}
    </View>
  );
}

// 리포트 문서 머리 카드(PAR-11B)와 같은 흰 카드 - 보라 칩, 큰 제목, 회색 설명.
const styles = StyleSheet.create({
  header: {
    borderRadius: 32,
    backgroundColor: RP.white,
    borderWidth: 2,
    borderColor: RP.neutral100,
    padding: 32,
    gap: 10,
    alignItems: 'flex-start',
  },
  chip: { backgroundColor: RP.purple500, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 5 },
  chipText: { ...RT.caption, color: RP.white },
  headerTitle: { ...RT.h4, color: RP.neutral900 },
  headerBody: { ...RT.bodySRegular, fontSize: 16, lineHeight: 24, color: RP.neutral700 },
  headerNote: { ...RT.bodySRegular, fontSize: 14, lineHeight: 20, color: RP.neutral500 },
  headerAction: { alignSelf: 'stretch', gap: 8, marginTop: 4 },
});
