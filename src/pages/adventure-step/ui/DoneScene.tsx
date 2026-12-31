import { StyleSheet, View } from 'react-native';

import { DONE_COPY } from '../model/flow';
import { AdventureTicket, type SceneApi } from './scene-kit';
import { A, Abs, adv, CenterRow, Img, PrimaryCta, SecondaryButton, T, Title } from './stage';

// 시안 바탕: MON-17 yellow100, WED-13 pink100(#ffe0e8), FRI-16 sky100(#ddf1ff).
const DONE_BG: Record<SceneApi['step'], string> = { READ: A.yellow100, TALK: A.pink100, CREATE: A.sky100 };

/**
 * 요일 모험 완료(시안 MON-17 · WED-13 · FRI-16).
 * 아래 모험 티켓(공용 컴포넌트)에 이번 주 세 모험 도장을 찍는다. 방금 마친 모험은 늘 찍혀 있다.
 */
export function DoneScene({ api }: { api: SceneApi }) {
  const copy = DONE_COPY[api.step];
  const done = new Set([...api.doneSteps, api.step]);
  // 시안 티켓 y는 MON-17 620, WED-13 · FRI-16 628이다.
  const ticketY = api.step === 'READ' ? 620 : 628;
  const background = DONE_BG[api.step];
  return (
    <>
      <View style={[StyleSheet.absoluteFill, { backgroundColor: background }]} />
      <Title title={api.step === 'CREATE' ? `${api.childName} 대원, ${copy.title}` : copy.title} subtitle={copy.subtitle} />
      <Img src={adv('shadow.svg')} x={856} y={560} w={208} h={60} />
      <Img src={adv('qdori-celebrate.png')} x={760} y={210} w={400} h={400} fit="contain" label="큐돌이" />
      <AdventureTicket x={380} y={ticketY} week={api.week} done={done} />
      {api.step === 'CREATE' ? <BookActions api={api} /> : (
        <CenterRow y={918}>
          <PrimaryCta label="홈으로 가기" onPress={api.home} />
        </CenterRow>
      )}
    </>
  );
}

// 금요일은 작품을 모험록에 담는 저장 상태에 따라 안내를 바꾼다. 담는 중에도 홈으로 나갈 수 있다.
const SAVE_NOTE: Record<SceneApi['save'], string | null> = {
  idle: null,
  saving: '모험록에 작품을 담고 있어. 먼저 홈에 가도 괜찮아!',
  saved: null,
  failed: '모험록에 담지 못했어. 다시 담아 볼까?',
};

function BookActions({ api }: { api: SceneApi }) {
  const note = SAVE_NOTE[api.save];
  return (
    <>
      {note ? (
        <Abs x={360} y={860} w={1200} pointerEvents="none">
          <T size={28} weight="b" color={A.neutral700} align="center">
            {note}
          </T>
        </Abs>
      ) : null}
      <CenterRow y={918}>
        {api.save === 'saved' ? (
          <>
            <SecondaryButton label="홈으로 가기" onPress={api.home} />
            <PrimaryCta label="모험록 보기" onPress={api.openBook} />
          </>
        ) : api.save === 'failed' ? (
          <>
            <SecondaryButton label="홈으로 가기" onPress={api.home} />
            <PrimaryCta label="다시 담기" onPress={api.retrySave} />
          </>
        ) : (
          <PrimaryCta label="홈으로 가기" onPress={api.home} />
        )}
      </CenterRow>
    </>
  );
}

/**
 * 그 주 그림책이 아직 정해지지 않은 주(서버 일정의 storyId가 null). 모험 대본이 1주차 그림책 기준이라
 * 다른 주에 그대로 틀면 지난주 이야기가 나온다. 그래서 장면 대신 준비 중 안내만 보인다.
 */
export function PreparingScene({ api }: { api: SceneApi }) {
  return (
    <>
      <View style={[StyleSheet.absoluteFill, { backgroundColor: A.sky100 }]} />
      <Title title={`${api.week}주차 모험을 준비하고 있어요`} subtitle="그림책이 도착하면 바로 열어 줄게. 조금만 기다려 줘!" />
      <Img src={adv('shadow.svg')} x={856} y={560} w={208} h={60} />
      <Img src={adv('qdori-celebrate.png')} x={760} y={210} w={400} h={400} fit="contain" label="큐돌이" />
      <CenterRow y={918}>
        <PrimaryCta label="홈으로 가기" onPress={api.home} />
      </CenterRow>
    </>
  );
}
