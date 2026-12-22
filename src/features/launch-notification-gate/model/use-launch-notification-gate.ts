import { useCallback, useState } from 'react';

import { trackGaEvent } from '@/entities/analytics';
import { useTrialSession } from '@/entities/trial-session';
import { rememberDemoChildAge } from '@/extensions/qstory-learning/learning-session';
import { messageForError } from '@/shared/api';
import { authStorages } from '@/shared/qa';

import {
  canSubmitLaunchNotification,
  discoverySourceFrom,
  launchNotificationPhone,
} from './launch-notification-form';
import { submitLaunchNotification, type ChildGender, } from '../api/launch-notification-api';

/**
 * 데모 앞 연락처를 이미 남긴 브라우저인지. 계정이 아니라 브라우저 기준이다 - 같은 브라우저에서 로그인·로그아웃하거나
 * 다른 계정으로 바꿔도(대개 같은 가정) 다시 묻지 않는다. 예전 버전이 남긴 계정별 키(`…:account:<id>`)는 항상 이
 * 공통 키와 함께 저장됐으므로 이 키 하나만 보면 된다.
 */
const STORAGE_KEY = 'qstory-launch-notification-submitted';
// 유저 플로우 QA iframe에서는 QA 칸 메모리에 둔다. 처음부터 다시를 누르면 데모 정보 입력(01)부터 다시 보인다.
const passedStorage = () => authStorages().local();

function readPassed(): boolean {
  try {
    return passedStorage()?.getItem(STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

function writePassed() {
  try {
    passedStorage()?.setItem(STORAGE_KEY, '1');
  } catch {
    // localStorage를 못 쓰는 환경(사파리 프라이빗 모드 등)이면 이번 방문에서만 통과 상태를 유지한다.
  }
}

/** DemoStoryRoute 전용 게이트 상태 - 한 번 제출하면 이 브라우저에서는 다시 묻지 않는다. */
export function useLaunchNotificationGate() {
  const trial = useTrialSession();
  const [passed, setPassed] = useState(readPassed);
  const [parentName, setParentName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [childGender, setChildGender] = useState<ChildGender | null>(null);
  const [childAge, setChildAge] = useState('');
  const [discoveryChoice, setDiscoveryChoice] = useState<string | null>(null);
  const [discoveryOther, setDiscoveryOther] = useState('');
  // 출시 소식(문자) 받기. 마케팅 수신이라 기본은 꺼 둔다.
  const [wantsContact, setWantsContact] = useState(false);
  const discoverySource = discoverySourceFrom(discoveryChoice, discoveryOther);
  const [error, setError] = useState<string | null>(null);
  // 어느 버튼을 눌렀는지 구분해야 그 버튼에만 로딩 스피너가 뜬다.
  const [submittingIntent, setSubmittingIntent] = useState<'contact' | 'decline' | null>(null);

  // 이메일은 항상 선택, 전화번호는 소식 받기를 켰을 때만 필수다.
  const values = { parentName, phone, childGender, childAge, discoverySource };
  const canSubmitFor = useCallback(
    (wantsContact: boolean) => canSubmitLaunchNotification(values, wantsContact),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [parentName, phone, childGender, childAge, discoverySource],
  );

  const submit = useCallback(
    async (wantsContact: boolean) => {
      if (!canSubmitFor(wantsContact) || childGender === null) return;
      setError(null);
      setSubmittingIntent(wantsContact ? 'contact' : 'decline');
      try {
        await submitLaunchNotification({
          trialId: trial?.local.id, trialToken: trial?.local.token,
          parentName: parentName.trim(),
          email: email.trim() || undefined,
          phone: launchNotificationPhone(phone, wantsContact),
          childGender,
          childAge: childAge.trim(),
          discoverySource: discoverySource.trim(),
          wantsContact,
        });
        writePassed();
        // QStory Extension Kit: StoryPal 나이대(데모) - 적은 나이의 첫 숫자만 남긴다.
        rememberDemoChildAge(childAge);
        setPassed(true);
        // 신청했다는 사실과 연락 희망 여부만 - 입력한 이름·연락처는 GA에 보내지 않는다.
        trackGaEvent('launch_notify_submit', { wants_contact: wantsContact });
      } catch (failure) {
        setError(messageForError(failure, '신청 정보를 저장하지 못했어요. 잠시 후 다시 시도해 주세요.'));
      } finally {
        setSubmittingIntent(null);
      }
    },
    [trial, canSubmitFor, parentName, email, phone, childGender, childAge, discoverySource],
  );

  return {
    passed,
    parentName,
    setParentName,
    email,
    setEmail,
    phone,
    setPhone,
    childGender,
    setChildGender,
    childAge,
    setChildAge,
    discoveryChoice,
    setDiscoveryChoice,
    discoveryOther,
    setDiscoveryOther,
    discoverySource,
    wantsContact,
    setWantsContact,
    error,
    submittingIntent,
    canSubmitFor,
    submit,
  };
}
