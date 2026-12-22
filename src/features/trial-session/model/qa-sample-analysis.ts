import type { ReportAnalysis } from '@/entities/story-completion';

/**
 * 예시 체험(qaSample) 리포트의 분석 칸. 서버에 회차가 없어 분석을 요청하지 않고 이 값을 그린다.
 * 근거 대화는 예시 체험의 seq 1·3(아이 말)이다. 장면 id는 리포트가 대화에서 찾으므로 비워 둔다.
 */
export const QA_SAMPLE_ANALYSIS: ReportAnalysis = {
  status: 'READY',
  observations: [
    { key: 'sleep-why', sceneId: '', anchorId: null, evidenceSeqs: [1], expressionTypes: ['QUESTION'], signals: [], initiative: 'SPONTANEOUS',
      observation: '주인공이 왜 잠들지 못하는지 스스로 물었어요. 인물의 마음에 관심을 두고 있어요.' },
    { key: 'sleep-song', sceneId: '', anchorId: null, evidenceSeqs: [3], expressionTypes: ['EXPERIENCE'], signals: [], initiative: 'INVITE',
      observation: '자기 경험(엄마의 노래)을 이야기와 이어서 말했어요.' },
  ],
  cards: [
    { key: 'sleep-why', headline: '잠이 안 올 때 마음', explanation: '아이가 먼저 꺼낸 질문이라 이어 묻기 좋아요.', acknowledge: '왜 잠이 안 오는지 궁금했구나.',
      openingLine: '너는 잠이 안 올 때 어떤 생각이 들어?', followUps: [{ type: 'EXPERIENCE', text: '그럴 때 무엇을 하면 마음이 편해져?' }] },
  ],
  commonScenes: [],
  questions: [
    { seq: 1, kind: 'QUESTION', level: 3, category: 'MIND_RELATION', followUp: false, topic: '잠이 안 오는 까닭' },
    { seq: 3, kind: 'OTHER', level: 0, category: null, followUp: false, topic: '엄마의 자장가' },
  ],
  questionSummary: { questions: 1, whyHow: 1, followUps: 0, proposals: 0, byCategory: { NARRATIVE: 0, FACT_CAUSE: 0, MIND_RELATION: 1 }, topics: ['잠이 안 오는 까닭'] },
  personal: { todayLine: '하늘이는 주인공의 마음을 궁금해하며 끝까지 읽었어요.', changeLine: null, interestLine: null,
    tonightQuestion: { seq: 1, childQuestion: '왜 잠이 안 와?', text: '오늘 밤 잠들기 전에 어떤 노래를 듣고 싶어?' } },
};
