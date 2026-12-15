import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';

import { normalizeInviteCode, isValidInviteCode, useBackOr, withParticle } from '@/shared/lib';
import { messageForError } from '@/shared/api';
import { qaSandboxParam } from '@/shared/qa';
import { hasCompletedOnboarding, homePathFor, markOnboardingDone, useAuth } from '@/entities/auth';
import { previewHomeroomInviteByCode, tutorInviteCodeDestination } from '@/entities/homeroom-invite';
import { createTutorClass, type TutorClass } from '@/entities/tutor';
import {
  RoleStepBox,
  RoleStepButton,
  RoleStepError,
  RoleStepField,
  RoleStepHeading,
  RoleStepLayout,
} from '@/widgets/role-step-layout';

/** 선생님 가입 화면(features/onboarding SIGNUP_INTRO.TUTOR)과 같은 단계 이름. */
const TUTOR_SIGNUP_STEPS = ['계정 만들기', '활동 방식 선택 (개인 / 기관 소속)', '선생님 홈으로 이동'] as const;

type Step = 'choose' | 'create' | 'ready' | 'code';
const STEPS: readonly Step[] = ['choose', 'create', 'ready', 'code'];
/** 유저 플로우 QA에서 반 준비 화면(TSU-09)을 그릴 예시 반. 서버에는 없다. */
const QA_SAMPLE_CLASS: TutorClass = {
  id: 'qa-preview', organizationId: null, tutorId: null, name: '큐스토리 반', joinCode: 'QA0000', createdAt: '2026-12-14T00:00:00Z', targetAge: '만 6세',
};

/**
 * IA "선생님 온보딩" - 회원가입 성공 직후 자동 진입. 이름·프로필 이미지는 signup 폼에서 이미 받았으므로
 * 활동 방식만 고른다(시안 웹사이트 08 · 선생님 시작과 첫 반 만들기).
 *
 *   - choose(TUT-S1): 초대 없이 시작 / 초대 코드로 시작 / 나중에.
 *   - create(TUT-S2): 기관 없이 내 반을 만든다.
 *   - ready(TUT-S3): 만든 반과 다음 할 일(동화 둘러보기 · 기관 연결하기).
 *   - code(TUT-S4): 기관·담임 초대 코드 입력. 확인은 /org-invite/code/:code(TUT-S5)로 넘긴다 -
 *     그 페이지가 미리보기와 수락을 맡는다. 담임 초대 코드면 /homeroom-invite로 보낸다.
 *
 * 단계는 ?step= 에 둬서 브라우저 뒤로 가기가 이전 단계로 돌아가게 한다.
 */
export function OnboardingTutorPage() {
  const navigate = useNavigate();
  const goBackOut = useBackOr('/');
  const { state } = useAuth();
  const [params, setParams] = useSearchParams();
  const rawStep = params.get('step');
  const requestedStep: Step = STEPS.includes(rawStep as Step) ? (rawStep as Step) : 'choose';

  // 유저 플로우 QA(?qaPreview=1): 이미 온보딩을 마친 선생님 계정도 이 화면(TSU-07~09, 14)을 다시 본다.
  // 반 준비 화면(TSU-09)은 방금 만든 반 대신 예시 반으로 그린다. 처음 연 주소에서 한 번만 읽는다.
  const [qaPreview] = useState(() => qaSandboxParam('qaPreview') === '1');
  const [createdClass, setCreatedClass] = useState<TutorClass | null>(() => (qaPreview ? QA_SAMPLE_CLASS : null));
  // 반을 만들면 온보딩 완료로 남기는데, 그 순간 아래 effect가 홈으로 보내면 TUT-S3를 못 본다.
  const finishedHere = useRef(false);

  // ready는 방금 만든 반이 있어야 보인다 - 새로고침 등으로 잃으면 처음 단계로.
  const step: Step = requestedStep === 'ready' && !createdClass ? 'choose' : requestedStep;

  useEffect(() => {
    if (state.status === 'loading' || finishedHere.current) return;
    if (state.status !== 'authenticated' || state.user.role !== 'TUTOR') {
      navigate('/', { replace: true });
    } else if (hasCompletedOnboarding('tutor', state.user.id) && !qaPreview) {
      navigate(homePathFor(state.user), { replace: true });
    }
  }, [state, navigate, qaPreview]);

  if (state.status !== 'authenticated') return null;
  const user = state.user;

  function go(next: Step, options?: { replace?: boolean }) {
    setParams(next === 'choose' ? {} : { step: next }, { replace: options?.replace });
  }

  function finishLater() {
    markOnboardingDone('tutor', user.id);
    navigate(homePathFor(user), { replace: true });
  }

  if (step === 'create') {
    return (
      <CreateClassStep
        token={state.token}
        onBack={() => go('choose')}
        onLater={finishLater}
        onCreated={(created) => {
          finishedHere.current = true;
          markOnboardingDone('tutor', user.id);
          setCreatedClass(created);
          go('ready', { replace: true });
        }}
      />
    );
  }

  if (step === 'ready' && createdClass) {
    return (
      <RoleStepLayout
        eyebrow="선생님 · 내 반"
        title={`${withParticle(createdClass.name, '이/가')}\n준비됐어요`}
        description="선생님 계정으로 만든 반입니다. 아이 정보를 등록하기 전에도 수업을 미리 준비할 수 있어요."
        onBack={() => navigate(homePathFor(user), { replace: true })}
        backLabel="선생님 홈으로"
        footer={
          <>
            <RoleStepButton label="동화 둘러보기" onPress={() => navigate('/tutor/library')} />
            <RoleStepButton label="기관 연결하기" variant="secondary" onPress={() => navigate('/tutor/join-organization')} />
          </>
        }
      >
        {/* 방금 만든 반이라 아이·수업 수는 0이다. */}
        <RoleStepBox
          variant="note"
          title={createdClass.targetAge ? `${createdClass.name} · ${createdClass.targetAge}` : createdClass.name}
          body="등록된 아이 0명 · 준비된 수업 0개"
        />
        <RoleStepBox
          variant="summary"
          border="neutral"
          title="첫 독서 수업을 준비해 볼까요?"
          body="동화를 먼저 살펴보고, 수업에서 나눌 질문이나 활동을 골라 보세요."
        />
        <RoleStepBox
          variant="note"
          title="기관 초대 코드를 받았나요?"
          body="기관 연결은 별도로 진행할 수 있어요. 내 반에 적용되는 공유 범위는 연결할 때 확인합니다."
        />
      </RoleStepLayout>
    );
  }

  if (step === 'code') {
    return <InviteCodeStep onBack={() => go('choose')} onWithoutInvite={() => go('create')} />;
  }

  return (
    <RoleStepLayout
      eyebrow="선생님 · 가입 2단계"
      title="가입을 완료해주세요."
      description="가입 후 개인으로 시작하거나, 기관·담임 초대 코드로 소속을 연결할 수 있어요."
      // 시안 TUT-S1은 계정 만들기와 같은 소개(칩·단계)를 둔다. 단계 이름은 선생님 가입 화면과 같다.
      // 지금은 두 번째 단계(활동 방식 선택)다.
      intro={{ chip: '선생님', steps: TUTOR_SIGNUP_STEPS, current: 1 }}
      onBack={goBackOut}
      footerAtBottom={false}
      footer={
        <RoleStepButton
          label="나중에 설정할게요"
          variant="secondary"
          accessibilityLabel="온보딩 나중에 하기"
          onPress={finishLater}
        />
      }
    >
      <RoleStepBox
        variant="choice"
        title="우리 반에서 먼저 써볼래요"
        body="기관에서 받은 초대 코드가 없어도 첫 반을 만들고 수업을 준비할 수 있어요."
      >
        <RoleStepButton label="초대 없이 시작하기" onPress={() => go('create')} />
      </RoleStepBox>
      <RoleStepBox
        variant="choice"
        title="기관·담임 초대를 받았어요"
        body="받은 초대 코드를 입력해 기관 소속을 연결할 수 있어요."
      >
        <RoleStepButton label="초대 코드로 시작하기" onPress={() => go('code')} />
      </RoleStepBox>
    </RoleStepLayout>
  );
}

/* -------------------------------------------------------------- steps */

function CreateClassStep({
  token,
  onBack,
  onLater,
  onCreated,
}: {
  token: string;
  onBack: () => void;
  onLater: () => void;
  onCreated: (created: TutorClass) => void;
}) {
  const [name, setName] = useState('');
  // 대상 연령은 선택. 비우면 보내지 않는다.
  const [ageBand, setAgeBand] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [nameError, setNameError] = useState<string | null>(null);

  async function submit() {
    if (submitting) return;
    // 시안처럼 버튼은 늘 켜 두고, 이름이 비었으면 눌렀을 때 칸 아래에 알린다.
    if (!name.trim()) {
      setNameError('반 이름을 입력해 주세요.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      // 기관 없이 선생님 계정의 반으로 만든다(초대 없이 시작).
      const targetAge = ageBand.trim();
      const created = await createTutorClass(token, {
        name: name.trim(),
        ...(targetAge ? { targetAge } : {}),
      });
      onCreated(created);
    } catch (failure: unknown) {
      setError(messageForError(failure, '반을 만들지 못했어요.'));
      setSubmitting(false);
    }
  }

  return (
    <RoleStepLayout
      eyebrow="선생님 · 우리 반에서 먼저 써보기"
      title={'첫 반을\n만들어 주세요'}
      description="반만 먼저 만들어 수업을 준비할 수 있어요. 아이 정보는 보호자 동의를 받은 뒤 추가해 주세요."
      onBack={onBack}
      footer={
        <>
          <RoleStepButton
            label={submitting ? '만드는 중…' : '반 만들기'}
            onPress={() => {
              void submit();
            }}
            loading={submitting}
          />
          <RoleStepButton label="나중에 할게요" variant="secondary" onPress={onLater} />
        </>
      }
    >
      <RoleStepHeading>반 기본 정보</RoleStepHeading>
      <RoleStepField
        label="반 이름"
        required
        value={name}
        onChangeText={(value) => {
          setName(value);
          if (nameError) setNameError(null);
        }}
        placeholder="예: 햇살반"
        maxLength={60}
        errorText={nameError ?? undefined}
        onSubmitEditing={() => {
          void submit();
        }}
      />
      <RoleStepField label="대상 연령 (선택)" value={ageBand} onChangeText={setAgeBand} placeholder="예: 만 5세" maxLength={20} />
      <RoleStepBox
        variant="note"
        title="추후 기관 연결이 가능합니다."
        body="지금 만든 반은 선생님 계정에서 관리해요. 초대 코드를 받으면 기관 소속 연결을 별도로 시작할 수 있어요."
      />
      {error ? <RoleStepError message={error} /> : null}
    </RoleStepLayout>
  );
}

function InviteCodeStep({ onBack, onWithoutInvite }: { onBack: () => void; onWithoutInvite: () => void }) {
  const navigate = useNavigate();
  const [code, setCode] = useState('');
  const [codeError, setCodeError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);

  // 완료 표시는 수락이 성공했을 때 그 화면이 남긴다 - 여기서 미리 남기면 코드가 틀려 뒤로 돌아왔을 때
  // 온보딩으로 다시 들어올 수 없었다.
  async function confirm() {
    setCodeError(null);
    const normalized = normalizeInviteCode(code);
    if (!isValidInviteCode(normalized)) {
      setCodeError('영문·숫자 4-16자리 코드를 입력해 주세요.');
      return;
    }
    setChecking(true);
    const destination = await tutorInviteCodeDestination(normalized, previewHomeroomInviteByCode);
    setChecking(false);
    navigate(destination);
  }

  return (
    <RoleStepLayout
      eyebrow="선생님 · 기관 소속 연결"
      title={'초대 코드를\n입력해 주세요'}
      description="기관 관리자나 담임에게 받은 코드를 입력하세요."
      onBack={onBack}
      footerAtBottom={false}
      footer={
        <>
          <RoleStepButton
            label={checking ? '코드 확인 중…' : '연결 내용 확인'}
            onPress={() => {
              void confirm();
            }}
            loading={checking}
          />
          <RoleStepButton label="초대 없이 시작하기" variant="secondary" onPress={onWithoutInvite} />
        </>
      }
    >
      <RoleStepHeading>기관 연결</RoleStepHeading>
      <RoleStepField
        label="기관·담임 초대 코드"
        required
        value={code}
        onChangeText={(value) => {
          setCode(value);
          if (codeError) setCodeError(null);
        }}
        placeholder="받은 초대 코드 입력"
        autoCapitalize="characters"
        errorText={codeError ?? undefined}
        onSubmitEditing={() => {
          void confirm();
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
