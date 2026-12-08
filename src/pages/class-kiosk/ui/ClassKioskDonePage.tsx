import { useEffect, useState } from 'react';
import { Image, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useNavigate, useParams } from 'react-router-dom';
import QRCode from 'qrcode';

import { ErrorState, LoadingState, SafeAreaView, borderWidth, radius, semanticColors, space, textStylesFor } from '@/shared/ui';
import { messageForError } from '@/shared/api';
import { TUTOR_PATHS, fetchClass, listClassStudents, useAuth, type ClassStudentResponse } from '@/entities/auth';
import { classInviteLink } from '@/features/invite-issue';
import { ClassLinkButton, ClassLinkCard, ClassLinkStage } from '@/widgets/class-link';

import { kioskDoneView, type KioskDoneView } from '../model/kiosk';
import { kioskStyles } from './ClassKioskPage';

type LoadState =
  | { requestKey: string; status: 'loading' }
  | { requestKey: string; status: 'ready'; student: ClassStudentResponse; view: KioskDoneView; qr: string | null }
  | { requestKey: string; status: 'error'; message: string };

/**
 * 체험 모드에서 아이가 다 읽은 뒤(플레이어 나가기) 오는 화면. 보호자가 이어져 있으면 리포트를 보냈다고 알리고, 현장에서 올린
 * 아이면 보호자 연결 QR(반 초대 링크 + claim 코드)을 띄운다. 보호자가 휴대폰으로 찍어 가입하면 이 아이에 이어지고 오늘 기록이 보인다.
 * "다음 친구"를 누르면 이름 화면으로 돌아간다.
 */
export function ClassKioskDonePage() {
  const { classId, studentId } = useParams<{ classId: string; studentId: string }>();
  const navigate = useNavigate();
  const { state } = useAuth();
  const token = state.status === 'authenticated' ? state.token : null;
  const [attempt, setAttempt] = useState(0);
  const requestKey = `${classId ?? ''}:${studentId ?? ''}:${attempt}`;
  const [load, setLoad] = useState<LoadState>({ requestKey, status: 'loading' });
  const { width } = useWindowDimensions();
  const text = textStylesFor(width);

  useEffect(() => {
    if (!token || !classId || !studentId) return;
    let cancelled = false;
    Promise.all([fetchClass(token, classId), listClassStudents(token, classId)])
      .then(async ([classGroup, students]) => {
        const student = students.find((entry) => entry.id === studentId);
        if (!student) throw new Error('이 반 명단에서 학생을 찾지 못했어요.');
        const inviteLink = classGroup.joinCode && !classGroup.archivedAt ? classInviteLink(classGroup.joinCode) : null;
        const view = kioskDoneView(student, inviteLink);
        const qr = view.kind === 'claim' ? await QRCode.toDataURL(view.link, { width: 480, margin: 1 }).catch(() => null) : null;
        if (!cancelled) setLoad({ requestKey, status: 'ready', student, view, qr });
      })
      .catch((error: unknown) => {
        if (!cancelled) setLoad({ requestKey, status: 'error', message: messageForError(error, '기록을 확인하지 못했어요.') });
      });
    return () => {
      cancelled = true;
    };
  }, [token, classId, studentId, requestKey]);

  const next = () => navigate(classId ? TUTOR_PATHS.classKiosk(classId) : TUTOR_PATHS.classes, { replace: true });
  const effective: LoadState = load.requestKey === requestKey ? load : { requestKey, status: 'loading' };

  const title = effective.status === 'ready' ? `${effective.student.name} 친구, 잘 읽었어요!` : '잘 읽었어요!';

  return (
    <SafeAreaView edges={['top', 'left', 'right', 'bottom']} style={kioskStyles.screen}>
      {/* CLS-05 틀 - 가운데 큰 제목, 흰 카드 한 장, 아래 큰 "다음 친구". */}
      <ClassLinkStage
        title={title}
        maxWidth={760}
        footer={effective.status === 'loading' ? null : <ClassLinkButton label="다음 친구" onPress={next} grow />}
      >
        {effective.status === 'loading' ? (
          <ClassLinkCard>
            <LoadingState />
          </ClassLinkCard>
        ) : null}
        {effective.status === 'error' ? (
          <ClassLinkCard>
            <ErrorState message={effective.message} onRetry={() => setAttempt((value) => value + 1)} />
          </ClassLinkCard>
        ) : null}
        {effective.status === 'ready' ? (
          <ClassLinkCard style={styles.card}>
            {effective.view.kind === 'linked' ? (
              <Text style={[text.heading4, styles.body]}>
                {effective.view.parentName ? `${effective.view.parentName}님께` : '보호자께'} 오늘 리포트를 보냈어요.
              </Text>
            ) : null}
            {effective.view.kind === 'claim' ? (
              <View style={styles.claim}>
                <Text style={[text.heading4, styles.body]}>보호자님, 휴대폰 카메라로 찍어 주세요.</Text>
                <Text style={[text.body, styles.muted]}>가입하면 오늘 {effective.student.name} 친구가 읽은 리포트를 볼 수 있어요.</Text>
                {effective.qr ? (
                  <View style={styles.qrFrame}>
                    <Image
                      source={{ uri: effective.qr }}
                      style={styles.qr}
                      accessibilityLabel={`${effective.student.name} 보호자 연결 QR 코드`}
                    />
                  </View>
                ) : null}
                <Text selectable style={[text.bodySmall, styles.link]}>
                  {effective.view.link}
                </Text>
              </View>
            ) : null}
            {effective.view.kind === 'teacher' ? (
              <Text style={[text.heading4, styles.body]}>기록은 남았어요. 보호자 연결은 선생님께 부탁해 주세요.</Text>
            ) : null}
          </ClassLinkCard>
        ) : null}
      </ClassLinkStage>
    </SafeAreaView>
  );
}

const L = semanticColors.light;

const styles = StyleSheet.create({
  card: { alignItems: 'center' },
  body: { color: L.text.primary, textAlign: 'center' },
  muted: { color: L.text.secondary, textAlign: 'center' },
  claim: { alignItems: 'center', gap: space[12] },
  qrFrame: {
    padding: space[16],
    borderRadius: radius[24],
    borderWidth: borderWidth[1],
    borderColor: L.border.secondary,
    backgroundColor: L.bg.primary,
  },
  qr: { width: 280, height: 280 },
  link: { color: L.text.tertiary, textAlign: 'center' },
});
