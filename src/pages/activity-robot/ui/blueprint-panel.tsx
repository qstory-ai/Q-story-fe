import { Image, StyleSheet, Text, View } from 'react-native';

import { KidIcon, kidColor, useKidScale } from '@/shared/ui';

import type { BlueprintRow } from '../model/flow';
import { COPY } from '../model/script';
import { LabTag } from './parts';
import { kidType, robotAsset, robotColor, robotIcon } from './tokens';

/** 왼쪽 설계도(시안 x90 · y210, 너비 480). 답한 단계는 체크로 바뀌고 지금 단계는 보라 테두리로 표시한다. */
export function BlueprintPanel({ rows, robot }: { rows: BlueprintRow[]; robot: string }) {
  const { k, border } = useKidScale();
  return (
    <View
      style={[
        styles.panel,
        {
          width: k(480),
          gap: k(20),
          paddingTop: k(92),
          paddingBottom: k(60),
          paddingHorizontal: k(28),
          borderRadius: k(48),
          borderWidth: border(3),
        },
      ]}
    >
      <View style={[styles.preview, { height: k(160), borderRadius: k(24), borderWidth: border(3) }]}>
        <Image source={{ uri: robotAsset(robot) }} style={{ width: k(160), height: k(120) }} />
      </View>

      <View style={{ gap: k(10) }}>
        {rows.map((row) => {
          const active = row.status === 'active';
          const done = row.status === 'done';
          return (
            <View
              key={row.number}
              style={[
                styles.row,
                {
                  gap: k(14),
                  paddingLeft: k(12),
                  paddingRight: k(16),
                  // 시안 한 줄은 52다. 테두리 3을 안쪽 여백 6에 포함한다.
                  paddingVertical: k(6) - border(3),
                  borderRadius: k(36),
                  borderWidth: border(3),
                  borderColor: active ? kidColor.purple500 : 'transparent',
                  backgroundColor: active ? kidColor.white : 'transparent',
                },
              ]}
            >
              <View
                style={[
                  styles.center,
                  {
                    width: k(40),
                    height: k(40),
                    borderRadius: k(24),
                    backgroundColor: done ? kidColor.purple500 : active ? kidColor.purple100 : robotColor.neutral100,
                  },
                ]}
              >
                {done ? (
                  <KidIcon name={robotIcon('icon-step-check')} size={k(26)} />
                ) : (
                  <Text style={[styles.number, kidType(k, 22), { color: active ? kidColor.purple500 : kidColor.neutral500 }]}>
                    {row.number}
                  </Text>
                )}
              </View>
              <Text
                numberOfLines={1}
                style={[
                  styles.label,
                  kidType(k, 26),
                  {
                    fontWeight: row.status === 'pending' ? '700' : '800',
                    color: done ? kidColor.neutral900 : active ? kidColor.purple500 : kidColor.neutral500,
                  },
                ]}
              >
                {row.label}
              </Text>
            </View>
          );
        })}
      </View>

      <View style={{ position: 'absolute', left: k(24), top: k(24) }}>
        <LabTag label={COPY.designing} size={24} color={robotColor.purple700} borderColor={kidColor.white} dot />
      </View>
      {/* 아래 꼬리표는 설계도 아래 변에 반쯤 걸친다. */}
      <View pointerEvents="none" style={[styles.bottomTag, { bottom: k(-35) }]}>
        <LabTag label={COPY.blueprint} size={32} color={robotColor.purple700} borderColor={kidColor.white} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { backgroundColor: kidColor.purple50, borderColor: kidColor.white },
  preview: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: kidColor.white,
    borderStyle: 'dashed',
    borderColor: kidColor.purple200,
  },
  row: { flexDirection: 'row', alignItems: 'center' },
  center: { alignItems: 'center', justifyContent: 'center' },
  number: { fontWeight: '800', textAlign: 'center' },
  label: { flexShrink: 1 },
  bottomTag: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
});
