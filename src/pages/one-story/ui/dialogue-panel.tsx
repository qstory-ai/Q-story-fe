import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { NO_SPEECH_REPROMPT_COPY } from '@/features/record-question';
import { Icon, KID_BUDDY_NAME, KidChoiceButton, KidMicButton, kidColor, storybookTheme, useKidScale } from '@/shared/ui';

import { countdownSeconds, createAutoConfirm } from '../lib/auto-confirm';
import { AUTO_CONFIRM_MS } from '../lib/constants';
import { punctuateChildQuestion } from '../lib/question-punctuation';
import { scaledText, useReaderTextScale } from '../lib/reader-text-scale';
import { CHAT_OPEN_LINE, type UseDialogue } from '../model/use-dialogue';
import { inviteBuddyImage } from './question-invite-space';
import { BuddyChatWindow, BuddyOverlay, BuddyQuestionCard, type BuddyMessage } from './question-space';

/** 아이가 먼저 불렀을 때 듣는 중 카드 글(독서 중03). */
const CHAT_LISTENING_LINE = '이야기를 듣는 중이야';

/**
 * Q-31 대화 패널(피그마 「수정안」 독서 중 - 큐돌이 질문 카드와 대화창).
 * 아이가 아직 한마디도 안 했으면 질문 카드(큐돌이 그림 + 한 줄 말)를, 그 뒤로는 대화창을 보여 준다.
 * 버튼 묶음은 dialogue.phase 하나로 정해지고, 어느 단계에서든 [이어보기]로 이야기에 돌아갈 수 있다.
 * 화면 이름은 큐돌이로 통일한다. 대화 상대의 말과 목소리는 서버가 정한 캐릭터 그대로다.
 */
export function DialoguePanel({
  dialogue,
  hidden = false,
  onHeightChange,
}: {
  dialogue: UseDialogue;
  hidden?: boolean;
  /** 예전 아래 패널이 그림 높이를 맞추던 값. 이제 화면 전체를 쓰므로 열릴 때 0을 알린다. */
  onHeightChange?: (height: number) => void;
}) {
  const { open, turns, phase } = dialogue;
  const { k } = useKidScale();

  useEffect(() => {
    if (open && !hidden) onHeightChange?.(0);
  }, [hidden, onHeightChange, open]);

  if (!open || hidden) return null;

  const continueStory = () => void dialogue.close('CONTINUE');

  const recording = phase === 'recording';
  const busy = phase === 'thinking' || phase === 'transcribing';
  const childTurn = phase === 'ready' || phase === 'error' || phase === 'speaking';
  const canTalk = childTurn && !(phase === 'speaking' && dialogue.proposalLabel);
  const childHasSpoken = turns.some((turn) => turn.role === 'CHILD');
  const lastCharacterIndex = turns.map((turn) => turn.role).lastIndexOf('CHARACTER');
  const lastCharacter = lastCharacterIndex >= 0 ? turns[lastCharacterIndex] : null;

  const invite = dialogue.mode === 'INVITE';
  // 잘 못 들었을 때는 큐돌이가 다시 말해 달라고 한다(2차 수정안 독서 중08). 카드에서는 카드 글로, 대화창에서는 마지막 말풍선으로 보인다.
  const retryLine = phase === 'error' && dialogue.errorMessage ? dialogue.errorMessage : null;

  const speakButton = (
    <KidChoiceButton label="말하기" icon="choice-speak" disabled={busy} onPress={() => void dialogue.startTalking()} />
  );
  const continueButton = <KidChoiceButton label="이어보기" icon="choice-play" tone="orange" onPress={continueStory} />;
  // 듣는 중에는 [그만하기]를 두지 않는다(독서 중03·06). 큰 마이크를 다시 누르거나 말이 멈추면 저절로 끝난다.
  const errorRow =
    dialogue.errorMessage && phase === 'typing' ? (
      <View style={panel.errorRow} accessibilityRole="alert">
        <Icon name="alert" size={18} color={storybookTheme.color.error} />
        <Text style={panel.error}>{dialogue.errorMessage}</Text>
      </View>
    ) : null;

  // 글로 쓰기 · 도와줘 - 카드에서는 버튼 줄 끝에, 대화창에서는 머리 오른쪽에 둔다.
  const headerActions = (
    <>
      {childTurn || phase === 'offer-help' ? <HeaderLink label="글로 쓰기" onPress={dialogue.startTyping} /> : null}
      {dialogue.canAskHelp && childTurn ? <HeaderLink label="도와줘!" onPress={() => void dialogue.askHelp()} /> : null}
    </>
  );

  // 아이가 말하기 전 - 질문 카드. 아래에 큰 마이크가 뜨면 듣는 중이다.
  // - 큐돌이가 먼저 물었으면(INVITE, 큐돌이 17) 넓은 카드에 질문을 그대로 둔다.
  // - 아이가 먼저 부르면(CHAT, 독서 중02·03) "큐돌이에게 뭐든 물어봐!" 아래 "뭐가 궁금해?"가, 듣는 중에는 "이야기를 듣는 중이야"가 뜬다.
  //   받아 적은 말이 오면 그 말로, 한참 말이 없으면 다시 권하는 말로 바뀐다.
  if (!childHasSpoken && (canTalk || recording)) {
    const question = lastCharacter?.text ?? CHAT_OPEN_LINE;
    const listeningLine = dialogue.listenPrompt === NO_SPEECH_REPROMPT_COPY ? dialogue.listenPrompt : CHAT_LISTENING_LINE;
    const cardText = retryLine ?? (recording && !invite ? dialogue.livePartial || listeningLine : question);
    return (
      <BuddyOverlay label={`${KID_BUDDY_NAME}와 이야기하기`}>
        <BuddyQuestionCard
          eyebrow={invite ? undefined : `${KID_BUDDY_NAME}에게 뭐든 물어봐!`}
          text={cardText}
          wide={invite}
          buddyImageUri={invite ? inviteBuddyImage(question) : undefined}
          actions={
            recording ? undefined : (
              <>
                {speakButton}
                {continueButton}
                {headerActions}
                {errorRow}
                <PhaseControls dialogue={dialogue} onContinue={continueStory} />
              </>
            )
          }
          footer={recording ? <KidMicButton listening onPress={dialogue.stopTalking} /> : undefined}
          footerBottom={107}
        />
      </BuddyOverlay>
    );
  }

  // 대화창은 아이의 첫 말부터 보인다(독서 중04). 아이가 먼저 불렀을 때의 여는 말은 카드에서 이미 보였다.
  const messages: BuddyMessage[] = turns
    .filter((turn) => turn.id !== 'greeting')
    .map((turn, index) => ({
      key: `turn-${index}`,
      role: turn.role === 'CHILD' ? 'me' : 'buddy',
      text: turn.text,
      faded: Boolean(retryLine),
    }));
  if (retryLine) messages.push({ key: 'retry', role: 'buddy', text: retryLine });
  if (recording) {
    messages.push({
      key: 'live',
      role: 'me',
      text: dialogue.livePartial,
      pendingLabel: dialogue.livePartial ? '듣고 있어요…' : dialogue.listenPrompt,
    });
  } else if (phase === 'confirm') {
    messages.push({ key: 'draft', role: 'me', text: punctuateChildQuestion(dialogue.draft) });
  } else if (phase === 'transcribing') {
    messages.push({ key: 'transcribing', role: 'me', text: '', pendingLabel: '받아 적는 중…' });
  }
  if (phase === 'thinking') messages.push({ key: 'thinking', role: 'buddy', text: '', thinking: true });

  return (
    <BuddyOverlay label={`${KID_BUDDY_NAME}와 이야기하기`}>
      <BuddyChatWindow
        subtitle="궁금한 건 언제든 물어봐!"
        messages={messages}
        headerActions={headerActions}
        extras={
          <>
            {errorRow}
            {!recording && !busy && <PhaseControls dialogue={dialogue} onContinue={continueStory} />}
          </>
        }
        footer={
          recording ? (
            <>
              <KidMicButton listening size={76.645} onPress={dialogue.stopTalking} />
              <Text style={[panel.listenHint, { fontSize: k(26), lineHeight: k(38), letterSpacing: k(-0.52) }]}>
                다 말하면 한 번 더 눌러줘
              </Text>
            </>
          ) : (
            <>
              {canTalk || busy ? speakButton : null}
              {continueButton}
            </>
          )
        }
      />
    </BuddyOverlay>
  );
}

/** 대화창 머리 오른쪽 작은 버튼. */
function HeaderLink({ label, onPress }: { label: string; onPress: () => void }) {
  const { k, border } = useKidScale();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        panel.headerLink,
        { minHeight: k(61), paddingHorizontal: k(24), borderWidth: border(3) },
        pressed && panel.chipPressed,
      ]}
    >
      <Text style={[panel.headerLinkText, { fontSize: k(26), lineHeight: k(39), letterSpacing: k(-0.52) }]}>{label}</Text>
    </Pressable>
  );
}

function PhaseControls({ dialogue, onContinue }: { dialogue: UseDialogue; onContinue: () => void }) {
  const { phase } = dialogue;
  const textScale = useReaderTextScale();

  if (phase === 'confirm') {
    return <ConfirmControls dialogue={dialogue} />;
  }

  if (phase === 'typing') {
    return (
      <View style={panel.column}>
        <TextInput
          value={dialogue.draft}
          onChangeText={dialogue.setDraft}
          placeholder={`${KID_BUDDY_NAME}에게 하고 싶은 말`}
          placeholderTextColor={storybookTheme.color.onCardMuted}
          accessibilityLabel={`${KID_BUDDY_NAME}에게 할 말을 써 주세요`}
          maxLength={160}
          autoFocus
          returnKeyType="send"
          onSubmitEditing={dialogue.sendTyped}
          style={[panel.input, scaledText(panel.input, textScale)]}
        />
        <View style={panel.controls}>
          <Chip primary label="보내기" disabled={!dialogue.draft.trim()} onPress={dialogue.sendTyped} />
          <Chip label="말로 할래" onPress={() => void dialogue.startTalking()} />
          <Chip label="취소" onPress={dialogue.cancelInput} />
        </View>
        {dialogue.canMarkGuardianProxy && (
          // 리포트에 "보호자가 대신 입력"으로 남긴다 - 아이 말과 구분해 관심 분석에서 빼기 위한 작은 표시.
          <Pressable
            accessibilityRole="checkbox"
            accessibilityState={{ checked: dialogue.guardianProxy }}
            onPress={() => dialogue.setGuardianProxy(!dialogue.guardianProxy)}
            style={panel.proxyRow}
            hitSlop={8}
          >
            <View style={[panel.proxyBox, dialogue.guardianProxy && panel.proxyBoxChecked]}>
              {dialogue.guardianProxy && <Text style={panel.proxyCheck}>✓</Text>}
            </View>
            <Text style={panel.proxyLabel}>보호자가 대신 입력</Text>
          </Pressable>
        )}
      </View>
    );
  }

  // 행동 확인 - 그레텔이 제안 답을 말하는 동안에도 카드를 먼저 보인다(답이 끝날 때까지 말하기 버튼이 먼저 떠서
  // 아이가 다른 말을 하던 문제, 10/19 QA).
  if (phase === 'proposal' || (phase === 'speaking' && dialogue.proposalLabel)) {
    return (
      <View style={panel.column}>
        {dialogue.proposalLabel && (
          <Text style={[panel.proposalText, scaledText(panel.proposalText, textScale)]}>
            이렇게 해 볼까? · {dialogue.proposalLabel}
          </Text>
        )}
        <View style={panel.controls}>
          <Chip primary label="그렇게 해보기" onPress={dialogue.acceptProposal} />
          <Chip label="더 이야기하기" onPress={dialogue.keepTalking} />
        </View>
      </View>
    );
  }

  if (phase === 'suggest-return') {
    return (
      <View style={panel.controls}>
        <Chip primary label="이야기로 돌아가기" onPress={onContinue} />
        <Chip label="더 이야기하기" onPress={dialogue.keepTalking} />
      </View>
    );
  }

  if (phase === 'offer-help') {
    return (
      <View style={panel.controls}>
        <Chip primary label="응, 도와줘" onPress={() => void dialogue.askHelp('응, 도와줘')} />
        <Chip label="말하기" onPress={() => void dialogue.startTalking()} />
      </View>
    );
  }

  // ready · speaking · error - 아이 차례. 말하기는 아래 큰 마이크가, 글로 쓰기·도와줘는 왼쪽 위 메뉴가 맡는다.
  // 예시는 마지막 도움 대사를 듣는 중에도 고를 수 있게 한다(아이는 다 듣기 전에 누르기도 한다).
  if ((phase === 'ready' || phase === 'speaking') && dialogue.suggestions.length > 0) {
    return (
      <View style={panel.controls}>
        {dialogue.suggestions.map((suggestion) => (
          <Chip
            key={suggestion.familyId}
            label={suggestion.label}
            onPress={() => dialogue.chooseSuggestion(suggestion.familyId, suggestion.label)}
          />
        ))}
      </View>
    );
  }
  return null;
}

/**
 * 받아 적은 말 확인(Q-34 결정 5) - 5초 카운트다운(남은 시간 막대) 뒤 저절로 보낸다. 아이가 확인 영역을 건드리면
 * (문장을 누르기, "다시 말하기"·"고쳐 쓰기") 자동 전송을 멈춘다 - 멈춘 뒤엔 "응, 이렇게 말했어"로만 보낸다.
 * 닫기·단계 변경이면 이 컴포넌트가 사라지며 카운트다운도 취소된다. 확인 버튼을 먼저 눌러도 한 번만 보낸다
 * (confirmTranscript 가드).
 */
function ConfirmControls({ dialogue }: { dialogue: UseDialogue }) {
  const confirmRef = useRef(dialogue.confirmTranscript);
  useEffect(() => {
    confirmRef.current = dialogue.confirmTranscript;
  }, [dialogue.confirmTranscript]);
  const { draft } = dialogue;
  const [remainingMs, setRemainingMs] = useState(AUTO_CONFIRM_MS);
  // 아이가 건드려 자동 전송을 멈춘 문장 - 다른 문장을 받아 적으면 다시 카운트다운한다.
  const [heldDraft, setHeldDraft] = useState<string | null>(null);
  const held = heldDraft === draft;
  const controllerRef = useRef<ReturnType<typeof createAutoConfirm> | null>(null);

  useEffect(() => {
    if (held) return undefined;
    const controller = createAutoConfirm(AUTO_CONFIRM_MS, () => {
      confirmRef.current();
    });
    controllerRef.current = controller;
    controller.start();
    const ticker = setInterval(() => {
      setRemainingMs(controller.remainingMs());
    }, 100);
    return () => {
      clearInterval(ticker);
      controller.cancel();
      setRemainingMs(AUTO_CONFIRM_MS);
      if (controllerRef.current === controller) controllerRef.current = null;
    };
  }, [draft, held]);

  const hold = () => {
    controllerRef.current?.cancel();
    setHeldDraft(draft);
  };
  const textScale = useReaderTextScale();
  const secondsLeft = countdownSeconds(remainingMs);
  const counting = !held && secondsLeft > 0;

  return (
    <View style={panel.column}>
      {/* 받아 적은 문장은 위 아이 말풍선에 보인다. 이 줄을 누르면 자동 전송을 멈춘다. */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="보내지 말고 기다리기"
        accessibilityHint="누르면 자동으로 보내지 않아요"
        onPress={hold}
      >
        {counting ? (
          <View style={panel.countdownRow}>
            <Text style={[panel.status, scaledText(panel.status, textScale)]} accessibilityLiveRegion="polite">
              {secondsLeft}초 뒤에 {KID_BUDDY_NAME}에게 보낼게
            </Text>
            <View style={panel.countdownTrack}>
              <View style={[panel.countdownFill, { width: `${(remainingMs / AUTO_CONFIRM_MS) * 100}%` }]} />
            </View>
          </View>
        ) : (
          <Text style={[panel.status, scaledText(panel.status, textScale)]}>맞으면 "응, 이렇게 말했어"를 눌러 줘</Text>
        )}
      </Pressable>
      <View style={panel.controls}>
        <Chip primary label="응, 이렇게 말했어" onPress={dialogue.confirmTranscript} />
        <Chip
          label="다시 말하기"
          onPress={() => {
            hold();
            void dialogue.startTalking();
          }}
        />
        <Chip
          label="고쳐 쓰기"
          onPress={() => {
            hold();
            dialogue.startTyping();
          }}
        />
      </View>
    </View>
  );
}

function Chip({
  label,
  onPress,
  primary = false,
  disabled = false,
}: {
  label: string;
  onPress: () => void;
  /** 단계의 주 버튼 - 보라. 나머지는 흰 바탕에 연보라 테두리. */
  primary?: boolean;
  disabled?: boolean;
}) {
  return <KidChoiceButton label={label} tone={primary ? 'purple' : 'white'} disabled={disabled} onPress={onPress} />;
}

/** 대화창 안 단계 버튼 둘레의 작은 글과 입력칸. */
const INK = '#2a1f45';
const MUTED = '#6b6178';

const panel = StyleSheet.create({
  errorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    alignSelf: 'flex-start',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 16,
    backgroundColor: '#fff2f5',
  },
  error: { flexShrink: 1, color: storybookTheme.color.error, fontSize: 17, fontWeight: '600' },
  column: { gap: 12 },
  controls: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10 },
  status: { color: MUTED, fontSize: 18, fontWeight: '600', flexGrow: 1 },
  proposalText: {
    alignSelf: 'flex-start',
    color: INK,
    fontSize: 22,
    lineHeight: 32,
    fontWeight: '700',
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderRadius: 24,
    backgroundColor: '#ffffff',
  },
  countdownRow: { gap: 8 },
  countdownTrack: { height: 6, borderRadius: 3, backgroundColor: '#ffffff', overflow: 'hidden' },
  countdownFill: { height: 6, backgroundColor: '#7550d3' },
  input: {
    minHeight: 56,
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: '#e8e2ee',
    backgroundColor: '#ffffff',
    color: INK,
    fontSize: 20,
  },
  chipPressed: { opacity: 0.8 },
  listenHint: { fontWeight: '700', color: kidColor.neutral700 },
  headerLink: {
    justifyContent: 'center',
    borderRadius: 999,
    borderColor: kidColor.purple200,
    backgroundColor: kidColor.white,
  },
  headerLinkText: { fontWeight: '800', color: kidColor.purple500 },
  proxyRow: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start' },
  proxyBox: {
    width: 20,
    height: 20,
    borderRadius: 5,
    borderWidth: 1.5,
    borderColor: MUTED,
    backgroundColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  proxyBoxChecked: { backgroundColor: '#7550d3', borderColor: '#7550d3' },
  proxyCheck: { color: '#ffffff', fontSize: 12, fontWeight: '700' },
  proxyLabel: { color: MUTED, fontSize: 15 },
});
