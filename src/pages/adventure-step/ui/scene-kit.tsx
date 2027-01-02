import type { ReactNode } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';

import { childNickname } from '@/shared/lib';
import { ADVENTURE_DAY, ADVENTURE_STEPS, type AdventureChatReply, type AdventureChatRequest, type AdventureStep } from '@/entities/winter-order';

import { DESIGN_QUESTIONS, type AdventureAction, type AdventureAnswers, type TalkRecord } from '../model/flow';
import { A, Abs, adv, T, Tag, stageStyles, usePx } from './stage';

/** 화면 하나가 받는 것. 버튼은 go(행동)만 부르고, 다음 화면은 flow.ts가 정한다. */
export type AnswerField = 'cover' | 'summer' | 'question' | 'design0' | 'design1' | 'design2';

export type { TalkRecord };

/** 작품을 만드는 중인지. summary는 FRI-08 정리 글, image는 FRI-09 그림이다. failed는 그림을 끝내 못 받은 것이다. */
export type WorkState = { summary: 'idle' | 'loading' | 'done'; image: 'idle' | 'loading' | 'done' | 'failed' | 'limit' };

/** 모험 기록(모험록 재료)을 서버에 남기는 중인지. 완료 화면 안내가 이걸 본다. */
export type SaveState = 'idle' | 'saving' | 'saved' | 'failed';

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
  /** 그림을 못 받았을 때 다시 만든다(FRI-09). */
  retryWork: () => void;
  /** 이번 주에 이미 배달한 작품이 있는지. 다시 만들다 실패해도 그 기록은 그대로 둔다. */
  hadDelivery: boolean;
  /** 모험 기록 저장 상태. */
  save: SaveState;
  /** 저장을 다시 시도한다. */
  retrySave: () => void;
  /** 이번 주 모험록을 연다. */
  openBook: () => void;
  /** 월요일 책 읽으러 가기. */
  readBook: () => void;
  /** 이번 주 동화 id. 월요일 독서 중 화면이 이 동화의 그림 · 글 · 낭독을 쓴다. 모르면 null. */
  storyId?: string | null;
  /** 일시정지 덮개가 떠 있는지. 독서 중 낭독을 멈출 때 쓴다. */
  paused?: boolean;
  /** 이어 하기로 다시 열었을 때 독서 화면이 읽기 시작할 장. 없으면 그 화면 처음부터다. */
  resumeChapter?: number | null;
  /** 독서 화면이 지금 읽는 장을 알린다. 이어 하기 기록에 남는다. */
  onChapter?: (chapter: number) => void;
  home: () => void;
  pause: () => void;
  /** 일시정지를 푼다. 독서 중 화면이 스스로 그린 재생 버튼 · 메뉴 닫기가 쓴다. */
  resume: () => void;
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
          const border = on ? Math.max(1.5, px(3)) : 0;
          return (
            <View
              key={question}
              style={[
                stageStyles.row,
                { position: 'absolute', left: px(28 - 3), top: px(29 + index * 64 - 3), width: px(418), height: px(52), paddingLeft: px(8) - border, paddingRight: px(16), gap: px(14), borderRadius: px(36) },
                on && { backgroundColor: A.white, borderWidth: border, borderColor: A.purple500 },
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
              <T size={26} weight={done || on ? 'eb' : 'b'} color={done || on ? A.neutral900 : A.neutral700} lines={1} style={{ flex: 1 }}>
                {done ? value : question}
              </T>
            </View>
          );
        })}
      </Abs>
      <Abs x={90} y={447} w={480} pointerEvents="none" style={{ alignItems: 'center' }}>
        <Tag label="여름 설계도" bg={A.purple700} size={32} border />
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

/** 둥근 사각 안 고정 크기 그림. */
function Pic({ src, x, y, w, h }: { src: string; x: number; y: number; w: number; h?: number }) {
  const px = usePx();
  return <Image source={{ uri: src }} resizeMode="cover" style={{ position: 'absolute', left: px(x), top: px(y), width: px(w), height: px(h ?? w) }} />;
}

/** 시안 회전 상자. 바깥 상자 크기 안 가운데에 size 상자를 놓고 deg만큼 돌린다. */
function Rotated({ x, y, outer, size, deg, children }: { x: number; y: number; outer: number; size: number; deg: number; children: ReactNode }) {
  const offset = (outer - size) / 2;
  return (
    <Abs x={x + offset} y={y + offset} w={size} h={size} style={{ transform: [{ rotate: `${deg}deg` }] }}>
      {children}
    </Abs>
  );
}

/**
 * 특별한 주문서(공용 컴포넌트 3045:23358, 640×660).
 * 아이보리 종이에 하늘색 안쪽 테두리, 위에 노란 테이프, 오른쪽 아래 분홍 접수 도장.
 * 시안 인스턴스는 -3도 돌아가 있고 x · y는 돌린 종이의 왼쪽 위 꼭짓점이다.
 * 웹은 상자 가운데를 축으로 돌리므로 그 꼭짓점이 x · y에 오도록 상자를 옮겨 놓는다.
 * lab은 금요일 FRI-01A의 '기획안 반영' 주문서다. 머리글이 '비밀 우체국'뿐이고, 선물 문구에 '녹지 않고'가 붙고,
 * 아래 칸에 다음 모험(상상력 연구소)이 더해지며 접수 도장이 위로 올라간다.
 */
export function OrderSlip({ x, y, childName, lab = false }: { x: number; y: number; childName: string; lab?: boolean }) {
  const px = usePx();
  const rad = (3 * Math.PI) / 180;
  const dx = (640 * Math.cos(rad) + 660 * Math.sin(rad) - 640) / 2;
  const dy = (660 * Math.cos(rad) - 640 * Math.sin(rad) - 660) / 2;
  const line = (top: number) => <View style={{ position: 'absolute', left: px(60), top: px(top), width: px(520), height: px(3), backgroundColor: A.sky400 }} />;
  const at = (left: number, top: number) => ({ position: 'absolute' as const, left: px(left), top: px(top) });
  return (
    <Abs x={x + dx} y={y + dy} w={640} h={660} pointerEvents="none" style={{ transform: [{ rotate: '-3deg' }] }}>
      <View style={[StyleSheet.absoluteFill, { backgroundColor: A.ivory, borderRadius: px(24) }, { boxShadow: `0px ${px(10)}px ${px(12)}px rgba(38, 33, 46, 0.16)` } as never]} />
      <View style={{ position: 'absolute', left: px(22), top: px(22), width: px(596), height: px(616), borderRadius: px(16), borderWidth: Math.max(1.5, px(3)), borderColor: A.sky400 }} />
      <T size={24} weight="b" color={A.sky700} style={at(60, 60)}>
        {lab ? '비밀 우체국' : '비밀 우체국 · 1번 주문'}
      </T>
      <T size={52} style={at(60, 92)}>
        특별한 주문서
      </T>
      {line(188)}
      <View style={{ position: 'absolute', left: px(60), top: px(214), width: px(96), height: px(96), borderRadius: px(48), backgroundColor: A.sky100, overflow: 'hidden' }}>
        <Pic src={adv('donggle-face.png')} x={-16.96} y={-4} w={112} />
      </View>
      <T size={24} weight="b" color={A.neutral700} style={at(180, 216)}>
        주문한 친구
      </T>
      <T size={36} style={at(180, 250)}>
        눈사람 동글이
      </T>
      {line(336)}
      <T size={24} weight="b" color={A.neutral700} style={at(60, 356)}>
        받고 싶은 선물
      </T>
      <T size={44} lh={1.35} style={at(60, 388)}>
        {lab ? '나도 녹지 않고 신나게\n놀 수 있는 여름!' : '나도 신나게\n놀 수 있는 여름!'}
      </T>
      {line(530)}
      {lab ? (
        <>
          <T size={24} weight="b" color={A.neutral700} style={at(60, 544)}>
            부탁할 모험대원
          </T>
          <T size={36} lines={1} style={[at(60, 576), { maxWidth: px(230) }]}>
            {childName}
          </T>
          <T size={24} weight="b" color={A.neutral700} style={at(310, 544)}>
            다음 모험
          </T>
          <T size={36} style={at(310, 576)}>
            상상력 연구소
          </T>
        </>
      ) : (
        <>
          <T size={24} weight="b" color={A.neutral700} style={at(60, 560)}>
            부탁할 모험대원
          </T>
          <T size={36} lines={1} style={[at(260, 548), { maxWidth: px(320) }]}>
            {childName}
          </T>
        </>
      )}
      <View style={{ position: 'absolute', left: px(230), top: px(-22), width: px(180), height: px(44), backgroundColor: A.yellow300 }} />
      <Rotated x={lab ? 456 : 470} y={lab ? 168.56 : 472.56} outer={156.56} size={132} deg={-12}>
        <Pic src={adv('stamp-outer.svg')} x={-3.7} y={-3.7} w={139.4} />
        <Pic src={adv('stamp-inner.svg')} x={6.3} y={6.3} w={119.4} />
        <T size={34} color={A.pink500} align="center" lh={1.5} style={[at(0, 40), { width: px(132) }]}>
          접수
        </T>
      </Rotated>
    </Abs>
  );
}

/**
 * 편지 봉투(공용 컴포넌트 3045:23317, 800×500).
 * 위아래 하늘·분홍 줄무늬, 보낸 친구와 받는 대원, 오른쪽 위 동글이 우표. 소인은 시안(2026-12 수정)에서 빠졌다.
 * 모험 1 끝(MON-16)에 닫힌 채로 보인다. 기획서 3-4대로 '보낸 친구 동글이', '받는 대원 ○○'만 적는다.
 */
export function Envelope({ x, y, childName }: { x: number; y: number; childName: string }) {
  const px = usePx();
  const at = (left: number, top: number) => ({ position: 'absolute' as const, left: px(left), top: px(top) });
  const stripes = (top: number) =>
    Array.from({ length: 14 }, (_, index) => (
      <Pic key={`${top}-${index}`} src={adv(index % 2 === 0 ? 'envelope-stripe-sky.svg' : 'envelope-stripe-pink.svg')} x={-10 + 62 * index} y={top} w={58} h={26} />
    ));
  return (
    <Abs x={x} y={y} w={800} h={500} pointerEvents="none">
      <View style={[StyleSheet.absoluteFill, { backgroundColor: A.yellow50, borderRadius: px(36), overflow: 'hidden' }, { boxShadow: `0px ${px(10)}px ${px(24)}px rgba(38, 33, 46, 0.16)` } as never]}>
        {stripes(0)}
        {stripes(474)}
      </View>
      <T size={26} weight="b" color={A.neutral700} style={at(64, 84)}>
        보낸 친구
      </T>
      <T size={50} style={at(64, 120)}>
        동글이
      </T>
      <T size={26} weight="b" color={A.neutral700} style={at(64, 236)}>
        받는 대원
      </T>
      <T size={70} lines={1} style={[at(64, 272), { maxWidth: px(680) }]}>
        {childName}
      </T>
      <View style={{ position: 'absolute', left: px(574), top: px(72), width: px(160), height: px(190), backgroundColor: A.white, borderWidth: Math.max(1.5, px(4)), borderStyle: 'dashed', borderColor: A.sky300 }}>
        <View style={{ position: 'absolute', left: px(12 - 4), top: px(12 - 4), width: px(128), height: px(158), borderRadius: px(8), backgroundColor: A.sky200, overflow: 'hidden' }}>
          <Pic src={adv('donggle-face.png')} x={-33.44} y={0} w={168} />
        </View>
      </View>
    </Abs>
  );
}

/** 편지 무늬 바탕(시안 MON-16 · 17, FRI-15 · 16 · 16A). */
export function EnvelopeBackground() {
  const px = usePx();
  return (
    <>
      <View style={[StyleSheet.absoluteFill, { backgroundColor: A.sky100 }]} />
      <Image source={{ uri: adv('done-envelope-bg.png') }} resizeMode="cover" style={{ position: 'absolute', left: 0, top: 0, width: px(1920), height: px(1080) }} />
    </>
  );
}

const TICKET_STAMP: Record<AdventureStep, { bg: string; border: string; icon: string }> = {
  READ: { bg: A.yellow200, border: A.yellow600, icon: 'ticket-stamp-check.svg' },
  TALK: { bg: A.green200, border: A.green600, icon: 'ticket-stamp-check-wed.svg' },
  CREATE: { bg: A.sky200, border: A.sky600, icon: 'ticket-stamp-check-fri.svg' },
};

/**
 * 모험 티켓(공용 컴포넌트 3045:23463, 1160×248). 왼쪽 분홍 머리에 주차, 오른쪽에 월 · 수 · 금 도장.
 * 마친 모험은 요일 색 도장에 체크, 아직이면 점선 동그라미에 요일 글자.
 */
export function AdventureTicket({ x, y, week, done }: { x: number; y: number; week: number; done: ReadonlySet<AdventureStep> }) {
  const px = usePx();
  return (
    <Abs x={x} y={y} w={1160} h={248} style={{ borderRadius: px(36), overflow: 'hidden', backgroundColor: A.white }}>
      <View style={{ position: 'absolute', left: 0, top: 0, width: px(268), height: px(248), backgroundColor: A.pink800 }}>
        <T size={26} weight="b" color={A.pink100} style={{ position: 'absolute', left: px(36), top: px(64) }}>
          그림책 모험대
        </T>
        <T size={40} lh={1.25} color={A.white} style={{ position: 'absolute', left: px(36), top: px(98) }}>
          {`${week}주차\n모험 티켓`}
        </T>
      </View>
      {Array.from({ length: 9 }, (_, index) => (
        <View key={index} style={{ position: 'absolute', left: px(262), top: px(10 + 27 * index), width: px(12), height: px(12), borderRadius: px(6), backgroundColor: A.white }} />
      ))}
      {ADVENTURE_STEPS.map((step, index) => {
        const stamped = done.has(step);
        const look = TICKET_STAMP[step];
        return (
          <View key={step} style={{ position: 'absolute', left: px(300 + 284 * index), top: px(26), width: px(260), alignItems: 'center', gap: px(8) }}>
            {stamped ? (
              <View style={{ width: px(136), height: px(136), borderRadius: px(68), borderWidth: Math.max(1.5, px(4)), borderColor: look.border, backgroundColor: look.bg }}>
                <Pic src={adv(look.icon)} x={22} y={22} w={84} />
              </View>
            ) : (
              <View style={[stageStyles.center, { width: px(136), height: px(136), borderRadius: px(68), borderWidth: Math.max(1.5, px(4)), borderStyle: 'dashed', borderColor: A.neutral300, backgroundColor: A.neutral50 }]}>
                <T size={48} color={A.neutral600}>
                  {ADVENTURE_DAY[step].short}
                </T>
              </View>
            )}
            <T size={28} weight={stamped ? 'eb' : 'b'} color={stamped ? A.neutral900 : A.neutral600}>
              {ADVENTURE_DAY[step].title}
            </T>
          </View>
        );
      })}
    </Abs>
  );
}

/**
 * 화면 전체를 덮는 어두운 막.
 * overTopBar를 주면 페이지가 나중에 그리는 상단 바(홈 · 일시정지)까지 덮는다(시안 FRI-07 · 08 · 14-2).
 * 이때 막 위에 보일 카드 · 버튼은 AboveDim으로 감싼다.
 */
export function Dim({ overTopBar = false }: { overTopBar?: boolean } = {}) {
  return <View pointerEvents={overTopBar ? 'auto' : 'none'} style={[StyleSheet.absoluteFill, stageStyles.dim, overTopBar && styles.overTopBar]} />;
}

/** Dim overTopBar 위에 올릴 것들. */
export function AboveDim({ children }: { children: ReactNode }) {
  return (
    <View pointerEvents="box-none" style={[StyleSheet.absoluteFill, styles.aboveDim]}>
      {children}
    </View>
  );
}

/** 해살 배경(MON-16 · WED-12). */
export function SunburstBackground({ color = A.yellow50, src = adv('sunburst.svg') }: { color?: string; /** 햇살 그림. WED-12는 분홍 햇살. */ src?: string }) {
  const px = usePx();
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: color, overflow: 'hidden' }]}>
      <Image
        source={{ uri: src }}
        style={{ position: 'absolute', left: px(960 - 2484), top: px(540 - 2484), width: px(4968.56), height: px(4968.56), opacity: 0.6 }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  // 페이지가 장면 다음에 그리는 상단 바보다 위.
  overTopBar: { zIndex: 30 },
  aboveDim: { zIndex: 31 },
});
