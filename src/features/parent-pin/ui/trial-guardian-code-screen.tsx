import type { TrialStore } from '@/entities/trial-session';
import { trialGuardianCodeRequired, verifyTrialGuardianCode } from '@/entities/trial-session';
import { qaSandboxParam } from '@/shared/qa';

import { isPinUnlocked, rememberPinUnlock } from '../model/pin-unlock';
import { PinKeypadScreen } from './pin-keypad-screen';

export const TRIAL_CODE_COPY = {
  guardianOnly: '보호자 전용',
  title: '오늘 아이가 남긴 생각을 만나보세요.',
  subtitle: '체험 시작 때 정한 보호자 코드 6자리를 입력하면 아이의 질문과 대화, 독후 활동을 확인할 수 있어요.',
  openReport: '오늘의 리포트 확인하기',
  back: '← 아이 화면으로 돌아가기',
  wrong: '코드가 맞지 않아요. 다시 입력해 주세요.',
  locked: '코드를 여러 번 틀렸어요. 5분 뒤에 다시 입력해 주세요.',
} as const;

/** 코드를 맞힌 체험은 이 탭에서 잠깐 동안 다시 묻지 않는다(계정 리포트 비밀번호와 같은 규칙). */
const unlockKey = (trial: TrialStore) => `trial:${trial.local.id}`;

/**
 * 체험 리포트를 열기 전에 보호자 코드를 물어야 하는지. 체험 시작 때 코드를 정했고, 이 탭에서 아직 맞히지 않았으면 묻는다.
 * 마무리 화면의 「부모님께 보여드리기」와 플레이어의 「보호자 리포트 보기」·리포트 주소(report=1)가 같은 규칙을 쓴다.
 */
export async function trialReportNeedsCode(trial: TrialStore): Promise<boolean> {
  if (isPinUnlocked(unlockKey(trial))) return false;
  return trialGuardianCodeRequired(trial);
}

/**
 * 보호자 코드 입력(시안 TR-05, 틀렸을 때 TR-05 오류). 체험 시작 때 정한 6자리를 키패드나 키보드로 넣는다.
 * 코드는 서버에서만 비교한다. 맞으면 리포트로 가고, 틀리면 점을 채운 채 아래에 분홍 글로 알려 준다.
 */
export function TrialGuardianCodeScreen({ trial, onBack, onVerified }: { trial: TrialStore; onBack: () => void; onVerified: () => void }) {
  // 유저 플로우 QA iframe의 qaCode=wrong은 코드를 틀린 뒤의 화면(TR-05 오류)을 바로 보여 준다.
  const initialError = qaSandboxParam('qaCode') === 'wrong' ? TRIAL_CODE_COPY.wrong : '';
  return (
    <PinKeypadScreen
      chip={TRIAL_CODE_COPY.guardianOnly}
      title={TRIAL_CODE_COPY.title}
      subtitle={TRIAL_CODE_COPY.subtitle}
      submitLabel={TRIAL_CODE_COPY.openReport}
      fieldName="보호자 코드"
      back={{ label: TRIAL_CODE_COPY.back, onPress: onBack }}
      initialError={initialError}
      onSubmit={async (code) => {
        try {
          const result = await verifyTrialGuardianCode(trial, code);
          if (result.verified) {
            rememberPinUnlock(unlockKey(trial));
            onVerified();
            return null;
          }
          return result.locked ? TRIAL_CODE_COPY.locked : TRIAL_CODE_COPY.wrong;
        } catch (reason) {
          return reason instanceof Error ? reason.message : TRIAL_CODE_COPY.wrong;
        }
      }}
    />
  );
}
