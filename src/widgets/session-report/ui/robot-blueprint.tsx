import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Image, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';

import type { ReadingActivity } from '../lib/reading-activities';
import { formatReportDate } from '../lib/report-document';
import { RP, reportAsset, webOnly } from './report-palette';

const STAGE_W = 1920;
const STAGE_H = 1080;
const BLUEPRINT_LINE = RP.sky700;
const PAPER = RP.yellow50;
const TAPE = RP.yellow200;
const STAMP = RP.pink600;

/** 설계 답 순서(생김새 · 하는 일 · 만든 이유)에 붙이는 짧은 이름. */
const ANSWER_LABEL = ['생김새', '하는 일'];

/**
 * TR-06A 로봇 설계도 - 리포트 02의 "작품 자세히 보기"로 여는 전체 화면. 시안 1920x1080 무대를 화면에 맞게 줄여 그린다.
 * 로봇 이름·설계 답·설계자·날짜는 저장된 활동 기록 그대로 쓴다. 그림이 없으면 빈 사진 자리만 둔다.
 */
export function RobotBlueprint({ activity, designerFallback, onClose }: {
  activity: ReadingActivity;
  /** payload.designer가 없을 때 쓸 이름(아이 이름). */
  designerFallback?: string | null;
  onClose: () => void;
}) {
  const { width, height } = useWindowDimensions();
  const scale = Math.min(width / STAGE_W, height / STAGE_H);
  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const answers = activity.pairs.slice(0, 2);
  const reason = activity.pairs[2]?.answer ?? '';
  const designer = activity.designer || designerFallback || '';
  const photo = activity.images?.find((image) => image.url)?.url ?? null;
  const date = formatReportDate(activity.createdAt).replace(/\s*\(.+\)$/, '');
  const rows = [
    reason ? { label: '만든 이유', value: reason } : null,
    designer ? { label: '설계자', value: designer } : null,
    date ? { label: '날짜', value: `${date}.` } : null,
  ].filter((row): row is { label: string; value: string } => Boolean(row));

  const view = (
    <View style={styles.backdrop} accessibilityViewIsModal aria-modal role="dialog" aria-label={`${activity.title} ${activity.house ? '집' : '로봇'} 설계도`}>
      <View style={{ width: STAGE_W * scale, height: STAGE_H * scale, overflow: 'hidden' }}>
        <View style={[styles.stage, { transform: [{ scale }] }, webOnly({ transformOrigin: 'top left' })]}>
          <Image source={{ uri: reportAsset('robot-blueprint-bg.png') }} style={styles.bg} resizeMode="cover" accessibilityElementsHidden importantForAccessibility="no" />
          <Text style={styles.title} accessibilityRole="header">짜잔! 완성됐어!</Text>

          <View style={styles.photo}>
            <View style={[styles.tape, styles.photoTapeLeft]} />
            <View style={[styles.tape, styles.photoTapeRight]} />
            <View style={styles.photoSlot}>
              {photo ? (
                <Image source={{ uri: photo }} style={styles.photoImage} resizeMode="cover" accessibilityLabel={`${activity.title} 그림`} />
              ) : null}
            </View>
            <Text style={styles.photoCaption} numberOfLines={1}>{activity.title}</Text>
          </View>

          <View style={styles.sheet}>
            <View style={[styles.tape, styles.sheetTape]} />
            <View style={styles.sheetFrame}>
              <Text style={styles.eyebrow}>{activity.house ? 'HOUSE BLUEPRINT' : 'ROBOT BLUEPRINT'}</Text>
              <Text style={styles.robotName} numberOfLines={2}>{activity.title}</Text>
              {answers.map((pair, index) => (
                <View key={pair.question || index} style={styles.answer}>
                  <View style={styles.answerNo}>
                    <Text style={styles.answerNoText}>{index + 1}</Text>
                  </View>
                  <View style={styles.answerText}>
                    <Text style={styles.answerQuestion} numberOfLines={1}>
                      {[ANSWER_LABEL[index], pair.question].filter(Boolean).join(' · ')}
                    </Text>
                    <Text style={styles.answerValue} numberOfLines={2}>{pair.answer}</Text>
                  </View>
                </View>
              ))}
              {rows.length > 0 ? (
                <View style={styles.table}>
                  {rows.map((row, index) => (
                    <View key={row.label} style={[styles.tableRow, index > 0 && styles.tableRowRule]}>
                      <Text style={styles.tableLabel}>{row.label}</Text>
                      <Text style={styles.tableValue} numberOfLines={2}>{row.value}</Text>
                    </View>
                  ))}
                </View>
              ) : null}
              <View style={styles.stamp} accessibilityElementsHidden importantForAccessibility="no">
                <Text style={styles.stampText}>{'Q-LAB\n승인'}</Text>
              </View>
            </View>
          </View>

          <Pressable accessibilityRole="button" onPress={onClose} style={({ pressed }) => [styles.back, pressed && styles.pressed]}>
            <Text style={styles.backText}>리포트로 돌아가기</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
  if (typeof document === 'undefined') return view;
  return createPortal(view, document.body);
}

const styles = StyleSheet.create({
  backdrop: {
    position: 'fixed' as 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 1000,
    backgroundColor: RP.sky100,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stage: { position: 'absolute', top: 0, left: 0, width: STAGE_W, height: STAGE_H },
  bg: { position: 'absolute', top: 0, left: 0, width: STAGE_W, height: STAGE_H },
  title: {
    position: 'absolute',
    top: 78,
    left: 0,
    right: 0,
    textAlign: 'center',
    fontSize: 56,
    lineHeight: 72,
    fontWeight: '800',
    color: RP.neutral900,
  },
  tape: { position: 'absolute', height: 36, backgroundColor: TAPE, opacity: 0.9 },
  photo: {
    position: 'absolute',
    left: 270,
    top: 268,
    width: 552,
    height: 556,
    backgroundColor: PAPER,
    borderRadius: 12,
    padding: 22,
    paddingBottom: 0,
    transform: [{ rotate: '2deg' }],
    ...webOnly({ boxShadow: '0 6px 0 rgba(39, 34, 45, 0.12)' }),
  },
  photoTapeLeft: { top: -24, left: 60, width: 118, transform: [{ rotate: '6deg' }] },
  photoTapeRight: { top: -22, right: 90, width: 118, transform: [{ rotate: '-4deg' }] },
  photoSlot: {
    height: 456,
    borderRadius: 28,
    borderWidth: 3,
    borderStyle: 'dashed',
    borderColor: RP.sky300,
    backgroundColor: '#f7f9ff',
    overflow: 'hidden',
  },
  photoImage: { width: '100%', height: '100%' },
  photoCaption: { marginTop: 16, textAlign: 'center', fontSize: 26, lineHeight: 36, fontWeight: '800', color: RP.neutral900 },
  sheet: {
    position: 'absolute',
    left: 1022,
    top: 228,
    width: 580,
    height: 600,
    backgroundColor: PAPER,
    borderRadius: 12,
    padding: 20,
    ...webOnly({ boxShadow: '0 6px 0 rgba(39, 34, 45, 0.12)' }),
  },
  sheetTape: { top: -32, left: 254, width: 116, transform: [{ rotate: '-2deg' }] },
  sheetFrame: { flex: 1, borderWidth: 3, borderColor: BLUEPRINT_LINE, paddingHorizontal: 36, paddingTop: 28, gap: 16 },
  eyebrow: { fontSize: 16, lineHeight: 22, fontWeight: '700', color: BLUEPRINT_LINE, letterSpacing: 0.5 },
  // 시안처럼 이름 하나가 한 줄에 들어가게(안쪽 폭 462) - 44·800이면 "반짝반짝 무지개 바퀴 로봇"이 두 줄이 된다.
  robotName: { fontSize: 40, lineHeight: 50, fontWeight: '700', color: RP.neutral900, marginTop: -8 },
  answer: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  answerNo: { width: 36, height: 36, borderRadius: 18, backgroundColor: RP.sky500, alignItems: 'center', justifyContent: 'center', marginTop: 4 },
  answerNoText: { color: RP.white, fontSize: 20, lineHeight: 24, fontWeight: '700' },
  answerText: { flex: 1, minWidth: 0 },
  answerQuestion: { fontSize: 16, lineHeight: 24, color: RP.neutral500 },
  answerValue: { fontSize: 26, lineHeight: 36, fontWeight: '800', color: RP.neutral900 },
  table: { borderWidth: 3, borderColor: RP.sky500, borderRadius: 14, overflow: 'hidden', marginTop: 4 },
  tableRow: { flexDirection: 'row', minHeight: 48 },
  tableRowRule: { borderTopWidth: 2, borderTopColor: RP.sky500 },
  tableLabel: {
    width: 136,
    paddingHorizontal: 14,
    paddingVertical: 11,
    backgroundColor: RP.sky100,
    borderRightWidth: 2,
    borderRightColor: RP.sky500,
    fontSize: 17,
    lineHeight: 24,
    color: RP.sky600,
  },
  tableValue: { flex: 1, paddingHorizontal: 16, paddingVertical: 10, fontSize: 21, lineHeight: 28, color: RP.neutral900, backgroundColor: RP.white },
  stamp: {
    position: 'absolute',
    right: -6,
    bottom: 4,
    width: 92,
    height: 92,
    borderRadius: 46,
    borderWidth: 3,
    borderColor: STAMP,
    alignItems: 'center',
    justifyContent: 'center',
    transform: [{ rotate: '14deg' }],
  },
  stampText: { color: STAMP, fontSize: 18, lineHeight: 24, fontWeight: '700', textAlign: 'center' },
  back: {
    position: 'absolute',
    left: 960 - 112,
    top: 940,
    width: 224,
    height: 64,
    borderRadius: 32,
    backgroundColor: RP.purple500,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backText: { color: RP.white, fontSize: 20, lineHeight: 28, fontWeight: '700' },
  pressed: { opacity: 0.85 },
});
