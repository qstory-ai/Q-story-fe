import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import {
  KID_BUDDY_NAME,
  KidBuddyButton,
  KidChoiceButton,
  KidMicButton,
  kidAsset,
  kidColor,
  useKidScale,
} from "@/shared/ui";

import { inviteAskKind } from "../lib/invite-ask-kind";
import type { OneStoryRuntime } from "../model";
import type { UseDialogue } from "../model/use-dialogue";
import { balanceQuestionLines } from "../lib/balance-lines";
import { BuddyOverlay, BuddyQuestionCard } from "./question-space";

/** 아이의 방법(생각)을 묻는 질문이면 궁금해하는 큐돌이를 쓴다(큐돌이 18, 1333:4127). 나머지는 기본 큐돌이(14~17). */
export function inviteBuddyImage(prompt: string): string | undefined {
  return inviteAskKind(prompt) === "idea"
    ? kidAsset("pre-reading/qdori-curious.png")
    : undefined;
}

/**
 * 이야기 속 질문 초대(피그마 「2차 수정안」 큐돌이 14~17, 1333:3693~3732).
 * 큐돌이가 질문을 말하는 동안은 넓은 카드만 뜨고(15), 다 말하면 아래에 마이크와 "눌러서 대답해줘!"가 뜬다(16).
 * 마이크를 누르면 대화(DialoguePanel)가 이어 받아 바로 듣기 시작한다(17). [이어보기]는 질문을 건너뛴다.
 * 앞 대사가 끝나면 화면이 어두워지고 큐돌이 버튼만 반짝인다. 아이가 누르면 이 카드가 뜬다. 반짝임은 그 버튼이 맡고 카드 속 큐돌이는 그대로 둔다. 아무것도 누르지 않으면
 * 카드는 마이크나 [이어보기]를 누를 때까지 그대로 있다(QA 12-02).
 * 「수정화면 3-1」 개입 02~03(2580:2839)대로 바탕을 50%로 덮고, 오른쪽 아래 큐돌이 버튼을 빛 강함 고정으로 딤 위에 둔다.
 * 대답을 기다릴 때 그 버튼을 누르면 마이크와 같이 대답 듣기를 연다.
 */
export function QuestionInviteSpace({
  runtime,
  dialogue,
}: {
  runtime: OneStoryRuntime;
  dialogue: UseDialogue;
}) {
  const { k } = useKidScale();
  const { isQuestionInvitePlayback, runtimeState, activeQuestionPrompt } =
    runtime;
  const awaitingInvite = runtimeState.status === "awaiting-question";
  const showing =
    !dialogue.open && (isQuestionInvitePlayback || awaitingInvite);
  // 바로 앞 대사에서 큐돌이 버튼이 화면을 어둡게 덮어 두었는지(이전 렌더 값을 기억한다). 그랬으면 바탕을 다시 페이드하지 않는다.
  const [afterBeckon, setAfterBeckon] = useState(false);
  const nextAfterBeckon =
    runtime.inviteBeckonActive || (showing && afterBeckon);
  if (nextAfterBeckon !== afterBeckon) setAfterBeckon(nextAfterBeckon);
  if (!showing) return null;

  return (
    <BuddyOverlay
      label={`${KID_BUDDY_NAME}의 질문`}
      fadeIn
      dimSettled={afterBeckon}
      focus
      aside={
        <View style={[styles.buddy, { right: k(90), bottom: k(113) }]}>
          <KidBuddyButton
            label={`${KID_BUDDY_NAME}에게 대답하기`}
            glow="strong"
            onPress={awaitingInvite ? dialogue.openInvite : () => undefined}
          />
        </View>
      }
    >
      <BuddyQuestionCard
        text={balanceQuestionLines(activeQuestionPrompt)}
        wide
        buddyImageUri={inviteBuddyImage(activeQuestionPrompt)}
        actions={
          awaitingInvite ? (
            <KidChoiceButton
              label="이어보기"
              icon="choice-play"
              tone="orange"
              onPress={() => void dialogue.skipInvite()}
            />
          ) : undefined
        }
        footer={
          awaitingInvite ? (
            <View style={[styles.mic, { gap: k(24) }]}>
              <KidMicButton
                onPress={dialogue.openInvite}
                label="눌러서 대답하기"
              />
              <Text
                style={[
                  styles.hint,
                  {
                    fontSize: k(26),
                    lineHeight: k(39),
                    letterSpacing: k(-0.52),
                  },
                ]}
              >
                눌러서 대답해줘!
              </Text>
            </View>
          ) : undefined
        }
        footerBottom={90}
      />
    </BuddyOverlay>
  );
}

const styles = StyleSheet.create({
  mic: { alignItems: "center" },
  buddy: { position: "absolute" },
  hint: { fontWeight: "700", color: kidColor.white, textAlign: "center" },
});
