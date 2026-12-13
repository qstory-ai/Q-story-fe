import type { TrialStore } from '@/entities/trial-session';
import { verifyTrialGuardianCode } from '@/entities/trial-session';
import { PinKeypadScreen } from '@/features/parent-pin';

import { FINISH_COPY } from '../model/finish-flow';

/**
 * 보호자 코드 입력(시안 TR-05, 틀렸을 때 TR-05 오류). 체험 시작 때 정한 6자리를 키패드나 키보드로 넣는다.
 * 코드는 서버에서만 비교한다. 맞으면 리포트로 가고, 틀리면 점을 채운 채 아래에 분홍 글로 알려 준다.
 * 키패드 화면은 계정 부모 비밀번호와 같이 쓴다(features/parent-pin).
 */
export function GuardianCodeScreen({ trial, onBack, onVerified }: { trial: TrialStore; onBack: () => void; onVerified: () => void }) {
  return (
    <PinKeypadScreen
      chip={FINISH_COPY.guardianOnly}
      title={FINISH_COPY.codeTitle}
      subtitle={FINISH_COPY.codeSubtitle}
      submitLabel={FINISH_COPY.openReport}
      fieldName="보호자 코드"
      back={{ label: FINISH_COPY.back, onPress: onBack }}
      onSubmit={async (code) => {
        try {
          const result = await verifyTrialGuardianCode(trial, code);
          if (result.verified) { onVerified(); return null; }
          return result.locked ? FINISH_COPY.locked : FINISH_COPY.wrong;
        } catch (reason) {
          return reason instanceof Error ? reason.message : FINISH_COPY.wrong;
        }
      }}
    />
  );
}
