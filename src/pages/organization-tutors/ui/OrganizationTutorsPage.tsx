import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useNavigate, useLocation } from 'react-router-dom';

import { AppNavShell, ErrorState, LoadingState, Modal, StatusBanner, WebPillButton, webColors } from '@/shared/ui';
import { messageForError } from '@/shared/api';
import { dashboardNavItems, useDirectorSession } from '@/entities/auth';
import {
  createOrganizationTutorInvite,
  listOrganizationTutorInvites,
  listOrganizationTutors,
  unlinkOrganizationTutor,
  type OrganizationTutorInvite,
  type OrganizationTutorInviteSummary,
  type OrganizationTutorLink,
} from '@/entities/organization-tutor';
import { InviteCodeCard, formatInviteExpiry, organizationTutorInviteLink } from '@/features/invite-issue';
import { formatLongDate, teacherTitle } from '@/shared/lib';
import { OrgCard, OrgCardHeading, OrgChip, OrgColumns, OrgEmpty, OrgHeader, OrgList, OrgPage, OrgRow, OrgSmallButton } from '@/widgets/org-console';

import { JoinRequestsSection } from './JoinRequestsSection';

type TutorsLoad = { status: 'loading' } | { status: 'ready'; tutors: OrganizationTutorLink[] } | { status: 'error'; message: string };
type InvitesLoad = { status: 'loading' } | { status: 'ready'; invites: OrganizationTutorInviteSummary[] } | { status: 'error' };

/**
 * IA "기관 관리자 > 선생님 관리" 화면. 소속 선생님 목록 + 새 초대 발급(코드/링크) + 소속 해제.
 * 발급 즉시 InviteCodeCard로 코드/링크를 노출해 관리자가 그 자리에서 복사할 수 있게 한다 -
 * 원본 토큰은 이 응답 이후 다시 볼 수 없으므로 놓치면 새 초대를 발급해야 한다.
 */
export function OrganizationTutorsPage() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const director = useDirectorSession(navigate);
  const [tutors, setTutors] = useState<TutorsLoad>({ status: 'loading' });
  const [invites, setInvites] = useState<InvitesLoad>({ status: 'loading' });
  const [issuing, setIssuing] = useState(false);
  const [freshInvite, setFreshInvite] = useState<OrganizationTutorInvite | null>(null);
  const [unlinkTarget, setUnlinkTarget] = useState<OrganizationTutorLink | null>(null);
  const [unlinkInFlight, setUnlinkInFlight] = useState(false);
  const [issueError, setIssueError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const token = director?.token ?? null;
  const organizationId = director?.organizationId ?? null;

  useEffect(() => {
    if (!token || !organizationId) return;
    let cancelled = false;
    Promise.all([
      listOrganizationTutors(token, organizationId),
      listOrganizationTutorInvites(token, organizationId).catch(() => [] as OrganizationTutorInviteSummary[]),
    ])
      .then(([linkedTutors, inviteSummaries]) => {
        if (cancelled) return;
        setTutors({ status: 'ready', tutors: linkedTutors });
        setInvites({ status: 'ready', invites: inviteSummaries });
      })
      .catch((failure: unknown) => {
        if (cancelled) return;
        const message = messageForError(failure, '선생님 목록을 불러오지 못했어요.');
        setTutors({ status: 'error', message });
        setInvites({ status: 'error' });
      });
    return () => {
      cancelled = true;
    };
  }, [token, organizationId, reloadKey]);

  async function issueInvite() {
    if (!token || !organizationId) return;
    setIssueError(null);
    setIssuing(true);
    try {
      const invite = await createOrganizationTutorInvite(token, organizationId);
      setFreshInvite(invite);
      // 발급 이력 리스트도 방금 것 반영을 위해 재조회 - 실패해도 방금 발급된 카드는 그대로 보인다.
      listOrganizationTutorInvites(token, organizationId)
        .then((summaries) => setInvites({ status: 'ready', invites: summaries }))
        .catch(() => { /* 이미 있는 이력은 그대로 유지 */ });
    } catch (failure: unknown) {
      const message = messageForError(failure, '초대를 만들지 못했어요.');
      setIssueError(message);
    } finally {
      setIssuing(false);
    }
  }

  async function confirmUnlink() {
    if (!unlinkTarget || !token || !organizationId) return;
    setUnlinkInFlight(true);
    try {
      await unlinkOrganizationTutor(token, organizationId, unlinkTarget.tutorId);
      setTutors((prev) => prev.status === 'ready'
        ? { status: 'ready', tutors: prev.tutors.filter((tutor) => tutor.id !== unlinkTarget.id) }
        : prev);
      setUnlinkTarget(null);
    } catch (failure: unknown) {
      const message = messageForError(failure, '해제하지 못했어요.');
      setIssueError(message);
    } finally {
      setUnlinkInFlight(false);
    }
  }

  if (!director) return null;

  const activeInvites = invites.status === 'ready'
    ? invites.invites.filter((invite) => invite.usedAt === null && new Date(invite.expiresAt) > new Date())
    : [];

  const inviteCard = (
    <OrgCard>
      <OrgCardHeading icon="plus" title="새 선생님 초대" description="발급된 초대는 14일 동안 유효해요. 한 번 사용되면 다시 쓸 수 없어요." />
      <WebPillButton
        label={issuing ? '초대 만드는 중…' : '초대 코드·링크 발급'}
        onPress={issueInvite}
        disabled={issuing}
        loading={issuing}
      />
      {issueError ? <StatusBanner variant="warning" label={issueError} /> : null}
      {freshInvite ? (
        <InviteCodeCard
          shortCode={freshInvite.shortCode}
          link={organizationTutorInviteLink(freshInvite.token)}
          expiresLabel={formatInviteExpiry(freshInvite.expiresAt)}
          onDismiss={() => setFreshInvite(null)}
        />
      ) : null}
    </OrgCard>
  );

  const pendingCard = activeInvites.length > 0 ? (
    <OrgCard>
      <OrgCardHeading
        icon="clock"
        title="진행 중인 초대"
        description="아직 사용되지 않은 초대예요. 원본 링크는 발급 시점에만 노출되니, 잃어버렸다면 새로 발급해 주세요."
      />
      <OrgList>
        {activeInvites.map((invite) => (
          <OrgRow
            key={invite.id}
            icon="clock"
            title={invite.shortCode}
            meta={`${formatInviteExpiry(invite.expiresAt)}까지`}
            trailing={<OrgChip label="사용 대기" tone="neutral" />}
          />
        ))}
      </OrgList>
    </OrgCard>
  ) : null;

  const tutorCount = tutors.status === 'ready' ? tutors.tutors.length : null;

  return (
    <AppNavShell tone="console" items={dashboardNavItems(director.user, navigate, pathname)} onBack={() => navigate('/organization')}>
      <OrgPage>
        <OrgHeader
          eyebrow="관리자"
          title="선생님 관리"
          subtitle="기관에 소속된 선생님을 초대하고 관리해요. 초대 코드·링크를 전달하거나, 선생님이 기관을 검색해 보낸 소속 신청을 수락하면 돼요."
          right={tutorCount !== null ? <OrgChip icon="users" label={`소속 선생님 ${tutorCount}명`} /> : null}
        />

        <OrgColumns
          sideFirst
          main={
            <>
              {token && organizationId ? (
                <JoinRequestsSection
                  token={token}
                  organizationId={organizationId}
                  onAccepted={() => setReloadKey((n) => n + 1)}
                />
              ) : null}

              <OrgCard>
                <OrgCardHeading icon="user" title="소속 선생님" />
                {tutors.status === 'loading' ? (
                  <LoadingState compact label="선생님 목록을 불러오는 중이에요…" />
                ) : tutors.status === 'error' ? (
                  <ErrorState message={tutors.message} onRetry={() => setReloadKey((n) => n + 1)} />
                ) : tutors.tutors.length === 0 ? (
                  <OrgEmpty text="아직 소속된 선생님이 없어요. 위의 초대로 시작해 보세요." />
                ) : (
                  <OrgList>
                    {tutors.tutors.map((tutor) => (
                      <OrgRow
                        key={tutor.id}
                        leading={<Avatar name={tutor.tutorDisplayName} />}
                        title={tutor.tutorDisplayName}
                        meta={`${tutor.tutorEmail ? `${tutor.tutorEmail} · ` : ''}합류: ${formatLongDate(tutor.joinedAt)}`}
                        accessibilityLabel={`${teacherTitle(tutor.tutorDisplayName)}의 학생·수업 보기`}
                        onPress={() => navigate(`/organization/tutors/${tutor.tutorId}`)}
                        actions={
                          <OrgSmallButton
                            variant="danger"
                            label="해제"
                            accessibilityLabel={`${tutor.tutorDisplayName} 소속 해제`}
                            onPress={() => setUnlinkTarget(tutor)}
                          />
                        }
                      />
                    ))}
                  </OrgList>
                )}
              </OrgCard>
            </>
          }
          side={
            <>
              {inviteCard}
              {pendingCard}
            </>
          }
        />
      </OrgPage>

      <Modal
        visible={unlinkTarget !== null}
        title={unlinkTarget ? `${teacherTitle(unlinkTarget.tutorDisplayName)}의 소속을 해제할까요?` : '소속 해제'}
        accessibilityLabel="선생님 소속 해제 확인"
        positiveAction={{
          label: unlinkInFlight ? '해제 중…' : '해제',
          onPress: confirmUnlink,
          disabled: unlinkInFlight,
          loading: unlinkInFlight,
        }}
        negativeAction={{
          label: '취소',
          onPress: () => setUnlinkTarget(null),
          disabled: unlinkInFlight,
        }}
      >
        <Text style={styles.dialogBody}>
          해제하면 선생님은 이 기관 소속에서 빠지지만, 선생님 계정과 그 학생 데이터는 그대로 남아요.
        </Text>
      </Modal>
    </AppNavShell>
  );
}

/** 이름 첫 글자 동그라미(PAR-10D 선생님 줄). */
function Avatar({ name }: { name: string }) {
  return (
    <View style={styles.avatar}>
      <Text style={styles.avatarText}>{name.trim().slice(0, 1) || '?'}</Text>
    </View>
  );
}

/* -------------------------------------------------------------- helpers */

const styles = StyleSheet.create({
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 9999,
    backgroundColor: webColors.skyblue100,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  avatarText: { fontSize: 16, lineHeight: 22, fontWeight: '700', color: webColors.neutral700 },
  dialogBody: {
    fontSize: 15,
    lineHeight: 22,
    color: webColors.neutral700,
    textAlign: 'center',
  },
});
