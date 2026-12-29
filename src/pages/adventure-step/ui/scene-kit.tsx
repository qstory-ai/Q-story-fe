import { Image, Pressable, StyleSheet, View } from 'react-native';

import { childNickname } from '@/shared/lib';
import type { AdventureChatReply, AdventureChatRequest, AdventureStep } from '@/entities/winter-order';

import { DESIGN_QUESTIONS, type AdventureAction, type AdventureAnswers } from '../model/flow';
import { A, Abs, adv, Img, T, Tag, stageStyles, usePx } from './stage';

/** 화면 하나가 받는 것. 버튼은 go(행동)만 부르고, 다음 화면은 flow.ts가 정한다. */
export type AnswerField = 'cover' | 'summer' | 'question' | 'design0' | 'design1' | 'design2';

/** 수요일 기록에서 꺼낸 것. 금요일 큐돌이가 떠올린다. */
export type TalkRecord = { summer?: string; question?: string; idea?: string };

/** 작품을 만드는 중인지. summary는 FRI-08 정리 글, image는 FRI-09 그림이다. */
export type WorkState = { summary: 'idle' | 'loading' | 'done'; image: 'idle' | 'loading' | 'done' };

export type SceneApi = {
  week: number;
  step: AdventureStep;
  /** 아이 이름. 성은 뺀 이름이다(이아름 → 아름). */
  childName: string;
  answers: AdventureAnswers;
  setAnswer: (field: AnswerField, value: string) => void;
  /** 대답 묶음을 한 번에 고친다(사진, 아이디어, 작품). */
  patch: (change: Partial<AdventureAnswers>) => void;
  /** 수요일에 들려준 여름 이야기. 금요일 FRI-02에 쓴다. */
  memory: string | null;
  /** 수요일 기록(여름, 물어본 말, 아이디어). */
  talk: TalkRecord;
  /** 이번 주에 마친 모험(완료 화면 도장). */
  doneSteps: readonly AdventureStep[];
  go: (action?: AdventureAction) => void;
  /** 마이크 듣는 중인지. */
  listening: boolean;
  /** 받아 적거나 답을 기다리는 중. 이때 마이크는 눌리지 않는다. */
  busy: boolean;
  /** 마이크 누르기. 한 번 누르면 듣고, 한 번 더 누르거나 말이 끝나면 받아 적어 onText로 넘긴다. */
  mic: (onText: (text: string) => void) => void;
  /** 글로 쓰기 덮개를 연다. 다 쓰면 onText로 넘긴다. */
  write: (prompt: string, onText: (text: string) => void, initial?: string) => void;
  /** 이 화면에서 아이가 마지막으로 한 말. 화면을 넘기면 지운다. */
  heard: string | null;
  /** 이 화면에서 받은 동글이 · 큐돌이 답. 화면을 넘기면 지운다. */
  reply: AdventureChatReply | null;
  /** 못 들었거나 답을 못 받았을 때 아이에게 보일 한 줄. */
  notice: string | null;
  /** 동글이 · 큐돌이에게 말을 보내고 답을 받는다. 답은 그 목소리로 읽는다. 실패하면 null이고 notice가 찬다. */
  ask: (input: Pick<AdventureChatRequest, 'scene' | 'text' | 'photo' | 'slot'>) => Promise<AdventureChatReply | null>;
  /** 정해진 말을 동글이(friend) · 큐돌이(guide) 목소리로 읽는다(다시 듣기). */
  speak: (text: string, who: 'friend' | 'guide') => void;
  /** 설계 노트 ②③에서 큐돌이가 물을 말. 앞 칸 대답에 맞춘 질문이 오면 바뀐다. */
  designPrompts: readonly string[];
  setDesignPrompt: (slot: number, text: string) => void;
  /** 금요일 작품 만들기 진행. */
  work: WorkState;
  /** 월요일 책 읽으러 가기. */
  readBook: () => void;
  home: () => void;
  pause: () => void;
};

/** 부르는 이름. 이아름 → 아름이, 김서아 → 서아(shared/lib childNickname). */
export const familiarName = (name: string) => childNickname(name);

export function designValue(answers: AdventureAnswers, index: number): string {
  return answers.design?.[index]?.trim() ?? '';
}

/* -------------------------------------------------------------- 여름 설계도 패널(FRI-03 · 05 · 06) */

/** 왼쪽 위 설계도 패널(480×272, x90 y210). 지금 묻는 칸은 흰 바탕 보라 테두리, 마친 칸은 체크와 대답이다. */
export function DesignPanel({ answers, active }: { answers: AdventureAnswers; active: number }) {
  const px = usePx();
  return (
    <>
      <Abs
        x={90}
        y={210}
        w={480}
        h={272}
        pointerEvents="none"
        style={{ backgroundColor: A.purple50, borderWidth: Math.max(1.5, px(3)), borderColor: A.white, borderRadius: px(48) }}
      >
        {DESIGN_QUESTIONS.map((question, index) => {
          const value = designValue(answers, index);
          const done = !!value && index !== active;
          const on = index === active;
          return (
            <View
              key={question}
              style={[
                stageStyles.row,
                { position: 'absolute', left: px(28 - 3), top: px(29 + index * 64 - 3), width: px(418), height: px(52), paddingHorizontal: px(6), gap: px(14), borderRadius: px(36) },
                on && { backgroundColor: A.white, borderWidth: Math.max(1.5, px(3)), borderColor: A.purple500 },
              ]}
            >
              {done ? (
                <Image source={{ uri: adv('step-check.svg') }} style={{ width: px(40), height: px(40) }} />
              ) : (
                <View style={[stageStyles.center, { width: px(40), height: px(40), borderRadius: px(20), backgroundColor: A.purple100 }]}>
                  <T size={24} color={A.purple600} lh={1.2}>
                    {index + 1}
                  </T>
                </View>
              )}
              <T size={26} weight={done ? 'eb' : 'b'} color={done ? A.neutral900 : A.neutral700} lines={1} style={{ flex: 1 }}>
                {done ? value : question}
              </T>
            </View>
          );
        })}
      </Abs>
      <Abs x={90} y={447} w={480} pointerEvents="none" style={{ alignItems: 'center' }}>
        <Tag label="여름 설계도" bg={A.purple700} size={26} border />
      </Abs>
    </>
  );
}

/** 왼쪽 아래 설계 노트 버튼. 찬 칸이 있으면 분홍 숫자 배지를 단다. */
export function NoteButton({ count, onPress }: { count: number; onPress: () => void }) {
  const px = usePx();
  return (
    <>
      <Abs x={90} y={918}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="설계 노트"
          onPress={onPress}
          style={({ pressed }) => [
            stageStyles.row,
            {
              height: px(72),
              paddingLeft: px(12),
              paddingRight: px(32),
              gap: px(14),
              borderRadius: px(36),
              borderWidth: Math.max(1.5, px(3)),
              borderColor: A.orange500,
              backgroundColor: A.orange100,
            },
            pressed && { opacity: 0.8 },
          ]}
        >
          <Image source={{ uri: adv('icon-note.svg') }} style={{ width: px(48), height: px(48) }} />
          <T size={36} weight="b">
            설계 노트
          </T>
        </Pressable>
      </Abs>
      {count > 0 ? (
        <Abs x={306} y={902} w={48} h={48} pointerEvents="none" style={[stageStyles.center, { borderRadius: px(24), backgroundColor: A.pink500, borderWidth: Math.max(1.5, px(3)), borderColor: A.white }]}>
          <T size={26} color={A.white} lh={1.2}>
            {count}
          </T>
        </Abs>
      ) : null}
    </>
  );
}

/* -------------------------------------------------------------- 주문서(WED-12 · FRI-01) */

/**
 * 동글이의 주문서. 시안의 종이 그림은 여러 겹 벡터라 같은 크기 카드로 옮겼다.
 * 크림색 종이, 위 하늘 띠, 동글이 얼굴 도장, 손글씨 주문 내용이다.
 */
export function OrderSlip({ x, y, childName }: { x: number; y: number; childName: string }) {
  const px = usePx();
  return (
    <Abs x={x} y={y} w={660} h={620} pointerEvents="none" style={{ transform: [{ rotate: '-3deg' }] }}>
      <View
        style={[
          StyleSheet.absoluteFill,
          { backgroundColor: A.ivory, borderRadius: px(36), overflow: 'hidden' },
          { boxShadow: `0px ${px(10)}px ${px(12)}px rgba(38, 33, 46, 0.16)` } as never,
        ]}
      >
        <View style={[stageStyles.center, { height: px(110), backgroundColor: A.sky400 }]}>
          <T size={44} color={A.white}>
            여름 주문서
          </T>
        </View>
        <View style={{ paddingHorizontal: px(56), paddingTop: px(40), gap: px(18) }} dataSet={{ hand: 'true' }}>
          <T size={36} weight="b" color={A.neutral700}>
            받는 곳 · 상상력 연구소
          </T>
          <T size={44} weight="b">
            {`${childName} 대원님,`}
          </T>
          <T size={44} weight="b" color={A.purple500}>
            {'눈사람도 즐길 수 있는\n여름을 하나 배달해 주세요!'}
          </T>
          <T size={36} weight="b" color={A.neutral700}>
            주문한 친구 · 눈사람 동글이
          </T>
        </View>
      </View>
      <Img src={adv('stamp-outer.svg')} x={480} y={440} w={139.4} h={139.4} />
      <Img src={adv('stamp-inner.svg')} x={490} y={450} w={119.4} h={119.4} />
      <View style={{ position: 'absolute', left: px(500), top: px(460), width: px(100), height: px(100), borderRadius: px(50), overflow: 'hidden' }}>
        <Image source={{ uri: adv('donggle-face.png') }} style={{ width: px(100), height: px(100) }} resizeMode="cover" />
      </View>
    </Abs>
  );
}

/** 화면 전체를 덮는 어두운 막. */
export function Dim() {
  return <View pointerEvents="none" style={[StyleSheet.absoluteFill, stageStyles.dim]} />;
}

/** 해살 배경(MON-16 · WED-12). */
export function SunburstBackground({ color = A.yellow50 }: { color?: string }) {
  const px = usePx();
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: color, overflow: 'hidden' }]}>
      <Image
        source={{ uri: adv('sunburst.svg') }}
        style={{ position: 'absolute', left: px(960 - 2484), top: px(540 - 2484), width: px(4968.56), height: px(4968.56), opacity: 0.6 }}
      />
    </View>
  );
}
