import { useEffect, useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { useNavigate } from 'react-router-dom';

import { WebCard, WebPillButton, useWebScale, webColors } from '@/shared/ui';
import { hasKoreanBatchim } from '@/shared/lib';
import { useAuth, useRoleGuard } from '@/entities/auth';
import { listStories, type StoryCatalogEntry } from '@/entities/story';
import { listStoryCompletions, type StoryCompletionSummary } from '@/entities/story-completion';
import { readTrialSavedNote } from '@/entities/trial-session';
import { CompletionSurveyModal, hasSubmittedSurvey } from '@/features/completion-survey-modal';

import { TrialPageFrame, trialPageStyles } from './trial-page-frame';

/**
 * 시안 TR-S03(1656:3580) - 체험 기록을 계정으로 옮긴 직후의 보호자 화면.
 * 옮긴 이야기(sessionStorage 메모)를 카드로 보여 주고, 저장된 리포트를 바로 열 수 있게 한다.
 * "오늘의 독서 경험을 들려주실래요?"는 이 이야기로 아직 후기를 보내지 않은 보호자에게만 보인다.
 */
export function ParentTrialSavedPage() {
  const navigate = useNavigate();
  const { state } = useAuth();
  const { s, text, phone } = useWebScale();
  const [note] = useState(readTrialSavedNote);
  const storyId = note?.storyIds.at(-1) ?? null;
  const [story, setStory] = useState<StoryCatalogEntry | null>(null);
  const [completion, setCompletion] = useState<StoryCompletionSummary | null>(null);
  const [surveyOpen, setSurveyOpen] = useState(false);
  const [surveyDone, setSurveyDone] = useState(() => (storyId ? hasSubmittedSurvey(storyId) : true));
  const token = state.status === 'authenticated' ? state.token : null;

  useRoleGuard(navigate, ['PARENT']);

  useEffect(() => {
    if (!storyId) return;
    let cancelled = false;
    listStories()
      .then((list) => { if (!cancelled) setStory(list.find((row) => row.storyId === storyId) ?? null); })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, [storyId]);

  // 방금 옮긴 기록의 리포트 - 같은 이야기 중 가장 최근 것. 못 찾으면 버튼은 리포트 목록으로 간다.
  useEffect(() => {
    if (!token || !storyId) return;
    let cancelled = false;
    listStoryCompletions(token, note?.childId ? { childId: note.childId } : undefined)
      .then((list) => {
        if (cancelled) return;
        const match = list.filter((row) => row.storyId === storyId).sort((a, b) => b.completedAt.localeCompare(a.completedAt))[0];
        setCompletion(match ?? null);
      })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, [token, storyId, note?.childId]);

  // 홈 인사말과 같은 애칭 톤 - 받침이 있으면 "하늘이의", 없으면 "별이의".
  const childName = note?.childName ?? null;
  const title = childName ? `${childName}${hasKoreanBatchim(childName) ? '이의' : '의'} 독서 기록을 저장했어요.` : '독서 기록을 저장했어요.';

  if (state.status !== 'authenticated') return null;

  const coverW = Math.round(192 * Math.max(s, 0.8));
  const coverH = Math.round(132 * Math.max(s, 0.8));

  return (
    <TrialPageFrame eyebrow="보호자 홈" title={title} lead="보호자 홈의 최근 리포트에서 방금 본 기록을 다시 열 수 있어요." width={1008}>
      <WebCard style={{ gap: 20 }}>
        {storyId ? (
          <View style={[local.item, phone && local.itemStack]}>
            <View style={[local.cover, { width: coverW, height: coverH }]}>
              {story?.coverImageUrl ? (
                <Image source={{ uri: story.coverImageUrl }} resizeMode="cover" style={local.coverImage} accessibilityLabel={`${story.title} 표지`} />
              ) : null}
            </View>
            <View style={local.summary}>
              <Text style={[text.h4, trialPageStyles.name]}>{story?.title ?? '오늘 읽은 이야기'}</Text>
              <Text style={[text.bodyM, trialPageStyles.sub]}>오늘 · 질문과 독후 활동 기록</Text>
            </View>
          </View>
        ) : null}
        <View style={trialPageStyles.buttons}>
          <WebPillButton
            label="저장한 리포트 보기"
            onPress={() => navigate(completion ? `/reports/${encodeURIComponent(completion.id)}` : '/reports')}
          />
          <WebPillButton variant="secondary" label="이야기 서재로 가기" onPress={() => navigate('/library')} />
        </View>
      </WebCard>
      {storyId && !surveyDone ? (
        <WebCard style={{ gap: 20 }}>
          <Text style={[text.h4, trialPageStyles.name]}>오늘의 독서 경험을 들려주실래요?</Text>
          <View style={trialPageStyles.buttons}>
            <WebPillButton variant="secondary" label="1분 후기 남기기" onPress={() => setSurveyOpen(true)} />
          </View>
        </WebCard>
      ) : null}
      {storyId ? (
        <CompletionSurveyModal
          visible={surveyOpen}
          storyId={storyId}
          onClose={() => {
            setSurveyOpen(false);
            setSurveyDone(hasSubmittedSurvey(storyId));
          }}
        />
      ) : null}
    </TrialPageFrame>
  );
}

const local = StyleSheet.create({
  item: { flexDirection: 'row', alignItems: 'center', gap: 20 },
  itemStack: { flexDirection: 'column', alignItems: 'flex-start' },
  cover: { borderRadius: 20, overflow: 'hidden', backgroundColor: webColors.purple50 },
  coverImage: { width: '100%', height: '100%' },
  summary: { gap: 8, flexShrink: 1 },
});
