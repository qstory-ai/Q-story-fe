import { KID_BUDDY_NAME, KidChoiceButton, KidMicButton } from '@/shared/ui';

import type { OneStoryRuntime } from '../model';
import type { UseDialogue } from '../model/use-dialogue';
import { BuddyOverlay, BuddyQuestionCard } from './question-space';

/**
 * 이야기 속 질문 초대(피그마 「수정안」 큐돌이가 직접 물어보는 화면 1184:3757).
 * 큐돌이가 질문을 말하는 동안은 마이크가 흐리고, 다 말하면 켜진다.
 * 마이크를 누르면 대화(DialoguePanel)가 이어 받아 바로 듣기 시작한다. [이어보기]는 질문을 건너뛴다.
 * 낭독이 끝나면 화면이 어두워지고 큐돌이가 빛나며 질문을 권한다. 아무것도 누르지 않으면
 * useDialogue가 INVITE_AUTO_CONTINUE_MS 뒤에 다음 장면으로 넘긴다.
 */
export function QuestionInviteSpace({ runtime, dialogue }: { runtime: OneStoryRuntime; dialogue: UseDialogue }) {
  const { isQuestionInvitePlayback, runtimeState, activeQuestionPrompt } = runtime;
  const awaitingInvite = runtimeState.status === 'awaiting-question';
  if (dialogue.open || !(isQuestionInvitePlayback || awaitingInvite)) return null;

  return (
    <BuddyOverlay label={`${KID_BUDDY_NAME}의 질문`} fadeIn>
      <BuddyQuestionCard
        text={activeQuestionPrompt}
        glow
        actions={
          awaitingInvite ? (
            <KidChoiceButton label="이어보기" icon="choice-continue" tone="orange" onPress={() => void dialogue.skipInvite()} />
          ) : undefined
        }
        footer={<KidMicButton disabled={!awaitingInvite} onPress={dialogue.openInvite} />}
      />
    </BuddyOverlay>
  );
}
