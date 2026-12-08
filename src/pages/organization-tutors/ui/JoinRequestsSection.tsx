import { useEffect, useState } from 'react';
import { StyleSheet } from 'react-native';

import { ErrorState, LoadingState, StatusBanner, WebPillButton } from '@/shared/ui';
import { messageForError } from '@/shared/api';
import { InstitutionSearch } from '@/features/institution-search';
import {
  INSTITUTION_KIND_LABEL,
  acceptOrganizationJoinRequest,
  fetchOrganizationProfile,
  linkOrganizationPublicInstitution,
  listOrganizationJoinRequests,
  rejectOrganizationJoinRequest,
  type OrganizationJoinRequest,
  type OrganizationProfile,
  type PublicInstitution,
} from '@/entities/public-institution';
import { formatMonthDay } from '@/shared/lib';
import { OrgCard, OrgCardHeading, OrgChip, OrgEmpty, OrgList, OrgNoticeBox, OrgRow, OrgSmallButton, OrgText } from '@/widgets/org-console';

type Load =
  | { status: 'loading' }
  | { status: 'ready'; profile: OrganizationProfile | null; requests: OrganizationJoinRequest[] }
  | { status: 'error'; message: string };

/**
 * 선생님 관리 화면 맨 위 - 선생님이 검색으로 보낸 소속 신청(수락·거절)과, 우리 기관이 공공 기관 목록과 연결됐는지.
 * 연결이 안 된 기관(예전에 이름을 직접 입력해 등록)은 선생님 검색에 나오지 않으므로 여기서 연결하게 한다.
 * 수락하면 초대 코드 수락과 같은 소속이 돼 onAccepted로 소속 선생님 목록을 다시 불러오게 한다.
 */
export function JoinRequestsSection({
  token,
  organizationId,
  onAccepted,
}: {
  token: string;
  organizationId: string;
  onAccepted: () => void;
}) {
  const [load, setLoad] = useState<Load>({ status: 'loading' });
  const [reloadKey, setReloadKey] = useState(0);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [linking, setLinking] = useState(false);
  const [picked, setPicked] = useState<PublicInstitution | null>(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      fetchOrganizationProfile(token, organizationId).catch(() => null),
      listOrganizationJoinRequests(token, organizationId),
    ])
      .then(([profile, requests]) => {
        if (!cancelled) setLoad({ status: 'ready', profile, requests });
      })
      .catch((failure: unknown) => {
        if (!cancelled) setLoad({ status: 'error', message: messageForError(failure, '소속 신청을 불러오지 못했어요.') });
      });
    return () => {
      cancelled = true;
    };
  }, [token, organizationId, reloadKey]);

  async function decide(request: OrganizationJoinRequest, accept: boolean) {
    setActionError(null);
    setBusyId(request.id);
    try {
      if (accept) await acceptOrganizationJoinRequest(token, organizationId, request.id);
      else await rejectOrganizationJoinRequest(token, organizationId, request.id);
      setLoad((prev) => prev.status === 'ready'
        ? { ...prev, requests: prev.requests.filter((item) => item.id !== request.id) }
        : prev);
      if (accept) onAccepted();
    } catch (failure: unknown) {
      setActionError(messageForError(failure, accept ? '수락하지 못했어요.' : '거절하지 못했어요.'));
      setReloadKey((n) => n + 1);
    } finally {
      setBusyId(null);
    }
  }

  async function link() {
    if (!picked) return;
    setActionError(null);
    setLinking(true);
    try {
      const profile = await linkOrganizationPublicInstitution(token, organizationId, picked.id);
      setLoad((prev) => prev.status === 'ready' ? { ...prev, profile } : prev);
      setPicked(null);
    } catch (failure: unknown) {
      setActionError(messageForError(failure, '목록과 연결하지 못했어요.'));
    } finally {
      setLinking(false);
    }
  }

  if (load.status === 'loading') {
    return (
      <OrgCard>
        <OrgCardHeading icon="users" title="소속 신청" />
        <LoadingState compact label="소속 신청을 불러오는 중이에요…" />
      </OrgCard>
    );
  }
  if (load.status === 'error') {
    return (
      <OrgCard>
        <OrgCardHeading icon="users" title="소속 신청" />
        <ErrorState message={load.message} onRetry={() => setReloadKey((n) => n + 1)} />
      </OrgCard>
    );
  }

  const linked = load.profile?.publicInstitution ?? null;
  const pickedTaken = picked?.registered === true && picked.organizationId !== organizationId;

  return (
    <OrgCard>
      <OrgCardHeading
        icon="users"
        title={`소속 신청${load.requests.length > 0 ? ` ${load.requests.length}건` : ''}`}
        right={linked ? <OrgChip icon="check" tone="success" label="목록 연결됨" /> : null}
      />
      {actionError ? <StatusBanner variant="warning" label={actionError} /> : null}
      {load.requests.length === 0 ? (
        <OrgEmpty
          text={linked
            ? '아직 기다리는 신청이 없어요. 선생님이 기관을 검색해 신청하면 여기에 보여요.'
            : '선생님이 검색해서 신청하려면 먼저 우리 기관을 유치원·어린이집 목록과 연결해 주세요.'}
        />
      ) : (
        <OrgList>
          {load.requests.map((request) => (
            <OrgRow
              key={request.id}
              icon="user"
              title={request.tutorDisplayName}
              meta={`${request.tutorEmail ? `${request.tutorEmail} · ` : ''}신청: ${formatMonthDay(request.createdAt)}`}
              actions={
                <>
                  <OrgSmallButton
                    variant="primary"
                    label="수락"
                    onPress={() => { void decide(request, true); }}
                    loading={busyId === request.id}
                    disabled={busyId !== null}
                  />
                  <OrgSmallButton
                    variant="danger"
                    label="거절"
                    accessibilityLabel={`${request.tutorDisplayName} 소속 신청 거절`}
                    onPress={() => { void decide(request, false); }}
                    disabled={busyId !== null}
                  />
                </>
              }
            />
          ))}
        </OrgList>
      )}

      {linked ? (
        <OrgText muted>
          목록 연결: {linked.name}({INSTITUTION_KIND_LABEL[linked.kind]}){linked.address ? ` · ${linked.address}` : ''}
        </OrgText>
      ) : (
        <OrgNoticeBox title="우리 기관을 목록과 연결하기" style={styles.linkBox}>
          <InstitutionSearch
            token={token}
            selectedId={picked?.id ?? null}
            onSelect={setPicked}
            badgeFor={(institution) => (institution.registered ? '이미 등록됨' : null)}
          />
          {pickedTaken ? (
            <StatusBanner variant="warning" label="이미 다른 기관이 연결한 곳이에요." />
          ) : null}
          <WebPillButton
            variant="secondary"
            label={picked ? `${picked.name}과 연결하기` : '연결할 기관을 골라 주세요'}
            onPress={() => { void link(); }}
            loading={linking}
            disabled={!picked || pickedTaken || linking}
          />
        </OrgNoticeBox>
      )}
    </OrgCard>
  );
}

const styles = StyleSheet.create({
  linkBox: { gap: 12 },
});
