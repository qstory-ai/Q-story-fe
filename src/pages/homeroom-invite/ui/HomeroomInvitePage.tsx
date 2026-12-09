import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';

import { ErrorState } from '@/shared/ui';
import { normalizeInviteCode, teacherTitle } from '@/shared/lib';
import { TUTOR_PATHS, homePathFor, markOnboardingDone, useAuth } from '@/entities/auth';
import {
  acceptHomeroomInviteByCode,
  homeroomInviteFailureKind,
  homeroomInviteFailureMessage,
  previewHomeroomInviteByCode,
  type HomeroomInviteFailureKind,
  type HomeroomInvitePreview,
} from '@/entities/homeroom-invite';
import { formatInviteExpiry } from '@/features/invite-issue';
import { RoleStepBox, RoleStepButton, RoleStepError, RoleStepLayout, RoleStepLoading } from '@/widgets/role-step-layout';

import {
  selectHomeroomInviteView,
  shouldAutoAccept,
  tutorSignInPath,
  tutorSignUpPath,
  type PreviewLoad,
  type ViewerAuth,
} from '../model/homeroom-invite-view';

type KeyedPreview = { key: string; value: PreviewLoad<HomeroomInvitePreview> };

/**
 * 담임 초대(`/homeroom-invite?code=`). 관리자가 보낸 링크를 선생님이 열면 어느 기관·반의 담임 초대인지 먼저 보고,
 * 선생님 계정으로 가입하거나 로그인한 뒤 수락해 그 반 담임이 된다(기관 소속도 함께). 가입·로그인에서 돌아올 때는
 * accept=1이 붙어 곧바로 수락하고 반 화면으로 간다. 반 초대(/join)·기관 초대(/org-invite)와 같은 짜임이다.
 */
export function HomeroomInvitePage() {
  const [searchParams] = useSearchParams();
  const code = normalizeInviteCode(searchParams.get('code') ?? '');
  const autoAccept = searchParams.get('accept') === '1';
  const navigate = useNavigate();
  const { state, refresh, logout } = useAuth();

  const [attempt, setAttempt] = useState(0);
  const key = `${code}:${attempt}`;
  const [load, setLoad] = useState<KeyedPreview>({ key, value: { status: 'loading' } });
  const [submitting, setSubmitting] = useState(false);
  const [acceptError, setAcceptError] = useState<{ kind: HomeroomInviteFailureKind; message: string } | null>(null);
  const autoTried = useRef(false);

  useEffect(() => {
    if (!code) return;
    let cancelled = false;
    previewHomeroomInviteByCode(code)
      .then((preview) => {
        if (!cancelled) setLoad({ key, value: { status: 'ready', preview } });
      })
      .catch((failure: unknown) => {
        if (cancelled) return;
        setLoad({
          key,
          value: {
            status: 'error',
            kind: homeroomInviteFailureKind(failure),
            message: homeroomInviteFailureMessage(failure, '담임 초대를 확인하지 못했어요.'),
          },
        });
      });
    return () => {
      cancelled = true;
    };
  }, [code, key]);

  const preview: PreviewLoad<HomeroomInvitePreview> = load.key === key ? load.value : { status: 'loading' };
  const auth: ViewerAuth =
    state.status === 'authenticated' ? { status: 'authenticated', role: state.user.role } : { status: state.status };
  const view = selectHomeroomInviteView(code, preview, auth, acceptError?.kind);

  const accept = useCallback(async () => {
    if (state.status !== 'authenticated' || state.user.role !== 'TUTOR' || !code) return;
    setSubmitting(true);
    setAcceptError(null);
    try {
      const classGroup = await acceptHomeroomInviteByCode(state.token, code);
      // 기관에 들어가 반까지 맡았으니 선생님 온보딩(소속 설정)도 끝난 것이다.
      markOnboardingDone('tutor', state.user.id);
      // 기관 소속이 이용권에 반영되도록 /v1/auth/me를 다시 읽는다.
      await refresh();
      navigate(TUTOR_PATHS.classDetail(classGroup.id), { replace: true });
    } catch (failure: unknown) {
      setAcceptError({
        kind: homeroomInviteFailureKind(failure),
        message: homeroomInviteFailureMessage(failure, '담임 초대를 수락하지 못했어요. 잠시 후 다시 시도해 주세요.'),
      });
      setSubmitting(false);
    }
  }, [state, code, refresh, navigate]);

  useEffect(() => {
    if (!shouldAutoAccept(view, autoAccept, autoTried.current)) return;
    autoTried.current = true;
    void accept();
  }, [view, autoAccept, accept]);

  const goHome = () => navigate(state.status === 'authenticated' ? homePathFor(state.user) : '/', { replace: true });

  // 반 초대·기관 초대(org-invite, TUT-S5)와 같은 단계형 틀 - 왼쪽 안내, 오른쪽 흰 카드, 카드 아래 알약 버튼.
  const eyebrow = '선생님 · 담임 초대';

  if (view === 'invalid' || view === 'expired') {
    // 410은 서버가 이유(새 코드로 바뀜·기한 지남·이미 사용)를 safeDetail로 구분해 준다 - 그 문장을 그대로 보여 준다.
    const expiredDetail =
      acceptError?.kind === 'expired' ? acceptError.message : preview.status === 'error' ? preview.message : '';
    return (
      <RoleStepLayout
        eyebrow={eyebrow}
        title={view === 'expired' ? '이 담임 초대는 지금 쓸 수 없어요' : '담임 초대를 찾지 못했어요'}
        footer={<RoleStepButton label="홈으로" variant="secondary" onPress={goHome} />}
      >
        {view === 'expired' && expiredDetail ? <RoleStepError message={expiredDetail} /> : null}
        <RoleStepBox
          variant="note"
          title="이렇게 해 주세요"
          body={
            view === 'expired'
              ? '담임 초대는 한 선생님만, 정해진 기간 안에 쓸 수 있어요. 관리자에게 새 코드를 만들어 달라고 요청해 주세요.'
              : '코드가 잘못 복사됐거나 관리자가 새 코드를 만들었을 수 있어요. 관리자에게 링크를 다시 받아 주세요.'
          }
        />
      </RoleStepLayout>
    );
  }

  if (view === 'error') {
    return (
      <RoleStepLayout eyebrow={eyebrow} title="담임 초대를 확인하지 못했어요">
        <ErrorState
          message={preview.status === 'error' ? preview.message : '담임 초대를 확인하지 못했어요.'}
          onRetry={() => setAttempt((n) => n + 1)}
        />
      </RoleStepLayout>
    );
  }

  if (view === 'loading' || preview.status !== 'ready') {
    return (
      <RoleStepLayout eyebrow={eyebrow} title="담임 초대를 확인해 주세요">
        <RoleStepLoading label="담임 초대를 확인하는 중이에요…" />
      </RoleStepLayout>
    );
  }

  const invite = preview.preview;
  const expiry = formatInviteExpiry(invite.expiresAt);
  const footer =
    view === 'sign-in' ? (
      <>
        <RoleStepButton label="처음이에요 · 선생님 계정 만들기" onPress={() => navigate(tutorSignUpPath(code))} />
        <RoleStepButton
          label="이미 선생님 계정이 있어요 · 로그인"
          variant="secondary"
          onPress={() => navigate(tutorSignInPath(code))}
        />
      </>
    ) : view === 'wrong-role' ? (
      <>
        <RoleStepButton label="로그아웃하고 선생님으로 계속" onPress={logout} />
        <RoleStepButton label="내 홈으로" variant="secondary" onPress={goHome} />
      </>
    ) : (
      <RoleStepButton
        label={submitting ? '연결하는 중…' : '담임으로 시작하기'}
        loading={submitting}
        disabled={submitting}
        onPress={() => { void accept(); }}
      />
    );

  return (
    <RoleStepLayout
      eyebrow={eyebrow}
      title={`${invite.organizationName} ${invite.className}\n담임으로 초대받았어요`}
      description={`수락하면 ${invite.organizationName}에 선생님으로 소속되고, 바로 ${invite.className} 담임이 돼요. 반 학생 명단과 수업, 리포트를 선생님 계정에서 이어 가요.`}
      footer={footer}
    >
      <RoleStepBox variant="summary" title="초대받은 반" body={`${invite.organizationName} · ${invite.className} 담임`} />
      {invite.currentHomeroomName ? (
        <RoleStepBox
          variant="note"
          title="담임이 바뀌어요"
          body={`지금 담임은 ${teacherTitle(invite.currentHomeroomName)}이에요. 수락하면 담임이 바뀌고, 지난 수업과 리포트는 그때 선생님 것으로 남아요.`}
        />
      ) : null}
      {expiry ? <RoleStepBox variant="note" title="초대 기한" body={`${expiry}까지 쓸 수 있는 초대예요.`} /> : null}
      {view === 'sign-in' ? (
        <RoleStepBox
          variant="note"
          title="선생님 계정으로 시작해요"
          body="가입하거나 로그인하면 이 화면으로 돌아와 바로 담임으로 연결돼요."
        />
      ) : view === 'wrong-role' ? (
        <RoleStepBox
          variant="summary"
          title="담임 초대는 선생님 계정에서 받을 수 있어요"
          body="지금은 선생님이 아닌 계정으로 로그인돼 있어요. 로그아웃한 뒤 선생님 계정으로 로그인하거나 새로 만들어 주세요."
        />
      ) : acceptError ? (
        <RoleStepError message={acceptError.message} />
      ) : null}
    </RoleStepLayout>
  );
}
