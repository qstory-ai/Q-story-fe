import { useActivityConversation } from '@/features/record-question';
import type { CompanionChatAttribution } from '@/entities/companion-chat';
import type { Dispatch } from 'react';
import { MAX_PRE_READING_TURNS, preReadingHistory, type PreReadingAction, type PreReadingState } from './flow';

export function usePreReadingConversation({ storyId, question, attribution, state, dispatch, voiceSpeakerId }: {
  storyId: string | undefined; question: string; attribution: CompanionChatAttribution;
  state: PreReadingState; dispatch: Dispatch<PreReadingAction>;
  /** 큐돌이 목소리. 알면 답 글을 먼저 받고 음성은 따로 스트리밍한다. */
  voiceSpeakerId?: string | null;
}) {
  return useActivityConversation({
    storyId, activity: 'PRE_READING', history: preReadingHistory(state, question), attribution, state, dispatch,
    canSpeak: !state.wantsToEnd && state.turns.length < MAX_PRE_READING_TURNS, voiceSpeakerId,
  });
}
