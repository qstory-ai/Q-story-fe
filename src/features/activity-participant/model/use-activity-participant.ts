import { useEffect, useState } from 'react';

import { loadAnonymousLocalStoryProgress } from '@/entities/analytics';
import { useAuth } from '@/entities/auth';
import { useChildren } from '@/entities/child';
import { getTutorStudent } from '@/entities/tutor';
import { childGivenName } from '@/shared/lib';

/** 주소에서 지정한 활동 대상이 전역 선택보다 우선한다. 다른 아이의 이름으로 대신 부르지 않는다. */
export function useActivityParticipant(search: string) {
  const { state: auth } = useAuth();
  const { children, selectedChild } = useChildren();
  const params = new URLSearchParams(search);
  const childId = params.get('childId');
  const studentId = params.get('tutorStudentId');
  const isGroup = Boolean(params.get('lessonId') && !studentId && params.get('setting') !== 'INDIVIDUAL');
  const token = auth.status === 'authenticated' && auth.user.role === 'TUTOR' ? auth.token : null;
  const [student, setStudent] = useState<{ token: string; id: string; name: string } | null>(null);

  useEffect(() => {
    if (!token || !studentId) return;
    let cancelled = false;
    void getTutorStudent(token, studentId)
      .then((value) => {
        if (!cancelled) setStudent({ token, id: studentId, name: value.name });
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [token, studentId]);

  const child = childId ? children.find((candidate) => candidate.id === childId) : selectedChild;
  const name = isGroup ? null : studentId
    ? (token && student?.token === token && student.id === studentId ? student.name : null)
    : auth.status === 'authenticated' && auth.user.role === 'PARENT' ? (child?.name ?? null)
      // 로그인하지 않은 무료체험은 동화를 시작할 때 적은 이름을 쓴다. 없으면 자격증이 "나"로 나왔다(QA 12-23).
      : auth.status === 'anonymous' ? (loadAnonymousLocalStoryProgress()?.childName.trim() || null) : null;
  // 활동 화면 문구(기자증 · 인사)는 아이를 이름만으로 부른다(김민서 → 민서, QA 12-15). 전체 이름은 fullName이다.
  return { name: name === null ? null : childGivenName(name) || null, fullName: name, isGroup };
}
