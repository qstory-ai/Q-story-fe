import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Image, Pressable, StyleSheet, View, type ViewStyle } from 'react-native';

import type { AdventureAnswers } from '../model/flow';
import { STORY_IMAGE_ASSETS_BY_ID } from '@/entities/story';

import { DESIGN_QUESTIONS, designFilled, designNote, NO_TALK_PROMPT, photoCaption, recallLine, workTitle, type CreateScreen } from '../model/flow';
import { AboveDim, designValue, DesignPanel, Dim, familiarName, NoteButton, OrderSlip, type SceneApi } from './scene-kit';
import {
  A,
  Abs,
  adv,
  Background,
  Bubble,
  CenterRow,
  Crop,
  HelpBuddy,
  Img,
  MicPrompt,
  PrimaryCta,
  SecondaryButton,
  stageStyles,
  SubtitleBar,
  T,
  Tag,
  Title,
  usePx,
} from './stage';

/** 금요일 상상력 연구소(시안 FRI-00 ~ 14-2). 모험 완료(FRI-15 티켓 · FRI-16 모험록)는 DoneScene이 그린다. */
export function CreateScene({ screen, api }: { screen: CreateScreen; api: SceneApi }) {
  switch (screen) {
    case 'fri-00':
      return <Fri00 api={api} />;
    case 'fri-01':
      return <Fri01 api={api} />;
    case 'fri-01a':
      return <Fri01a api={api} />;
    case 'fri-02':
      return <Fri02 api={api} />;
    case 'fri-02b':
      return <Fri02b api={api} />;
    case 'fri-03':
      return <DesignAsk key="slot-0" api={api} index={0} />;
    case 'fri-05':
      return <DesignAsk key="slot-1" api={api} index={1} />;
    case 'fri-06':
      return <DesignAsk key="slot-2" api={api} index={2} />;
    case 'fri-07':
      return <Fri07 api={api} />;
    case 'fri-08':
      return <Fri08 api={api} />;
    case 'fri-09':
      return <Fri09 api={api} />;
    case 'fri-10':
      return <Delivery api={api} tag={`빵빵! ${familiarName(api.childName)}의 여름 배달소`} subtitle="“어? 오늘은 내가 배달을 받는 날인가?”" />;
    case 'fri-11':
      return <Delivery api={api} tag={workTitle(api.answers)} subtitle="동글이에게 특별한 여름 배달 왔습니다!" narrator full />;
    case 'fri-12':
      return <Fri12 api={api} />;
    case 'fri-13':
      return <Fri13 api={api} />;
    case 'fri-14':
      return <Fri14 api={api} />;
    case 'fri-14-2':
      return <Fri14Thanks api={api} />;
    case 'fri-15':
      return <Fri15 api={api} />;
  }
}

/** 설계 노트 칸을 채운다. 아이가 다음 칸 몫까지 한 번에 말했으면(alsoNotes) 비어 있는 다음 칸에도 담는다. */
function withDesign(answers: AdventureAnswers, slot: number, value: string, also: readonly string[] = []): string[] {
  const design = [0, 1, 2].map((index) => answers.design?.[index]?.trim() ?? '');
  design[slot] = value;
  also.forEach((extra, offset) => {
    const index = slot + 1 + offset;
    if (index < 3 && extra.trim() && !design[index]) design[index] = extra.trim();
  });
  return design;
}

/**
 * 그림이 없을 때(실패했거나 90초 안에 못 받았을 때) 작품 자리에 두는 설계 노트 카드.
 * 예전에는 시안 자리 그림(수박 수영장)을 넣어, 다른 걸 설계한 아이에게 남의 작품이 보였다.
 */
function WorkNote({ answers, w, h, radius = 20 }: { answers: AdventureAnswers; w: number; h: number; radius?: number }) {
  const px = usePx();
  const notes = designNote(answers).filter(Boolean);
  const unit = Math.min(w / 16, h / 9);
  return (
    <View
      accessibilityLabel={workTitle(answers)}
      style={{ width: px(w), height: px(h), borderRadius: px(radius), overflow: 'hidden', backgroundColor: A.purple50, borderWidth: Math.max(1, px(unit * 0.12)), borderColor: A.purple200, alignItems: 'center', justifyContent: 'center', paddingHorizontal: px(unit * 1.2), gap: px(unit * 0.5) }}
    >
      <T size={unit * 0.9} weight="b" color={A.purple600} align="center">
        {workTitle(answers)}
      </T>
      {notes.length ? (
        <T size={unit * 0.6} weight="b" color={A.neutral700} align="center" lines={3}>
          {notes.join(' · ')}
        </T>
      ) : null}
      <T size={unit * 0.45} weight="b" color={A.neutral600} align="center">
        그림 대신 설계 노트를 담았어
      </T>
    </View>
  );
}

/** 사진 칸에 작품을 채운다. 큐돌이가 그린 그림은 비율을 모르니 칸에 맞춰 가운데를 채우고, 그림이 없으면 설계 노트 카드를 둔다. */
function WorkCrop({ answers, w, h, radius }: { answers: AdventureAnswers; w: number; h: number; inner?: { x: number; y: number; w: number; h: number }; radius: number }) {
  const px = usePx();
  const url = answers.work?.imageUrl;
  if (!url) return <WorkNote answers={answers} w={w} h={h} radius={radius} />;
  return (
    <View style={{ width: px(w), height: px(h), borderRadius: px(radius), overflow: 'hidden' }}>
      <Image source={{ uri: url }} resizeMode="cover" style={{ width: px(w), height: px(h) }} />
    </View>
  );
}

/** 들어올 때 한 번만 하는 일(큐돌이에게 묻기, 읽어 주기). */
function useOnce(run: () => void) {
  const done = useRef(false);
  useEffect(() => {
    if (done.current) return;
    done.current = true;
    run();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}

function cardStyle(px: (value: number) => number, bg: string = A.white, border: string = A.purple500): ViewStyle {
  return { backgroundColor: bg, borderWidth: Math.max(2, px(6)), borderColor: border, borderRadius: px(48), boxShadow: `0px ${px(10)}px 0px rgba(0,0,0,0.25)` } as never;
}

function LabBackground() {
  return <Background src={adv('fri-bg-lab.png')} blur={5} />;
}

/** 가로 버튼 묶음. 시안 좌표(x)에 그대로 놓는다. */
function ButtonRow({ x, y, gap = 24, children }: { x: number; y: number; gap?: number; children: ReactNode }) {
  const px = usePx();
  return (
    <Abs x={x} y={y} pointerEvents="box-none" style={[stageStyles.row, { gap: px(gap) }]}>
      {children}
    </Abs>
  );
}

/* -------------------------------------------------------------- FRI-00 ~ 02 */

/** FRI-00 연구소 간판. */
function Fri00({ api }: { api: SceneApi }) {
  return (
    <>
      <LabBackground />
      <Img src={adv('fri-sign.png')} x={480} y={0} w={960} h={700} fit="contain" label="상상력 연구소" />
      <Img src={adv('fri-sparkle.svg')} x={864} y={174} w={32} h={32} />
      <Img src={adv('fri-sparkle.svg')} x={1402} y={416} w={28} h={28} />
      <CenterRow y={940}>
        <PrimaryCta label="시작하기" onPress={() => api.go()} />
      </CenterRow>
    </>
  );
}

function LabTag() {
  return (
    <Abs x={0} y={104} w={1920} pointerEvents="none" style={{ alignItems: 'center' }}>
      <Tag label="상상력 연구소" bg={A.sky800} />
    </Abs>
  );
}

/** FRI-01 큐돌이가 연구소에 온 걸 환영하고 특별한 주문이 왔다고 알린다. */
function Fri01({ api }: { api: SceneApi }) {
  const line = `${api.childName} 대원! 상상력 연구소에\n온 걸 환영해! 우리한테 아주\n특별한 주문이 하나 들어왔어.`;
  useOnce(() => api.speak(line.replace(/\n/g, ' '), 'guide'));
  return (
    <>
      <LabBackground />
      <LabTag />
      <Abs x={535} y={350} w={850}>
        <Bubble speaker="qdori" text={line} tail="none" />
      </Abs>
      <CenterRow y={930}>
        <PrimaryCta label="주문서 보기" onPress={() => api.go()} />
      </CenterRow>
    </>
  );
}

/** FRI-01A 동글이의 주문서. 동글이가 부탁을 다시 말하고, 다시 듣기로 한 번 더 들을 수 있다. */
function Fri01a({ api }: { api: SceneApi }) {
  const px = usePx();
  const line = `나도 녹지 않고 마음껏\n놀 수 있는 여름을 갖고 싶어!\n부탁할게, ${api.childName}대원!`;
  const say = () => api.speak(line.replace(/\n/g, ' '), 'friend');
  useOnce(say);
  return (
    <>
      <LabBackground />
      <LabTag />
      <OrderSlip x={200} y={232} childName={api.childName} lab />
      <Abs x={940} y={232} w={850}>
        <Bubble speaker="donggle" face={false} text={line} tail="down" tailX={360} />
      </Abs>
      <Abs x={1242} y={606} w={264} h={264} pointerEvents="none" style={{ borderRadius: px(132), backgroundColor: A.sky100, overflow: 'hidden' }}>
        <Img src={adv('donggle-face.png')} x={-46.64} y={-11} w={308} h={308} label="동글이" />
      </Abs>
      <ButtonRow x={702} y={930}>
        <SecondaryButton label="다시 듣기" icon={adv('icon-replay.svg')} onPress={say} />
        <PrimaryCta label="다음으로" onPress={() => api.go()} />
      </ButtonRow>
    </>
  );
}

/** FRI-02 수요일에 들려준 이야기로 시작하기. 큐돌이가 그 이야기에서 첫 칸 후보를 꺼낸다. 좋아, 이걸로!는 ① 칸을 채우고 ② 칸으로 간다. */
function Fri02({ api }: { api: SceneApi }) {
  const px = usePx();
  useOnce(() => void api.ask({ scene: 'RECALL' }));
  const said = api.talk.summer ?? api.talk.question;
  const fallback = said ? `“${said}”\n이렇게 말해 줬잖아.\n그 이야기로 동글이의 여름을\n만들어 볼까?` : '수요일에 들려준 이야기로\n동글이의 여름을 만들어 볼까?';
  const text = api.reply?.text ?? (api.busy ? '수요일 이야기를 떠올리는 중이야…' : fallback);
  const suggestion = api.reply?.note?.trim();
  // 사진첩 기억(기획서 5-2). 직접 누른 사진만 "골랐었지?", 미리 보기로 들은 이야기는 "들려줬지?"로 말한다.
  const recall = recallLine(api.talk);
  return (
    <>
      <LabBackground />
      <Abs x={370} y={309} w={1180} style={[cardStyle(px), stageStyles.row, { paddingHorizontal: px(56), paddingVertical: px(50), gap: px(32) }]}>
        <Image source={{ uri: adv('qdori-lab.png') }} accessibilityLabel="큐돌이" style={{ width: px(240), height: px(240) }} resizeMode="contain" />
        <View style={{ flex: 1, gap: px(12) }}>
          {recall ? (
            <T size={32} weight="b" color={A.purple600} lines={1}>
              {recall}
            </T>
          ) : null}
          <T size={44} lines={recall ? 3 : 4}>
            {text}
          </T>
        </View>
      </Abs>
      <Abs x={420} y={275}>
        <Tag label="비밀 우체국에서 나눈 이야기" bg={A.purple500} size={26} />
      </Abs>
      <ButtonRow x={622} y={740} gap={48}>
        <SecondaryButton
          label="좋아, 이걸로!"
          tone="purple"
          icon={adv('check-purple.svg')}
          onPress={() => {
            // 큐돌이가 꺼낸 후보가 없으면 첫 칸부터 직접 묻는다.
            if (!suggestion) {
              api.go('other');
              return;
            }
            api.patch({ design: withDesign(api.answers, 0, suggestion) });
            api.go();
          }}
        />
        <SecondaryButton label="다른 걸 만들래" tone="orange" icon={adv('fri-mic-orange.svg')} onPress={() => api.go('other')} />
      </ButtonRow>
    </>
  );
}

/** FRI-02B 수요일(비밀 우체국) 기록이 없을 때. 동글이의 부탁을 알려 주고 바로 말하거나 같이 생각한다. */
function Fri02b({ api }: { api: SceneApi }) {
  const px = usePx();
  useOnce(() => api.speak(NO_TALK_PROMPT.replace(/\n/g, ' '), 'guide'));
  return (
    <>
      <LabBackground />
      <Abs x={370} y={309} w={1180} style={[cardStyle(px), stageStyles.row, { paddingHorizontal: px(56), paddingVertical: px(50), gap: px(32) }]}>
        <Image source={{ uri: adv('qdori-lab.png') }} accessibilityLabel="큐돌이" style={{ width: px(240), height: px(240) }} resizeMode="contain" />
        <View style={{ flex: 1 }}>
          <T size={44}>{NO_TALK_PROMPT}</T>
        </View>
      </Abs>
      <Abs x={0} y={275} w={1920} pointerEvents="none" style={{ alignItems: 'center' }}>
        <Tag label="동글이의 부탁" bg={A.purple500} size={26} />
      </Abs>
      <ButtonRow x={632} y={740} gap={48}>
        <SecondaryButton label="내가 말할래" tone="purple" icon={adv('icon-mic-purple.svg')} onPress={() => api.go('talk')} />
        <SecondaryButton label="같이 생각해 줘" tone="orange" icon={adv('icon-refresh-orange.svg')} onPress={() => api.go('help')} />
      </ButtonRow>
    </>
  );
}

/* -------------------------------------------------------------- FRI-03 ~ 08 설계 */

/**
 * FRI-03 · 05 · 06 설계 노트 한 칸씩 묻는다. 말하기 · 설계 노트에 쓰기 · 도와줘.
 * 큐돌이가 대답을 듣고 다음 질문을 아이 말에 맞춰 바꾼다.
 * 한 화면이 시안 세 장의 모습을 차례로 보인다. 묻기(FRI-03 · 06), 듣는 중(FRI-04), 맞장구(FRI-05).
 */
function DesignAsk({ api, index }: { api: SceneApi; index: number }) {
  const px = usePx();
  const take = async (text: string) => {
    const answer = await api.ask({ scene: 'DESIGN', text, slot: index });
    if (!answer) return;
    if (answer.needsHelp) {
      api.go('help');
      return;
    }
    if (!answer.understood || !answer.note) return;
    api.patch({ design: withDesign(api.answers, index, answer.note.trim(), answer.alsoNotes ?? []) });
    if (index < 2 && answer.nextQuestion) api.setDesignPrompt(index + 1, answer.nextQuestion);
  };
  const said = api.heard;
  const filled = !!designValue(api.answers, index) && !!api.reply?.understood;
  // 세 칸이 다 찼으면 남은 질문 없이 바로 설계 노트 확인(FRI-08)으로 간다(기획서 5-3).
  const full = designFilled(api.answers) === 3;
  const text = api.listening ? '응응, 듣고 있어…' : (api.notice ?? api.reply?.text ?? api.designPrompts[index]);
  // 마이크가 안 되면 큐돌이가 '글로 적어 줘'라고 한다. 설계 노트 버튼만으로는 글로 쓰는 곳인지 몰라서 마이크 옆에 따로 둔다.
  const write = () => api.write(api.designPrompts[index].replace(/\n/g, ' '), take, designValue(api.answers, index));
  return (
    <>
      <LabBackground />
      <DesignPanel answers={api.answers} active={index} />
      {said && !api.listening ? (
        // 아이 말 말풍선(FRI-05). 보라 바탕에 오른쪽 꼬리.
        <Abs x={1010} y={210} w={780}>
          <View style={{ backgroundColor: A.purple100, borderWidth: Math.max(1.5, px(3)), borderColor: A.purple500, borderRadius: px(36), paddingHorizontal: px(33), paddingVertical: px(30) }}>
            <T size={28} weight="b">
              {said}
            </T>
          </View>
          <Image source={{ uri: adv('fri-tail-right-lilac.svg') }} style={{ position: 'absolute', left: px(776), top: px(22), width: px(40), height: px(68) }} />
        </Abs>
      ) : null}
      <Abs x={630} y={said && !api.listening ? 342 : 210} w={api.listening ? 640 : 1160}>
        <Bubble speaker="qdori" text={text} tail="none" />
      </Abs>
      {filled && !api.listening ? (
        // 버튼 셋(더 말할래 · 글로 고칠래 · 다음 질문)이 가운데 오도록 둔다.
        <ButtonRow x={544} y={918}>
          <SecondaryButton label={api.busy ? '생각하는 중…' : '더 말할래'} tone="purple" icon={adv('icon-mic-purple.svg')} onPress={() => api.mic(take)} />
          <SecondaryButton label="글로 고칠래" tone="white" icon={adv('icon-pencil.svg')} onPress={write} />
          <SecondaryButton label={index === 2 || full ? '설계 노트 보기' : '다음 질문'} tone="orange" icon={adv('fri-check-orange.svg')} onPress={() => api.go()} />
        </ButtonRow>
      ) : api.listening ? (
        // 듣는 중(FRI-04). 한 번 더 누르면 다 말한 것으로 받아 적는다.
        <Abs x={836} y={725} w={248} h={248}>
          <Pressable accessibilityRole="button" accessibilityLabel="듣는 중이에요. 다 말했으면 눌러요" onPress={() => api.mic(take)} style={({ pressed }) => [pressed && { opacity: 0.85 }]}>
            <Image source={{ uri: adv('fri-mic-listening.svg') }} style={{ width: px(248), height: px(248) }} />
          </Pressable>
        </Abs>
      ) : (
        <>
          <MicPrompt x={888} y={783} listening={false} busy={api.busy} onPress={() => api.mic(take)} />
          <Abs x={1096} y={819}>
            <SecondaryButton label="글로 쓰기" tone="purple" icon={adv('icon-pencil.svg')} onPress={write} />
          </Abs>
        </>
      )}
      <NoteButton count={designFilled(api.answers)} onPress={write} />
      <HelpBuddy onPress={() => api.go('help')} />
    </>
  );
}

type Pick = { src: string; title: string; sub: string; bg: string; border: string };

const PICKS: Pick[] = [
  { src: 'pick-sea.png', title: '바다', sub: '파도가 출렁출렁', bg: '#f1f9ff', border: A.sky500 },
  { src: 'pick-water.png', title: '물놀이', sub: '물총을 쭉쭉', bg: '#f1fcf6', border: '#7bd9a6' },
  { src: 'pick-icecream.png', title: '아이스크림', sub: '한입에 냠냠', bg: '#fff2f5', border: A.pink500 },
];

/** 다른 그림 보기. 동글이 사진첩의 여름 사진으로 바꿔 보여 준다. */
const MORE_PICKS: Pick[] = [
  { src: 'photo-bingsu.png', title: photoCaption('bingsu'), sub: '사각사각 시원하게', bg: '#fff8ec', border: '#f5c242' },
  { src: 'photo-skate.png', title: photoCaption('skate'), sub: '쌩쌩 미끄러지기', bg: '#f1f9ff', border: A.sky500 },
  { src: 'photo-vacation.png', title: photoCaption('vacation'), sub: '모래성 쌓기', bg: '#f1fcf6', border: '#7bd9a6' },
];

/** FRI-07 막힌 칸을 도와준다. 첫 칸은 그림 세 장에서 고르고, 둘째·셋째 칸은 큐돌이가 아이 노트를 보고 힌트를 준다. */
function Fri07({ api }: { api: SceneApi }) {
  const px = usePx();
  const empty = Math.max(0, [0, 1, 2].findIndex((index) => !designValue(api.answers, index)));
  const [more, setMore] = useState(false);
  const picks = more ? MORE_PICKS : PICKS;
  const place = designValue(api.answers, 0) || '그곳';
  // 둘째·셋째 칸은 그림 대신 아이가 첫 칸에 적은 것으로 힌트를 준다. 수요일 HELP 장면은 금요일에 열리지 않는다.
  const hint =
    empty === 1
      ? `${place}에서 동글이가 녹지 않으려면\n뭐가 있으면 좋을까?\n시원한 그늘이나 얼음물처럼 떠올려 봐.`
      : `${place}에서 동글이한테\n깜짝 놀랄 일이 생긴다면?\n친구가 찾아올 수도 있고 선물이 생길 수도 있어.`;
  const talk = <SecondaryButton label="내가 말할래" tone="purple" icon={adv('icon-mic-purple.svg')} onPress={() => api.go('talk')} />;
  return (
    <>
      <LabBackground />
      <DesignPanel answers={api.answers} active={empty} />
      <NoteButton count={designFilled(api.answers)} onPress={() => undefined} />
      <HelpBuddy lab onPress={() => undefined} />
      <Dim overTopBar />
      <AboveDim>
        <Abs x={250} y={190} w={1420} h={590} style={cardStyle(px)}>
          <Img src={adv('qdori-lab.png')} x={50} y={28} w={110} h={110} fit="contain" />
          <Abs x={180} y={52}>
            <T size={40}>{empty === 0 ? '같이 생각해 볼까? 마음에 드는 그림을 골라 봐!' : '같이 생각해 볼까?'}</T>
          </Abs>
          {empty > 0 ? (
            <Abs x={180} y={170} w={1180}>
              <T size={44} lines={5}>
                {hint}
              </T>
            </Abs>
          ) : null}
          {(empty === 0 ? picks : []).map((pick, index) => (
            <Abs key={pick.src} x={50 + 446 * index} y={166} w={416} h={360}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${pick.title}, ${pick.sub}`}
                onPress={() => {
                  api.patch({ design: withDesign(api.answers, empty, pick.title), picked: [...(api.answers.picked ?? []), pick.title] });
                  api.go();
                }}
                style={({ pressed }) => [
                  { flex: 1, backgroundColor: pick.bg, borderRadius: px(36), borderWidth: Math.max(1.5, px(3)), borderColor: pick.border },
                  pressed && { opacity: 0.85 },
                ]}
              >
                <View style={{ position: 'absolute', left: px(115), top: px(25), width: px(180), height: px(180), borderRadius: px(90), overflow: 'hidden' }}>
                  <Image source={{ uri: adv(pick.src) }} style={{ width: px(180), height: px(180) }} />
                </View>
                <View style={{ position: 'absolute', left: 0, right: 0, top: px(219), alignItems: 'center' }}>
                  <T size={40}>{pick.title}</T>
                </View>
                <View style={{ position: 'absolute', left: 0, right: 0, top: px(285), alignItems: 'center' }}>
                  <T size={28} weight="b" color={A.neutral700}>
                    {pick.sub}
                  </T>
                </View>
              </Pressable>
            </Abs>
          ))}
        </Abs>
        {empty === 0 ? (
          <ButtonRow x={644} y={830}>
            {talk}
            <SecondaryButton label="다른 그림 보기" tone="orange" icon={adv('icon-refresh-orange.svg')} onPress={() => setMore((value) => !value)} />
          </ButtonRow>
        ) : (
          <CenterRow y={830}>{talk}</CenterRow>
        )}
      </AboveDim>
    </>
  );
}

/**
 * FRI-08 여름 설계 노트 확인. 고칠래를 누르면 칸을 고르는 상태가 되고, 고른 칸 하나만 다시 묻는다.
 * 고친 칸은 돌아왔을 때 바꿨어! 표시가 붙는다(FRI-08A). 칸 고르기 상태는 시안에 없어 안내 문장만 바꿔 둔다.
 */
function Fri08({ api }: { api: SceneApi }) {
  const px = usePx();
  const note = designNote(api.answers);
  const [picking, setPicking] = useState(false);
  const [picked, setPicked] = useState<number | null>(null);
  const edited = api.answers.edited ?? [];
  useOnce(() => {
    const slot = api.answers.editing;
    if (slot == null) return;
    api.patch({ editing: undefined, edited: [...edited.filter((value) => value !== slot), slot] });
  });
  // patch가 answersRef에 닿은 뒤에 go를 불러야 고른 칸으로 간다(go는 ref를 읽는다).
  useEffect(() => {
    if (picked != null && api.answers.editing === picked) api.go('edit');
  }, [api, picked]);
  const pick = (slot: number) => {
    const design = [0, 1, 2].map((index) => (index === slot ? '' : (api.answers.design?.[index] ?? '')));
    setPicked(slot);
    api.patch({ editing: slot, design });
  };
  const hint = picking ? '고치고 싶은 칸을 눌러 봐!' : api.answers.work?.summary || (api.work.summary === 'loading' ? '큐돌이가 설계 노트를 정리하고 있어…' : '');
  return (
    <>
      <LabBackground />
      <DesignPanel answers={api.answers} active={-1} />
      <NoteButton count={designFilled(api.answers)} onPress={() => undefined} />
      <HelpBuddy lab onPress={() => undefined} />
      <Dim overTopBar />
      <AboveDim>
        <Abs x={330} y={200} w={1260} h={600} style={cardStyle(px, A.ivory)}>
          {Array.from({ length: 11 }, (_, index) => (
            <View
              key={index}
              style={{ position: 'absolute', top: px(-32), left: px(84 + index * 106), width: px(26), height: px(56), borderRadius: px(13), borderWidth: Math.max(1.5, px(3)), borderColor: A.neutral400, backgroundColor: A.white }}
            />
          ))}
          <Abs x={64} y={50} w={1130}>
            <T size={44}>{`${familiarName(api.childName)}가 만든 특별한 여름`}</T>
          </Abs>
          {/* 요약은 두 줄까지 보인다. 한 줄로 자르면 끝의 "이렇게 만들어서 보내 줄까?"가 안 보였다(2027-01-03 QA). */}
          <Abs x={64} y={528} w={1130}>
            <T size={24} lh={1.35} weight="b" color={A.purple600} lines={2}>
              {hint}
            </T>
          </Abs>
          <Abs x={64} y={144} w={500} h={390} style={{ backgroundColor: A.purple50, borderRadius: px(36), overflow: 'hidden' }} />
          {DESIGN_QUESTIONS.map((question, index) => {
            const changed = !picking && edited.includes(index);
            return (
              <View key={question}>
                {changed || picking ? (
                  <Abs
                    x={594}
                    y={138 + index * 132}
                    w={600}
                    h={124}
                    pointerEvents="none"
                    style={{ borderRadius: px(24), borderWidth: Math.max(1, px(picking ? 3 : 1)), borderStyle: picking ? 'dashed' : 'solid', borderColor: A.purple500, backgroundColor: changed ? A.purple100 : A.white }}
                  >
                    {changed ? (
                      <Abs x={452} y={33}>
                        <Tag label="바꿨어!" bg={A.purple500} size={26} />
                      </Abs>
                    ) : null}
                  </Abs>
                ) : null}
                <Img src={adv('check-purple.svg')} x={614} y={188 + index * 132} w={44} h={44} />
                <Abs x={678} y={152 + index * 132} w={changed ? 360 : 500}>
                  <T size={26} weight="b" color={A.neutral700} lines={1}>
                    {question}
                  </T>
                </Abs>
                <Abs x={678} y={190 + index * 132} w={500}>
                  <T size={38} lines={1} color={note[index] ? A.neutral900 : A.neutral400}>
                    {note[index] || '아직 비어 있어'}
                  </T>
                </Abs>
                {picking ? (
                  <Abs x={594} y={138 + index * 132} w={600} h={124}>
                    <Pressable accessibilityRole="button" accessibilityLabel={`${question} 고치기`} onPress={() => pick(index)} style={StyleSheet.absoluteFill} />
                  </Abs>
                ) : null}
              </View>
            );
          })}
        </Abs>
        {picking ? (
          <CenterRow y={850}>
            <SecondaryButton label="그대로 둘래" tone="plain" onPress={() => setPicking(false)} />
          </CenterRow>
        ) : (
          <ButtonRow x={edited.length ? 693 : 713} y={850}>
            <SecondaryButton label={edited.length ? '더 고칠래' : '고칠래'} tone="orange" icon={adv('icon-pencil-orange.svg')} onPress={() => setPicking(true)} />
            <PrimaryCta label="만들어 줘!" onPress={() => api.go()} />
          </ButtonRow>
        )}
      </AboveDim>
    </>
  );
}

/* -------------------------------------------------------------- FRI-09 만드는 중 */

/** FRI-09 큐돌이가 그리는 중. 그림이 다 그려지거나 기다림이 끝나면 넘어간다(AdventureStepPage). */
function Fri09({ api }: { api: SceneApi }) {
  const px = usePx();
  if (api.work.image === 'failed') return <Fri09Retry api={api} />;
  if (api.work.image === 'limit') return <Fri09Limit api={api} />;
  const drawn = api.work.image === 'done';
  const steps: { label: string; state: 'done' | 'now' | 'next' }[] = [
    { label: '설계 노트 정리', state: 'done' },
    { label: '여름 그리기', state: drawn ? 'done' : 'now' },
    { label: '트럭에 싣기', state: drawn ? 'now' : 'next' },
  ];
  return (
    <>
      <View style={[StyleSheet.absoluteFill, { backgroundColor: '#f1f9ff' }]} />
      <Img src={adv('fri-ripple.svg')} x={-300} y={-720} w={2520} h={2520} />
      <View style={{ position: 'absolute', left: px(870), top: px(453), width: px(180), height: px(180), borderRadius: px(90), backgroundColor: '#f1f9ff' }} />
      <Title title="여름을 만들고 있어!" />
      <Img src={adv('fri-shadow-ripple.svg')} x={816} y={650} w={288} h={158} />
      <Img src={adv('qdori-lab.png')} x={738.1} y={256.7} w={443.8} h={443.8} fit="contain" label="큐돌이" />
      <Abs x={0} y={813} w={1920} pointerEvents="none" style={{ alignItems: 'center', gap: px(40) }}>
        <T size={26} weight="b" align="center">{`큐돌이가 ${api.childName} 대원의 설계 노트로 여름을 그리는 중이야.`}</T>
        <View style={[stageStyles.row, { height: px(98), gap: px(24) }]}>
          {steps.map((step, index) => (
            <View key={step.label} style={[stageStyles.row, { gap: px(24) }]}>
              {index > 0 ? <View style={{ width: px(72), height: px(4), borderRadius: px(2), backgroundColor: step.state === 'now' ? A.purple500 : A.purple200 }} /> : null}
              <View style={[stageStyles.row, { gap: px(16) }]}>
                <View
                  style={[
                    stageStyles.center,
                    { width: px(56), height: px(56), borderRadius: px(28) },
                    step.state === 'done' && { backgroundColor: A.purple500 },
                    step.state === 'now' && { backgroundColor: A.white, borderWidth: px(4), borderColor: A.purple500 },
                    step.state === 'next' && { backgroundColor: A.purple100 },
                  ]}
                >
                  {step.state === 'next' ? (
                    <T size={26} color={A.purple600} lh={1.2}>
                      3
                    </T>
                  ) : (
                    <Image source={{ uri: adv(step.state === 'done' ? 'fri-step-check.svg' : 'fri-step-dots.svg') }} style={{ width: px(30), height: px(30) }} />
                  )}
                </View>
                <T size={30} weight={step.state === 'now' ? 'eb' : 'b'} color={step.state === 'now' ? A.neutral900 : A.neutral700}>
                  {step.label}
                </T>
              </View>
            </View>
          ))}
        </View>
      </Abs>
    </>
  );
}

/**
 * FRI-09 그림을 못 받았을 때. 배달하지 않고 다시 만들기를 권한다.
 * 이번 주에 이미 배달한 작품이 있으면 그 기록은 그대로 남아 있다고 알려 준다(기획서 5-6).
 */
function Fri09Retry({ api }: { api: SceneApi }) {
  const message = api.hadDelivery
    ? '그림이 잘 안 그려졌어.\n앞에서 배달한 여름은 그대로 있어.\n한 번 더 만들어 볼까?'
    : '그림이 잘 안 그려졌어.\n조금 있다가 한 번 더 만들어 볼까?';
  return (
    <>
      <LabBackground />
      <Abs x={630} y={250} w={1160}>
        <Bubble speaker="qdori" text={message} tail="none" />
      </Abs>
      <Img src={adv('qdori-lab.png')} x={190} y={300} w={420} h={420} fit="contain" label="큐돌이" />
      <CenterRow y={900}>
        <SecondaryButton label="나중에 할래" tone="plain" icon={adv('icon-replay.svg')} onPress={api.home} />
        <PrimaryCta label="다시 만들기" onPress={api.retryWork} />
      </CenterRow>
    </>
  );
}

/**
 * 이번 주 그림을 다섯 번 다 만들었을 때(서버 429). 따로 그린 시안이 없어 다시 만들기 화면 모습을 빌려 쓴다.
 * 다시 만들기 버튼은 두지 않는다.
 */
function Fri09Limit({ api }: { api: SceneApi }) {
  const message = api.hadDelivery
    ? '이번 주 그림은 다섯 번까지 만들 수 있어.\n앞에서 배달한 여름은 그대로 있어.\n다음 주에 또 만들어 보자!'
    : '이번 주 그림은 다섯 번까지 만들 수 있어.\n다음 주에 또 만들어 보자!';
  return (
    <>
      <LabBackground />
      <Abs x={630} y={250} w={1160}>
        <Bubble speaker="qdori" text={message} tail="none" />
      </Abs>
      <Img src={adv('qdori-lab.png')} x={190} y={300} w={420} h={420} fit="contain" label="큐돌이" />
      <CenterRow y={900}>
        <PrimaryCta label="홈으로 가기" onPress={api.home} />
      </CenterRow>
    </>
  );
}

/* -------------------------------------------------------------- FRI-10 ~ 13 배달 */

/** 흰 무대와 아래 자막 그라데이션(시안 #26212E 0 → 40%). */
function WhiteStage() {
  const px = usePx();
  return (
    <>
      <View style={[StyleSheet.absoluteFill, { backgroundColor: A.white }]} />
      <View style={{ position: 'absolute', left: 0, top: px(680), width: px(1920), height: px(400), backgroundImage: 'linear-gradient(180deg, rgba(38,33,46,0) 0%, rgba(38,33,46,0.4) 100%)' } as never} />
    </>
  );
}

/**
 * FRI-10 ~ 13 동글이에게 여름 배달. FRI-10은 시안 자리 그림이 비어 있어(트럭 원화 없음) 아이 작품과 동글이를 임시로 둔다.
 * 자막 바는 시안 위치(FRI-13만 y731), 오른쪽 큐돌이 빛 버튼을 누르면 다음으로 간다.
 */
function Delivery({ api, subtitle, tag, narrator, cta, full }: { api: SceneApi; subtitle: string; tag?: string; narrator?: boolean; cta?: boolean; full?: boolean }) {
  const px = usePx();
  // FRI-11 ~ 13은 시안처럼 받은 그림을 화면 가득 보여 준다. 그림이 없으면 예전처럼 작품 카드와 동글이를 둔다.
  const url = full ? api.answers.work?.imageUrl : undefined;
  return (
    <>
      <WhiteStage />
      {url ? (
        <>
          <Image source={{ uri: url }} accessibilityLabel={workTitle(api.answers)} resizeMode="cover" style={{ position: 'absolute', left: 0, top: 0, width: px(1920), height: px(1080) }} />
          <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: px(680), width: px(1920), height: px(400), backgroundImage: 'linear-gradient(180deg, rgba(38,33,46,0) 0%, rgba(38,33,46,0.4) 100%)' } as never} />
        </>
      ) : null}
      {tag ? (
        <Abs x={0} y={98} w={1920} pointerEvents="none" style={{ alignItems: 'center' }}>
          <Tag label={tag} bg={A.purple500} size={36} />
        </Abs>
      ) : null}
      {url ? null : narrator ? (
        <WorkArt answers={api.answers} x={560} y={200} w={800} h={580} />
      ) : (
        <>
          <WorkArt answers={api.answers} x={660} y={190} w={600} h={520} />
          <Img src={adv('donggle-wave.png')} x={1240} y={360} w={460} h={420} fit="contain" label="동글이" />
        </>
      )}
      <SubtitleBar text={subtitle} speaker={narrator ? null : 'donggle'} y={cta ? 731 : 811} />
      {cta ? (
        <CenterRow y={930}>
          <PrimaryCta label="두 사진 보러 가기" onPress={() => api.go()} />
        </CenterRow>
      ) : null}
      <HelpBuddy glow label={null} y={cta ? 719 : 799} onPress={() => api.go()} />
    </>
  );
}

/** 배달 장면의 작품. 그림이 있으면 그대로, 없으면 설계 노트 카드를 가운데에 둔다. */
function WorkArt({ answers, x, y, w, h }: { answers: AdventureAnswers; x: number; y: number; w: number; h: number }) {
  const url = answers.work?.imageUrl;
  if (url) return <Img src={url} x={x} y={y} w={w} h={h} fit="contain" label={workTitle(answers)} />;
  const cardH = Math.round(w * 0.6);
  return (
    <Abs x={x} y={y + (h - cardH) / 2} w={w} h={cardH} pointerEvents="none">
      <WorkNote answers={answers} w={w} h={cardH} radius={32} />
    </Abs>
  );
}

/** FRI-12 동글이가 받은 여름에 처음 보이는 반응. 큐돌이가 작품으로 지은 말이 있으면 그걸 읽는다. */
function Fri12({ api }: { api: SceneApi }) {
  const line = api.answers.work?.reaction?.trim();
  useOnce(() => {
    if (line) api.speak(line, 'friend');
  });
  return <Delivery api={api} subtitle={line ? `“${line}”` : '“와, 시원하다! 나 하나도 안 녹았어!”'} full />;
}

/** FRI-13 동글이가 받은 여름을 보고 이야기를 이어 간다. 뒷이야기는 아이 설계 노트로 만든 문장이다. */
function Fri13({ api }: { api: SceneApi }) {
  const line = api.answers.work?.aftertale?.trim() || api.answers.work?.reaction?.trim();
  useOnce(() => {
    if (line) api.speak(line, 'friend');
  });
  return <Delivery api={api} subtitle={line ? `“${line}”` : '“와, 이게 내가 받은 여름이야? 정말 신난다!”'} cta full />;
}

/* -------------------------------------------------------------- FRI-14 · 14-2 사진 두 장 */

/** 사진 카드(815×591, 사진 761.6×470.4, 위 노란 테이프). 1920×1080 그림을 사진 칸에 꽉 채운다. */
function TruckPhoto({ x, src, answers, caption, rotate }: { x: number; src?: string; answers?: AdventureAnswers; caption: string; rotate: number }) {
  const px = usePx();
  const scale = 470.4 / 1080;
  const w = 1920 * scale;
  return (
    <Abs
      x={x + 10.07}
      y={250.27 + 14.05}
      w={815.36}
      h={591.36}
      pointerEvents="none"
      style={[{ backgroundColor: A.white, borderRadius: px(26.88), transform: [{ rotate: `${rotate}deg` }] }, { boxShadow: `0px ${px(11.2)}px ${px(13.44)}px rgba(38,33,46,0.16)` } as never]}
    >
      <Abs x={26.88} y={26.88}>
        {answers ? (
          <WorkCrop answers={answers} w={761.6} h={470.4} inner={{ x: -(w - 761.6) / 2, y: 0, w, h: 470.4 }} radius={13.44} />
        ) : (
          <Crop src={src ?? ''} w={761.6} h={470.4} inner={{ x: -(w - 761.6) / 2, y: 0, w, h: 470.4 }} radius={13.44} />
        )}
      </Abs>
      <Abs x={26.88} y={517.44} w={761.6}>
        <T size={34} align="center">
          {caption}
        </T>
      </Abs>
      <View style={{ position: 'absolute', left: px(306.88), top: px(-24.64), width: px(201.6), height: px(49.28), backgroundColor: A.yellow300 }} />
    </Abs>
  );
}

function TruckPhotos({ api }: { api: SceneApi }) {
  const px = usePx();
  return (
    <>
      <View style={[StyleSheet.absoluteFill, { backgroundColor: A.sky200 }]} />
      {[180, 360, 540, 720, 900].map((top) => (
        <View key={top} style={{ position: 'absolute', left: 0, top: px(top), width: px(1920), height: px(4), backgroundColor: '#97d2fd' }} />
      ))}
      <Title title="동글이의 트럭에 사진이 두 장!" />
      <TruckPhoto x={104.25} src={adv('photo-winter-delivered.png')} caption="동글이가 선물한 겨울" rotate={-2} />
      <TruckPhoto x={980.25} answers={api.answers} caption={`${familiarName(api.childName)}가 선물한 여름`} rotate={2} />
    </>
  );
}

/** FRI-14 동글이 트럭의 사진 두 장. */
function Fri14({ api }: { api: SceneApi }) {
  return (
    <>
      <TruckPhotos api={api} />
      <CenterRow y={958}>
        <PrimaryCta label="다 봤어!" onPress={() => api.go()} />
      </CenterRow>
    </>
  );
}

/** FRI-14-2 동글이의 감사 인사. */
function Fri14Thanks({ api }: { api: SceneApi }) {
  const px = usePx();
  return (
    <>
      <TruckPhotos api={api} />
      <Dim overTopBar />
      <AboveDim>
        <Abs x={460} y={310} w={1000} h={480} style={cardStyle(px, A.ivory, A.sky700)}>
          <View style={{ position: 'absolute', left: 0, top: 0, width: px(988), height: px(214), backgroundColor: A.sky100, borderTopLeftRadius: px(42), borderTopRightRadius: px(42) }} />
          <Img src={adv('donggle-face.png')} x={206.27} y={-253.73} w={461.73} h={461.73} label="동글이" />
          <Abs x={54} y={262} w={880}>
            <T size={52} lh={1.4} align="center">{`“나한테도 여름이 생겼네.\n고마워, ${api.childName} 대원!”`}</T>
          </Abs>
        </Abs>
        <CenterRow y={850}>
          <PrimaryCta label="이번 모험 마치기" onPress={() => api.go()} />
        </CenterRow>
      </AboveDim>
    </>
  );
}

/* -------------------------------------------------------------- FRI-15 모험록 */

/** 모험록 왼쪽 그림. 1주차 동화의 여름 바닷가 장면(p50)이다(기획서 6). */
const BOOK_LEFT_IMAGE = STORY_IMAGE_ASSETS_BY_ID.SN?.['p50-beach-drive']?.uri ?? adv('photo-vacation.png');

/** FRI-15 모험록에 담겼다. 왼쪽은 만난 이야기, 오른쪽은 더한 이야기. QA 주소로만 열린다(금요일 끝은 FRI-14-2에서 완료로 간다). */
function Fri15({ api }: { api: SceneApi }) {
  return (
    <>
      <View style={[StyleSheet.absoluteFill, { backgroundColor: A.purple100 }]} />
      <Title title="모험록에 담겼어!" />
      <Abs x={230} y={206} w={1460} h={680}>
        <BookSpread api={api} />
      </Abs>
      <CenterRow y={932}>
        <PrimaryCta label="모험 마치기" onPress={() => api.go()} />
      </CenterRow>
    </>
  );
}

/** 모험록 펼친 면(1460×680). FRI-15와 모험 완료 화면(FRI-16, 줄여서)이 같이 쓴다. */
export function BookSpread({ api }: { api: SceneApi }) {
  const px = usePx();
  const note = designNote(api.answers);
  const met = api.talk.question ?? api.talk.summer;
  const added = note[2] || note[1] || note[0];
  const sheet = (x: number, y: number, bg: string) => (
    <View style={{ position: 'absolute', left: px(x), top: px(y), width: px(704), height: px(630), borderRadius: px(30), borderWidth: Math.max(1, px(1)), borderColor: '#cebaab', backgroundColor: bg }} />
  );
  const page = (x: number, left: boolean, pill: string, pillBg: string, pillColor: string, title: string, image: ReactNode, quote: string) => (
    <Abs
      x={x}
      y={10}
      w={702}
      h={636}
      style={{
        backgroundColor: '#fffcf4',
        borderTopLeftRadius: px(left ? 32 : 16),
        borderBottomLeftRadius: px(left ? 32 : 16),
        borderTopRightRadius: px(left ? 16 : 32),
        borderBottomRightRadius: px(left ? 16 : 32),
      }}
    >
      <Abs x={239} y={24} w={224} h={46} style={[stageStyles.center, { backgroundColor: pillBg, borderRadius: px(23) }]}>
        <T size={26} weight="b" color={pillColor} lh={1.2}>
          {pill}
        </T>
      </Abs>
      <Abs x={0} y={77} w={702}>
        <T size={40} color="#382d37" align="center" lines={1}>
          {title}
        </T>
      </Abs>
      <Abs x={35} y={151}>
        {image}
      </Abs>
      {quote ? (
        <Abs x={44} y={525} w={614}>
          <T size={32} color="#423747" align="center" lines={1}>
            {quote}
          </T>
        </Abs>
      ) : null}
      <View style={{ position: 'absolute', left: px(319), top: px(602), width: px(64), height: px(6), borderRadius: px(3), backgroundColor: pillBg }} />
    </Abs>
  );
  return (
      <Abs x={0} y={0} w={1460} h={680} style={[{ backgroundColor: '#6851b6', borderRadius: px(42) }, { boxShadow: `0px ${px(15)}px ${px(12)}px rgba(54,31,115,0.19)` } as never]}>
        {sheet(735, 26, '#f6e5ce')}
        {sheet(740, 35, '#d2bdab')}
        {sheet(23, 26, '#f6e5ce')}
        {sheet(18, 35, '#d2bdab')}
        {page(
          28,
          true,
          '내가 만난 이야기',
          '#d8edff',
          '#226694',
          '눈사람은 여름에 뭘 할까?',
          <Crop src={BOOK_LEFT_IMAGE} w={632} h={346} inner={{ x: 0, y: -1.75, w: 632, h: 355.5 }} radius={20} />,
          met ? `“${met}”` : '',
        )}
        {page(
          730,
          false,
          '내가 더한 이야기',
          '#ffdfd9',
          '#af3f4a',
          workTitle(api.answers),
          <WorkCrop answers={api.answers} w={632} h={346} inner={{ x: 0, y: -60, w: 632, h: 466 }} radius={20} />,
          added ? `“${added}”` : '',
        )}
        <View
          style={
            {
              position: 'absolute',
              left: px(676),
              top: px(22),
              width: px(108),
              height: px(624),
              backgroundImage: 'linear-gradient(90deg, rgba(82,48,26,0) 0%, rgba(82,48,26,0.105) 45%, rgba(82,48,26,0.24) 50%, rgba(82,48,26,0.105) 55%, rgba(82,48,26,0) 100%)',
            } as never
          }
        />
      </Abs>
  );
}
