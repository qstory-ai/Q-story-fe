import { useMemo, useReducer } from 'react';
import { Image, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useLocation, useNavigate, useParams } from 'react-router-dom';

import { useActivityParticipant } from '@/features/activity-participant';
import { useGuideVoice } from '@/features/narrate-story';
import { useActivityExit, useGoHome } from '@/features/reading-flow';
import { KID_BUDDY_NAME, KidCircleButton, KidCtaButton, KidScope, KidTopBar, kidAsset, kidBuddyJumpStyle, kidColor, useKidScale } from '@/shared/ui';
import { qaPath, useQaSession, useQaCurrentStep } from '@/shared/qa';
import { primeResponseAudio } from '@/shared/lib';

import { afterReadingKinds, useStoryEntryQuietly } from '@/entities/story';
import { pickCopy, useActivityContent, useActivityGuideVoice } from '@/entities/story-activity';

import { activityPath, activityToStart, afterReadingReducer, ctaLabel, visibleActivities } from '../model/flow';
import { afterReadingQaState } from '../model/qa';
import { activitiesFor, activityById, doneVoiceLine } from '../model/script';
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
  const { width, height } = useWindowDimensions();
  const narrow = width < 700;
  const compact = narrow || height < 600;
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

  return (
    <KidScope style={[styles.root, { backgroundColor: selected ? selected.tint : kidColor.purple100 }]}>
      {picking ? null : (
        <Image source={{ uri: kidAsset('after-reading/done-bg.png') }} style={StyleSheet.absoluteFill} resizeMode="cover" />
      )}

      <ScrollView style={[styles.scroll, compact && { marginTop: k(90) + 64 }]} contentContainerStyle={[
        styles.column,
        { paddingTop: compact ? 0 : k(92), paddingBottom: compact ? 20 : k(90) },
      ]}>
        <Text
          accessibilityRole="header"
          style={[styles.title, { fontSize: k(56), lineHeight: k(84), letterSpacing: k(-1.12), paddingHorizontal: compact ? 20 : k(200) }]}
        >
          {picking ? copy.pickTitle : copy.doneTitle}
        </Text>

        {picking ? (
          <>
            <Text style={[styles.subtitle, { marginTop: k(8), fontSize: Math.max(14, k(26)), lineHeight: Math.max(21, k(39)), letterSpacing: k(-0.52), paddingHorizontal: 20 }]}>
              {copy.pickSubtitle}
            </Text>
            <View style={[styles.cards, { marginTop: k(40), paddingHorizontal: narrow ? 24 : k(90), gap: narrow ? 24 : k(41) }, narrow && styles.stackedCards]}>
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
          </>
        ) : (
          <View style={{ marginTop: k(24), width: k(640), height: k(640) }}>
            <Image
              source={{ uri: kidAsset('after-reading/qdori-shadow.svg') }}
              style={{ position: 'absolute', left: k(176), top: k(436), width: k(288), height: k(158) }}
            />
            <Image
              source={{ uri: kidAsset('after-reading/qdori-celebrate.png') }}
              style={[styles.fill, kidBuddyJumpStyle]}
              resizeMode="cover"
              accessibilityLabel={KID_BUDDY_NAME}
            />
          </View>
        )}

        <View style={[styles.spacer, { minHeight: k(24) }]} />
        {compact ? null : <KidCtaButton label={ctaLabel(state, allowed, copy)} onPress={onCta} />}
      </ScrollView>
      {compact ? <View style={styles.mobileFooter}>
        <KidCtaButton label={ctaLabel(state, allowed, copy)} onPress={onCta} />
      </View> : null}

      <KidTopBar
        // 홈 버튼 하나만 둔다. 누르면 바로 나가지 않고 이어 하기 / 나가기 덮개를 띄운다(QA 12-02).
        left={<KidCircleButton icon="home" label={exit.home.label} onPress={() => dispatch({ type: 'pause' })} />}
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
  title: { fontWeight: '800', textAlign: 'center', color: kidColor.neutral900 },
  subtitle: { fontWeight: '700', textAlign: 'center', color: kidColor.neutral900 },
  cards: { width: '100%', flexDirection: 'row', justifyContent: 'center', alignItems: 'stretch' },
  stackedCards: { flexDirection: 'column', alignItems: 'center' },
  spacer: { flex: 1 },
  fill: { width: '100%', height: '100%' },
});
