import { Text, View } from 'react-native';
import { useLocation, useNavigate } from 'react-router-dom';

import { ActionButton } from '@/shared/ui';
import { hasKoreanBatchim } from '@/entities/narration';
import { afterReadingKinds, useStoryEntryQuietly } from '@/entities/story';
import { qaPath, useQaSession } from '@/shared/qa';

import { companionForStory } from '../../lib/companion-character';
import type { OneStoryRuntime } from '../../model';
import { styles } from '../styles';
import { ParentReportPanel } from './parent-report-panel';

export function CompletePanel({ runtime }: { runtime: OneStoryRuntime }) {
  const {
    runtimeState,
    isParentReport,
    parentReportInPlayer,
    openParentReport,
    leaveStory,
    restartStory,
    parentReport,
    isClassLesson,
    completionSaveStatus,
    retryCompletionSave,
    liveTurns,
    sessionId,
  } = runtime;
  const navigate = useNavigate();
  const location = useLocation();
  // The loaded package identifies the book even on /demo. Kiosk uses the same activities.
  const storyId = runtime.storyPackage.storyId;
  // 서버가 이 이야기의 독서 후 활동을 비워 두었으면 버튼을 숨긴다. 못 받았거나 필드가 없으면 예전처럼 보여 준다.
  const storyEntry = useStoryEntryQuietly(storyId);
  const noAfterReading = afterReadingKinds(storyEntry)?.length === 0;
  // 방금 읽은 회차 id를 같이 넘겨, 동화작가가 이 회차 대화로 이어 갈 장면을 고르게 한다.
  const qa = useQaSession();
  const afterReadingPath = noAfterReading ? null
    // QA 작업 공간에서는 QA 안의 독후활동 고르기로 이어 간다.
    : qa ? qaPath(storyId, 'after')
      : `/stories/${encodeURIComponent(storyId)}/after${withReadingSession(location.search, sessionId)}`;
  // 오늘 아이가 한 말 - 끝나는 순간 "내가 한 생각"을 한 번 돌아보게 한다(10/19 QA). 도와줘 버튼 말은 뺀다.
  const childLines = liveTurns
    .filter((turn) => turn.role === 'CHILD' && turn.text && !HELP_LABELS.has(turn.text.trim()))
    .map((turn) => turn.text!.trim());

  if (runtimeState.status !== 'complete') {
    return null;
  }

  const objectParticle = hasKoreanBatchim(parentReport.storyTitle) ? '을' : '를';

  return (
    <View style={styles.contentGroup}>
      {!isParentReport ? (
        <>
          <Text style={styles.completeMark}>✦</Text>
          <Text style={styles.heroTitle}>
            오늘 {parentReport.storyTitle}
            {objectParticle}{'\n'}끝까지 함께 읽었어요!
          </Text>
          <Text style={styles.introBody}>{parentReport.completedStory}</Text>
          {childLines.length > 0 && (
            <View style={styles.completeThoughts}>
              <Text style={styles.completeThoughtsTitle}>
                {`오늘 ${isClassLesson ? '우리 반이 ' : ''}${companionForStory(runtime.storyPackage.manifest.storyId).displayName}에게 한 말 ${childLines.length}개`}
              </Text>
              {childLines.slice(-3).map((line, index) => (
                <Text key={`${index}-${line}`} style={styles.completeThoughtLine} numberOfLines={2}>
                  “{line}”
                </Text>
              ))}
            </View>
          )}
          {/* 완주 기록 저장 안내 - 실패하면 리포트·수업 완료가 남지 않으니 숨기지 않고 알린다(lib/completion-save). */}
          {completionSaveStatus === 'saving' && (
            <Text style={styles.completionSaveNote} accessibilityLiveRegion="polite">
              오늘 기록을 저장하고 있어요…
            </Text>
          )}
          {completionSaveStatus === 'failed' && (
            <View style={styles.completionSaveError} accessibilityRole="alert">
              <Text style={styles.completionSaveErrorTitle}>오늘 기록을 아직 저장하지 못했어요</Text>
              <Text style={styles.completionSaveErrorBody}>
                인터넷 연결을 확인한 뒤 다시 저장해 주세요. 저장해야 {isClassLesson ? '수업 기록과 보호자 리포트' : '리포트'}가 남아요.
              </Text>
              <ActionButton variant="secondaryFull" label="다시 저장하기" onPress={retryCompletionSave} />
            </View>
          )}
          {afterReadingPath ? (
            <ActionButton variant="primary" label="독서 후 활동 하러 가기" onPress={() => navigate(afterReadingPath, { state: location.state })} />
          ) : null}
          {parentReportInPlayer ? (
            <ActionButton
              variant={afterReadingPath ? 'secondaryFull' : 'primary'}
              // 반 수업은 선생님이 보는 수업 기록 - 보호자 리포트는 연결된 보호자에게 따로 간다.
              label={isClassLesson ? '오늘 수업 기록 보기' : '보호자 리포트 보기'}
              onPress={openParentReport}
            />
          ) : completionSaveStatus === 'saved' ? (
            // 로그인한 보호자 계정은 리포트를 아이 화면에서 열지 않는다. 보호자가 리포트 탭에서 본다(lib/report-placement).
            <Text style={styles.completeReportNotice} accessibilityLiveRegion="polite">
              {PARENT_REPORT_NOTICE}
            </Text>
          ) : null}
          <View style={styles.splitRow}>
            <ActionButton
              variant="secondary"
              label="홈으로 돌아가기"
              onPress={leaveStory}
            />
            <ActionButton
              variant="secondary"
              label="다시 읽기"
              onPress={restartStory}
            />
          </View>
        </>
      ) : parentReportInPlayer ? (
        <ParentReportPanel runtime={runtime} afterReadingPath={afterReadingPath} />
      ) : null}
    </View>
  );
}

const HELP_LABELS = new Set(['도와줘', '응, 도와줘']);
const PARENT_REPORT_NOTICE = "보호자 리포트가 도착했어요. 보호자가 '리포트' 탭에서 볼 수 있어요.";

function withReadingSession(search: string, sessionId: string) {
  const params = new URLSearchParams(search);
  params.set('readingSessionId', sessionId);
  return `?${params}`;
}
