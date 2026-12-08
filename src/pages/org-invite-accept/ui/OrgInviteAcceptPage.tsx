import { useCallback, useEffect, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';

import { homePathFor, markOnboardingDone, useAuth } from '@/entities/auth';
import { messageForError } from '@/shared/api';
import {
  acceptOrganizationTutorInvite,
  acceptOrganizationTutorInviteByCode,
  previewOrganizationTutorInvite,
  previewOrganizationTutorInviteByCode,
  type OrganizationTutorInvitePreview,
} from '@/entities/organization-tutor';
import {
  RoleStepBox,
  RoleStepButton,
  RoleStepError,
  RoleStepLayout,
  RoleStepLoading,
} from '@/widgets/role-step-layout';

type Stage = 'loading' | 'preview' | 'error' | 'success';

/**
 * IA "기관 관리자 → 선생님 초대 → 선생님 수락" 흐름의 수락 페이지. "새 계정을 만들며 수락"은
 * 지원하지 않는다 - 이미 TUTOR로 활동 중인 선생님이 자기 계정에 붙이는 일이라(BE
 * OrganizationTutorService.consumeInvite 참조), 비로그인 접근은 /signup?role=tutor로 안내한다.
 *
 * <p>라우트는 /org-invite/:token 과 /org-invite/code/:code 두 형태 모두 이 컴포넌트로 붙는다.
 */
export function OrgInviteAcceptPage() {
  const { token: rawToken, code: rawCode } = useParams<{ token?: string; code?: string }>();
  const isCodeFlow = Boolean(rawCode && !rawToken);
  const identifier = isCodeFlow ? (rawCode ?? '') : (rawToken ?? '');
  const navigate = useNavigate();
  const location = useLocation();
  const { state, refresh } = useAuth();

  const [stage, setStage] = useState<Stage>('loading');
  const [preview, setPreview] = useState<OrganizationTutorInvitePreview | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!identifier) return;
    let cancelled = false;
    const previewPromise = isCodeFlow
      ? previewOrganizationTutorInviteByCode(identifier)
      : previewOrganizationTutorInvite(identifier);
    previewPromise
      .then((response) => {
        if (cancelled) return;
        setPreview(response);
        setStage('preview');
      })
      .catch((failure: unknown) => {
        if (cancelled) return;
        setErrorMessage(
          messageForError(failure, isCodeFlow ? '초대 코드를 확인하지 못했어요.' : '초대 링크를 확인하지 못했어요.'),
        );
        setStage('error');
      });
    return () => {
      cancelled = true;
    };
  }, [identifier, isCodeFlow]);

  // 파라미터 자체가 없으면 파생 상태로 오류 렌더 - setState를 effect에서 즉시 부르면 cascading
  // 렌더 lint에 걸린다(react-hooks/set-state-in-effect).
  const effectiveStage: Stage = !identifier ? 'error' : stage;
  const effectiveErrorMessage = !identifier ? '초대 링크 또는 코드가 올바르지 않아요.' : errorMessage;

  const onAccept = useCallback(async () => {
    if (!identifier) return;
    if (state.status !== 'authenticated') {
      // 비로그인 - 선생님 가입으로 안내. 가입을 마치면 이 화면으로 돌아와 수락한다.
      navigate(`/signup?role=tutor&next=${encodeURIComponent(location.pathname)}`);
      return;
    }
    if (state.user.role !== 'TUTOR') {
      setErrorMessage('선생님 계정으로만 기관 초대를 수락할 수 있어요.');
      setStage('error');
      return;
    }
    setSubmitting(true);
    setErrorMessage(null);
    try {
      if (isCodeFlow) {
        await acceptOrganizationTutorInviteByCode(state.token, identifier);
      } else {
        await acceptOrganizationTutorInvite(state.token, identifier);
      }
      // 기관에 들어갔으니 선생님 온보딩(소속 설정)도 끝난 것이다.
      markOnboardingDone('tutor', state.user.id);
      // 수락 응답에는 갱신된 user가 없다 - 기관 구독이 이용권(grantsAccess)에 반영되도록 /v1/auth/me를 다시 읽는다.
      await refresh();
      setStage('success');
    } catch (failure: unknown) {
      setErrorMessage(messageForError(failure, '초대 수락에 실패했어요. 잠시 후 다시 시도해 주세요.'));
    } finally {
      setSubmitting(false);
    }
  }, [identifier, isCodeFlow, state, navigate, location.pathname, refresh]);

  const homePath = state.status === 'authenticated' ? homePathFor(state.user) : '/';
  // 코드를 다시 넣는 곳 - 선생님이면 기관 소속 연결(TUT-S4), 아니면 처음 화면.
  const reenterPath =
    state.status === 'authenticated' && state.user.role === 'TUTOR' ? '/tutor/join-organization' : '/';

  if (effectiveStage === 'loading') {
    return (
      <RoleStepLayout
        eyebrow="선생님 · 기관 연결"
        title={'기관 연결을\n확인해 주세요'}
        onBack={() => navigate(reenterPath)}
        backLabel="초대 코드 다시 입력"
      >
        <RoleStepLoading label="초대 내용을 확인하는 중이에요" />
      </RoleStepLayout>
    );
  }

  if (effectiveStage === 'error') {
    return (
      <RoleStepLayout
        eyebrow="선생님 · 기관 연결"
        title={'초대를 확인하지\n못했어요'}
        description="받은 초대 코드나 링크를 다시 확인해 주세요."
        onBack={() => navigate(reenterPath)}
        backLabel="초대 코드 다시 입력"
        footer={
          <>
            <RoleStepButton label="초대 코드 다시 입력" onPress={() => navigate(reenterPath)} />
            <RoleStepButton label="홈으로" variant="secondary" onPress={() => navigate(homePath)} />
          </>
        }
      >
        <RoleStepError message={effectiveErrorMessage ?? '초대 링크 또는 코드가 올바르지 않아요.'} />
      </RoleStepLayout>
    );
  }

  if (effectiveStage === 'success') {
    return (
      <RoleStepLayout
        eyebrow="선생님 · 연결 완료"
        title="기관과 연결됐어요"
        description="기관에 연결된 상태에서도 직접 만든 반은 선생님 계정에서 그대로 관리할 수 있어요."
        onBack={() => navigate(homePath)}
        backLabel="선생님 홈으로"
        footer={<RoleStepButton label="선생님 홈으로" onPress={() => navigate(homePath)} />}
      >
        <RoleStepBox variant="summary" title="연결된 기관" body={`${preview?.organizationName ?? ''} · 선생님`} />
      </RoleStepLayout>
    );
  }

  // preview(TUT-S5)
  const organizationName = preview?.organizationName ?? '';
  return (
    <RoleStepLayout
      eyebrow="선생님 · 기관 연결"
      title={'기관 연결을\n확인해 주세요'}
      description="기관 소속 연결을 완료하기 전에 적용되는 범위를 확인해 주세요."
      onBack={() => navigate(reenterPath)}
      backLabel="초대 코드 다시 입력"
      footer={
        <>
          <RoleStepButton
            label={
              state.status !== 'authenticated'
                ? '선생님으로 가입하고 수락'
                : submitting ? '연결하는 중…' : '기관 연결 완료'
            }
            onPress={() => {
              void onAccept();
            }}
            loading={submitting}
          />
          <RoleStepButton label="초대 코드 다시 입력" variant="secondary" onPress={() => navigate(reenterPath)} />
        </>
      }
    >
      <RoleStepBox variant="summary" title="연결할 기관과 초대 역할" body={`${organizationName} · 선생님`} />
      {/* 시안 둘째 문장("기관에서 함께 볼 반과 기록은 연결 후 직접 선택")은 반 공유 범위 기능이 아직 없어 지금 동작대로 적었다. */}
      <RoleStepBox
        variant="summary"
        title="기존에 만든 내 반"
        body="내 반의 기록은 그대로 관리돼요. 직접 만든 반은 기관에 자동으로 공유되지 않아요."
      />
      {errorMessage ? <RoleStepError message={errorMessage} /> : null}
    </RoleStepLayout>
  );
}
