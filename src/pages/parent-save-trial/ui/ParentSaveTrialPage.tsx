import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { useLocation, useNavigate } from 'react-router-dom';

import { WebCard, WebPillButton, useWebScale } from '@/shared/ui';
import { messageForError } from '@/shared/api';
import { safeNextPath } from '@/shared/lib';
import { qaSandboxParam } from '@/shared/qa';
import { useAuth, useRoleGuard } from '@/entities/auth';
import { useChildren, type Child } from '@/entities/child';
import { deferTrialClaim, loadTrials } from '@/entities/trial-session';
import { AddChildModal } from '@/features/child-selector';
import { TRIAL_SAVED_PATH, claimTrialsInto } from '@/features/sync-demo-completion';

import { TrialPageFrame, trialPageStyles as styles } from './trial-page-frame';

/**
 * 시안 TR-S01(1656:3543) - 아이 프로필이 이미 있는 보호자가 로그인 전 체험 기록을 어느 아이 기록으로 저장할지 고른다.
 * sync-demo-completion이 체험 기록이 남은 보호자를 이 화면으로 보낸다. 고르면 그 아이로 옮기고 저장 완료 화면(TR-S03)으로 간다.
 * "나중에 연결할게요"는 이 탭에서 다시 묻지 않게 표시만 하고 기록은 브라우저에 남겨 둔다.
 */
export function ParentSaveTrialPage() {
  const navigate = useNavigate();
  const { search } = useLocation();
  const { state } = useAuth();
  const { children, load } = useChildren();
  const { text } = useWebScale();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const next = safeNextPath(new URLSearchParams(search).get('next')) ?? '/parent';
  // 유저 플로우 QA iframe의 qaPreview=1은 옮길 체험 기록이 없어도 이 화면을 연다. 아이를 골라도 기록을 옮기지 않고 보호자 홈으로 간다.
  const [preview] = useState(() => qaSandboxParam('qaPreview') === '1');
  const hasTrials = preview || loadTrials().length > 0;

  useRoleGuard(navigate, ['PARENT']);
  // 옮길 기록이 없으면(다른 탭에서 이미 옮김) 원래 가려던 곳으로 보낸다.
  useEffect(() => {
    if (state.status === 'authenticated' && !hasTrials && !busyId) navigate(next, { replace: true });
  }, [state.status, hasTrials, busyId, navigate, next]);

  if (state.status !== 'authenticated') return null;

  const save = async (child: Child) => {
    if (busyId) return;
    if (preview) { navigate(next, { replace: true }); return; }
    setBusyId(child.id);
    setError(null);
    try {
      await claimTrialsInto(state.token, { id: child.id, name: child.name });
      navigate(TRIAL_SAVED_PATH, { replace: true });
    } catch (failure: unknown) {
      setError(messageForError(failure, '체험 기록을 저장하지 못했어요. 연결을 확인하고 다시 시도해 주세요.'));
      setBusyId(null);
    }
  };

  const later = () => {
    deferTrialClaim();
    navigate(next, { replace: true });
  };

  return (
    <TrialPageFrame eyebrow="체험 기록 저장" title="어떤 아이의 기록으로 저장할까요?" lead="이번 체험에 참여한 아이를 선택해 주세요." width={912}>
      {children.map((child, index) => (
        <WebCard key={child.id} style={{ gap: 20 }}>
          <View style={{ gap: 8 }}>
            <Text style={[text.title, styles.name]}>{child.name}</Text>
            <Text style={[text.bodyM, styles.sub]}>기존 아이 프로필</Text>
          </View>
          <View style={styles.buttons}>
            <WebPillButton
              label="이 아이로 계속하기"
              accessibilityLabel={`${child.name} 기록으로 계속하기`}
              onPress={() => void save(child)}
              loading={busyId === child.id}
              disabled={Boolean(busyId) && busyId !== child.id}
            />
            {index === children.length - 1 ? (
              <WebPillButton variant="secondary" label="새 아이 등록하기" onPress={() => setAdding(true)} disabled={Boolean(busyId)} />
            ) : null}
          </View>
        </WebCard>
      ))}
      {load.status === 'ready' && children.length === 0 ? (
        <WebCard style={{ gap: 20 }}>
          <Text style={[text.bodyM, styles.sub]}>아직 등록한 아이가 없어요.</Text>
          <View style={styles.buttons}>
            <WebPillButton label="새 아이 등록하기" onPress={() => setAdding(true)} disabled={Boolean(busyId)} />
          </View>
        </WebCard>
      ) : null}
      {error ? <Text role="alert" aria-live="assertive" style={[text.bodyS, styles.error]}>{error}</Text> : null}
      <View style={styles.buttons}>
        <WebPillButton variant="secondary" label="나중에 연결할게요" onPress={later} disabled={Boolean(busyId)} />
      </View>
      <AddChildModal
        visible={adding}
        onClose={() => setAdding(false)}
        onCreated={(child) => {
          setAdding(false);
          void save(child);
        }}
      />
    </TrialPageFrame>
  );
}
