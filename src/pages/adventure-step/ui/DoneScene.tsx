import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { DONE_COPY } from '../model/flow';
import { BookSpread } from './CreateScenes';
import { AdventureTicket, EnvelopeBackground, type SceneApi } from './scene-kit';
import { A, Abs, adv, CenterRow, Img, PrimaryCta, Scaled, SecondaryButton, T, Title } from './stage';

// 시안 바탕: MON-17은 편지 무늬(2026-12 수정), WED-13은 pink100(#ffe0e8).
const DONE_BG: Record<'TALK', string> = { TALK: A.pink100 };

/**
 * 요일 모험 완료(시안 MON-17 · WED-13). 금요일은 CreateDone(FRI-15 · 16 · 16A)이 그린다.
 * 아래 모험 티켓(공용 컴포넌트)에 이번 주 세 모험 도장을 찍는다. 방금 마친 모험은 늘 찍혀 있다.
 */
export function DoneScene({ api }: { api: SceneApi }) {
  if (api.step === 'CREATE') return <CreateDone api={api} />;
  const copy = DONE_COPY[api.step];
  const done = new Set([...api.doneSteps, api.step]);
  // 시안 티켓 y는 MON-17 620, WED-13 · FRI-16 628이다.
  const ticketY = api.step === 'READ' ? 620 : 628;
  return (
    <>
      {api.step === 'READ' ? <EnvelopeBackground /> : <View style={[StyleSheet.absoluteFill, { backgroundColor: DONE_BG.TALK }]} />}
      <Title title={copy.title} subtitle={copy.subtitle} />
      <Img src={adv('shadow.svg')} x={856} y={560} w={208} h={60} />
      <Img src={adv('qdori-celebrate.png')} x={760} y={210} w={400} h={400} fit="contain" label="큐돌이" />
      <AdventureTicket x={380} y={ticketY} week={api.week} done={done} />
      <CenterRow y={918}>
        <PrimaryCta label="홈으로 가기" onPress={api.home} />
      </CenterRow>
    </>
  );
}

/**
 * 금요일 모험 완료. 먼저 모험 티켓(FRI-15)을 보여 주고, 다음으로를 누르면 모험록 상태를 알려 준다.
 * 모험록에 담겼으면 책 미리보기와 펼쳐보기(FRI-16), 담는 중이면 기다리는 안내(FRI-16A)가 나온다.
 * 어느 쪽이든 홈으로 나갈 수 있다. 담지 못했으면 다시 담기를 권한다.
 * 책 미리보기 왼쪽 면 새 시안은 아직 확정 전이라 FRI-15 모험록 면을 줄여서 쓴다.
 */
function CreateDone({ api }: { api: SceneApi }) {
  const [phase, setPhase] = useState<'ticket' | 'book'>('ticket');
  const copy = DONE_COPY.CREATE;
  const done = new Set([...api.doneSteps, api.step]);
  if (phase === 'ticket') {
    return (
      <>
        <EnvelopeBackground />
        <Title title={`${api.childName} 대원, ${copy.title}`} subtitle={copy.subtitle} />
        <Img src={adv('shadow.svg')} x={856} y={560} w={208} h={60} />
        <Img src={adv('qdori-celebrate.png')} x={760} y={210} w={400} h={400} fit="contain" label="큐돌이" />
        <AdventureTicket x={380} y={628} week={api.week} done={done} />
        <CenterRow y={918}>
          <PrimaryCta label="다음으로" onPress={() => setPhase('book')} />
        </CenterRow>
      </>
    );
  }
  if (api.save === 'saved') {
    return (
      <>
        <EnvelopeBackground />
        <Title title="첫 번째 이야기가 완성됐어!" subtitle={`${api.childName} 대원, ${copy.title} ${copy.subtitle}`} />
        {/* 1460×680 모험록 면을 0.64배(934.4 너비)로 줄여 시안 책 자리(493, 254 · 높이 560.64) 가운데에 둔다. */}
        <Scaled x={493} y={254 + (560.64 - 680 * 0.64) / 2} scale={0.64}>
          <BookSpread api={api} />
        </Scaled>
        <CaptionLine text="우리가 함께한 이야기를 읽어 볼까?" />
        <CenterRow y={922}>
          <SecondaryButton label="홈으로 돌아가기" tone="white" onPress={api.home} />
          <PrimaryCta label="모험록 펼쳐보기" onPress={api.openBook} />
        </CenterRow>
      </>
    );
  }
  const failed = api.save === 'failed';
  return (
    <>
      <EnvelopeBackground />
      <Title title={failed ? '모험록에 담지 못했어' : '큐돌이가 이야기를 책으로 만들고 있어!'} subtitle={failed ? '다시 담아 볼까?' : undefined} />
      <Img src={adv('shadow.svg')} x={856} y={657} w={208} h={60} />
      <Img src={adv('qdori-celebrate.png')} x={760} y={307} w={400} h={400} fit="contain" label="큐돌이" />
      <CaptionLine text={failed ? '작품은 그대로 있어. 한 번 더 담으면 서재에서 만날 수 있어!' : '완성되면 서재에서 만날 수 있어!'} />
      <CenterRow y={922}>
        {failed ? (
          <>
            <SecondaryButton label="홈으로 돌아가기" tone="white" onPress={api.home} />
            <PrimaryCta label="다시 담기" onPress={api.retrySave} />
          </>
        ) : (
          <PrimaryCta label="홈으로 돌아가기" onPress={api.home} />
        )}
      </CenterRow>
    </>
  );
}

function CaptionLine({ text }: { text: string }) {
  return (
    <Abs x={0} y={836} w={1920} pointerEvents="none">
      <T size={36} color={A.neutral900} align="center">
        {text}
      </T>
    </Abs>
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
