// 회차 리포트 위젯 - 리더(pages/one-story)의 리포트 카드와 리포트 기록·대시보드 화면이 함께 쓴다.
export { ReportContent } from './ui/report-content';
export { ReportHeader } from './ui/report-header';
export { ReportBody } from './ui/report-body';
export {
  SessionReport,
  type SessionReportAction,
  type SessionReportData,
  type SessionReportView,
  lessonReportSections,
  type LessonReportSection,
} from './ui/session-report';
export { LessonReportDocument, type LessonReportDocumentProps } from './ui/lesson-report-document';
export { TeacherNoteEditor } from './ui/teacher-note-editor';
export { useCompletionDetail } from './model/use-completion-detail';
export { useDemoAnalysis } from './model/use-demo-analysis';
export { useReportTracking } from './model/use-report-tracking';
export { readAgainChoice } from './lib/session-report';
export { reportViewSourceFrom, type ReportViewSource } from './lib/report-tracking';
export { formatReportDuration } from './lib/format-report-duration';
export { ReadingActivities } from './ui/reading-activities';
export { loadReadingActivities, useReadingActivities, useReadingActivitiesState } from './model/use-reading-activities';
export { toReadingActivity, selectReadingActivities, ACTIVITY_LABEL, type ActivitySource, type ReadingActivity } from './lib/reading-activities';
export { ReportDocument, type ReportDocumentProps } from './ui/report-document';
export { RP as reportPalette, RT as reportType, reportAsset, webOnly } from './ui/report-palette';
export { useStoryCover } from './model/use-story-cover';
export {
  formatReportDate,
  formatMonthDay,
  formatMonthDayWeek,
  formatClock,
  formatMinutes,
  readingSentence,
  askedCount,
} from './lib/report-document';
export { ReportSideBox, ReportSideItem, ReportSideButton, ReportSideChips, ReportSideLinks } from './ui/report-side-box';
export {
  ReportListHead,
  ReportListCard,
  ReportListRow,
  ReportListChip,
  ReportListNote,
  ReportListExtra,
  type ReportChipTone,
} from './ui/report-list-parts';
