import { useMemo, useReducer } from 'react';
import { Image, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocation, useNavigate, useParams } from 'react-router-dom';

import { useActivityParticipant } from '@/features/activity-participant';
import { useGuideVoice } from '@/features/narrate-story';
import { useActivityExit, useGoHome } from '@/features/reading-flow';
import { KID_BUDDY_NAME, KidPillButton, KidScope, KidWebIconButton, KidWebTopBar, kidAsset, kidBuddyJumpStyle, kidColor, useKidScale, useKidViewport } from '@/shared/ui';
import { qaPath, useQaSession, useQaCurrentStep } from '@/shared/qa';
import { primeResponseAudio } from '@/shared/lib';

import { afterReadingKinds, useStoryEntryQuietly } from '@/entities/story';
import { pickCopy, useActivityContent, useActivityGuideVoice } from '@/entities/story-activity';

import { activityPath, activityToStart, afterReadingReducer, ctaLabel, visibleActivities } from '../model/flow';
import { afterReadingQaState } from '../model/qa';
import { COPY, activitiesFor, activityById, doneVoiceLine } from '../model/script';
import { ActivityCard } from './activity-card';
import { PauseOverlay } from './pause-overlay';

/**
 * 책을 다 읽은 뒤 독후활동으로 넘어가는 화면(피그마 「중-후 이동화면」 1196:7045).
 * 완료 인사(01) 다음에 활동 고르기(02~05)가 나온다. 시안에 책 제목·표지가 없어 이야기는 화면에 쓰지 않는다.
 * 이야기 정보는 이 이야기에 열린 활동을 알려고만 받는다. 못 받거나 서버가 정해 주지 않았으면 세 활동을 다 보여 준다.
 */
export function AfterReadingPage() {
  const qa = useQaSession();
  const { storyId } = useParams<{ storyId: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const exit = useActivityExit();
  const goHome = useGoHome(exit.home);
  const { k } = useKidScale();
  const { width } = useKidViewport();
  const narrow = width < 700;
  const compact = narrow;
  const [state, dispatch] = useReducer(afterReadingReducer, qa, afterReadingQaState);
  useQaCurrentStep('after', state.step === 'pick' ? state.selected ?? 'pick' : state.step);

  const goLibrary = () => navigate(exit.path);
  const picking = state.step === 'pick';
  const allowed = afterReadingKinds(useStoryEntryQuietly(storyId));
  // 제목과 카드 글은 DB 활동 문구(PICK). 받기 전에는 기본 문구로 그린다.
  const content = useActivityContent(storyId);
  const copy = useMemo(() => pickCopy(content), [content]);
  const allActivities = useMemo(() => activitiesFor(copy), [copy]);
  const activities = visibleActivities(allActivities, allowed);
  const target = activityToStart(state, allowed);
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
  const ctaText = ctaLabel(state, allowed, copy, titles);
  // 시안 TR-02: 왼쪽 주황 '오늘은 여기까지'(활동 나가기와 같은 곳, 체험은 마무리 화면), 오른쪽 보라 시작 버튼.
  const buttons = (
    <View style={[styles.buttons, { gap: compact ? 12 : k(16) }]}>
      {picking ? <KidPillButton label={COPY.stopToday} tone="orange" onPress={goLibrary} /> : null}
      <KidPillButton label={ctaText} tone="purple" arrow onPress={onCta} />
    </View>
  );

  return (
    <KidScope style={[styles.root, { backgroundColor: selected ? selected.tint : kidColor.purple100 }]}>
      {picking ? null : (
        <Image source={{ uri: kidAsset('after-reading/done-bg.png') }} style={StyleSheet.absoluteFill} resizeMode="cover" />
      )}

      <ScrollView style={[styles.scroll, compact && { marginTop: k(90) + 64 }]} contentContainerStyle={[
        styles.column,
        // 제목은 상단 바(y84)와 같은 줄, 버튼은 아래에서 69.2 떨어진다(웹 시안).
        { paddingTop: compact ? 0 : k(84), paddingBottom: compact ? 20 : k(69.2) },
      ]}>
        <Text
          accessibilityRole="header"
          style={[styles.title, { fontSize: Math.max(24, k(52)), lineHeight: Math.max(32, k(64)), paddingHorizontal: compact ? 20 : k(200) }]}
        >
          {picking ? copy.pickTitle : copy.doneTitle}
        </Text>

        {picking ? (
          <>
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
                    dimmed={Boolean(selected) && selected?.id !== activity.id}
                    onPress={() => { primeResponseAudio(); dispatch({ type: 'select', id: activity.id }); }}
                  />
                ))}
              </View>
            </View>
          </>
        ) : (
          <View style={[styles.cardStage, { minHeight: k(24) }]}>
            <View style={{ width: k(576), height: k(576) }}>
              <Image
                source={{ uri: kidAsset('after-reading/qdori-shadow.svg') }}
                style={{ position: 'absolute', left: k(158.4), top: k(446.4), width: k(259.2), height: k(142.2) }}
              />
              <Image
                source={{ uri: kidAsset('after-reading/qdori-celebrate.png') }}
                style={[styles.fill, kidBuddyJumpStyle]}
                resizeMode="cover"
                accessibilityLabel={KID_BUDDY_NAME}
              />
            </View>
          </View>
        )}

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
  fill: { width: '100%', height: '100%' },
});
