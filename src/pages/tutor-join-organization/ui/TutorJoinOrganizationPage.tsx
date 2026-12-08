import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { useNavigate } from 'react-router-dom';

import { ActionButton, Card, radius, TextField, storybookTheme } from '@/shared/ui';
import { formatLongDate, isValidInviteCode, normalizeInviteCode } from '@/shared/lib';
import { TUTOR_PATHS, useAuth, useRoleGuard } from '@/entities/auth';
import { previewHomeroomInviteByCode, tutorInviteCodeDestination } from '@/entities/homeroom-invite';
import {
  listMyOrganizations,
  type TutorOrganizationLink,
} from '@/entities/organization-tutor';
import { messageForError } from '@/shared/api';
import { HomeListRow, HomeSection } from '@/features/home-section';
import {
  RoleStepBox,
  RoleStepButton,
  RoleStepField,
  RoleStepHeading,
  RoleStepLayout,
} from '@/widgets/role-step-layout';
import { JoinBySearchSection } from './JoinBySearchSection';

type OrgsLoad = { status: 'loading' } | { status: 'ready'; organizations: TutorOrganizationLink[] } | { status: 'error'; message: string };

/**
 * IA "선생님 온보딩 > 소속 설정 > 기관 연결(고유 코드)" + 이미 활동 중인 선생님이 나중에 기관에
 * 합류하는 경우를 모두 커버하는 코드 입력 화면. 코드를 확인하면 /org-invite/code/:code로 이동해
 * OrgInviteAcceptPage가 미리보기 + 수락을 처리한다. 담임 초대 코드면 /homeroom-invite로 보낸다.
 */
export function TutorJoinOrganizationPage() {
  const navigate = useNavigate();
  const { state } = useAuth();
  const [codeInput, setCodeInput] = useState('');
  const [codeError, setCodeError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const [inviteInput, setInviteInput] = useState('');
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [orgs, setOrgs] = useState<OrgsLoad>({ status: 'loading' });

  useRoleGuard(navigate, ['TUTOR']);

  const token = state.status === 'authenticated' ? state.token : null;

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    listMyOrganizations(token)
      .then((organizations) => {
        if (!cancelled) setOrgs({ status: 'ready', organizations });
      })
      .catch((failure: unknown) => {
        if (cancelled) return;
        setOrgs({
          status: 'error',
          message: messageForError(failure, '소속 기관을 불러오지 못했어요. 네트워크 상태를 확인해 주세요.'),
        });
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  async function goToCode() {
    setCodeError(null);
    const normalized = normalizeInviteCode(codeInput);
    if (!isValidInviteCode(normalized)) {
      setCodeError('영문·숫자 4-16자리 코드를 입력해 주세요.');
      return;
    }
    setChecking(true);
    const destination = await tutorInviteCodeDestination(normalized, previewHomeroomInviteByCode);
    setChecking(false);
    navigate(destination);
  }

  function goToLink() {
    setInviteError(null);
    const inviteToken = extractOrgInviteToken(inviteInput);
    if (!inviteToken) {
      setInviteError('초대 링크 또는 토큰을 확인해 주세요.');
      return;
    }
    navigate(`/org-invite/${encodeURIComponent(inviteToken)}`);
  }

  if (state.status !== 'authenticated') return null;

  // 시안 TUT-S4(선생님 · 기관 소속 연결). 위 카드는 초대 코드, 아래는 기존의 기관 검색·초대 링크·소속 목록.
  return (
    <RoleStepLayout
      eyebrow="선생님 · 기관 소속 연결"
      title={'초대 코드를\n입력해 주세요'}
      description="관리자나 담임에게 받은 코드를 입력하세요."
      onBack={() => navigate('/mypage')}
      backLabel="마이페이지로"
      footerAtBottom={false}
      footer={
        <>
          <RoleStepButton
            label={checking ? '코드 확인 중…' : '연결 내용 확인'}
            onPress={() => {
              void goToCode();
            }}
            loading={checking}
            disabled={codeInput.trim().length === 0}
          />
          <RoleStepButton
            label="초대 없이 시작하기"
            variant="secondary"
            accessibilityLabel="초대 없이 내 반 만들기"
            onPress={() => navigate(TUTOR_PATHS.newClass)}
          />
        </>
      }
      after={
        <View style={styles.more}>
          <RoleStepHeading>다른 방법으로 연결하기</RoleStepHeading>
          <JoinBySearchSection
            token={state.token}
            memberOrganizationIds={orgs.status === 'ready' ? orgs.organizations.map((o) => o.organizationId) : []}
          />

          <HomeSection title="초대 링크로 참여" layout="list">
            <Card variant="surface" elevation={1} style={styles.card}>
              <TextField
                label="초대 링크 또는 토큰"
                value={inviteInput}
                onChangeText={(value) => {
                  setInviteInput(value);
                  if (inviteError) setInviteError(null);
                }}
                placeholder="https://... 또는 토큰 문자열"
                errorText={inviteError ?? undefined}
              />
              <ActionButton
                label="링크로 확인하기"
                variant="secondaryFull"
                onPress={goToLink}
                disabled={inviteInput.trim().length === 0}
              />
            </Card>
          </HomeSection>

          <HomeSection title="지금 소속된 기관" layout="list">
            {orgs.status === 'loading' ? (
              <View style={styles.centerBox}><ActivityIndicator color={storybookTheme.color.primary} /></View>
            ) : orgs.status === 'error' ? (
              <Text style={[styles.body, styles.errorText]}>{orgs.message}</Text>
            ) : orgs.organizations.length === 0 ? (
              <Text style={styles.body}>아직 소속된 기관이 없어요. 위에서 기관을 찾아 신청하거나 코드·링크로 참여해 보세요.</Text>
            ) : (
              orgs.organizations.map((organization) => (
                <HomeListRow
                  key={organization.id}
                  icon="graduationCap"
                  label={organization.organizationName}
                  meta={`합류: ${formatLongDate(organization.joinedAt)}`}
                />
              ))
            )}
          </HomeSection>
        </View>
      }
    >
      <RoleStepHeading>기관 연결</RoleStepHeading>
      <RoleStepField
        label="기관·담임 초대 코드"
        required
        value={codeInput}
        onChangeText={(value) => {
          setCodeInput(value);
          if (codeError) setCodeError(null);
        }}
        placeholder="받은 초대 코드 입력"
        autoCapitalize="characters"
        errorText={codeError ?? undefined}
        onSubmitEditing={() => {
          void goToCode();
        }}
      />
      <RoleStepBox
        variant="note"
        title="연결 전에 확인할 내용"
        body="연결할 기관과 반, 공유되는 기록의 범위를 확인한 뒤 연결을 확정해요."
      />
    </RoleStepLayout>
  );
}

/** MyPageClassesPage.extractInviteToken과 같은 규약(경로 마지막 세그먼트를 뽑음), 다른 라우트 이름을 위한 사본. */
function extractOrgInviteToken(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const url = new URL(trimmed, 'https://placeholder.local');
    const match = url.pathname.match(/\/org-invite\/([^/?#]+)/);
    if (match) return decodeURIComponent(match[1]);
  } catch {
    // URL 파싱 실패 - 아래 fallback으로.
  }
  const pathMatch = trimmed.match(/org-invite\/([^/?#\s]+)/);
  if (pathMatch) return decodeURIComponent(pathMatch[1]);
  if (!/\s/.test(trimmed)) return trimmed;
  return null;
}

const styles = StyleSheet.create({
  more: { gap: 20, marginTop: 28 },
  // 보호자 화면과 같은 흰 폼 카드(radius 24).
  card: { borderRadius: radius[24], gap: 12 },
  body: {
    fontSize: storybookTheme.type.sm,
    lineHeight: storybookTheme.type.sm * storybookTheme.lineHeight.normal,
    color: storybookTheme.color.onContentMuted,
    paddingHorizontal: 4,
  },
  centerBox: { alignItems: 'center', paddingVertical: 12 },
  errorText: { color: storybookTheme.color.error },
});
