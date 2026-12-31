import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useNavigate } from 'react-router-dom';

import { ErrorState, Icon, LoadingState, openSupportMail, StatusBanner, SwitchField, webColors as C, type IconName } from '@/shared/ui';
import { messageForError } from '@/shared/api';
import { LEGAL_DOCS } from '@/entities/legal';
import { useAuth, type UserSummary } from '@/entities/auth';
import { useMyWinterPass } from '@/entities/winter-order';
import { MT, MyCard, MyCardHeading, MyChip, MyPageFrame } from '@/widgets/mypage-layout';

import { RecordingConsentSection } from './RecordingConsentSection';
import { VoiceResearchConsentSection } from './VoiceResearchConsentSection';
import { WebPushSwitch } from './WebPushSwitch';
import { getNotificationSettings, updateNotificationSettings, type NotificationSettings, } from '../api/notification-settings-api';

/**
 * 설정(UX 정리 4번) - 예전 "알림 설정"(/mypage/notifications)과 "개인정보 및 데이터"(/mypage/privacy)를
 * 한 화면에 둔다(두 옛 경로는 여기로 넘어온다). 역할 가드는 그대로:
 *  - 알림: BE /v1/me/notification-settings가 모든 로그인 역할을 받으므로 모두에게 보인다.
 *    그림책 모험대 알림(MY-21)은 이용권이 있고 아직 끝나지 않은 보호자에게만 보인다.
 *    수업 시작/완료 알림은 보호자에게만 발송되므로 PARENT에게만 스위치를 보인다.
 *  - 약관·개인정보·데이터 요청·탈퇴: 모든 역할.
 *  - 음성 연구 저장 동의: 보호자 동의라 PARENT만(BE도 PARENT만 받는다).
 *  - 화면 녹화·이용 기록: 계정 단위라 모든 역할.
 */
export function MyPageSettingsPage() {
  const navigate = useNavigate();
  const { state } = useAuth();
  const isParent = state.status === 'authenticated' && state.user.role === 'PARENT';
  const winterPass = useMyWinterPass(state.status === 'authenticated' ? state.token : null, isParent);
  // 시작 전(upcoming)에도 첫 모험이 열리는 날 알림이 필요하니 함께 보인다. 끝난 뒤에는 숨긴다.
  const showAdventure = isParent && !!winterPass && winterPass.summary.state !== 'ended';

  useEffect(() => {
    if (state.status === 'loading') return;
    if (state.status !== 'authenticated') navigate('/', { replace: true });
  }, [state, navigate]);

  if (state.status !== 'authenticated') return null;

  return (
    <MyPageFrame
      user={state.user}
      layout={{ kind: 'menu', active: 'settings' }}
      title="설정"
      subtitle="알림을 고르고, 개인정보와 데이터, 녹음·녹화 동의를 관리해요."
      onBack={() => navigate('/mypage')}
    >
      {showAdventure ? (
        <MyCard>
          <MyCardHeading title="그림책 모험대 알림" />
          <NotificationSection token={state.token} user={state.user} group="adventure" />
        </MyCard>
      ) : null}
      <MyCard>
        <MyCardHeading title="알림" />
        <NotificationSection token={state.token} user={state.user} group="general" />
      </MyCard>

      <MyCard>
        <MyCardHeading title="개인정보와 데이터" />
        <PrivacySections onDeleteAccount={() => navigate('/mypage/delete-account')} onOpenDoc={(path) => navigate(path)} />
      </MyCard>
      {state.user.role === 'PARENT' ? <VoiceResearchConsentSection token={state.token} userId={state.user.id} /> : null}
      <RecordingConsentSection token={state.token} />
    </MyPageFrame>
  );
}

/* -------------------------------------------------------------- 알림 */

type LoadState =
  | { status: 'loading' }
  | { status: 'ready'; settings: NotificationSettings }
  | { status: 'error'; message: string };

/** 각 스위치는 BE에 즉시 PATCH로 보내는 낙관적 UI - 저장 버튼 없이 토글이 곧 저장이다. */
function NotificationSection({ token, user, group }: { token: string; user: UserSummary; group: 'adventure' | 'general' }) {
  const [load, setLoad] = useState<LoadState>({ status: 'loading' });
  const [savingKey, setSavingKey] = useState<keyof NotificationSettings | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    getNotificationSettings(token)
      .then((settings) => {
        if (!cancelled) setLoad({ status: 'ready', settings });
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setLoad({ status: 'error', message: messageForError(error, '알림 설정을 불러오지 못했어요.') });
      });
    return () => {
      cancelled = true;
    };
  }, [token, reloadKey]);

  async function toggle(key: keyof NotificationSettings, next: boolean) {
    if (load.status !== 'ready') return;
    setSavingKey(key);
    setSaveError(null);
    // 낙관적 업데이트 - 실패 시 롤백한다.
    const previous = load.settings;
    setLoad({ status: 'ready', settings: { ...previous, [key]: next } });
    try {
      const updated = await updateNotificationSettings(token, { [key]: next });
      setLoad({ status: 'ready', settings: updated });
    } catch (error: unknown) {
      setLoad({ status: 'ready', settings: previous });
      setSaveError(messageForError(error, '설정을 저장하지 못했어요.'));
    } finally {
      setSavingKey(null);
    }
  }

  if (load.status === 'loading') return <LoadingState label="알림 설정을 불러오는 중이에요…" />;
  if (load.status === 'error') {
    return (
      <ErrorState
        message={load.message}
        onRetry={() => {
          setLoad({ status: 'loading' });
          setReloadKey((n) => n + 1);
        }}
      />
    );
  }
  if (group === 'adventure') {
    return (
      <>
        <View style={styles.switchCard}>
          <SwitchField
            label="모험이 열리는 날 알림"
            description="월·수·금 새 모험이 열리면 알려드려요."
            checked={load.settings.adventureOpenEnabled ?? true}
            onChange={(next) => toggle('adventureOpenEnabled', next)}
            disabled={savingKey === 'adventureOpenEnabled'}
          />
          <SwitchField
            label="주간 리포트 알림"
            description="매주 리포트가 열리는 날 오전 9시에 알려드려요."
            checked={load.settings.adventureReportEnabled ?? true}
            onChange={(next) => toggle('adventureReportEnabled', next)}
            disabled={savingKey === 'adventureReportEnabled'}
          />
        </View>
        {saveError ? <StatusBanner variant="warning" label={saveError} /> : null}
      </>
    );
  }
  return (
    <>
      <View style={styles.switchCard}>
        <WebPushSwitch token={token} userId={user.id} />
        <SwitchField
          label="새 동화·이벤트 소식 받기"
          description="새 동화와 이벤트 소식을 이메일과 앱 알림으로 알려드려요. 광고성 정보예요."
          checked={load.settings.marketingEnabled}
          onChange={(next) => toggle('marketingEnabled', next)}
          disabled={savingKey === 'marketingEnabled'}
        />
        {/* 이 두 알림은 지금 보호자(linkedParentUser)에게만 발송된다(LessonReminderScheduler/
            LessonService/StoryCompletionService) - 선생님 계정에 보여줘도 받는 알림에 영향이
            없어서 보호자 계정에만 노출한다. */}
        {user.role === 'PARENT' ? (
          <>
            <SwitchField
              label="수업 시작 알림"
              description="선생님과의 수업 시작 30분 전에 알려드려요."
              checked={load.settings.lessonReminderEnabled}
              onChange={(next) => toggle('lessonReminderEnabled', next)}
              disabled={savingKey === 'lessonReminderEnabled'}
            />
            <SwitchField
              label="수업 완료 알림"
              description="수업이 끝나면 리포트가 도착했다고 알려드려요."
              checked={load.settings.lessonReportEnabled}
              onChange={(next) => toggle('lessonReportEnabled', next)}
              disabled={savingKey === 'lessonReportEnabled'}
            />
          </>
        ) : null}
      </View>
      {saveError ? <StatusBanner variant="warning" label={saveError} /> : null}
    </>
  );
}

/* -------------------------------------------------------------- 개인정보와 데이터 */

type Section = {
  icon: IconName;
  title: string;
  body: string;
  /** URL/이메일 처럼 클릭 시 실제 행동이 있는 경우. pendingLabel과 배타적. */
  action?: { label: string; onPress: () => void };
  /** 아직 준비되지 않은 액션(URL 미결정 등)의 자리를 지키는 라벨. 클릭 불가능한 pill로 렌더. */
  pendingLabel?: string;
};

function PrivacySections({
  onDeleteAccount,
  onOpenDoc,
}: {
  onDeleteAccount: () => void;
  /** 약관 문서는 앱 안 페이지(/terms·/privacy·/marketing)로 연다. */
  onOpenDoc: (path: string) => void;
}) {
  const sections: Section[] = [
    {
      icon: 'book',
      title: LEGAL_DOCS.service.title,
      body: '서비스를 이용하며 지켜야 할 약속과 팀의 책임 범위를 확인해요.',
      action: { label: '약관 보기', onPress: () => onOpenDoc(LEGAL_DOCS.service.path) },
    },
    {
      icon: 'shield',
      title: LEGAL_DOCS.privacy.title,
      body: '수집되는 정보와 사용 목적, 보관 기간, 파기 절차를 안내해요.',
      action: { label: '방침 보기', onPress: () => onOpenDoc(LEGAL_DOCS.privacy.path) },
    },
    {
      icon: 'book',
      title: LEGAL_DOCS.marketing.title,
      body: '새 동화·이벤트 소식을 어떤 정보로 어떻게 보내는지, 끄는 방법을 안내해요.',
      action: { label: '안내 보기', onPress: () => onOpenDoc(LEGAL_DOCS.marketing.path) },
    },
    {
      icon: 'report',
      title: '내 데이터 열람·내보내기',
      body: '프로필, 수업 또는 완주 리포트, 질문 기록 등 계정에 저장된 데이터의 사본을 요청할 수 있어요.',
      action: {
        label: '메일로 요청하기',
        onPress: () => openSupportMail('[Q-Story] 데이터 열람·내보내기 요청'),
      },
    },
    {
      icon: 'alert',
      title: '데이터 삭제 (회원 탈퇴)',
      body: '계정을 지우면 아이 프로필과 이용 기록이 함께 정리돼요. 되돌릴 수 없어요.',
      action: { label: '회원 탈퇴 화면으로', onPress: onDeleteAccount },
    },
  ];

  return (
    <View style={styles.rows}>
      {/* 12-27 시안 - 항목마다 테두리 상자 대신 사이에 1px 구분선을 긋는다. */}
      {sections.map((section, index) => (
        <View key={section.title} style={[styles.row, index > 0 && styles.rowDivider]}>
          <View style={styles.rowIcon}>
            <Icon name={section.icon} size={22} color={C.purple500} />
          </View>
          <View style={styles.rowText}>
            <Text style={styles.rowTitle}>{section.title}</Text>
            <Text style={styles.rowBody}>{section.body}</Text>
            {section.action ? (
              <Pressable
                accessibilityRole="link"
                onPress={section.action.onPress}
                hitSlop={6}
                style={({ pressed }) => [styles.actionLink, pressed && styles.pressed]}
              >
                <Text style={styles.actionLabel}>{section.action.label}</Text>
                <Icon name="chevronRight" size={18} color={C.purple600} />
              </Pressable>
            ) : section.pendingLabel ? (
              <MyChip label={section.pendingLabel} tone="neutral" />
            ) : null}
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  // 알림 스위치 묶음.
  switchCard: { gap: 14 },
  rows: { gap: 0 },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 16, paddingVertical: 20 },
  rowDivider: { borderTopWidth: 1, borderTopColor: C.neutral300 },
  rowIcon: { width: 44, height: 44, borderRadius: 12, backgroundColor: C.purple50, alignItems: 'center', justifyContent: 'center' },
  rowText: { flex: 1, minWidth: 0, gap: 8, alignItems: 'flex-start' },
  rowTitle: { ...MT.bodyMBold, color: C.neutral900 },
  rowBody: { ...MT.bodyS, color: C.neutral500 },
  actionLink: { paddingTop: 4, flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 32 },
  actionLabel: { ...MT.bodySBold, color: C.purple600 },
  pressed: { opacity: 0.7 },
});
