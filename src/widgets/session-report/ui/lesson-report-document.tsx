import { useCallback, useState, type ReactNode } from 'react';
import { Image, Platform, Pressable, StyleSheet, Text, View, type ImageSourcePropType, type LayoutChangeEvent } from 'react-native';

import type { ReadingActivity } from '../lib/reading-activities';
import { formatMinutes, formatReportDate, reportMetrics } from '../lib/report-document';
import type { StoryEndStatus } from '@/entities/story-completion';
import { Metric } from './report-document';
import { RP, RT, webOnly } from './report-palette';
import type { LessonReportSection } from './session-report';

/** 사이드바를 옆에 둘 수 있는 최소 폭 - 보호자 리포트 문서(ReportDocument)와 같다. */
const SIDEBAR_MIN = 1080;
const SIDEBAR_W = 360;

export type LessonReportDocumentProps = {
  storyTitle: string;
  cover: ImageSourcePropType | null;
  completedAt?: string | null;
  durationSeconds?: number | null;
  /** 첫 칩(보라) - "반 수업 리포트" / "선생님 수업 리포트" / "집에서 읽은 기록". */
  kindChip: string;
  /** 나머지 회색 칩 - "6명 참여" 등. */
  chips?: string[];
  heading: string;
  subline?: string | null;
  /** 머리 카드의 숫자 칸(동화 본편 · 기록된 질문 · 독후 활동 · 플레이 시간). */
  metrics?: { endStatus: StoryEndStatus | null | undefined; askedQuestions: number; activities: readonly ReadingActivity[] };
  /** 목차 - SessionReport 의 번호 구역과 같은 목록(lessonReportSections). 비어 있으면 목차를 그리지 않는다. */
  sections: LessonReportSection[];
  /** 사이드바 마지막 상자(목록으로 돌아가기 · 인쇄). */
  sideBox?: ReactNode;
  /** 본문 위 줄(리포트 목록으로 · 경로). */
  topBar?: ReactNode;
  /** 본문 아래(세션 코드 등). */
  footer?: ReactNode;
  /** 본문 구역들(ReportBody). */
  children: ReactNode;
};

/**
 * 선생님·반 수업 리포트 문서(Figma PAR-11B) - 보호자 리포트 문서(PAR-11)와 같은 틀에
 * 왼쪽 사이드바(작품 정보 · 목차 · 안내 상자)와 오른쪽 본문(머리 카드 · 번호 구역)을 둔다.
 * 본문 내용은 예전 SessionReport 의 선생님·반 수업 보기를 그대로 쓴다.
 */
export function LessonReportDocument(props: LessonReportDocumentProps) {
  const { sections } = props;
  const [width, setWidth] = useState(0);
  const [activeSection, setActiveSection] = useState<string | null>(sections[0]?.id ?? null);
  const onLayout = useCallback((event: LayoutChangeEvent) => setWidth(event.nativeEvent.layout.width), []);
  const sideBySide = width >= SIDEBAR_MIN;
  const mainWidth = sideBySide ? width - SIDEBAR_W - 40 : width;
  const narrow = mainWidth > 0 && mainWidth < 760;
  const metrics = props.metrics
    ? reportMetrics({ ...props.metrics, durationSeconds: props.durationSeconds })
    : null;

  const scrollTo = (id: string) => {
    setActiveSection(id);
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const minutes = formatMinutes(props.durationSeconds);
  const sidebar = (
    <View style={[s.sidebar, sideBySide ? s.sidebarSide : s.sidebarTop, sideBySide && webOnly({ position: 'sticky', top: 24, maxHeight: 'calc(100vh - 48px)', overflowY: 'auto' })]}>
      <View style={[s.sideCard, !sideBySide && s.sideCardRow]}>
        {props.cover ? (
          <Image
            source={props.cover}
            style={[s.cover, !sideBySide && s.coverSmall]}
            resizeMode="cover"
            accessibilityLabel={`${props.storyTitle} 표지`}
          />
        ) : null}
        <View style={s.coverText}>
          <Text style={s.coverTitle} numberOfLines={2}>{props.storyTitle}</Text>
          <Text style={s.coverMeta}>
            {[formatReportDate(props.completedAt), minutes && `${minutes} 이용`].filter(Boolean).join(' · ')}
          </Text>
        </View>
      </View>
      {sideBySide && sections.length > 0 ? (
        <View style={[s.sideCard, s.toc]} accessibilityRole="list" aria-label="리포트 목차">
          {sections.map((section) => {
            const active = activeSection === section.id;
            return (
              <Pressable
                key={section.id}
                accessibilityRole="link"
                aria-current={active ? 'location' : undefined}
                onPress={() => scrollTo(section.id)}
                style={({ pressed }) => [s.tocItem, active && s.tocItemActive, pressed && s.pressed]}
              >
                <Text style={[s.tocNo, active && s.tocActiveText]}>{section.no}</Text>
                <Text style={[s.tocLabel, active && s.tocActiveText]}>{section.title}</Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}
      {props.sideBox}
    </View>
  );

  return (
    <View onLayout={onLayout} style={[s.root, sideBySide && s.rootSide]}>
      {width > 0 ? sidebar : null}
      <View style={[s.main, sideBySide && s.mainSide]}>
        {props.topBar}
        <View style={[s.card, narrow && s.cardNarrow]}>
          <View style={s.chips}>
            <View style={[s.chip, s.chipKind]}>
              <Text style={[s.chipText, s.chipKindText]}>{props.kindChip}</Text>
            </View>
            {(props.chips ?? []).map((chip) => (
              <View key={chip} style={s.chip}>
                <Text style={s.chipText}>{chip}</Text>
              </View>
            ))}
          </View>
          <View style={s.headingBlock}>
            <Text style={[s.heading, narrow && s.headingNarrow]} accessibilityRole="header">{props.heading}</Text>
            {props.subline ? <Text style={s.subline}>{props.subline}</Text> : null}
          </View>
          {metrics ? (
            <View style={s.metrics}>
              <Metric icon="metric-story.svg" label="동화 본편" value={metrics.storyValue} bg={RP.pink50} color={RP.pink500} />
              <Metric icon="metric-question.svg" label="기록된 질문" value={metrics.askedValue} bg={RP.sky50} color={RP.sky500} />
              <Metric icon="metric-activity.svg" label="독후 활동" value={metrics.activityValue} bg={RP.green50} color={RP.green600} />
              <Metric icon="metric-time.svg" label="플레이 시간" value={metrics.timeValue} bg={RP.orange50} color={RP.orange500} />
            </View>
          ) : null}
        </View>
        {props.children}
        {props.footer}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  root: { width: '100%', gap: 24 },
  rootSide: { flexDirection: 'row', alignItems: 'flex-start', gap: 40 },
  sidebar: { gap: 16 },
  sidebarSide: { width: SIDEBAR_W },
  sidebarTop: { width: '100%' },
  main: { gap: 24, minWidth: 0 },
  mainSide: { flex: 1 },
  sideCard: { backgroundColor: RP.white, borderWidth: 2, borderColor: RP.neutral100, borderRadius: 32, padding: 20, gap: 16 },
  sideCardRow: { flexDirection: 'row', alignItems: 'center', borderRadius: 24 },
  cover: { width: '100%', height: 180, borderRadius: 20, backgroundColor: RP.neutral100 },
  coverSmall: { width: 96, height: 72, borderRadius: 14 },
  coverText: { flexShrink: 1, gap: 4, paddingHorizontal: 4 },
  coverTitle: { ...RT.bodyM, color: RP.neutral900 },
  coverMeta: { ...RT.bodySRegular, fontSize: 15, lineHeight: 22, color: RP.neutral500 },
  toc: { padding: 16, gap: 4 },
  tocItem: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingHorizontal: 16, paddingVertical: 16, borderRadius: 16 },
  tocItemActive: { backgroundColor: RP.purple50 },
  tocNo: { ...RT.caption, fontWeight: '400', color: RP.neutral500 },
  tocLabel: { ...RT.bodySRegular, fontSize: 16, color: RP.neutral700, flexShrink: 1 },
  tocActiveText: { color: RP.purple500, fontWeight: '700' },
  card: { backgroundColor: RP.white, borderWidth: 2, borderColor: RP.neutral100, borderRadius: 32, padding: 44, gap: 28 },
  cardNarrow: { padding: 24, gap: 20, borderRadius: 24 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { backgroundColor: RP.neutral100, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 5 },
  chipText: { ...RT.caption, color: RP.neutral700 },
  chipKind: { backgroundColor: RP.purple500 },
  chipKindText: { color: RP.white },
  headingBlock: { gap: 6, marginTop: -12 },
  heading: { ...RT.h3, color: RP.neutral900 },
  headingNarrow: { fontSize: 26, lineHeight: 36 },
  subline: { ...RT.bodySRegular, fontSize: 15, lineHeight: 22, color: RP.neutral500 },
  metrics: { flexDirection: 'row', flexWrap: 'wrap', gap: 16 },
  pressed: { opacity: 0.85 },
});
