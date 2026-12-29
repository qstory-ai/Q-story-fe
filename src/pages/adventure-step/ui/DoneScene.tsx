import { Image, StyleSheet, View } from 'react-native';

import { ADVENTURE_DAY, ADVENTURE_STEPS, adventureOrdinal } from '@/entities/winter-order';

import { DONE_COPY } from '../model/flow';
import type { SceneApi } from './scene-kit';
import { A, Abs, adv, CenterRow, Img, PrimaryCta, stageStyles, T, Title, usePx } from './stage';

/**
 * 요일 모험 완료(시안 MON-17 · WED-13 · FRI-16).
 * 아래 모험 티켓에 이번 주 세 모험 도장을 찍는다. 방금 마친 모험은 늘 찍혀 있다.
 */
export function DoneScene({ api }: { api: SceneApi }) {
  const px = usePx();
  const copy = DONE_COPY[api.step];
  const done = new Set([...api.doneSteps, api.step]);
  const ticketY = api.step === 'TALK' ? 628 : 620;
  return (
    <>
      <View style={[StyleSheet.absoluteFill, { backgroundColor: A.yellow50 }]} />
      <Title title={copy.title} subtitle={copy.subtitle} />
      <Img src={adv('shadow.svg')} x={856} y={560} w={208} h={60} />
      <Img src={adv('qdori-celebrate.png')} x={760} y={210} w={400} h={400} fit="contain" label="큐돌이" />
      <Abs x={380} y={ticketY} w={1160} h={248} style={[stageStyles.row, { borderRadius: px(36), overflow: 'hidden', backgroundColor: A.white }, { boxShadow: `0px ${px(10)}px ${px(12)}px rgba(38, 33, 46, 0.16)` } as never]}>
        <View style={[stageStyles.center, { width: px(268), alignSelf: 'stretch', backgroundColor: A.pink800, gap: px(4) }]}>
          <T size={30} color={A.pink100}>{`${api.week}주차`}</T>
          <T size={40} color={A.white}>
            {`${adventureOrdinal(api.week)}\n모험`}
          </T>
        </View>
        <Image source={{ uri: adv('ticket-perf.svg') }} style={{ width: px(12), alignSelf: 'stretch' }} resizeMode="repeat" />
        {ADVENTURE_STEPS.map((step, index) => (
          <View key={step} style={{ position: 'absolute', left: px(300 - 42 + 284 * index), top: px(24), width: px(220), alignItems: 'center', gap: px(10) }}>
            <View style={{ width: px(136), height: px(136) }}>
              {done.has(step) ? (
                <>
                  <Image source={{ uri: adv('stamp-outer.svg') }} style={{ position: 'absolute', left: px(-1.7), top: px(-1.7), width: px(139.4), height: px(139.4) }} />
                  <Image source={{ uri: adv('stamp-inner.svg') }} style={{ position: 'absolute', left: px(8.3), top: px(8.3), width: px(119.4), height: px(119.4) }} />
                  <Image source={{ uri: adv('ticket-stamp-check.svg') }} style={{ position: 'absolute', left: px(26), top: px(26), width: px(84), height: px(84) }} />
                </>
              ) : (
                <View style={{ width: px(136), height: px(136), borderRadius: px(68), borderWidth: Math.max(1.5, px(4)), borderStyle: 'dashed', borderColor: A.neutral300 }} />
              )}
            </View>
            <T size={28} weight="b" color={done.has(step) ? A.neutral900 : A.neutral600}>
              {ADVENTURE_DAY[step].title}
            </T>
          </View>
        ))}
      </Abs>
      <CenterRow y={918}>
        <PrimaryCta label="홈으로 가기" onPress={api.home} />
      </CenterRow>
    </>
  );
}
