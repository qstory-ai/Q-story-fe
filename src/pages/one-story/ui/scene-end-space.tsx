import { KID_BUDDY_NAME, KidChoiceButton, KidMicButton } from '@/shared/ui';

import { sceneEndPrompt } from '../lib/scene-end-pause';
import type { OneStoryRuntime } from '../model';
import type { UseDialogue } from '../model/use-dialogue';
import { BuddyOverlay, BuddyQuestionCard } from './question-space';

/**
 * 장면 끝 쉼(lib/scene-end-pause). 한 장면의 낭독이 끝나면 화면이 천천히 어두워지고
 * 큐돌이가 "여기까지 궁금한 거 있어?"처럼 묻는다. 카드 속 큐돌이는 반짝이지 않는다(반짝임은 질문 초대 직전 버튼에만 있다).
 * 마이크를 누르면 큐돌이 대화가 열린다(닫으면 다음 장면으로 간다). [이어보기]는 바로 다음 장면으로 간다.
 * 아무것도 누르지 않으면 useOneStoryRuntime이 SCENE_END_PAUSE_MS 뒤에 다음 장면으로 넘긴다.
 */
export function SceneEndSpace({ runtime, dialogue }: { runtime: OneStoryRuntime; dialogue: UseDialogue }) {
  const { sceneEndActive, advanceFromSceneEnd, sceneIndex } = runtime;
  if (dialogue.open || !sceneEndActive) return null;

  return (
    <BuddyOverlay label={`${KID_BUDDY_NAME}의 질문`} fadeIn>
      <BuddyQuestionCard
        text={sceneEndPrompt(sceneIndex)}
        actions={<KidChoiceButton label="이어보기" icon="choice-play" tone="orange" onPress={advanceFromSceneEnd} />}
        footer={<KidMicButton onPress={() => void dialogue.openChat()} />}
      />
    </BuddyOverlay>
  );
}
