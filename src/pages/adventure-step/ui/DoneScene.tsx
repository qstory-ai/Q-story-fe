import { StyleSheet, View } from 'react-native';

import { DONE_COPY } from '../model/flow';
import { AdventureTicket, type SceneApi } from './scene-kit';
import { A, adv, CenterRow, Img, PrimaryCta, Title } from './stage';

/**
 * 요일 모험 완료(시안 MON-17 · WED-13 · FRI-16).
 * 아래 모험 티켓(공용 컴포넌트)에 이번 주 세 모험 도장을 찍는다. 방금 마친 모험은 늘 찍혀 있다.
 */
export function DoneScene({ api }: { api: SceneApi }) {
  const copy = DONE_COPY[api.step];
  const done = new Set([...api.doneSteps, api.step]);
  const ticketY = api.step === 'TALK' ? 628 : 620;
  // MON-17 바탕은 yellow100. 수 · 금 완료 화면은 각자 시안에 맞출 때까지 예전 yellow50을 둔다.
  const background = api.step === 'READ' ? A.yellow100 : A.yellow50;
  return (
    <>
      <View style={[StyleSheet.absoluteFill, { backgroundColor: background }]} />
      <Title title={copy.title} subtitle={api.step === 'CREATE' ? `${copy.subtitle}, ${api.childName}!` : copy.subtitle} />
      <Img src={adv('shadow.svg')} x={856} y={560} w={208} h={60} />
      <Img src={adv('qdori-celebrate.png')} x={760} y={210} w={400} h={400} fit="contain" label="큐돌이" />
      <AdventureTicket x={380} y={ticketY} week={api.week} done={done} />
      <CenterRow y={918}>
        <PrimaryCta label="홈으로 가기" onPress={api.home} />
      </CenterRow>
    </>
  );
}
