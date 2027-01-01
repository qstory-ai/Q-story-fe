import { TrialSessionGate } from '@/features/trial-session';
import { lazy, Suspense, useEffect, type ComponentType } from 'react';
import { StyleSheet } from 'react-native';
import { BrowserRouter, Navigate, Outlet, Route, Routes, useLocation, useParams } from 'react-router-dom';

import { trackAppEntryOnce } from '@/entities/analytics';
import { AuthProvider } from '@/entities/auth';
import { BookmarksProvider } from '@/entities/bookmark';
import { ChildrenProvider } from '@/entities/child';
import { PushNotificationsBridge } from '@/features/push-notifications';
import { ParentPinGate } from '@/features/parent-pin';
import { PolicyChangeNotice } from '@/features/policy-change-notice';
import { PwaInstallPrompt } from '@/features/pwa-install';
import { ReconsentGate } from '@/features/reconsent';
import { SyncDemoCompletionOnAuth } from '@/features/sync-demo-completion';
import { AdminGate, QaAppFrame, QaBridgePage, QaFrame, QaSplitView, useQaAccess } from '@/features/qa-workspace';
import { isAdminHost, isQaAccountSandbox, qaAppActivity, qaAppStoryAllowed } from '@/shared/qa';
import { LEGACY_ROUTE_PATHS, legacyRedirectPath } from '@/shared/config';
import { KidViewport, LoadingState, SafeAreaView, storybookTheme } from '@/shared/ui';

import { RoleNavAccount } from './role-nav-account';
import { PrefetchPlayScreen } from './prefetch-play-screen';
import { UsageTracking } from './usage-tracking';

/** pages의 named export를 lazy 라우트 컴포넌트로 - 화면마다 같은 then(...)을 적지 않게. */
function page<M, K extends keyof M>(load: () => Promise<M>, name: K) {
  return lazy(() => load().then((m) => ({ default: m[name] as unknown as ComponentType })));
}

const HomePage = page(() => import('@/pages/home'), 'HomePage');
const AdminPage = page(() => import('@/pages/admin'), 'AdminPage');
const QaAccountsPage = page(() => import('@/pages/admin'), 'QaAccountsPage');
const AdminMailPage = page(() => import('@/pages/admin'), 'AdminMailPage');
const AdminSubscriptionsPage = page(() => import('@/pages/admin'), 'AdminSubscriptionsPage');
const AdminRecordsPage = page(() => import('@/pages/admin'), 'AdminRecordsPage');
const AdminWinterPreregPage = page(() => import('@/pages/admin'), 'AdminWinterPreregPage');
const AdminAdventureReportsPage = page(() => import('@/pages/admin'), 'AdminAdventureReportsPage');
const QaIssuesPage = page(() => import('@/pages/admin'), 'QaIssuesPage');
const OnboardingParentPage = page(() => import('@/pages/onboarding-parent'), 'OnboardingParentPage');
const OnboardingParentDonePage = page(() => import('@/pages/onboarding-parent'), 'OnboardingParentDonePage');
const OnboardingTutorPage = page(() => import('@/pages/onboarding-tutor'), 'OnboardingTutorPage');
const QaSurveyPreviewPage = page(() => import('@/pages/qa-survey-preview'), 'QaSurveyPreviewPage');
const LoginPage = page(() => import('@/pages/login'), 'LoginPage');
const ClassDetailPage = page(() => import('@/pages/class-detail'), 'ClassDetailPage');
const ClassKioskPage = page(() => import('@/pages/class-kiosk'), 'ClassKioskPage');
const ClassKioskDonePage = page(() => import('@/pages/class-kiosk'), 'ClassKioskDonePage');
const ReportPrintPage = page(() => import('@/pages/report-print'), 'ReportPrintPage');
const ReportAccessPage = page(() => import('@/pages/report-access'), 'ReportAccessPage');
const TutorClassGroupNewPage = page(() => import('@/pages/tutor-class-group'), 'TutorClassGroupNewPage');
const JoinClassPage = page(() => import('@/pages/join-class'), 'JoinClassPage');
const ClassSetupPage = page(() => import('@/pages/class-setup'), 'ClassSetupPage');
const SignupPage = page(() => import('@/pages/signup'), 'SignupPage');
const WinterPreregPage = page(() => import('@/pages/winter-prereg'), 'WinterPreregPage');
const MailUnsubscribePage = page(() => import('@/pages/winter-prereg'), 'MailUnsubscribePage');
const OrganizationSignupPage = page(() => import('@/pages/organization-signup'), 'OrganizationSignupPage');
const ParentHomePage = page(() => import('@/pages/parent-home'), 'ParentHomePage');
const ParentSaveTrialPage = page(() => import('@/pages/parent-save-trial'), 'ParentSaveTrialPage');
const MyPage = page(() => import('@/pages/mypage'), 'MyPage');
const MyPageAccountPage = page(() => import('@/pages/mypage-account'), 'MyPageAccountPage');
const MyPageSubscriptionPage = page(() => import('@/pages/mypage-subscription'), 'MyPageSubscriptionPage');
const MyPageDeleteAccountPage = page(() => import('@/pages/mypage-delete-account'), 'MyPageDeleteAccountPage');
const MyPageChildrenPage = page(() => import('@/pages/mypage-children'), 'MyPageChildrenPage');
const MyPageClassesPage = page(() => import('@/pages/mypage-classes'), 'MyPageClassesPage');
const MyPageSettingsPage = page(() => import('@/pages/mypage-settings'), 'MyPageSettingsPage');
const MyPageSupportPage = page(() => import('@/pages/mypage-support'), 'MyPageSupportPage');
const LegalPage = page(() => import('@/pages/legal'), 'LegalPage');
const NotFoundPage = page(() => import('@/pages/not-found'), 'NotFoundPage');
const ResetPasswordPage = page(() => import('@/pages/reset-password'), 'ResetPasswordPage');
const ReportHistoryPage = page(() => import('@/pages/report-history'), 'ReportHistoryPage');
const ReportHistoryDetailPage = page(() => import('@/pages/report-history'), 'ReportHistoryDetailPage');
const StaffHomePage = page(() => import('@/pages/staff'), 'StaffHomePage');
const StaffStoryPage = page(() => import('@/pages/staff'), 'StaffStoryPage');
const StaffScenePage = page(() => import('@/pages/staff'), 'StaffScenePage');
const TutorHomePage = page(() => import('@/pages/tutor-home'), 'TutorHomePage');
const TutorStudentsPage = page(() => import('@/pages/tutor-student'), 'TutorStudentsPage');
const StoryDetailPage = page(() => import('@/pages/story-detail'), 'StoryDetailPage');
const PreReadingPage = page(() => import('@/pages/pre-reading'), 'PreReadingPage');
const AfterReadingPage = page(() => import('@/pages/after-reading'), 'AfterReadingPage');
const ActivityFinishPage = page(() => import('@/pages/activity-finish'), 'ActivityFinishPage');
const ActivityAuthorPage = page(() => import('@/pages/activity-author'), 'ActivityAuthorPage');
const ActivityRobotPage = page(() => import('@/pages/activity-robot'), 'ActivityRobotPage');
const ActivityReporterPage = page(() => import('@/pages/activity-reporter'), 'ActivityReporterPage');
const LibraryPage = page(() => import('@/pages/library'), 'LibraryPage');
const AdventureWeekPage = page(() => import('@/pages/adventure-week'), 'AdventureWeekPage');
const AdventureStepPage = page(() => import('@/pages/adventure-step'), 'AdventureStepPage');
const AdventureReportPage = page(() => import('@/pages/adventure-report'), 'AdventureReportPage');
const AdventureBookPage = page(() => import('@/pages/adventure-book'), 'AdventureBookPage');
const TutorLibraryPage = page(() => import('@/pages/tutor-library'), 'TutorLibraryPage');
const TutorLessonsPage = page(() => import('@/pages/tutor-lessons'), 'TutorLessonsPage');
const TutorReportsPage = page(() => import('@/pages/tutor-reports'), 'TutorReportsPage');
const OrganizationTutorsPage = page(() => import('@/pages/organization-tutors'), 'OrganizationTutorsPage');
const OrganizationTutorDetailPage = page(() => import('@/pages/organization-tutor-detail'), 'OrganizationTutorDetailPage');
const OrganizationClassesPage = page(() => import('@/pages/organization-classes'), 'OrganizationClassesPage');
const OrganizationStudentDetailPage = page(() => import('@/pages/organization-student-detail'), 'OrganizationStudentDetailPage');
const ClassTermTransitionPage = page(() => import('@/pages/class-term-transition'), 'ClassTermTransitionPage');
const OrganizationReportPage = page(() => import('@/pages/organization-report'), 'OrganizationReportPage');
const OrganizationSubscriptionPage = page(() => import('@/pages/organization-subscription'), 'OrganizationSubscriptionPage');
const OrgInviteAcceptPage = page(() => import('@/pages/org-invite-accept'), 'OrgInviteAcceptPage');
const HomeroomInvitePage = page(() => import('@/pages/homeroom-invite'), 'HomeroomInvitePage');
const TutorJoinOrganizationPage = page(() => import('@/pages/tutor-join-organization'), 'TutorJoinOrganizationPage');
const TutorLessonDetailPage = page(() => import('@/pages/tutor-lesson-detail'), 'TutorLessonDetailPage');
const TutorStudentDetailPage = page(() => import('@/pages/tutor-student-detail'), 'TutorStudentDetailPage');
const StoryPlayerRoute = page(() => import('@/pages/one-story'), 'StoryPlayerRoute');
const DemoStoryRoute = page(() => import('@/pages/one-story'), 'DemoStoryRoute');
const QaStoryPlayer = page(() => import('@/pages/one-story'), 'QaStoryPlayer');
const PaymentCheckoutPage = page(() => import('@/pages/payment-checkout'), 'PaymentCheckoutPage');
const PaymentSuccessPage = page(() => import('@/pages/payment-success'), 'PaymentSuccessPage');
const InternalUiKitPage = page(() => import('@/pages/internal-ui-kit'), 'InternalUiKitPage');
const InternalReplayPage = page(() => import('@/pages/internal-replay'), 'InternalReplayPage');
const InternalGuardianContactsPage = page(() => import('@/pages/internal-guardian-contacts'), 'InternalGuardianContactsPage');
const PaymentFailPage = page(() => import('@/pages/payment-fail'), 'PaymentFailPage');

function RouteLoadingFallback() {
  return (
    <SafeAreaView
      edges={['top', 'left', 'right', 'bottom']}
      style={styles.container}
      accessibilityLiveRegion="polite"
    >
      <LoadingState label="화면을 준비하고 있어요." />
    </SafeAreaView>
  );
}

function QaActivityRoute() {
  const { activity, storyId } = useParams();
  const appActivity = qaAppActivity(activity);
  if (appActivity) {
    // 무료 체험은 고른 책으로 연다. 책을 바꾸면 화면을 새로 만든다.
    return storyId && qaAppStoryAllowed(appActivity, storyId)
      ? <QaAppFrame key={`${appActivity.id}:${storyId}`} activity={{ ...appActivity, storyId }} />
      : <Navigate to="/qa" replace />;
  }
  return <QaFrame key={`${storyId}:${activity}`}>
    {activity === 'reading' ? <QaStoryPlayer /> : <KidViewport embedded>
      {activity === 'before' ? <PreReadingPage /> : activity === 'after' ? <AfterReadingPage /> : activity === 'author' ? <ActivityAuthorPage />
        : activity === 'reporter' ? <ActivityReporterPage /> : activity === 'robot' ? <ActivityRobotPage /> : null}
    </KidViewport>}
  </QaFrame>;
}

/** 관리자 화면 첫 주소. 승인 관리자는 가입 승인 관리로, 아니면 화면 QA로 보낸다. */
function AdminHome() {
  const { canManageAccounts } = useQaAccess();
  return <Navigate to={canManageAccounts ? '/admin/accounts' : '/qa'} replace />;
}

/** 예전 QA 주소(/admin/issues, /admin/qa/...)를 /qa 아래 같은 화면으로 옮긴다. 검색 조건과 돌아갈 곳도 그대로 넘긴다. */
function LegacyQaRedirect() {
  const location = useLocation();
  const path = location.pathname.replace(/^\/admin(?:\/qa)?/, '/qa');
  return <Navigate to={path + location.search + location.hash} state={location.state} replace />;
}

function RootPage() {
  // QA 계정 화면 iframe 안에서는 관리자 주소여도 실제 첫 화면(가입 흐름)을 보여 준다.
  return isAdminHost(window.location.hostname) && !isQaAccountSandbox() ? <Navigate to="/qa" replace /> : <HomePage />;
}

/**
 * 예전 경로(북마크·알림 링크)를 새 경로로 옮긴다 - 쿼리와 해시는 그대로 둔다. 대상 표는 shared/config legacy-redirects.
 */
function LegacyRedirect() {
  const location = useLocation();
  return (
    <Navigate
      replace
      to={{ pathname: legacyRedirectPath(location.pathname) ?? '/', search: location.search, hash: location.hash }}
    />
  );
}

export function App() {
  // 앱을 연 경로(초대 링크·반 링크·알림·직접)를 탭당 한 번 남긴다(Q-40 UT).
  useEffect(() => {
    trackAppEntryOnce();
  }, []);

  return (
    <AuthProvider>
      <ChildrenProvider>
        <BookmarksProvider>
          <PrefetchPlayScreen />
          <BrowserRouter>
          {/* 체험 기록을 옮길 때 아이 선택(TR-S01)·저장 완료(TR-S03) 화면으로 보내야 해서 라우터 안에 둔다. */}
          <SyncDemoCompletionOnAuth />
          <UsageTracking />
          <PushNotificationsBridge />
          <PwaInstallPrompt />
          {/* 처리방침을 바꾸기 30일 전부터 고객 계정에 알린다(처리방침 제13조). */}
          <PolicyChangeNotice />
          <RoleNavAccount>
        <Suspense fallback={<RouteLoadingFallback />}>
          {/* 새 필수 동의(약관 2026-10-v2)를 받지 않은 계정은 화면 대신 다시 동의 화면을 먼저 본다. */}
          <ReconsentGate>
          <Routes>
            <Route path="/" element={<RootPage />} />
            <Route path="/qa" element={<AdminGate><AdminPage /></AdminGate>} />
            <Route path="/qa/issues" element={<AdminGate><QaIssuesPage /></AdminGate>} />
            {/* 같은 단계를 개발·운영 QA 화면으로 나란히 본다. 다리는 다른 QA 주소가 숨은 iframe으로 띄우는 화면 없는 경로다. */}
            <Route path="/qa/split" element={<AdminGate><QaSplitView /></AdminGate>} />
            <Route path="/qa/bridge" element={<QaBridgePage />} />
            <Route path="/qa/:storyId/:activity" element={<AdminGate><QaActivityRoute /></AdminGate>} />
            <Route path="/admin/accounts" element={<AdminGate><QaAccountsPage /></AdminGate>} />
            <Route path="/admin/mail" element={<AdminGate><AdminMailPage /></AdminGate>} />
            <Route path="/admin/subscriptions" element={<AdminGate><AdminSubscriptionsPage /></AdminGate>} />
            <Route path="/admin/records" element={<AdminGate><AdminRecordsPage /></AdminGate>} />
            <Route path="/admin/winter-prereg" element={<AdminGate><AdminWinterPreregPage /></AdminGate>} />
            <Route path="/admin/adventure-reports" element={<AdminGate><AdminAdventureReportsPage /></AdminGate>} />
            {/* 12-19 QA는 /qa, 관리자 화면은 /admin으로 나눴다. 저장해 둔 예전 QA 링크는 /qa 같은 화면으로 보낸다. */}
            <Route path="/admin" element={<AdminGate><AdminHome /></AdminGate>} />
            <Route path="/admin/issues" element={<LegacyQaRedirect />} />
            <Route path="/admin/qa/:storyId/:activity" element={<LegacyQaRedirect />} />
            {/* 첫 방문 튜토리얼은 유저 플로우 시안(2222:7268)에 없어 지웠다. 예전 링크는 첫 화면으로. */}
            <Route path="/tutorial" element={<Navigate to="/" replace />} />
            {/* 유저 플로우 QA 전용. QA iframe 밖에서는 첫 화면으로 보낸다. */}
            <Route path="/qa-preview/survey" element={<QaSurveyPreviewPage />} />
            <Route path="/onboarding/parent" element={<OnboardingParentPage />} />
            <Route path="/onboarding/parent/done" element={<OnboardingParentDonePage />} />
            <Route path="/onboarding/tutor" element={<OnboardingTutorPage />} />
            <Route path="/demo" element={<TrialSessionGate defaultStoryId="HG"><DemoStoryRoute /></TrialSessionGate>} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/join" element={<JoinClassPage />} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />
            <Route path="/terms" element={<LegalPage />} />
            <Route path="/privacy" element={<LegalPage />} />
            <Route path="/marketing" element={<LegalPage />} />
            <Route path="/signup" element={<SignupPage />} />
            {/* 겨울방학 그림책 모험대 1기 사전신청(12/28~1/11). 로그인 없이도 열린다. */}
            <Route path="/winter" element={<WinterPreregPage />} />
            {/* 메일 하단 수신 거부 링크. 로그인 없이 서명(t)만으로 끈다. */}
            <Route path="/mail/unsubscribe" element={<MailUnsubscribePage />} />
            <Route path="/organization" element={<OrganizationSignupPage />} />
            <Route path="/parent" element={<ParentHomePage />} />
            <Route path="/parent/save-trial" element={<ParentSaveTrialPage />} />
            {/* 저장 완료 화면(TR-S03)은 12-21 시안에서 빠지고 홈 상단의 리포트 도착 카드(HOME-00)가 대신한다. 예전 링크는 홈으로. */}
            <Route path="/parent/trial-saved" element={<Navigate to="/parent" replace />} />
            <Route path="/library" element={<LibraryPage />} />
            <Route path="/library/adventure/:week" element={<AdventureWeekPage />} />
            <Route path="/library/adventure/:week/report" element={<ParentPinGate><AdventureReportPage /></ParentPinGate>} />
            <Route path="/library/adventure-book" element={<AdventureBookPage />} />
            <Route path="/adventure/:week/:step" element={<AdventureStepPage />} />
            <Route path="/tutor" element={<TutorHomePage />} />
            <Route path="/tutor/library" element={<TutorLibraryPage />} />
            <Route path="/tutor/classes" element={<TutorStudentsPage />} />
            <Route path="/tutor/classes/new" element={<TutorClassGroupNewPage />} />
            <Route path="/tutor/classes/:classId" element={<ClassDetailPage />} />
            <Route path="/tutor/classes/:classId/setup" element={<ClassSetupPage />} />
            <Route path="/tutor/classes/:classId/kiosk" element={<ClassKioskPage />} />
            <Route path="/tutor/classes/:classId/kiosk/done/:studentId" element={<ClassKioskDonePage />} />
            <Route path="/print/reports" element={<ReportPrintPage />} />
            <Route path="/report-access" element={<ReportAccessPage />} />
            <Route path="/tutor/lessons" element={<TutorLessonsPage />} />
            <Route path="/tutor/reports" element={<TutorReportsPage />} />
            <Route path="/tutor/join-organization" element={<TutorJoinOrganizationPage />} />
            <Route path="/organization/tutors" element={<OrganizationTutorsPage />} />
            <Route path="/organization/tutors/:tutorId" element={<OrganizationTutorDetailPage />} />
            <Route path="/organization/classes" element={<OrganizationClassesPage />} />
            <Route path="/organization/classes/:classId" element={<ClassDetailPage />} />
            <Route path="/organization/classes/:classId/students/:studentId" element={<OrganizationStudentDetailPage />} />
            <Route path="/organization/classes/:classId/setup" element={<ClassSetupPage />} />
            <Route path="/organization/classes/:classId/term" element={<ClassTermTransitionPage />} />
            <Route path="/organization/reports" element={<OrganizationReportPage />} />
            <Route path="/organization/subscription" element={<OrganizationSubscriptionPage />} />
            <Route path="/org-invite/:token" element={<OrgInviteAcceptPage />} />
            <Route path="/org-invite/code/:code" element={<OrgInviteAcceptPage />} />
            <Route path="/homeroom-invite" element={<HomeroomInvitePage />} />
            <Route path="/tutor/students/:studentId" element={<TutorStudentDetailPage />} />
            <Route path="/tutor/lessons/:lessonId" element={<TutorLessonDetailPage />} />
            <Route path="/mypage" element={<MyPage />} />
            <Route path="/mypage/account" element={<MyPageAccountPage />} />
            <Route path="/mypage/subscription" element={<MyPageSubscriptionPage />} />
            <Route path="/payment/checkout" element={<PaymentCheckoutPage />} />
            <Route path="/payment/success" element={<PaymentSuccessPage />} />
            <Route path="/payment/fail" element={<PaymentFailPage />} />
            <Route path="/mypage/delete-account" element={<MyPageDeleteAccountPage />} />
            <Route path="/mypage/children" element={<MyPageChildrenPage />} />
            <Route path="/mypage/classes" element={<MyPageClassesPage />} />
            <Route path="/mypage/settings" element={<MyPageSettingsPage />} />
            <Route path="/mypage/support" element={<MyPageSupportPage />} />
            <Route path="/reports" element={<ParentPinGate><ReportHistoryPage /></ParentPinGate>} />
            <Route path="/reports/:completionId" element={<ParentPinGate><ReportHistoryDetailPage /></ParentPinGate>} />
            <Route path="/staff" element={<StaffHomePage />} />
            <Route path="/staff/:storyId" element={<StaffStoryPage />} />
            <Route path="/staff/:storyId/scenes/:sceneId" element={<StaffScenePage />} />
            <Route path="/stories/:storyId" element={<StoryDetailPage />} />
            <Route path="/stories/:storyId/play" element={<TrialSessionGate><StoryPlayerRoute /></TrialSessionGate>} />
            <Route element={<KidViewport><Outlet /></KidViewport>}>
              <Route path="/stories/:storyId/before" element={<TrialSessionGate><PreReadingPage /></TrialSessionGate>} />
              <Route path="/stories/:storyId/after" element={<TrialSessionGate><AfterReadingPage /></TrialSessionGate>} />
              <Route path="/stories/:storyId/finish" element={<TrialSessionGate><ActivityFinishPage /></TrialSessionGate>} />
              <Route path="/stories/:storyId/activities/author" element={<TrialSessionGate><ActivityAuthorPage /></TrialSessionGate>} />
              <Route path="/stories/:storyId/activities/robot" element={<TrialSessionGate><ActivityRobotPage /></TrialSessionGate>} />
              <Route path="/stories/:storyId/activities/reporter" element={<TrialSessionGate><ActivityReporterPage /></TrialSessionGate>} />
            </Route>
            <Route path="/internal/replay" element={<InternalReplayPage />} />
            <Route path="/internal/guardian-contacts" element={<InternalGuardianContactsPage />} />
            <Route path="/internal/ui-kit" element={<InternalUiKitPage />} />
            {LEGACY_ROUTE_PATHS.map((path) => (
              <Route key={path} path={path} element={<LegacyRedirect />} />
            ))}
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
          </ReconsentGate>
          </Suspense>
          </RoleNavAccount>
          </BrowserRouter>
        </BookmarksProvider>
      </ChildrenProvider>
    </AuthProvider>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: storybookTheme.color.background },
});
