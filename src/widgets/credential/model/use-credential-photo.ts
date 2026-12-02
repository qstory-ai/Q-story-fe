import { useCallback, useEffect, useRef, useState } from 'react';

import { useAuth } from '@/entities/auth';
import { getChildPhoto, useChildren, type Child } from '@/entities/child';
import { getTutorStudentPhoto, putTutorStudentPhoto } from '@/entities/tutor';

import { credentialPhotoOwner, lastCredentialPhoto, rememberCredentialPhoto } from './last-photo';

type Status = 'loading' | 'ready' | 'saving' | 'saved' | 'load-error' | 'save-error' | 'temporary';
type Snapshot = { owner: string; photo: string | null; status: Status };

/** Photos are private to a selected child/student. Group and anonymous photos stay in memory. */
export function useCredentialPhoto({ child, tutorStudentId, lessonId }: {
  child?: Child | null; tutorStudentId?: string; lessonId?: string;
}) {
  const { state: auth } = useAuth();
  const { setChildPhoto } = useChildren();
  const token = auth.status === 'authenticated' ? auth.token : null;
  const role = auth.status === 'authenticated' ? auth.user.role : null;
  // A student in the URL must never fall back to the parent's globally selected child.
  const childId = role === 'PARENT' && !tutorStudentId && !lessonId ? child?.id : undefined;
  const studentId = role === 'TUTOR' ? tutorStudentId : undefined;
  const owner = credentialPhotoOwner(auth.status === 'authenticated' ? auth.user.id : '', childId, tutorStudentId)
    + (childId || tutorStudentId ? '' : `:${lessonId ?? 'trial'}`);
  const [temporaryOwner, setTemporaryOwner] = useState<string | null>(null);
  const persistent = Boolean(token && (childId || studentId) && temporaryOwner !== owner);
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [reload, setReload] = useState(0);
  const sequence = useRef(0);
  const busy = useRef(false);

  useEffect(() => {
    const request = ++sequence.current;
    if (!token || !persistent) return;
    let active = true;
    const pending = childId ? getChildPhoto(token, childId) : getTutorStudentPhoto(token, studentId!);
    void pending.then(photo => {
      if (active && sequence.current === request) setSnapshot({ owner, photo, status: 'ready' });
    }).catch(() => {
      if (active && sequence.current === request) setSnapshot({ owner, photo: null, status: 'load-error' });
    });
    return () => { active = false; };
  }, [owner, token, persistent, childId, studentId, reload]);

  const current = snapshot?.owner === owner ? snapshot : null;
  const photo = current?.photo ?? (persistent ? null : lastCredentialPhoto(owner));
  const status = current?.status ?? (persistent ? 'loading' : 'ready');

  const save = useCallback(async (uri: string) => {
    if (busy.current) return;
    const request = ++sequence.current;
    rememberCredentialPhoto(owner, uri);
    if (!persistent || !token) {
      setSnapshot({ owner, photo: uri, status: 'temporary' });
      return;
    }
    busy.current = true;
    setSnapshot({ owner, photo: uri, status: 'saving' });
    try {
      if (childId) await setChildPhoto(childId, uri);
      else await putTutorStudentPhoto(token, studentId!, uri);
      if (sequence.current === request) setSnapshot({ owner, photo: uri, status: 'saved' });
    } catch {
      if (sequence.current === request) setSnapshot({ owner, photo: uri, status: 'save-error' });
    } finally {
      busy.current = false;
    }
  }, [owner, persistent, token, childId, studentId, setChildPhoto]);

  const retry = () => {
    if (status === 'save-error' && photo) void save(photo);
    else {
      setSnapshot({ owner, photo: null, status: 'loading' });
      setReload(value => value + 1);
    }
  };
  const useTemporarily = () => {
    setTemporaryOwner(owner);
    setSnapshot({ owner, photo, status: 'temporary' });
  };
  return { photo, status, persistent, save, retry, useTemporarily,
    loading: status === 'loading', saving: status === 'saving',
    blocked: status === 'loading' || status === 'saving' || status === 'save-error' || status === 'load-error' };
}

export type CredentialPhotoState = ReturnType<typeof useCredentialPhoto>;
