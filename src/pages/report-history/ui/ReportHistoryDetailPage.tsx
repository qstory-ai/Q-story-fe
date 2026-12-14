import { useEffect } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions } from 'react-native';
import { useNavigate, useParams, useLocation, useSearchParams } from 'react-router-dom';

import { APP_NAV_WIDE_BREAKPOINT, AppNavShell, storybookTheme } from '@/shared/ui';
import { dashboardNavItems, reportsPathFor, useAuth } from '@/entities/auth';
import { useBackOr } from '@/shared/lib';
import { reportViewSourceFrom } from '@/widgets/session-report';
import { CompletionReport } from './CompletionReport';

/** 지난 "오늘의 질문 기록" 하나를 읽기 전용으로 보여주는 화면. 본문은 CompletionReport가 그린다. */
export function ReportHistoryDetailPage() {
  const { completionId } = useParams<{ completionId: string }>();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [searchParams] = useSearchParams();
  const { state } = useAuth();
  const reportsFallback = state.status === 'authenticated' ? reportsPathFor(state.user) : '/reports';
  const goBack = useBackOr(reportsFallback);
  const { width } = useWindowDimensions();

  // TUTOR는 자기가 진행한 세션, DIRECTOR는 자기 기관의 수업 기록(Q-35)을 연다 - 학생 상세·리포트 탭에서 여기로 온다.
  // 누가 어떤 기록을 열 수 있는지는 BE getStoryCompletion이 막으므로, 여기서는 역할 기반 페이지 접근만 허용한다.
  const canView =
    state.status === 'authenticated'
    && (state.user.role === 'PARENT' || state.user.role === 'TUTOR' || state.user.role === 'DIRECTOR');

  useEffect(() => {
    if (state.status === 'loading') return;
    if (!canView) {
      navigate('/', { replace: true });
    }
  }, [state.status, canView, navigate]);

  if (!canView || !completionId) return null;

  return (
    <AppNavShell
      tone="warm"
      items={dashboardNavItems(state.user, navigate, pathname)}
      // 리포트 01 시안은 넓은 화면에 "리포트 목록" 줄 하나만 둔다. 셸의 "뒤로" 줄까지 두면 두 줄이 겹쳐 보여서 좁은 화면 상단바에만 둔다.
      onBack={width >= APP_NAV_WIDE_BREAKPOINT ? undefined : goBack}
    >
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <CompletionReport
          token={state.token}
          completionId={completionId}
          isParent={state.user.role === 'PARENT'}
          viewSource={reportViewSourceFrom(searchParams.get('from'))}
        />
      </ScrollView>
    </AppNavShell>
  );
}

const styles = StyleSheet.create({
  content: {
    width: '100%',
    // 보호자 리포트 문서(PAR-11)는 사이드바 360 + 본문이라 시안 폭(1640)까지 쓴다. 다른 보기는 CompletionReport가 예전 폭으로 줄인다.
    maxWidth: 1640,
    alignSelf: 'center',
    paddingHorizontal: storybookTheme.spacing.ml,
    paddingTop: storybookTheme.spacing.lg,
    paddingBottom: storybookTheme.spacing.xl,
    gap: 16,
  },
});
