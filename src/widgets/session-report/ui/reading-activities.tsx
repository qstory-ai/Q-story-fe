import { useState, type ReactNode } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';

import { ActionButton, radius, storybookTheme } from '@/shared/ui';

import type { ReadingActivity } from '../lib/reading-activities';
import { styles as reportStyles } from './styles';

type Audience = 'parent' | 'teacher';

const COPY = {
  parent: {
    before: '읽기 전 활동',
    beforeBody: '책을 펼치기 전에 아이가 나눈 이야기예요. 어떤 기대를 품고 읽기 시작했는지 볼 수 있어요.',
    after: '읽은 뒤 활동',
    afterBody: '다 읽고 아이가 직접 만든 결과물이에요. 같이 읽으면서 왜 그렇게 생각했는지 물어봐 주세요.',
    child: '아이',
  },
  teacher: {
    before: '읽기 전 활동',
    beforeBody: '읽기 전에 학생이 나눈 이야기예요.',
    after: '읽은 뒤 활동',
    afterBody: '읽은 뒤 학생이 만든 결과물이에요.',
    child: '학생',
  },
} as const;

const DATE = new Intl.DateTimeFormat('ko-KR', { month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' });

/** 모든 회차 리포트에서 같은 위치에 활동과 불러오기 상태를 표시한다. */
export function ReadingActivities({ activities, audience, status = 'ready', onRetry, action }: {
  activities: ReadingActivity[];
  audience: Audience;
  status?: 'loading' | 'error' | 'ready';
  onRetry?: () => void;
  action?: ReactNode;
}) {
  const before = activities.filter((activity) => activity.activityType === 'PRE_READING');
  const after = activities.filter((activity) => activity.activityType !== 'PRE_READING');
  const copy = COPY[audience];
  return (
    <>
      {before.length > 0 && (
        <View style={reportStyles.reportPanel}>
          <Text style={reportStyles.reportPanelTitle} accessibilityRole="header">{copy.before}</Text>
          <Text style={reportStyles.reportPanelDescription}>{copy.beforeBody}</Text>
          {before.map((activity) => <ActivityCard key={activity.id} activity={activity} audience={audience} />)}
        </View>
      )}
      <View style={reportStyles.reportPanel}>
        <Text style={reportStyles.reportPanelTitle} accessibilityRole="header">{copy.after}</Text>
        {status === 'loading' ? <Text style={reportStyles.reportPanelDescription}>활동 기록을 불러오고 있어요…</Text>
          : status === 'error' ? <>
            <Text style={reportStyles.reportPanelDescription}>활동 기록을 불러오지 못했어요. 다시 확인해 주세요.</Text>
            {onRetry ? <ActionButton label="활동 기록 다시 불러오기" variant="secondaryFull" onPress={onRetry} /> : null}
          </> : after.length === 0 ? <Text style={reportStyles.reportPanelDescription}>이 회차에 저장된 독서 후 활동은 아직 없어요.</Text> : null}
        {after.length > 0 && <>
          <Text style={reportStyles.reportPanelDescription}>{copy.afterBody}</Text>
          {after.map((activity) => <ActivityCard key={activity.id} activity={activity} audience={audience} />)}
        </>}
        {action}
      </View>
    </>
  );
}

export function ActivityCard({ activity, audience }: { activity: ReadingActivity; audience: Audience }) {
  const [open, setOpen] = useState(false);
  const longBody = activity.body.length > 220;
  const mail = mailLine(activity, audience);
  const images = activity.images ?? [];
  const pages = activity.pages ?? [];
  const preview = images.find(image => image.url);
  const hasWork = activity.activityType !== 'PRE_READING';
  return (
    <View style={styles.card}>
      <View style={styles.cardHead}>
        <Text style={styles.label}>{activity.learnerName ? `${activity.learnerName} · ${activity.label}` : activity.label}</Text>
        <Text style={styles.date}>{DATE.format(new Date(activity.createdAt))}</Text>
      </View>
      {activity.title ? <Text style={styles.title}>{activity.title}</Text> : null}
      {preview && !open ? <Image source={{ uri: preview.url }} style={styles.picture} resizeMode="contain" accessibilityLabel={`${activity.label} 결과 그림`} /> : null}
      {hasWork && <Pressable accessibilityRole="button" aria-expanded={open} onPress={() => setOpen(value => !value)}>
        <Text style={styles.more}>{open ? '작품 접기' : '작품 보기'}</Text>
      </Pressable>}
      {open && <>
        {pages.map((page, index) => <View key={index} style={styles.note}>
          <Text style={styles.subheading}>{index + 1}쪽</Text>
          {page.imageUrl ? <Image source={{ uri: page.imageUrl }} style={styles.picture} resizeMode="contain" accessibilityLabel={`${index + 1}쪽 그림`} /> : null}
          <Text style={styles.body}>{page.text}</Text>
        </View>)}
        {images.filter(image => image.url && !pages.some(page => page.imageUrl === image.url)).map((image, index) =>
          <Image key={image.id} source={{ uri: image.url }} style={styles.picture} resizeMode="contain" accessibilityLabel={`만들어 본 그림 ${index + 1}`} />)}
        {images.some(image => image.status === 'pending') && <Text style={styles.body}>아직 준비 중인 그림이 있어요. 잠시 뒤 활동을 다시 불러와 주세요.</Text>}
        {images.some(image => image.status === 'failed') && <Text style={styles.body}>완성하지 못한 그림이 있어요. 아이가 남긴 글은 그대로 볼 수 있어요.</Text>}
        {!images.length && hasWork && activity.activityType !== 'REPORTER' && <Text style={styles.body}>이 기록에는 저장된 그림이 없어요. 아이가 남긴 글을 함께 읽어 주세요.</Text>}
      </>}
      {activity.body ? (
        <>
          <Text style={styles.body} numberOfLines={open || !longBody ? undefined : 5}>{activity.body}</Text>
          {longBody && !hasWork && (
            <Pressable accessibilityRole="button" onPress={() => setOpen((value) => !value)}>
              <Text style={styles.more}>{open ? '접기' : '전체 보기'}</Text>
            </Pressable>
          )}
        </>
      ) : null}
      {activity.pairs.length > 0 && (
        <View style={styles.pairs}>
          {activity.pairsTitle ? <Text style={styles.subheading}>{activity.pairsTitle}</Text> : null}
          {activity.pairs.map((pair, index) => (
            <View key={index} style={styles.pair}>
              {pair.question && (index === 0 || activity.pairs[index - 1].question !== pair.question) ? (
                <Text style={styles.question}>Q. {pair.question}</Text>
              ) : null}
              <Text style={styles.answer}>
                <Text style={styles.answerWho}>{activity.answeredBy || COPY[audience].child} </Text>
                {pair.answer}
              </Text>
            </View>
          ))}
        </View>
      )}
      {activity.notes.map((note) => (
        <View key={note.heading} style={styles.note}>
          <Text style={styles.subheading}>{note.heading}</Text>
          <Text style={styles.body}>{note.text}</Text>
        </View>
      ))}
      {mail ? <Text style={styles.mail}>{mail}</Text> : null}
    </View>
  );
}

/** 꼬마 기자단 기사 메일. 보호자에게는 보낸 경우만, 선생님에게는 못 보낸 경우도 알려 준다. */
function mailLine(activity: ReadingActivity, audience: Audience): string | null {
  if (activity.activityType !== 'REPORTER') return null;
  if (activity.mail === 'SENT') return audience === 'parent' ? '이 기사는 PDF로 메일에도 보내 드렸어요.' : '보호자 메일로 기사 PDF를 보냈어요.';
  if (audience === 'parent') return null;
  if (activity.mail === 'PENDING') return '보호자 메일로 기사 PDF를 보내는 중이에요.';
  if (activity.mail === 'SKIPPED' || activity.mail === 'FAILED') return '보호자 메일은 보내지 못했어요. 보호자 연결과 메일 주소를 확인해 주세요.';
  return null;
}

const styles = StyleSheet.create({
  picture: { width: '100%', height: 260, borderRadius: radius[16] },
  card: {
    gap: 10,
    borderRadius: radius[16],
    backgroundColor: storybookTheme.color.readerCard,
    padding: 18,
    marginTop: 4,
  },
  cardHead: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  label: {
    color: storybookTheme.color.error,
    fontSize: storybookTheme.type.xs,
    fontWeight: storybookTheme.type.weight.bold,
  },
  date: { color: storybookTheme.color.readerBodyMuted, fontSize: storybookTheme.type.xs },
  title: {
    color: storybookTheme.color.readerBodyStrong,
    fontSize: storybookTheme.type.md,
    lineHeight: 24,
    fontWeight: storybookTheme.type.weight.bold,
  },
  body: { color: storybookTheme.color.readerBody, fontSize: storybookTheme.type.sm, lineHeight: 22 },
  more: { color: storybookTheme.color.readerBodyMuted, fontSize: storybookTheme.type.xs, fontWeight: storybookTheme.type.weight.bold },
  pairs: { gap: 8 },
  pair: { gap: 4 },
  subheading: {
    color: storybookTheme.color.readerBodyStrong,
    fontSize: storybookTheme.type.sm,
    fontWeight: storybookTheme.type.weight.bold,
  },
  question: { color: storybookTheme.color.readerBodyMuted, fontSize: storybookTheme.type.sm, lineHeight: 21 },
  answer: { color: storybookTheme.color.readerBody, fontSize: storybookTheme.type.sm, lineHeight: 22 },
  answerWho: { fontWeight: storybookTheme.type.weight.bold },
  note: { gap: 4 },
  mail: { color: storybookTheme.color.readerBodyMuted, fontSize: storybookTheme.type.xs },
});
