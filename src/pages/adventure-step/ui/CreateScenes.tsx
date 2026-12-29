import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';

import type { AdventureAnswers } from '../model/flow';
import { DESIGN_QUESTIONS, designFilled, designNote, photoCaption, workTitle, type CreateScreen } from '../model/flow';
import { designValue, DesignPanel, Dim, familiarName, NoteButton, OrderSlip, type SceneApi } from './scene-kit';
import {
  A,
  Abs,
  adv,
  Background,
  Bubble,
  CenterRow,
  ChildBubble,
  Crop,
  HelpBuddy,
  Img,
  MicPrompt,
  PhotoCard,
  PrimaryCta,
  SecondaryButton,
  stageStyles,
  SubtitleBar,
  T,
  Tag,
  Title,
  usePx,
} from './stage';

/** 금요일 상상력 연구소(시안 FRI-00 ~ 15). FRI-04 · 12는 시안에서 빠진 번호다. */
export function CreateScene({ screen, api }: { screen: CreateScreen; api: SceneApi }) {
  switch (screen) {
    case 'fri-00':
      return <Fri00 api={api} />;
    case 'fri-01':
      return <Fri01 api={api} />;
    case 'fri-02':
      return <Fri02 api={api} />;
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
      return <Delivery api={api} tag subtitle="“어? 오늘은 내가 배달을 받는 날인가?”" />;
    case 'fri-11':
      return <Fri11 api={api} />;
    case 'fri-13':
      return <Fri13 api={api} />;
    case 'fri-14':
      return <Fri14 api={api} />;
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

/** 작품 그림. 아직 없으면 시안의 자리 그림을 둔다. */
const workImage = (answers: AdventureAnswers) => answers.work?.imageUrl || adv('record-added.png');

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

function LabBackground() {
  return <Background src={adv('fri-bg-lab.png')} blur={5} />;
}

/** FRI-00 연구소 간판. */
function Fri00({ api }: { api: SceneApi }) {
  return (
    <>
      <LabBackground />
      <Img src={adv('fri-sign.png')} x={480} y={0} w={960} h={700} fit="contain" label="상상력 연구소" />
      <CenterRow y={940}>
        <PrimaryCta label="시작하기" onPress={() => api.go()} />
      </CenterRow>
    </>
  );
}

/** FRI-01 수요일에 받은 주문서를 다시 본다. */
function Fri01({ api }: { api: SceneApi }) {
  return (
    <>
      <LabBackground />
      <Abs x={0} y={110} w={1920} pointerEvents="none" style={{ alignItems: 'center' }}>
        <Tag label="동글이의 주문서" bg={A.sky700} />
      </Abs>
      <OrderSlip x={250} y={230} childName={api.childName} />
      <Abs x={1010} y={270} w={780}>
        <Bubble speaker="qdori" text={'동글이가 기다리고 있어!\n눈사람도 즐길 수 있는 여름을\n같이 설계해 보자.'} />
      </Abs>
      <Img src={adv('qdori-lab.png')} x={1190} y={578} w={370} h={370} fit="contain" label="큐돌이" />
      <CenterRow y={936}>
        <PrimaryCta label="만들러 가기" onPress={() => api.go()} />
      </CenterRow>
    </>
  );
}

/** FRI-02 수요일에 들려준 이야기로 시작하기. 큐돌이가 그 이야기에서 첫 칸 후보를 꺼낸다. */
function Fri02({ api }: { api: SceneApi }) {
  const px = usePx();
  useOnce(() => void api.ask({ scene: 'RECALL' }));
  const said = api.talk.summer ?? api.talk.question;
  const fallback = said ? `“${said}”\n이렇게 말해 줬잖아.\n그 이야기로 동글이의 여름을\n만들어 볼까?` : '수요일에 들려준 이야기로\n동글이의 여름을 만들어 볼까?';
  const text = api.reply?.text ?? (api.busy ? '수요일 이야기를 떠올리는 중이야…' : fallback);
  const suggestion = api.reply?.note?.trim();
  return (
    <>
      <LabBackground />
      <Abs
        x={370}
        y={310}
        w={1180}
        h={350}
        style={[{ backgroundColor: A.white, borderWidth: Math.max(2, px(6)), borderColor: A.purple500, borderRadius: px(48) }, { boxShadow: `0px ${px(10)}px 0px rgba(0,0,0,0.25)` } as never]}
      >
        <Img src={adv('qdori-lab.png')} x={40} y={50} w={250} h={250} fit="contain" label="큐돌이" />
        <Abs x={330} y={56} w={800}>
          <T size={44} lines={4}>
            {text}
          </T>
        </Abs>
      </Abs>
      <Abs x={410} y={286}>
        <Tag label="수요일에 나눈 이야기" bg={A.purple500} size={26} border />
      </Abs>
      <CenterRow y={740}>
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
        <SecondaryButton label="다른 걸 만들래" tone="orange" icon={adv('icon-mic-purple.svg')} onPress={() => api.go('other')} />
      </CenterRow>
    </>
  );
}

/** FRI-03 · 05 · 06 설계 노트 한 칸씩 묻는다. 말하기 · 설계 노트에 쓰기 · 도와줘. 큐돌이가 대답을 듣고 다음 질문을 아이 말에 맞춰 바꾼다. */
function DesignAsk({ api, index }: { api: SceneApi; index: number }) {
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
  const text = api.notice ?? api.reply?.text ?? api.designPrompts[index];
  return (
    <>
      <LabBackground />
      <DesignPanel answers={api.answers} active={index} />
      {said ? (
        <Abs x={1010} y={210} w={780}>
          <ChildBubble text={said} />
        </Abs>
      ) : null}
      <Abs x={630} y={said ? 420 : 210} w={1160}>
        <Bubble speaker="qdori" text={text} tail="none" />
      </Abs>
      {filled ? (
        <CenterRow y={918}>
          <SecondaryButton
            label={api.listening ? '다 말했어' : api.busy ? '생각하는 중…' : '더 말할래'}
            tone="purple"
            icon={adv('icon-mic-purple.svg')}
            onPress={() => api.mic(take)}
          />
          <SecondaryButton label={index === 2 ? '설계 노트 보기' : '다음 질문'} tone="orange" icon={adv('check-purple.svg')} onPress={() => api.go()} />
        </CenterRow>
      ) : (
        <MicPrompt x={888} y={600} listening={api.listening} busy={api.busy} onPress={() => api.mic(take)} />
      )}
      <NoteButton
        count={designFilled(api.answers)}
        onPress={() => api.write(api.designPrompts[index].replace(/\n/g, ' '), take, designValue(api.answers, index))}
      />
      <HelpBuddy lab onPress={() => api.go('help')} />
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
  return (
    <>
      <LabBackground />
      <DesignPanel answers={api.answers} active={empty} />
      <Dim />
      <Abs
        x={250}
        y={190}
        w={1420}
        h={590}
        style={[{ backgroundColor: A.white, borderWidth: Math.max(2, px(6)), borderColor: A.purple500, borderRadius: px(48) }, { boxShadow: `0px ${px(10)}px 0px rgba(0,0,0,0.25)` } as never]}
      >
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
      <CenterRow y={830}>
        <SecondaryButton label="내가 말할래" tone="purple" icon={adv('icon-mic-purple.svg')} onPress={() => api.go('talk')} />
        {empty === 0 ? (
          <SecondaryButton label="다른 그림 보기" tone="orange" icon={adv('icon-refresh-orange.svg')} onPress={() => setMore((value) => !value)} />
        ) : null}
      </CenterRow>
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
      <DesignPanel answers={api.answers} active={-1} />
      <Dim />
      <Abs
        x={330}
        y={200}
        w={1260}
        h={600}
        style={[{ backgroundColor: A.ivory, borderWidth: Math.max(2, px(6)), borderColor: A.purple500, borderRadius: px(48) }, { boxShadow: `0px ${px(10)}px 0px rgba(0,0,0,0.25)` } as never]}
      >
        {Array.from({ length: 11 }, (_, index) => (
          <View
            key={index}
            style={{ position: 'absolute', top: px(-22), left: px(140 + index * 90), width: px(28), height: px(48), borderRadius: px(14), borderWidth: Math.max(1.5, px(5)), borderColor: A.purple200, backgroundColor: A.white }}
          />
        ))}
        <Abs x={64} y={48} w={1130}>
          <T size={44}>{`${api.childName} 대원의 여름 설계 노트`}</T>
        </Abs>
        <Abs x={64} y={540} w={1130}>
          <T size={26} weight="b" color={A.purple600} lines={2}>
            {api.answers.work?.summary || (api.work.summary === 'loading' ? '큐돌이가 설계 노트를 정리하고 있어…' : '')}
          </T>
        </Abs>
        <Abs x={64} y={144} w={500} h={390} style={{ backgroundColor: A.purple50, borderRadius: px(36), overflow: 'hidden' }}>
          <Img src={adv('summer-pool.svg')} x={50} y={75 - 39} w={400} h={261.7} fit="contain" />
        </Abs>
        {DESIGN_QUESTIONS.map((question, index) => (
          <View key={question}>
            <Img src={adv('step-check.svg')} x={614} y={188 + index * 132} w={40} h={40} />
            <Abs x={678} y={152 + index * 132} w={520}>
              <T size={26} weight="b" color={A.neutral700}>
                {question}
              </T>
            </Abs>
            <Abs x={678} y={190 + index * 132} w={520}>
              <T size={38} lines={1} color={note[index] ? A.neutral900 : A.neutral400}>
                {note[index] || '아직 비어 있어'}
              </T>
            </Abs>
          </View>
        ))}
      </Abs>
      <CenterRow y={850}>
        <SecondaryButton label="고칠래" tone="orange" icon={adv('icon-pencil-orange.svg')} onPress={() => api.go('edit')} />
        <PrimaryCta label="만들어 줘!" onPress={() => api.go()} />
      </CenterRow>
    </>
  );
}

/** FRI-09 큐돌이가 그리는 중. 저절로 넘어간다. */
function Fri09({ api }: { api: SceneApi }) {
  const px = usePx();
  const drawn = api.work.image === 'done';
  const steps: { label: string; state: 'done' | 'now' | 'next' }[] = [
    { label: '설계 노트 정리', state: 'done' },
    { label: '여름 그리기', state: drawn ? 'done' : 'now' },
    { label: '트럭에 싣기', state: drawn ? 'now' : 'next' },
  ];
  return (
    <>
      <View style={[StyleSheet.absoluteFill, { backgroundColor: A.sky100 }]} />
      {[1500, 1180, 860, 560].map((size, index) => (
        <View
          key={size}
          style={{ position: 'absolute', left: px(960 - size / 2), top: px(500 - size / 2), width: px(size), height: px(size), borderRadius: px(size / 2), backgroundColor: index % 2 === 0 ? '#eaf6ff' : A.white, opacity: 0.8 }}
        />
      ))}
      <Title title="여름을 만들고 있어!" />
      <Img src={adv('shadow-wide.svg')} x={750} y={700} w={421} h={108} />
      <Img src={adv('qdori-lab.png')} x={790} y={330} w={340} h={440} fit="contain" label="큐돌이" />
      <Abs x={260} y={820} w={1400}>
        <T size={26} weight="b" color={A.neutral800} align="center">{`큐돌이가 ${api.childName} 대원의 설계 노트로 여름을 그리는 중이야.`}</T>
      </Abs>
      <CenterRow y={930} gap={20}>
        {steps.map((step, index) => (
          <View key={step.label} style={[stageStyles.row, { gap: px(20) }]}>
            {index > 0 ? <View style={{ width: px(60), height: Math.max(1, px(3)), backgroundColor: A.purple200 }} /> : null}
            <View style={[stageStyles.row, { gap: px(10) }]}>
              <View
                style={[
                  stageStyles.center,
                  { width: px(44), height: px(44), borderRadius: px(22), backgroundColor: step.state === 'next' ? A.neutral200 : A.purple500 },
                ]}
              >
                <T size={24} color={step.state === 'next' ? A.neutral600 : A.white} lh={1.2}>
                  {step.state === 'done' ? '✓' : step.state === 'now' ? '…' : '3'}
                </T>
              </View>
              <T size={28} weight={step.state === 'now' ? 'eb' : 'b'} color={step.state === 'next' ? A.neutral600 : A.neutral900}>
                {step.label}
              </T>
            </View>
          </View>
        ))}
      </CenterRow>
    </>
  );
}

function WhiteStage() {
  const px = usePx();
  return (
    <>
      <View style={[StyleSheet.absoluteFill, { backgroundColor: A.white }]} />
      <View style={{ position: 'absolute', left: 0, top: px(680), width: px(1920), height: px(400), backgroundImage: 'linear-gradient(180deg, #ffffff 0%, #ece8f0 100%)' } as never} />
    </>
  );
}

/** FRI-10 · 13 배달 트럭 앞의 동글이. 트럭 원화가 아직 없어 작품 그림을 가운데에 둔다. */
function Delivery({ api, subtitle, tag, cta }: { api: SceneApi; subtitle: string; tag?: boolean; cta?: boolean }) {
  return (
    <>
      <WhiteStage />
      {tag ? (
        <Abs x={0} y={98} w={1920} pointerEvents="none" style={{ alignItems: 'center' }}>
          <Tag label={`빵빵! ${familiarName(api.childName)}의 여름 배달소`} bg={A.purple500} size={36} />
        </Abs>
      ) : null}
      <Img src={workImage(api.answers)} x={660} y={190} w={600} h={520} fit="contain" label={workTitle(api.answers)} />
      <Img src={adv('donggle-wave.png')} x={1240} y={360} w={460} h={420} fit="contain" label="동글이" />
      <SubtitleBar text={subtitle} y={cta ? 740 : 811} />
      {cta ? (
        <CenterRow y={930}>
          <PrimaryCta label="동글이의 사진첩 보기" onPress={() => api.go()} />
        </CenterRow>
      ) : (
        <HelpBuddy glow label={null} onPress={() => api.go()} />
      )}
    </>
  );
}

/** FRI-13 동글이가 받은 여름을 보고 이야기를 이어 간다. 뒷이야기는 아이 설계 노트로 만든 문장이다. */
function Fri13({ api }: { api: SceneApi }) {
  const line = api.answers.work?.aftertale?.trim() || api.answers.work?.reaction?.trim();
  useOnce(() => {
    if (line) api.speak(line, 'friend');
  });
  return <Delivery api={api} subtitle={line ? `“${line}”` : '“와, 이게 내가 받은 여름이야? 정말 신난다!”'} cta />;
}

/** FRI-11 트럭 문이 열리고 작품이 나온다. */
function Fri11({ api }: { api: SceneApi }) {
  return (
    <>
      <WhiteStage />
      <Abs x={0} y={98} w={1920} pointerEvents="none" style={{ alignItems: 'center' }}>
        <Tag label={workTitle(api.answers)} bg={A.purple500} size={36} />
      </Abs>
      <Img src={workImage(api.answers)} x={560} y={200} w={800} h={580} fit="contain" label={workTitle(api.answers)} />
      <SubtitleBar text="동글이에게 특별한 여름 배달 왔습니다!" speaker={null} />
      <HelpBuddy glow label={null} onPress={() => api.go()} />
    </>
  );
}

/** FRI-14 동글이 트럭의 사진 두 장. */
function Fri14({ api }: { api: SceneApi }) {
  const px = usePx();
  return (
    <>
      <View style={[StyleSheet.absoluteFill, { backgroundColor: A.sky200 }]} />
      {Array.from({ length: 9 }, (_, index) => (
        <View key={index} style={{ position: 'absolute', left: 0, top: px(120 * index + 60), width: px(1920), height: Math.max(1, px(4)), backgroundColor: 'rgba(255,255,255,0.4)' }} />
      ))}
      <Title title="동글이의 트럭에 사진이 두 장!" />
      <Abs x={220} y={250}>
        <PhotoCard src={adv('photo-winter-delivered.png')} w={640} h={480} inner={{ x: -213, y: 0, w: 853.3, h: 480 }} caption="동글이가 선물한 겨울" rotate={-3} />
      </Abs>
      <Abs x={1012} y={250}>
        <PhotoCard src={workImage(api.answers)} w={640} h={480} caption={`${familiarName(api.childName)}가 선물한 여름`} rotate={3} />
      </Abs>
      <CenterRow y={930}>
        <PrimaryCta label="다 봤어!" onPress={() => api.go()} />
      </CenterRow>
    </>
  );
}

/** FRI-15 모험록에 담겼다. 왼쪽은 만난 이야기, 오른쪽은 더한 이야기. */
function Fri15({ api }: { api: SceneApi }) {
  const px = usePx();
  const note = designNote(api.answers);
  const met = api.talk.question ?? api.talk.summer;
  const added = note[2] || note[1] || note[0];
  const page = (x: number, pill: string, pillBg: string, pillColor: string, title: string, image: ReactNode, quote: string) => (
    <Abs x={x} y={10} w={702} h={636} style={{ backgroundColor: '#fffcf4', borderRadius: px(32), padding: px(34), gap: px(16) }}>
      <View style={{ alignSelf: 'flex-start', backgroundColor: pillBg, borderRadius: px(30), paddingHorizontal: px(22), paddingVertical: px(6) }}>
        <T size={24} color={pillColor}>
          {pill}
        </T>
      </View>
      <T size={38}>{title}</T>
      {image}
      {quote ? (
        <T size={28} weight="b" color={A.neutral700} lines={2}>
          {quote}
        </T>
      ) : null}
    </Abs>
  );
  return (
    <>
      <View style={[StyleSheet.absoluteFill, { backgroundColor: A.purple100 }]} />
      <Title title="모험록에 담겼어!" />
      <Abs x={230} y={206} w={1460} h={680} style={{ backgroundColor: '#6851b6', borderRadius: px(42) }}>
        {page(
          28,
          '내가 만난 이야기',
          '#d8edff',
          '#226694',
          '눈사람은 여름에 뭘 할까?',
          <Crop src={adv('photo-birthday.png')} w={632} h={346} inner={{ x: 0, y: -380, w: 632, h: 790 }} radius={20} />,
          met ? `“${met}”` : '',
        )}
        {page(
          730,
          '내가 더한 이야기',
          '#ffdfd9',
          '#af3f4a',
          workTitle(api.answers),
          <Crop src={workImage(api.answers)} w={632} h={346} inner={{ x: 0, y: -60, w: 632, h: 466 }} radius={20} />,
          added ? `“${added}”` : '',
        )}
        <View style={{ position: 'absolute', left: px(700), top: px(10), width: px(60), height: px(636), backgroundImage: 'linear-gradient(90deg, rgba(0,0,0,0) 0%, rgba(0,0,0,0.12) 50%, rgba(0,0,0,0) 100%)' } as never} />
      </Abs>
      <CenterRow y={932}>
        <PrimaryCta label="모험 마치기" onPress={() => api.go()} />
      </CenterRow>
    </>
  );
}
