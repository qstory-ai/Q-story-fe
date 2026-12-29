import { useEffect, type ReactNode } from 'react';
import { Image, Pressable, StyleSheet, View, type ViewStyle } from 'react-native';

import { DESIGN_QUESTIONS, designNote, workTitle, type CreateScreen } from '../model/flow';
import { designValue, Dim, familiarName, NoteButton, OrderSlip, type AnswerField, type SceneApi } from './scene-kit';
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

/** 금요일 상상력 연구소(시안 FRI-00 ~ 16). FRI-16은 DoneScene이 그린다. */
export function CreateScene({ screen, api }: { screen: CreateScreen; api: SceneApi }) {
  switch (screen) {
    case 'fri-00':
      return <Fri00 api={api} />;
    case 'fri-01':
      return <Fri01 api={api} />;
    case 'fri-02':
      return <Fri02 api={api} />;
    case 'fri-03':
      return <DesignAsk api={api} index={0} text={'동글이에게 여름에 제일\n재미있는 걸 하나 선물한다면?'} />;
    case 'fri-04':
      return <Fri04 api={api} />;
    case 'fri-05':
      return <Fri05 api={api} />;
    case 'fri-06':
      return <DesignAsk api={api} index={2} text={'시원한 수박 수영장에서\n동글이는 뭘 하면서 놀면 좋을까?'} />;
    case 'fri-07':
      return <Fri07 api={api} />;
    case 'fri-08':
      return <Fri08 api={api} />;
    case 'fri-09':
      return <Fri09 api={api} />;
    case 'fri-10':
      return <Delivery api={api} tag={`빵빵! ${familiarName(api.childName)}의 여름 배달소`} subtitle="“어? 오늘은 내가 배달을 받는 날인가?”" />;
    case 'fri-11':
      return <Delivery api={api} tag={workTitle(api.answers)} subtitle="동글이에게 특별한 여름 배달 왔습니다!" narrator />;
    case 'fri-12':
      return <Delivery api={api} subtitle="“차가워! 달콤해! 그리고… 나 하나도 안 녹았어!”" />;
    case 'fri-13':
      return <Delivery api={api} subtitle="“그런데 이 수영장… 내가 자꾸 마시면 작아지는 거 아니야?”" cta />;
    case 'fri-14':
      return <Fri14 api={api} />;
    case 'fri-14-2':
      return <Fri14Thanks api={api} />;
    case 'fri-15':
      return <Fri15 api={api} />;
  }
}

const FIELDS: AnswerField[] = ['design0', 'design1', 'design2'];

/**
 * 지금 묻고 있는 설계도 칸. FRI-07 도와줘는 한 화면이라 어느 칸에서 왔는지 모른다.
 * 묻는 화면(FRI-03 ① · FRI-04 · 05 ② · FRI-06 ③)이 열릴 때 적어 두고 FRI-07이 읽는다.
 */
let askedSlot = 0;
function useAskedSlot(slot: number) {
  useEffect(() => {
    askedSlot = slot;
  }, [slot]);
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

/* -------------------------------------------------------------- 여름 설계도 */

/**
 * 왼쪽 위 여름 설계도(480×272, x90 y210, 시안 FRI-03 ~ 08).
 * done칸까지는 체크와 대답, active칸은 흰 바탕 보라 테두리, 나머지는 번호와 질문이다.
 * 말하기는 아직 글자로 받지 않아 대답이 비면 시안의 예시를 보인다(설계 노트 FRI-08과 같다).
 */
function DesignBoard({ api, done, active }: { api: SceneApi; done: number; active: number }) {
  const px = usePx();
  const note = designNote(api.answers);
  return (
    <>
      <Abs x={90} y={210} w={480} h={272} pointerEvents="none" style={{ backgroundColor: A.purple50, borderWidth: Math.max(1.5, px(3)), borderColor: A.white, borderRadius: px(48) }}>
        {DESIGN_QUESTIONS.map((question, index) => {
          const isDone = index < done;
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
              {isDone ? (
                <Image source={{ uri: adv('step-check.svg') }} style={{ width: px(40), height: px(40) }} />
              ) : (
                <View style={[stageStyles.center, { width: px(40), height: px(40), borderRadius: px(20), backgroundColor: A.purple100 }]}>
                  <T size={24} color={A.purple600} lh={1.2}>
                    {index + 1}
                  </T>
                </View>
              )}
              <T size={26} weight={isDone || on ? 'eb' : 'b'} color={isDone || on ? A.neutral900 : A.neutral700} lines={1} style={{ flex: 1 }}>
                {isDone ? note[index] : question}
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

/** FRI-01 연구소에 온 걸 환영하고 동글이의 주문서를 다시 본다. */
function Fri01({ api }: { api: SceneApi }) {
  return (
    <>
      <LabBackground />
      <Abs x={0} y={104} w={1920} pointerEvents="none" style={{ alignItems: 'center' }}>
        <Tag label="상상력 연구소" bg={A.sky800} />
      </Abs>
      <OrderSlip x={250} y={230} childName={api.childName} />
      <Img src={adv('shadow.svg')} x={1250} y={860} w={248} h={100} />
      <Img src={adv('qdori-lab.png')} x={1190} y={578} w={370} h={370} fit="contain" label="큐돌이" />
      <Abs x={940} y={232} w={850}>
        <Bubble speaker="qdori" text={'상상력 연구소에 온 걸 환영해!\n오늘은 동글이만의 여름을\n만들어서 배달해 줄 거야.'} tailX={360} />
      </Abs>
      <CenterRow y={930}>
        <PrimaryCta label="만들러 가기" onPress={() => api.go()} />
      </CenterRow>
    </>
  );
}

/** FRI-02 수요일에 들려준 이야기로 시작하기. 좋아, 이걸로!는 ① 칸을 채운 채 FRI-04로 간다. */
function Fri02({ api }: { api: SceneApi }) {
  const px = usePx();
  return (
    <>
      <LabBackground />
      <Abs x={370} y={309} w={1180} style={[cardStyle(px), stageStyles.row, { paddingHorizontal: px(56), paddingVertical: px(50), gap: px(32) }]}>
        <Image source={{ uri: adv('qdori-lab.png') }} accessibilityLabel="큐돌이" style={{ width: px(240), height: px(240) }} resizeMode="contain" />
        <View style={{ flex: 1 }}>
          <T size={44}>{`${api.memory ? `“${api.memory}”\n이렇게 말해 줬잖아.` : '엄마랑 수영장 간 이야기 해 줬잖아.'}\n동글이도 놀 수 있는 수영장을\n만들어 볼까?`}</T>
        </View>
      </Abs>
      <Abs x={420} y={275}>
        <Tag label="수요일에 나눈 이야기" bg={A.purple500} size={26} />
      </Abs>
      <ButtonRow x={622} y={740} gap={48}>
        <SecondaryButton
          label="좋아, 이걸로!"
          tone="purple"
          icon={adv('check-purple.svg')}
          onPress={() => {
            if (!designValue(api.answers, 0)) api.setAnswer('design0', '수영장');
            api.go();
          }}
        />
        <SecondaryButton label="다른 걸 만들래" tone="orange" icon={adv('fri-mic-orange.svg')} onPress={() => api.go('other')} />
      </ButtonRow>
    </>
  );
}

/* -------------------------------------------------------------- FRI-03 ~ 08 설계 */

/** FRI-03 · 06 설계도 질문. 말하기 · 설계 노트에 쓰기 · 도와줘. */
function DesignAsk({ api, index, text }: { api: SceneApi; index: number; text: string }) {
  useAskedSlot(index);
  return (
    <>
      <LabBackground />
      <DesignBoard api={api} done={index} active={index} />
      <Abs x={630} y={210} w={1160}>
        <Bubble speaker="qdori" text={text} tail="none" />
      </Abs>
      <MicPrompt x={888} y={783} listening={api.listening} onPress={() => api.mic('next')} />
      <NoteButton count={index} onPress={() => api.write(FIELDS[index], DESIGN_QUESTIONS[index])} />
      <HelpBuddy onPress={() => api.go('help')} />
    </>
  );
}

/** 아이 생각 말풍선(보라 바탕, 테두리 6). 꼬리는 아래 마이크를 가리킨다(FRI-04). */
function ChildThought({ name, text }: { name: string; text: string }) {
  const px = usePx();
  return (
    <View>
      <View style={[cardStyle(px, A.purple100), { paddingHorizontal: px(60), paddingVertical: px(36), gap: px(6) }]}>
        <T size={26} weight="b" color={A.purple600}>
          {`${name} 대원의 생각`}
        </T>
        <T size={44}>{text}</T>
      </View>
      <Image source={{ uri: adv('fri-tail-down-lilac.svg') }} style={{ position: 'absolute', left: px(296), bottom: px(-34), width: px(68), height: px(40) }} />
    </View>
  );
}

/** FRI-04 ② 내 생각 말하는 중. 마이크를 한 번 더 누르면 다 말한 것으로 FRI-05에 간다. */
function Fri04({ api }: { api: SceneApi }) {
  useAskedSlot(1);
  const px = usePx();
  return (
    <>
      <LabBackground />
      <DesignBoard api={api} done={1} active={1} />
      <Abs x={630} y={210} w={640}>
        <Bubble speaker="qdori" text="응응, 듣고 있어…" tail="none" />
      </Abs>
      <Abs x={630} y={432} w={1160}>
        <ChildThought name={api.childName} text={designValue(api.answers, 1) || '물 대신 얼음 주스를 넣을래!\n수박 맛으로!'} />
      </Abs>
      <Abs x={836} y={725} w={248} h={248}>
        <Pressable accessibilityRole="button" accessibilityLabel="듣는 중이에요. 다 말했으면 눌러요" onPress={() => api.go()} style={({ pressed }) => [pressed && { opacity: 0.85 }]}>
          <Image source={{ uri: adv('fri-mic-listening.svg') }} style={{ width: px(248), height: px(248) }} />
        </Pressable>
      </Abs>
      <NoteButton count={1} onPress={() => api.write('design1', DESIGN_QUESTIONS[1])} />
      <HelpBuddy onPress={() => api.go('help')} />
    </>
  );
}

/** FRI-05 아이 대답에 큐돌이가 맞장구친다. */
function Fri05({ api }: { api: SceneApi }) {
  useAskedSlot(1);
  const px = usePx();
  const said = designValue(api.answers, 1);
  return (
    <>
      <LabBackground />
      <DesignBoard api={api} done={2} active={1} />
      <Abs x={1010} y={210} w={780}>
        <View style={{ backgroundColor: A.purple100, borderWidth: Math.max(1.5, px(3)), borderColor: A.purple500, borderRadius: px(36), paddingHorizontal: px(33), paddingVertical: px(30) }}>
          <T size={28} weight="b">
            {said || '물 대신 얼음 주스를 넣을래! 수박 맛으로!'}
          </T>
        </View>
        <Image source={{ uri: adv('fri-tail-right-lilac.svg') }} style={{ position: 'absolute', left: px(776), top: px(22), width: px(40), height: px(68) }} />
      </Abs>
      <Abs x={630} y={342} w={1160}>
        <Bubble speaker="qdori" text={said ? `${said}라니!\n동글이가 정말 좋아하겠다.` : '수박 맛 얼음 주스라니!\n동글이가 놀다가 마셔도 되겠다.'} tail="none" />
      </Abs>
      <NoteButton count={2} onPress={() => api.write('design1', DESIGN_QUESTIONS[1])} />
      <ButtonRow x={697} y={918}>
        <SecondaryButton label="더 말할래" tone="purple" icon={adv('icon-mic-purple.svg')} onPress={() => api.go('more')} />
        <SecondaryButton label="다음 질문" tone="orange" icon={adv('fri-check-orange.svg')} onPress={() => api.go()} />
      </ButtonRow>
      <HelpBuddy onPress={() => api.go('help')} />
    </>
  );
}

const PICKS = [
  { src: 'pick-sea.png', title: '바다', sub: '파도가 출렁출렁', bg: '#f1f9ff', border: A.sky500 },
  { src: 'pick-water.png', title: '물놀이', sub: '물총을 쭉쭉', bg: '#f1fcf6', border: '#7bd9a6' },
  { src: 'pick-icecream.png', title: '아이스크림', sub: '한입에 냠냠', bg: '#fff2f5', border: A.pink500 },
];

/** FRI-07 큐돌이가 그림 세 장을 보여 준다. 고르면 묻던 칸에 담기고 그 칸의 다음 화면으로 간다. */
function Fri07({ api }: { api: SceneApi }) {
  const px = usePx();
  const slot = askedSlot;
  return (
    <>
      <LabBackground />
      <DesignBoard api={api} done={slot} active={slot} />
      <NoteButton count={slot} onPress={() => undefined} />
      <HelpBuddy lab onPress={() => undefined} />
      <Dim />
      <Abs x={250} y={190} w={1420} h={590} style={cardStyle(px)}>
        <Img src={adv('qdori-lab.png')} x={50} y={28} w={110} h={110} fit="contain" />
        <Abs x={180} y={52}>
          <T size={40}>같이 생각해 볼까? 마음에 드는 그림을 골라 봐!</T>
        </Abs>
        {PICKS.map((pick, index) => (
          <Abs key={pick.src} x={50 + 446 * index} y={166} w={416} h={360}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${pick.title}, ${pick.sub}`}
              onPress={() => {
                api.setAnswer(FIELDS[slot], pick.title);
                api.go(slot === 2 ? 'pick3' : slot === 1 ? 'pick2' : 'next');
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
      <ButtonRow x={644} y={830}>
        <SecondaryButton label="내가 말할래" tone="purple" icon={adv('icon-mic-purple.svg')} onPress={() => api.go('back')} />
        <SecondaryButton label="다른 그림 보기" tone="orange" icon={adv('icon-refresh-orange.svg')} onPress={() => undefined} />
      </ButtonRow>
    </>
  );
}

/** FRI-08 여름 설계 노트 확인. */
function Fri08({ api }: { api: SceneApi }) {
  const px = usePx();
  const note = designNote(api.answers);
  return (
    <>
      <LabBackground />
      <DesignBoard api={api} done={3} active={-1} />
      <NoteButton count={3} onPress={() => undefined} />
      <HelpBuddy lab onPress={() => undefined} />
      <Dim />
      <Abs x={330} y={200} w={1260} h={600} style={cardStyle(px, A.ivory)}>
        {Array.from({ length: 11 }, (_, index) => (
          <View
            key={index}
            style={{ position: 'absolute', top: px(-32), left: px(84 + index * 106), width: px(26), height: px(56), borderRadius: px(13), borderWidth: Math.max(1.5, px(3)), borderColor: A.neutral400, backgroundColor: A.white }}
          />
        ))}
        <Abs x={64} y={50} w={1130}>
          <T size={44}>{`${api.childName} 대원의 여름 설계 노트`}</T>
        </Abs>
        <Abs x={64} y={144} w={500} h={390} style={{ backgroundColor: A.purple50, borderRadius: px(36), overflow: 'hidden' }}>
          <Img src={adv('summer-pool.svg')} x={50} y={75 - 21.67} w={400} h={261.67} fit="contain" />
        </Abs>
        {DESIGN_QUESTIONS.map((question, index) => (
          <View key={question}>
            <Img src={adv('check-purple.svg')} x={614} y={188 + index * 132} w={44} h={44} />
            <Abs x={678} y={152 + index * 132} w={520}>
              <T size={26} weight="b" color={A.neutral700}>
                {question}
              </T>
            </Abs>
            <Abs x={678} y={190 + index * 132} w={520}>
              <T size={38} lines={1}>
                {note[index]}
              </T>
            </Abs>
          </View>
        ))}
      </Abs>
      <ButtonRow x={713} y={850}>
        <SecondaryButton label="고칠래" tone="orange" icon={adv('icon-pencil-orange.svg')} onPress={() => api.go('edit')} />
        <PrimaryCta label="만들어 줘!" onPress={() => api.go()} />
      </ButtonRow>
    </>
  );
}

/* -------------------------------------------------------------- FRI-09 만드는 중 */

/** FRI-09 큐돌이가 그리는 중(흉내). 저절로 넘어간다. */
function Fri09({ api }: { api: SceneApi }) {
  const px = usePx();
  const steps = [
    { label: '설계 노트 정리', state: 'done' },
    { label: '여름 그리기', state: 'now' },
    { label: '트럭에 싣기', state: 'next' },
  ] as const;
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
 * FRI-10 ~ 13 동글이에게 여름 배달. 시안은 이 자리 그림이 비어 있어(트럭 원화 없음) 아이 작품과 동글이를 임시로 둔다.
 * 자막 바는 시안 위치(FRI-13만 y731), 오른쪽 큐돌이 빛 버튼을 누르면 다음으로 간다.
 */
function Delivery({ api, subtitle, tag, narrator, cta }: { api: SceneApi; subtitle: string; tag?: string; narrator?: boolean; cta?: boolean }) {
  return (
    <>
      <WhiteStage />
      {tag ? (
        <Abs x={0} y={98} w={1920} pointerEvents="none" style={{ alignItems: 'center' }}>
          <Tag label={tag} bg={A.purple500} size={36} />
        </Abs>
      ) : null}
      {narrator ? (
        <Img src={adv('record-added.png')} x={560} y={200} w={800} h={580} fit="contain" label={workTitle(api.answers)} />
      ) : (
        <>
          <Img src={adv('record-added.png')} x={660} y={190} w={600} h={520} fit="contain" label={workTitle(api.answers)} />
          <Img src={adv('donggle-wave.png')} x={1240} y={360} w={460} h={420} fit="contain" label="동글이" />
        </>
      )}
      <SubtitleBar text={subtitle} speaker={narrator ? null : 'donggle'} y={cta ? 731 : 811} />
      {cta ? (
        <CenterRow y={930}>
          <PrimaryCta label="동글이의 사진첩 보기" onPress={() => api.go()} />
        </CenterRow>
      ) : null}
      <Shift dy={cta ? 719 - 792 : 799 - 792}>
        <HelpBuddy glow label={null} onPress={() => api.go()} />
      </Shift>
    </>
  );
}

/** 공용 HelpBuddy는 y792에 고정이라 시안 위치(FRI-10 ~ 12 y799, FRI-13 y719)로 무대째 옮긴다. */
function Shift({ dy, children }: { dy: number; children: ReactNode }) {
  const px = usePx();
  return (
    <View pointerEvents="box-none" style={[StyleSheet.absoluteFill, { transform: [{ translateY: px(dy) }] }]}>
      {children}
    </View>
  );
}

/* -------------------------------------------------------------- FRI-14 · 14-2 사진 두 장 */

/** 사진 카드(815×591, 사진 761.6×470.4, 위 노란 테이프). 1920×1080 그림을 사진 칸에 꽉 채운다. */
function TruckPhoto({ x, src, caption, rotate }: { x: number; src: string; caption: string; rotate: number }) {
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
        <Crop src={src} w={761.6} h={470.4} inner={{ x: -(w - 761.6) / 2, y: 0, w, h: 470.4 }} radius={13.44} />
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
      <TruckPhoto x={980.25} src={adv('record-added.png')} caption={`${familiarName(api.childName)}가 선물한 여름`} rotate={2} />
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
      <Dim />
      <Abs x={460} y={310} w={1000} h={480} style={cardStyle(px, A.ivory, A.sky700)}>
        <View style={{ position: 'absolute', left: 0, top: 0, width: px(988), height: px(214), backgroundColor: A.sky100, borderTopLeftRadius: px(42), borderTopRightRadius: px(42) }} />
        <Img src={adv('donggle-face.png')} x={206.27} y={-253.73} w={461.73} h={461.73} label="동글이" />
        <Abs x={54} y={262} w={880}>
          <T size={52} lh={1.4} align="center">{`“나한테도 여름이 생겼네.\n고마워, ${api.childName} 대원!”`}</T>
        </Abs>
      </Abs>
      <CenterRow y={850}>
        <PrimaryCta label="모험록에 담기" onPress={() => api.go()} />
      </CenterRow>
    </>
  );
}

/* -------------------------------------------------------------- FRI-15 모험록 */

/** FRI-15 모험록에 담겼다. 왼쪽은 만난 이야기, 오른쪽은 더한 이야기. */
function Fri15({ api }: { api: SceneApi }) {
  const px = usePx();
  const note = designNote(api.answers);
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
      <Abs x={44} y={525} w={614}>
        <T size={32} color="#423747" align="center" lines={1}>
          {quote}
        </T>
      </Abs>
      <View style={{ position: 'absolute', left: px(319), top: px(602), width: px(64), height: px(6), borderRadius: px(3), backgroundColor: pillBg }} />
    </Abs>
  );
  return (
    <>
      <View style={[StyleSheet.absoluteFill, { backgroundColor: A.purple100 }]} />
      <Title title="모험록에 담겼어!" />
      <Abs x={230} y={206} w={1460} h={680} style={[{ backgroundColor: '#6851b6', borderRadius: px(42) }, { boxShadow: `0px ${px(15)}px ${px(12)}px rgba(54,31,115,0.19)` } as never]}>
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
          <Crop src={adv('photo-birthday.png')} w={632} h={346} inner={{ x: 0, y: -380, w: 632, h: 790 }} radius={20} />,
          `“${api.answers.question?.trim() || '너는 왜 트럭 안에만 있어?'}”`,
        )}
        {page(
          730,
          false,
          '내가 더한 이야기',
          '#ffdfd9',
          '#af3f4a',
          workTitle(api.answers),
          <Crop src={adv('record-added.png')} w={632} h={346} inner={{ x: 0, y: -60, w: 632, h: 466 }} radius={20} />,
          `“${note[2]}도 만들어 줘!”`,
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
      <CenterRow y={932}>
        <PrimaryCta label="모험 마치기" onPress={() => api.go()} />
      </CenterRow>
    </>
  );
}
