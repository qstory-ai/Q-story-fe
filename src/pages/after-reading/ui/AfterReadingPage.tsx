import { useEffect, useMemo, useReducer, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocation, useNavigate, useParams } from 'react-router-dom';

import { useActivityParticipant } from '@/features/activity-participant';
import { useGuideVoice } from '@/features/narrate-story';
import { finishedActivities, useActivityExit, useGoHome } from '@/features/reading-flow';
import { KidBookMockup, KidPillButton, KidScope, KidWebIconButton, KidWebTopBar, kidAsset, kidColor, kidWebColor, useKidScale, useKidViewport } from '@/shared/ui';
import { qaPath, useQaSession, useQaCurrentStep } from '@/shared/qa';
import { primeResponseAudio } from '@/shared/lib';

import { STORY_IMAGE_ASSETS_BY_ID, afterReadingKinds, loadStoryPackage, useStoryEntryQuietly } from '@/entities/story';
import { pickCopy, useActivityContent, useActivityGuideVoice } from '@/entities/story-activity';
import { useTrialSession } from '@/entities/trial-session';

import { activityPath, activityToStart, afterReadingReducer, completedActivities, ctaLabel, returningAfterReadingState, visibleActivities } from '../model/flow';
import { afterReadingQaState } from '../model/qa';
import { COPY, activitiesFor, activityById, doneHomeLabel, doneVoiceLine } from '../model/script';
import { lastGeneratedArt, lastSceneArt } from '../model/scene-art';
import { ActivityCard } from './activity-card';
import { PauseOverlay } from './pause-overlay';

/**
 * 책을 다 읽은 뒤 독후활동으로 넘어가는 화면(피그마 「중-후 이동화면」 1196:7045).
 * 완료 인사 다음에 활동 고르기(02~05)가 나온다. 완료 인사는 12-21 개편 ACT-01을 따른다.
 * 마지막 장면 그림(없으면 표지)을 깐 바탕 위에 책 목업과 [독후활동 하러 가기] · [홈으로 돌아가기]가 든 흰 카드 하나다.
 * 이야기 정보는 표지 그림과 이 이야기에 열린 활동을 알려고 받는다. 못 받거나 서버가 정해 주지 않았으면 세 활동을 다 보여 준다.
 */
export function AfterReadingPage() {
  const qa = useQaSession();
  const { storyId } = useParams<{ storyId: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const exit = useActivityExit();
  const goHome = useGoHome(exit.home);
  const { k, border } = useKidScale();
  const { width } = useKidViewport();
  const narrow = width < 700;
  const compact = narrow;
  // 활동을 마치고 [다른 독후활동 하기]로 돌아오면 라우터 state에 마친 활동이 적혀 있다.
  const finished = useMemo(() => finishedActivities(location.state), [location.state]);
  const [state, dispatch] = useReducer(afterReadingReducer, qa, (session) => returningAfterReadingState(afterReadingQaState(session), finished));
  useQaCurrentStep('after', state.step === 'pick' ? state.selected ?? 'pick' : state.step);

  const goLibrary = () => navigate(exit.path);
  const picking = state.step === 'pick';
  const story = useStoryEntryQuietly(storyId);
  const sceneArt = useLastSceneArt(storyId);
  const allowed = afterReadingKinds(story);
  // 제목과 카드 글은 DB 활동 문구(PICK). 받기 전에는 기본 문구로 그린다.
  const content = useActivityContent(storyId);
  const copy = useMemo(() => pickCopy(content), [content]);
  const allActivities = useMemo(() => activitiesFor(copy), [copy]);
  const activities = visibleActivities(allActivities, allowed);
  // 체험에서 이미 끝낸 활동(결과물이 남은 것)은 카드에 완료 표시를 붙인다. 활동을 마치고 돌아오면 이 화면이 새로 열려 다시 센다.
  const trial = useTrialSession();
  const done = useMemo(() => new Set([...completedActivities(trial?.results() ?? []), ...finished]), [trial, finished]);
  const target = activityToStart(state, allowed, [...done]);
  // 고른 뒤에 목록이 도착해 그 활동이 닫힌 것으로 드러나면 바탕색도 되돌린다.
  const selected = state.selected && (!allowed || allowed.includes(state.selected)) ? activityById(state.selected, allActivities) : null;

  // 완료 인사 → 활동 고르기 → 고른 카드 설명을 화면에 맞춰 이어 읽는다.
  const participant = useActivityParticipant(location.search);
  const guideVoice = useActivityGuideVoice(storyId);
  const voiceLine = !picking ? doneVoiceLine(participant.name)
    : selected ? `${selected.title}. ${selected.lines.join(' ')}` : copy.pickSubtitle;
  useGuideVoice({
    storyId, speakerId: guideVoice, text: voiceLine,
    lineKey: `${state.step}:${selected?.id ?? ''}:${voiceLine}`,
    active: !state.paused,
  });

  const onCta = () => {
    primeResponseAudio();
    if (!picking) {
      dispatch({ type: 'openPicker' });
      return;
    }
    // 주소에 이야기 id가 없거나 열린 활동이 없으면 갈 곳이 없다. 서재로 돌려보낸다.
    if (!storyId || !target) {
      goLibrary();
      return;
    }
    navigate(qa ? qaPath(storyId, target) : activityPath(storyId, target, location.search), { state: location.state });
  };

  const titles = useMemo(() => Object.fromEntries(allActivities.map((activity) => [activity.id, activity.title])), [allActivities]);
  const ctaText = ctaLabel(state, allowed, copy, titles, [...done]);
  // 시안 TR-02: 왼쪽 주황 '오늘은 여기까지'(활동 나가기와 같은 곳, 체험은 마무리 화면), 오른쪽 보라 시작 버튼.
  const buttons = (
    <View style={[styles.buttons, { gap: compact ? 12 : k(16) }]}>
      {picking ? <KidPillButton label={COPY.stopToday} tone="orange" onPress={goLibrary} /> : null}
      <KidPillButton label={ctaText} tone="purple" arrow onPress={onCta} />
    </View>
  );

  if (!picking) {
    // 완독 카드(시안 ACT-01). 좁은 화면에서는 책 목업 아래로 글과 버튼을 내린다.
    const cardWidth = Math.min(k(1160), width - 32);
    const stackedCard = cardWidth < 760;
    return (
      <KidScope style={[styles.root, { backgroundColor: kidColor.purple100 }]}>
        {/* 시안은 그 이야기의 마지막 삽화를 깐다. 장면 그림이 없으면 표지, 표지도 없으면 예전 완료 바탕을 쓴다. */}
        <Image
          source={{ uri: sceneArt ?? story?.coverImageUrl ?? kidAsset('after-reading/done-bg.png') }}
          style={StyleSheet.absoluteFill}
          resizeMode="cover"
          accessibilityElementsHidden
          aria-hidden
        />
        <View pointerEvents="none" style={styles.dim} />

        <ScrollView style={styles.scroll} contentContainerStyle={[styles.column, { paddingTop: compact ? k(90) + 64 : k(242), paddingBottom: k(80), paddingHorizontal: 16 }]}>
          <View
            style={[
              styles.doneCard,
              {
                width: cardWidth,
                borderWidth: border(6),
                borderRadius: k(48),
                paddingVertical: k(80),
                paddingHorizontal: stackedCard ? 24 : 0,
                gap: stackedCard ? 32 : k(80),
                boxShadow: `0px ${k(10)}px 0px rgba(38, 33, 46, 0.3)`,
              } as never,
              stackedCard && styles.doneCardStacked,
            ]}
          >
            <KidBookMockup uri={story?.coverImageUrl} label={story ? `${story.title} 표지 그림` : '다 읽은 책'} width={k(282)} />
            <View style={[styles.doneText, { gap: k(32) }, stackedCard && styles.doneTextStacked]}>
              <View style={{ gap: k(16) }}>
                <Text accessibilityRole="header" style={[styles.doneHeading, { fontSize: Math.max(24, k(48)), lineHeight: Math.max(32, k(48) * 1.36) }]}>
                  {COPY.doneHeading}
                </Text>
                <Text style={[styles.doneSubtitle, { fontSize: Math.max(15, k(26)), lineHeight: Math.max(21, k(26) * 1.4) }]}>{COPY.doneSubtitle}</Text>
              </View>
              <View style={{ gap: k(16), width: stackedCard ? '100%' : k(612) }}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={ctaText}
                  onPress={onCta}
                  style={({ pressed }) => [styles.doneCta, { minHeight: Math.max(48, k(88)), gap: k(14) }, pressed && styles.pressed]}
                >
                  <Text style={[styles.doneCtaText, { fontSize: Math.max(17, k(32)), lineHeight: Math.max(24, k(32) * 1.4) }]}>{ctaText}</Text>
                  <Image source={{ uri: kidAsset('after-reading/cta-arrow.svg') }} style={{ width: Math.max(18, k(32)), height: Math.max(18, k(32)) }} resizeMode="contain" />
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={doneHomeLabel(exit.home.label)}
                  onPress={goHome}
                  style={({ pressed }) => [styles.doneHome, { minHeight: Math.max(44, k(72)) }, pressed && styles.pressed]}
                >
                  <Text style={[styles.doneHomeText, { fontSize: Math.max(15, k(26)), lineHeight: Math.max(21, k(26) * 1.4) }]}>{doneHomeLabel(exit.home.label)}</Text>
                </Pressable>
              </View>
            </View>
          </View>
        </ScrollView>

        {/* 시안은 홈 · 일시정지 대신 메뉴 버튼 하나다(x90 y90, 88). 누르면 이어 하기 / 나가기 덮개가 뜬다. */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="메뉴"
          onPress={() => dispatch({ type: 'pause' })}
          style={({ pressed }) => [
            styles.menu,
            { left: k(90), top: k(90), width: Math.max(44, k(88)), height: Math.max(44, k(88)), borderWidth: Math.max(2, k(3)) },
            pressed && styles.pressed,
          ]}
        >
          <Image source={{ uri: kidAsset('after-reading/menu.svg') }} style={{ width: Math.max(22, k(44)), height: Math.max(22, k(44)) }} resizeMode="contain" />
        </Pressable>

        {state.paused ? <PauseOverlay onResume={() => dispatch({ type: 'resume' })} onLibrary={goHome} /> : null}
      </KidScope>
    );
  }

  return (
    <KidScope style={[styles.root, { backgroundColor: selected ? selected.tint : kidColor.purple100 }]}>
      <ScrollView style={[styles.scroll, compact && { marginTop: k(90) + 64 }]} contentContainerStyle={[
        styles.column,
        // 제목은 상단 바(y84)와 같은 줄, 버튼은 아래에서 69.2 떨어진다(웹 시안).
        { paddingTop: compact ? 0 : k(84), paddingBottom: compact ? 20 : k(69.2) },
      ]}>
        <Text
          accessibilityRole="header"
          style={[styles.title, { fontSize: Math.max(24, k(52)), lineHeight: Math.max(32, k(64)), paddingHorizontal: compact ? 20 : k(200) }]}
        >
          {copy.pickTitle}
        </Text>
        <Text style={[styles.subtitle, { marginTop: k(29.6), fontSize: Math.max(14, k(24)), lineHeight: Math.max(20, k(34)), paddingHorizontal: 20 }]}>
          {copy.pickSubtitle}
        </Text>
        <View style={[styles.cardStage, { minHeight: k(24) }]}>
          <View style={[styles.cards, { paddingHorizontal: narrow ? 24 : k(177.6), gap: narrow ? 24 : k(36) }, narrow && styles.stackedCards]}>
            {activities.map((activity) => (
              <ActivityCard
                key={activity.id}
                activity={activity}
                stacked={narrow}
                selected={selected?.id === activity.id}
                done={done.has(activity.id)}
                dimmed={Boolean(selected) && selected?.id !== activity.id}
                onPress={() => { primeResponseAudio(); dispatch({ type: 'select', id: activity.id }); }}
              />
            ))}
          </View>
        </View>

        {compact ? null : buttons}
      </ScrollView>
      {compact ? <View style={styles.mobileFooter}>{buttons}</View> : null}

      <KidWebTopBar
        // 홈은 바로 나가지 않고 이어 하기 / 나가기 덮개를 띄운다(QA 12-02). 시안대로 오른쪽에 일시정지도 둔다.
        left={<KidWebIconButton icon="home" label={exit.home.label} onPress={() => dispatch({ type: 'pause' })} />}
        right={<KidWebIconButton icon="pause" label="일시정지" onPress={() => dispatch({ type: 'pause' })} />}
      />

      {state.paused ? <PauseOverlay onResume={() => dispatch({ type: 'resume' })} onLibrary={goHome} /> : null}
    </KidScope>
  );
}

/**
 * 마지막 장면 그림. 앱에 묶어 둔 그림이 있으면 바로 쓰고, 없으면 이야기 본문을 받아 마지막 장면 그림을 찾는다.
 * 본문은 플레이어와 같은 캐시라 방금 읽고 왔으면 다시 받지 않는다. 못 받으면 null이라 표지가 깔린다.
 */
function useLastSceneArt(storyId: string | undefined): string | null {
  const bundled = storyId ? lastGeneratedArt(STORY_IMAGE_ASSETS_BY_ID[storyId]) : null;
  const [served, setServed] = useState<{ storyId: string; uri: string | null } | null>(null);
  useEffect(() => {
    if (!storyId || bundled) return;
    let cancelled = false;
    loadStoryPackage(storyId)
      .then((pack) => {
        if (!cancelled) setServed({ storyId, uri: lastSceneArt(pack.presentation.scenes, pack.illustrationForAssetId) });
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [storyId, bundled]);
  return bundled ?? (served && served.storyId === storyId ? served.uri : null);
}

const styles = StyleSheet.create({
  root: { flex: 1, overflow: 'hidden' },
  scroll: { flex: 1 },
  mobileFooter: { alignItems: 'center', padding: 20 },
  column: { flexGrow: 1, alignItems: 'center' },
  title: { fontWeight: '700', textAlign: 'center', color: kidColor.neutral900 },
  subtitle: { fontWeight: '700', textAlign: 'center', color: kidColor.neutral900 },
  cardStage: { flex: 1, width: '100%', justifyContent: 'center', alignItems: 'center' },
  cards: { width: '100%', flexDirection: 'row', justifyContent: 'center', alignItems: 'stretch' },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center' },
  stackedCards: { flexDirection: 'column', alignItems: 'center' },
  pressed: { opacity: 0.85 },
  // 삽화 위 어둡게 덮는 막(시안 Neutral/900 30%).
  dim: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: kidColor.neutral900, opacity: 0.3 },
  doneCard: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: kidColor.white, borderColor: kidColor.purple500 },
  doneCardStacked: { flexDirection: 'column' },
  doneText: { alignItems: 'flex-start', justifyContent: 'center', flexShrink: 1 },
  doneTextStacked: { alignItems: 'center', alignSelf: 'stretch' },
  doneHeading: { fontWeight: '800', color: kidColor.neutral900 },
  doneSubtitle: { fontWeight: '400', color: kidColor.neutral700 },
  doneCta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', borderRadius: 999, backgroundColor: kidColor.purple500 },
  doneCtaText: { fontWeight: '800', color: kidColor.white },
  doneHome: { alignItems: 'center', justifyContent: 'center', borderRadius: 999, backgroundColor: kidColor.purple100 },
  doneHomeText: { fontWeight: '700', color: kidWebColor.purple600 },
  menu: { position: 'absolute', zIndex: 10, alignItems: 'center', justifyContent: 'center', borderRadius: 999, backgroundColor: kidColor.purple500, borderColor: kidColor.white },
});
