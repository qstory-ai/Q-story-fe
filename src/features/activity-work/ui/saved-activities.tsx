import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { useLocation } from 'react-router-dom';
import { useAuth } from '@/entities/auth';
import { useChildren } from '@/entities/child';
import { listStoryActivities, listTutorStoryActivities, type ActivityWork, type StoryActivityRecord, type WorkActivity } from '@/entities/story-activity';
import { KidChoiceButton, kidColor } from '@/shared/ui';

export function SavedActivities({ storyId, activity, onOpen }: { storyId?: string; activity: WorkActivity; onOpen: (work: ActivityWork, payload: Record<string, unknown>) => void }) {
  const { state: auth } = useAuth();
  const { children, selectedChild } = useChildren();
  const { search } = useLocation();
  const params = new URLSearchParams(search);
  const requestedChild = params.get('childId');
  const childId = requestedChild ? children.find(child => child.id === requestedChild)?.id : selectedChild?.id;
  const lessonId = params.get('lessonId'); const studentId = params.get('tutorStudentId');
  const scope = [auth.status === 'authenticated' ? auth.user.id : '', childId, lessonId, studentId, storyId, activity].join(':');
  const [loaded, setLoaded] = useState<{ scope: string; records: StoryActivityRecord[] }>({ scope: '', records: [] });
  const records = loaded.scope === scope ? loaded.records : [];
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);
  const token = auth.status === 'authenticated' ? auth.token : null;
  const role = auth.status === 'authenticated' ? auth.user.role : null;
  useEffect(() => {
    let cancelled = false;
    if (!token || !storyId || (role !== 'TUTOR' && !(role === 'PARENT' && childId))) return;
    const request = role === 'TUTOR' ? listTutorStoryActivities(token, storyId).then(rows => rows.filter(row =>
      (row.lessonId ?? null) === lessonId && (row.tutorStudentId ?? null) === studentId)) : listStoryActivities(token, childId!, storyId);
    void request.then(rows => { if (!cancelled) { setLoaded({ scope, records: rows.filter(row => row.activityType === activity && row.payload.scripted === false) }); setError(false); } })
      .catch(() => { if (!cancelled) setError(true); });
    return () => { cancelled = true; };
  }, [token, role, childId, storyId, activity, lessonId, studentId, retry, scope]);
  // 보일 것이 없으면 아무것도 그리지 않는다. 빈 칸이 남으면 부모의 gap만큼 버튼이 위로 밀린다.
  if (!error && !records.length) return null;
  return <View style={{ gap: 12, alignItems: 'center' }}>
    {error ? <KidChoiceButton label="저장한 활동 다시 불러오기" tone="white" onPress={() => setRetry(value => value + 1)} /> : null}
    {records.slice(0, 5).map(record => {
      const work = record.payload.work as ActivityWork | undefined;
      return work?.title && work.body ? <View key={record.id} style={{ gap: 6, alignItems: 'center' }}>
        <Text style={{ color: kidColor.neutral800 }}>저장한 활동 · {new Date(record.createdAt).toLocaleDateString('ko-KR')}</Text>
        <KidChoiceButton label={work.title} tone="white" onPress={() => onOpen(work, record.payload)} />
      </View> : null;
    })}
  </View>;
}
