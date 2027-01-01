import { useState } from 'react';
import { View } from 'react-native';

import type { ReadScreen } from '../model/flow';
import { READING_QUESTIONS, withAnswer } from '../model/reading';
import { ReadingQuestion, ReadingScene, READING_STORY_ID } from './ReadingScenes';
import { Envelope, EnvelopeBackground, type SceneApi } from './scene-kit';
import { A, Abs, adv, Background, Bubble, CenterRow, Crop, Img, MicPrompt, PrimaryCta, SecondaryButton, T, Title, usePx } from './stage';

/** 월요일 그림책 세계(시안 MON-01 · 01A · 01B · 02 · 05 · 06 · 07 · 10 · 13 · 16). */
export function ReadScene({ screen, api }: { screen: ReadScreen; api: SceneApi }) {
  switch (screen) {
    case 'mon-01':
      return <Mon01 api={api} />;
    case 'mon-01a':
      return <Mon01Greet api={api} text={GREETINGS[0]} cta="좋아!" />;
    case 'mon-01b':
      return <Mon01Greet api={api} text={GREETINGS[1]} cta="표지 보러 가기" />;
    case 'mon-02':
      return <Mon02 api={api} />;
    case 'mon-05':
      return <Mon05 api={api} />;
    case 'mon-06':
    case 'mon-10':
    case 'mon-14':
      return <ReadingScene key={screen} screen={screen} api={api} />;
    case 'mon-07':
    case 'mon-13':
      return <ReadingQuestion key={screen} screen={screen} text={READING_QUESTIONS[screen]} api={api} />;
    case 'mon-16':
      return <Mon16 api={api} />;
  }
}

/** MON-01 숲 입구 간판. */
function Mon01({ api }: { api: SceneApi }) {
  return (
    <>
      <Background src={adv('mon-bg-forest.png')} blur={5} />
      <Img src={adv('mon-sign.png')} x={560} y={0} w={800} h={720} fit="contain" label="그림책 세계" />
      <CenterRow y={940}>
        <PrimaryCta label="모험 떠나기" onPress={() => api.go()} />
      </CenterRow>
    </>
  );
}

/** MON-01A · 01B 큐돌이 첫인사. 시안 그대로 줄을 나눈다. */
const GREETINGS = [
  '안녕! 나는 그림책 모험대의\n대장, 큐돌이야! 그림책 친구들을\n만나고, 이야기도 만들어 보자.',
  '그런데 오늘 만날 친구는\n조금 특별해. 겨울보다 여름에\n더 바쁜 눈사람이래!',
] as const;

/** MON-01A · 01B. 흐린 숲 위에 큐돌이 말풍선(590, 200 · 780 너비)과 축하 큐돌이(770, 556 · 370). */
function Mon01Greet({ api, text, cta }: { api: SceneApi; text: string; cta: string }) {
  return (
    <>
      <Background src={adv('mon-bg-forest.png')} blur={5} />
      <Abs x={590} y={200} w={780}>
        <Bubble speaker="qdori" text={text} tailX={330} />
      </Abs>
      <Img src={adv('qdori-celebrate.png')} x={770} y={556} w={370} h={370} fit="contain" label="큐돌이" />
      <CenterRow y={940}>
        <PrimaryCta label={cta} onPress={() => api.go()} />
      </CenterRow>
    </>
  );
}

/** MON-02 표지 보고 상상하기. 말하기 · 글로 쓰기 · 도와줘 · 책 읽으러 가기. */
function Mon02({ api }: { api: SceneApi }) {
  const px = usePx();
  const [hint, setHint] = useState(false);
  const text = api.notice
    ? api.notice
    : api.answers.cover
      ? `“${api.answers.cover}”\n멋진 생각이야! 책에서 확인해 보자.`
      : hint
        ? '양동이 안에 뭐가 들었을까?\n여름이랑 무슨 상관일까?'
        : '저 눈사람은 왜 빨간 양동이를\n쓰고 있을까?';
  // 표지 상상은 맞고 틀린 게 없어 서버에 묻지 않고 바로 받아 준다. 한 말은 모험 기록(turns)에 남는다.
  const take = (value: string) => {
    api.setAnswer('cover', value);
    api.patch({ turns: withAnswer(api.answers.turns, '그림책 표지를 보며', '눈사람은 왜 빨간 양동이를 쓰고 있을까?', value) });
  };
  return (
    <>
      <Background src={adv('mon-bg-room.png')} blur={2.5} />
      {/* 그림책 표지 528×704 */}
      <Abs
        x={1130}
        y={170}
        w={528}
        h={704}
        style={[
          { borderRadius: px(12), overflow: 'hidden', backgroundColor: A.sky700 },
          { boxShadow: `0px ${px(10)}px ${px(24)}px rgba(38, 33, 46, 0.16)` } as never,
        ]}
      >
        <Crop src={adv('cover-week1.png')} w={528} h={704} inner={{ x: -21.3, y: 0, w: 570.6, h: 704 }} />
        <View style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: px(18), backgroundColor: A.neutral900, opacity: 0.18 }} />
        <View style={{ position: 'absolute', left: px(48.5), top: px(69.9), width: px(347) }} dataSet={{ hand: 'true' }}>
          <T size={70} weight="b" lh={1}>
            {'눈사람은 \n여름에 뭘 할까?'}
          </T>
        </View>
      </Abs>
      <Abs x={150} y={215} w={760}>
        <Bubble speaker="qdori" text={text} noName tailX={300} paddingY={40} />
      </Abs>
      <Img src={adv('shadow.svg')} x={270} y={886} w={208} h={60} />
      <Img src={adv('qdori-curious.png')} x={90} y={427} w={589} h={589} fit="contain" label="큐돌이" />
      <MicPrompt x={773} y={560} listening={api.listening} busy={api.busy} onPress={() => api.mic(take)} />
      <CenterRow y={930}>
        <SecondaryButton label="글로 쓰기" tone="purple" icon={adv('icon-pencil.svg')} onPress={() => api.write('눈사람은 왜 빨간 양동이를 쓰고 있을까?', take, api.answers.cover)} />
        <SecondaryButton label="도와줘!" tone="white" onPress={() => setHint(true)} />
        <SecondaryButton label="책 읽으러 가기" tone="orange" icon={adv('icon-book-orange.svg')} onPress={() => api.go()} />
      </CenterRow>
    </>
  );
}

/**
 * MON-05 책 읽기 전 활동 완료. 책 읽기를 누르면 모험 무대 안 독서(MON-06)로 간다.
 * 시안은 1주차 동화(눈사람은 여름에 뭘 할까?)만 그렸다. 다른 주 동화는 예전처럼 동화 플레이어에서 읽는다.
 */
function Mon05({ api }: { api: SceneApi }) {
  const px = usePx();
  return (
    <>
      <View style={{ position: 'absolute', left: 0, top: 0, width: px(1920), height: px(1080), backgroundColor: A.yellow100 }} />
      <Img src={adv('mon05-bg.png')} x={0} y={55} w={1920} h={1080} />
      <Abs x={360} y={100} w={1200} pointerEvents="none">
        <T size={56} lh={1.2} align="center">
          책 읽기 전 활동 완료
        </T>
      </Abs>
      <Img src={adv('sparkle-dot-13.svg')} x={133} y={160} w={13.53} h={13.53} />
      <Img src={adv('sparkle-dot-4.svg')} x={11} y={547} w={4.27} h={4.27} />
      <Img src={adv('shadow-wide.svg')} x={816} y={636} w={288} h={158} />
      <Img src={adv('qdori-celebrate.png')} x={649} y={238} w={640} h={640} fit="contain" label="큐돌이" />
      <Abs x={360} y={831} w={1200} pointerEvents="none">
        <T size={26} weight="b" color={A.neutral900} align="center">
          상상한 이야기가 맞는지 책에서 확인해 볼까요?
        </T>
      </Abs>
      <CenterRow y={910}>
        <PrimaryCta label="책 읽기" onPress={() => ((api.storyId ?? READING_STORY_ID) === READING_STORY_ID ? api.go() : api.readBook())} />
      </CenterRow>
    </>
  );
}

/**
 * MON-16 책을 다 읽고 돌아오면 동글이 편지가 와 있다(기획서 3-4).
 * 봉투는 닫힌 채로 둔다. 편지 내용은 모험 2(WED-01 ~ 03)에서 처음 읽는다.
 */
function Mon16({ api }: { api: SceneApi }) {
  return (
    <>
      <EnvelopeBackground />
      <Title title="동글이에게서 편지가 왔어!" />
      <Envelope x={118} y={327.5} childName={api.childName} />
      <Abs x={1012} y={361.5} w={780}>
        <Bubble speaker="qdori" tail="none" text={`어? ${api.childName} 대원 앞으로 편지가 왔어\n보낸 친구는 동글이네.\n무슨 이야기가 담겨 있을까?\n다음 모험에서 같이 열어 보자!`} />
      </Abs>
      <CenterRow y={930}>
        <PrimaryCta label="다음 모험에서 만나!" onPress={() => api.go()} />
      </CenterRow>
    </>
  );
}
