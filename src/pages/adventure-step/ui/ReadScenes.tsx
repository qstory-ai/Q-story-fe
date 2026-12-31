import { useState } from 'react';
import { View } from 'react-native';

import type { ReadScreen } from '../model/flow';
import { READING_QUESTIONS } from '../model/reading';
import { ReadingQuestion, ReadingScene, READING_STORY_ID } from './ReadingScenes';
import { SunburstBackground, type SceneApi } from './scene-kit';
import { A, Abs, adv, Background, Bubble, CenterRow, Crop, Img, MicPrompt, PhotoCard, PrimaryCta, SecondaryButton, T, Title, usePx } from './stage';

/** 월요일 그림책 세계(시안 MON-01 · 02 · 05 · 06 · 07 · 10 · 13 · 16). */
export function ReadScene({ screen, api }: { screen: ReadScreen; api: SceneApi }) {
  switch (screen) {
    case 'mon-01':
      return <Mon01 api={api} />;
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
    const scene = '그림책 표지를 보며';
    api.patch({ turns: [...(api.answers.turns ?? []), { scene, from: 'guide', text: '눈사람은 왜 빨간 양동이를 쓰고 있을까?' }, { scene, from: 'child', text: value }] });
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

/** MON-16 책을 다 읽고 돌아오면 동글이 사진이 와 있다. 수요일 예고. */
function Mon16({ api }: { api: SceneApi }) {
  return (
    <>
      <SunburstBackground />
      <Title title="동글이가 사진을 보내왔어!" />
      <Abs x={189.25} y={263.2} w={748}>
        <PhotoCard src={adv('photo-birthday.png')} w={700} h={470} inner={{ x: 0, y: -377.7, w: 700, h: 875.3 }} caption="여름이 생일날" rotate={-4} />
      </Abs>
      <Abs x={1010} y={280} w={780}>
        <Bubble speaker="qdori" text={'꼭 물어보고 싶은 게 있대!\n수요일에 비밀 우체국에서\n같이 편지를 열어 보자.'} />
      </Abs>
      <Img src={adv('qdori-curious.png')} x={1210} y={600} w={370} h={370} fit="contain" label="큐돌이" />
      <CenterRow y={930}>
        <PrimaryCta label="수요일에 만나!" onPress={() => api.go()} />
      </CenterRow>
    </>
  );
}
