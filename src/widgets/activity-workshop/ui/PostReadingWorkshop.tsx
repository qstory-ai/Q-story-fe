import { useEffect, useReducer, useState } from 'react';
import { Image, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { libraryPathForAuth, useAuth } from '@/entities/auth';
import { useChildren } from '@/entities/child';
import { useActivityQuestion } from '@/features/activity-question';
import { useActivityParticipant } from '@/features/activity-participant';
import { downloadActivityWork, SavedActivities, useActivityWork } from '@/features/activity-work';
import { NO_SPEECH_REPROMPT_COPY, useActivityConversation } from '@/features/record-question';
import { ActivitySaveError, useSaveStoryActivity } from '@/features/save-story-activity';
import { KidChoiceButton, KidCircleButton, KidMicButton, KidScope, KidTopBar, kidAsset, kidColor } from '@/shared/ui';
import { confirmedTurns, initialWorkshopState, workshopHistory, workshopNotes, workshopReducer } from '../model/flow';

type Props = { activity: 'REPORTER' | 'AUTHOR'; childName?: string };
export function PostReadingWorkshop(props: Props) {
  const { storyId } = useParams(); const { search } = useLocation();
  const { state: auth } = useAuth(); const { selectedChild } = useChildren();
  return <Workshop key={[props.activity, storyId, search, auth.status === 'authenticated' ? auth.user.id : auth.status, selectedChild?.id].join(':')} {...props} />;
}
function Workshop({ activity, childName }: Props) {
  const reporter = activity === 'REPORTER';
  const { storyId } = useParams(); const { search } = useLocation(); const navigate = useNavigate();
  const { state: auth } = useAuth(); const { children, selectedChild } = useChildren();
  const participant = useActivityParticipant(search);
  const name = childName?.trim() || participant.name?.trim() || (participant.isGroup ? '우리' : '나');
  const owner = `${name} ${reporter ? '기자' : '작가'}`;
  const params = new URLSearchParams(search); const childId = params.get('childId');
  const child = childId ? children.find(value => value.id === childId) : selectedChild;
  const [state, dispatch] = useReducer(workshopReducer, initialWorkshopState);
  const [phase, setPhase] = useState<'intro' | 'choose' | 'talk' | 'review' | 'result' | 'done'>('intro');
  const [selection, setSelection] = useState(''); const [theme, setTheme] = useState('새로운 모험');
  const [savedView, setSavedView] = useState(false);
  const work = useActivityWork(storyId, activity);
  const canSpeak = state.turns.length < 8 || state.replacing !== null;
  const conversation = useActivityConversation({ storyId, activity, state, dispatch, canSpeak,
    speakerId: reporter ? selection : undefined,
    workshop: { topic: state.topic, notes: confirmedTurns(state).map(turn => turn.child) }, history: workshopHistory(state),
    attribution: { childId: auth.status === 'authenticated' && auth.user.role === 'PARENT' ? child?.id : undefined,
      lessonId: params.get('lessonId') ?? undefined, tutorStudentId: params.get('tutorStudentId') ?? undefined } });
  const save = useSaveStoryActivity(storyId, activity, childId);
  const { save: saveActivity } = save;
  const completed = confirmedTurns(state);
  const last = state.replacing === null ? state.turns[state.lastReply] : state.turns[state.replacing];
  const busy = ['requesting', 'listening', 'transcribing', 'thinking'].includes(state.stage);
  const narrow = useWindowDimensions().width < 700;
  const title = reporter ? '오늘은 내가 꼬마 기자!' : '오늘은 내가 동화작가!';
  const goLibrary = () => { conversation.cancel(); work.cancel(); navigate(libraryPathForAuth(auth)); };
  const stop = () => { conversation.cancel(); work.pause(); };
  const pause = () => { work.pause(); conversation.pause(); };
  const context = work.context;
  const selected = reporter ? context?.characters.find(item => item.id === selection) : context?.scenes.find(item => item.id === selection);
  const topicLabel = reporter ? `${selected && 'name' in selected ? selected.name : '등장인물'} 인터뷰` : `${selected && 'title' in selected ? selected.title : '이야기의 마지막'} 뒤 · ${theme}`;
  const begin = () => { dispatch({ type: 'topic', topic: topicLabel }); setPhase('talk'); };
  const intro = reporter ? `「${context?.title ?? ''}」 속 친구에게 궁금한 것을 물어보고, 우리만의 신문을 만들어 볼까?`
    : `「${context?.title ?? ''}」 다음에는 어떤 일이 생길까? 네 생각으로 새 장면을 만들어 보자!`;
  const question = useActivityQuestion({ storyId, activity, topic: reporter ? topicLabel : theme, selection,
    notes: workshopNotes(state), slot: `${selection}:${state.round}`,
    participantKey: [auth.status === 'authenticated' ? auth.user.id : auth.status, child?.id, search].join(':'),
    enabled: phase === 'talk' && state.stage === 'ask' && !state.paused,
    onQuestion: text => dispatch({ type: 'question', text }),
  });
  const prompt = state.question || question.error || '네 생각과 이어지는 이야깃거리를 찾고 있어…';
  useEffect(() => {
    if (phase === 'done' && !savedView && work.work) saveActivity({ version: 2, scripted: false, owner, selection, theme,
      notes: completed, work: work.work });
  }, [phase, savedView, owner, selection, theme, completed, work.work, saveActivity]);
  const generate = () => { stop(); setPhase('result'); void work.generate(workshopNotes(state)); };
  const exportWork = () => { if (work.work) downloadActivityWork(work.work, owner); };
  return <KidScope style={styles.root}>
    <ActivitySaveError result={save} />
    <ScrollView style={{ flex: 1, marginTop: narrow ? 100 : 120 }} contentContainerStyle={{ padding: narrow ? 20 : 36, paddingBottom: 60, alignItems: 'center', gap: 24 }}>
      <View style={styles.content}>
        <Text accessibilityRole="header" style={[styles.title, { fontSize: narrow ? 28 : 40 }]}>{phase === 'done' ? `${owner}, 멋진 활동이었어!` : title}</Text>
        {!context ? <View style={styles.card}><Text style={styles.text}>{work.contextError || '이야기 정보를 불러오고 있어…'}</Text>
          {work.contextError ? <KidChoiceButton label="다시 불러오기" onPress={work.retryContext} /> : null}</View> : !context.activities.includes(activity) ? <Text style={styles.text}>이 책에는 이 활동이 열려 있지 않아.</Text> : <>
          {phase === 'intro' ? <>
            <View style={styles.card}><Image source={{ uri: kidAsset(reporter ? 'activity-reporter/qdori-reporter.png' : 'activity-author/qdori-author.png') }} style={{ width: 220, height: 200, alignSelf: 'center' }} resizeMode="contain" />
              <Text style={styles.label}>큐돌이의 부탁</Text><Text style={styles.text}>{intro}</Text>
              <View style={styles.buttons}><KidChoiceButton label={reporter ? '취재할래!' : '시작하기'} onPress={() => { stop(); setPhase('choose'); }} />
                <KidChoiceButton label={work.reading ? '읽기 멈추기' : '한 번 더 들을래'} tone="white" onPress={() => void work.read(intro)} /></View>
            </View><SavedActivities storyId={storyId} activity={activity} onOpen={value => { setSavedView(true); work.open(value); setPhase('result'); }} />
          </> : null}
          {phase === 'choose' ? <View style={styles.card}>
            <Text style={styles.label}>{reporter ? `${owner}의 취재 수첩 · 누구에게 물어볼까?` : '어디서 이야기를 이어 볼까?'}</Text>
            <View style={styles.buttons}>{(reporter ? context.characters.map(item => ({ id: item.id, label: item.name })) : [...context.scenes.map(item => ({ id: item.id, label: item.title })), { id: 'ENDING', label: '이야기의 마지막 뒤' }]).map(item =>
              <KidChoiceButton key={item.id} label={item.label} tone={selection === item.id ? 'purple' : 'white'} onPress={() => setSelection(item.id)} />)}</View>
            {!reporter ? <><Text style={styles.text}>어떤 이야기를 만들까?</Text><View style={styles.buttons}>{['새로운 모험', '다른 결말', '새로운 친구', '자유롭게 상상하기'].map(value => <KidChoiceButton key={value} label={value} tone={theme === value ? 'purple' : 'white'} onPress={() => setTheme(value)} />)}</View></> : null}
            <KidChoiceButton label={reporter ? '인터뷰 시작하기' : '이야기 만들기'} disabled={!selection} onPress={begin} />
          </View> : null}
          {phase === 'talk' ? <View style={styles.card}>
            <Text style={styles.label}>{topicLabel}</Text>
            <Text style={styles.text}>{state.stage === 'ask' ? prompt : state.stage === 'requesting' ? '마이크를 준비하고 있어. 권한을 허용해 줘.' : state.stage === 'listening' ? (conversation.reprompted ? NO_SPEECH_REPROMPT_COPY : '네 말을 듣고 있어…') : state.stage === 'transcribing' ? '네 말을 받아 적고 있어…' : state.stage === 'thinking' ? '네 말을 읽고 답을 준비하고 있어…' : ''}</Text>
            {state.stage === 'ask' ? <KidChoiceButton label={question.error ? '질문 다시 준비하기' : '다른 질문 보기'} tone="white" disabled={question.loading} onPress={question.regenerate} /> : null}
            {state.stage === 'reply' && last ? <><Text style={styles.label}>{owner}의 {reporter ? '질문' : '생각'}</Text><Text style={styles.text}>{last.child}</Text>
              <Text style={styles.label}>{reporter && selected && 'name' in selected ? selected.name : '큐돌이'}</Text><Text style={styles.text}>{last.buddy}</Text></> : null}
            {state.stage === 'listening' && conversation.partial ? <Text style={styles.text}>{conversation.partial}</Text> : null}
            {['heard', 'error'].includes(state.stage) ? <><Text style={styles.text}>이렇게 보내면 될까? 틀린 말은 고칠 수 있어.</Text>
              <TextInput accessibilityLabel="큐돌이에게 보낼 말" multiline maxLength={240} value={state.draft} onChangeText={text => dispatch({ type: 'edit', text })} style={styles.input} />
              <KidChoiceButton label="보내기" disabled={!state.draft.trim() || !canSpeak} onPress={() => void conversation.submit()} /></> : null}
            {state.error ? <Text accessibilityLiveRegion="assertive" style={styles.text}>{state.error}</Text> : null}
            {state.stage === 'listening' ? <KidMicButton listening onPress={() => void conversation.finishMic()} /> : null}
            <View style={styles.buttons}>
              {!busy && canSpeak ? <><KidChoiceButton label="말로 이야기하기" onPress={() => void conversation.startMic()} /><KidChoiceButton label="글로 쓰기" tone="white" onPress={conversation.type} /></> : null}
              {busy ? <KidChoiceButton label="멈추기" tone="white" onPress={conversation.stop} /> : null}
              {!busy && completed.length ? <KidChoiceButton label={reporter ? '취재 노트 보기' : '생각 노트 보기'} tone="orange" onPress={() => { stop(); setPhase('review'); }} /> : null}
              {state.stage === 'reply' && canSpeak && !state.wantsToEnd ? <KidChoiceButton label={reporter ? '더 물어보기' : '다음 장면 이야기하기'} tone="white" onPress={() => { stop(); dispatch({ type: 'more' }); }} /> : null}
            </View>
          </View> : null}
          {phase === 'review' ? <View style={styles.card}><Text style={styles.label}>{owner}의 {reporter ? '취재 노트' : '생각 노트'}</Text>
            {state.turns.map((turn, index) => turn.ignored ? null : <View key={index} style={styles.note}><Text style={styles.text}>{turn.child}</Text>
              {reporter ? <Text style={styles.text}>{turn.buddy}</Text> : null}
              <KidChoiceButton label={`${index + 1}번 생각 고치기`} tone="white" onPress={() => { dispatch({ type: 'replace', index }); setPhase('talk'); }} /></View>)}
            <View style={styles.buttons}><KidChoiceButton label={reporter ? '신문 만들기' : '새 장면 만들기'} disabled={!completed.length} onPress={generate} />
              <KidChoiceButton label="더 이야기하기" disabled={!canSpeak} tone="white" onPress={() => { dispatch({ type: 'more' }); setPhase('talk'); }} /></View>
          </View> : null}
          {phase === 'result' ? <View style={styles.card}>
            {work.status === 'generating' ? <Text accessibilityLiveRegion="polite" style={styles.text}>{reporter ? '취재 내용을 정리해 신문을 만들고 있어…' : '네 생각으로 새 이야기를 만들고 있어…'}</Text> : null}
            {work.work ? <><Text style={styles.label}>{owner}의 작품</Text><Text accessibilityRole="header" style={styles.title}>{work.work.title}</Text>
              {(work.work.imageUrl || (reporter && context.coverImageUrl)) ? <Image accessibilityLabel={reporter ? '읽은 책의 표지' : '내 생각으로 만든 그림'} source={{ uri: work.work.imageUrl || context.coverImageUrl! }} style={{ width: '100%', height: narrow ? 240 : 360 }} resizeMode="contain" /> : null}
              <Text style={styles.text}>{work.work.body}</Text>
              {work.imageStatus ? <Text accessibilityLiveRegion="polite" style={styles.text}>{work.imageStatus}</Text> : null}
              {work.work.imageJobId && !work.work.imageUrl ? <KidChoiceButton label="그림 다시 확인하기" tone="white" onPress={work.retryImage} /> : null}
              <View style={styles.buttons}><KidChoiceButton label={work.reading ? '읽기 멈추기' : reporter ? '신문 읽어줘' : '이야기 읽어줘'} onPress={() => void work.read(`${work.work!.title}. ${work.work!.body}`)} />
                <KidChoiceButton label="결과 내려받기" tone="white" onPress={exportWork} />
                <KidChoiceButton label={savedView ? '서재로' : '좋아! 활동 마치기'} tone="orange" onPress={() => { stop(); if (savedView) goLibrary(); else setPhase('done'); }} /></View>
            </> : null}
            {!savedView && work.status !== 'generating' ? <View style={styles.buttons}><KidChoiceButton label={work.status === 'error' ? '다시 만들기' : '생각 고치기'} tone="white" onPress={work.status === 'error' ? generate : () => { stop(); setPhase('review'); }} /></View> : null}
          </View> : null}
          {phase === 'done' ? <View style={styles.card}><Text style={styles.label}>{reporter ? '꼬마 기자 활동증' : '동화작가 활동증'}</Text><Text style={styles.title}>{owner}</Text>
            <Text style={styles.text}>{work.work?.title}</Text><Text style={styles.text}>{save.status === 'saved' ? '네 작품을 저장했어. 다음에 이 활동에서 다시 볼 수 있어.' : save.status === 'saving' ? '네 작품을 저장하고 있어…' : save.status === 'error' ? '아직 저장하지 못했어. 다시 시도하거나 결과를 내려받아 줘.' : '네 작품이 완성됐어! 결과를 내려받아 간직할 수 있어.'}</Text>
            <View style={styles.buttons}><KidChoiceButton label="결과 내려받기" tone="white" onPress={exportWork} /><KidChoiceButton label="서재로" disabled={save.status === 'saving'} onPress={goLibrary} /></View>
          </View> : null}
        </>}
        {work.error ? <Text accessibilityLiveRegion="assertive" style={styles.text}>{work.error}</Text> : null}
      </View>
    </ScrollView>
    <KidTopBar left={<KidCircleButton icon="home" label="서재로 가기" onPress={goLibrary} />} right={<KidCircleButton icon="pause" label="일시정지" onPress={pause} />} />
    {state.paused ? <View style={styles.overlay}><View style={styles.card}><Text style={styles.title}>잠깐 쉬어 갈까?</Text><KidChoiceButton label="이어 하기" onPress={() => dispatch({ type: 'resume' })} /><KidChoiceButton label="서재로" tone="white" onPress={goLibrary} /></View></View> : null}
  </KidScope>;
}
const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: kidColor.ivory }, content: { width: '100%', maxWidth: 1000, gap: 24 },
  title: { color: kidColor.neutral900, fontSize: 32, fontWeight: '800', textAlign: 'center' },
  text: { color: kidColor.neutral900, fontSize: 20, lineHeight: 32 }, label: { color: kidColor.purple500, fontWeight: '800', fontSize: 22 },
  card: { backgroundColor: kidColor.white, padding: 24, borderRadius: 24, gap: 22, borderWidth: 2, borderColor: kidColor.purple500 },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 16 },
  input: { borderWidth: 2, borderColor: kidColor.purple500, borderRadius: 14, padding: 16, minHeight: 110, fontSize: 20, color: kidColor.neutral900 },
  note: { gap: 12, paddingBottom: 20, borderBottomWidth: 1, borderColor: kidColor.purple100 },
  overlay: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: kidColor.hardShadow, alignItems: 'center', justifyContent: 'center', padding: 20 },
});
