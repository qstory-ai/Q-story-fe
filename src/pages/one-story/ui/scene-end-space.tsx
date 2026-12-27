import { useEffect } from 'react';

import { KID_BUDDY_NAME, KidChoiceButton, KidMicButton } from '@/shared/ui';

import { balanceQuestionLines } from '../lib/balance-lines';
import { sceneEndPrompt } from '../lib/scene-end-pause';
import type { OneStoryRuntime } from '../model';
import type { UseDialogue } from '../model/use-dialogue';
import { BuddyOverlay, BuddyQuestionCard } from './question-space';

/**
 * 장면 끝 쉼(lib/scene-end-pause). 한 장면의 낭독이 끝나면 화면이 천천히 어두워지고
 * 큐돌이가 "민준이는 여기까지 나랑 이야기해 보고 싶은 거 있어?"처럼 이름을 불러 묻고, 그 말을 목소리로도 들려준다. 카드 속 큐돌이는 반짝이지 않는다(반짝임은 질문 초대 직전 버튼에만 있다).
 * 마이크를 누르면 큐돌이 대화가 열린다(닫으면 다음 장면으로 간다). [이어보기]는 바로 다음 장면으로 간다.
 * 두 장면에 한 번만 뜨고, 아이가 누를 때까지 기다린다(QA 12-02).
 */
export function SceneEndSpace({ runtime, dialogue }: { runtime: OneStoryRuntime; dialogue: UseDialogue }) {
  const { sceneEndActive, advanceFromSceneEnd, sceneIndex, childName, speakDialogueLine } = runtime;
  const showing = sceneEndActive && !dialogue.open;
  const prompt = sceneEndPrompt(sceneIndex, childName);
  // 목소리로 읽을 때는 줄바꿈을 띄어쓰기로 바꾼다. 카드에는 정해 둔 줄바꿈대로 보인다.
  const spoken = prompt.replace(/\s*\n\s*/g, ' ');
  const speakerId = dialogue.character.speakerId;
  // 카드가 뜨면 큐돌이 목소리로 한 번 읽어 준다(QA 12-12, 글만 있고 소리가 없었다).
  // [이어보기]로 다음 낭독이 시작되거나 마이크로 대화를 열면 그쪽이 이 소리를 끊는다.
  useEffect(() => {
    if (!showing) return;
    void speakDialogueLine(`scene-end-${sceneIndex}`, spoken, speakerId).catch(() => undefined);
  }, [showing, sceneIndex, spoken, speakerId, speakDialogueLine]);
  if (!showing) return null;

  return (
    <BuddyOverlay label={`${KID_BUDDY_NAME}의 질문`} fadeIn>
      {/* 질문 초대 카드와 같은 넓은 카드로 띄운다. 예전 좁은 카드(868)는 브라우저가 구절 가운데서 줄을 바꿨다(QA 12-26). */}
      <BuddyQuestionCard
        text={balanceQuestionLines(prompt)}
        wide
        actions={<KidChoiceButton label="이어보기" icon="choice-play" tone="orange" onPress={advanceFromSceneEnd} />}
        footer={<KidMicButton onPress={() => void dialogue.openChat()} />}
      />
    </BuddyOverlay>
  );
}
