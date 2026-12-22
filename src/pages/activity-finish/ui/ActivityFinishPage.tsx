import { useEffect, useState, type ReactNode } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { useLocation, useNavigate, useParams } from 'react-router-dom';

import { useTrialSession } from '@/entities/trial-session';
import { TrialGuardianCodeScreen, trialReportNeedsCode } from '@/features/parent-pin';
import { trialReportPath, useActivityExit, useGoHome } from '@/features/reading-flow';
import { qaSandboxParam } from '@/shared/qa';
import {
  KID_BUDDY_NAME,
  KidChoiceButton,
  KidCircleButton,
  KidPillButton,
  KidScope,
  KidTopBar,
  KidWebIconButton,
  KidWebTopBar,
  kidAsset,
  kidBuddyJumpStyle,
  kidColor,
  kidPauseOverlayStyle,
  useKidScale,
} from '@/shared/ui';

import { FINISH_COPY, type FinishStep } from '../model/finish-flow';

/**
 * 무료 체험 마무리 화면(시안 TR-04 아이 완료 → TR-05 보호자 코드 → TR-07 체험 종료).
 * 독후 활동을 마친 로그인하지 않은 체험이 activityExit로 여기 온다.
 * - 끝내기: 체험 종료(TR-07). 처음으로는 홈 버튼과 같은 곳(비회원은 메인 홈페이지)으로 간다.
 * - 부모님께 보여드리기: 체험 시작 때 보호자 코드를 정했으면 코드를 묻고(TR-05), 아니면 예전처럼 바로 리포트로 간다.
 *   코드 API가 없는 서버(배포 전)나 연결 실패도 "코드 없음"으로 보고 바로 리포트로 간다.
 * 로그인한 사용자가 주소로 직접 오면 리포트 대신 활동 나가기(서재·체험 반)로 보낸다.
 */
export function ActivityFinishPage() {
  const { storyId } = useParams<{ storyId: string }>();
  const { search } = useLocation();
  const navigate = useNavigate();
  const trial = useTrialSession();
  const exit = useActivityExit();
  const goHome = useGoHome(exit.home);
  // 유저 플로우 QA iframe은 qaFinish로 체험 종료(TR-07)나 보호자 코드(TR-05) 화면을 바로 연다.
  const [step, setStep] = useState<FinishStep>(() => {
    const qaFinish = qaSandboxParam('qaFinish');
    return qaFinish === 'bye' || qaFinish === 'code' ? qaFinish : 'done';
  });
  const [paused, setPaused] = useState(false);
  // 코드가 필요한지는 화면이 뜰 때 미리 물어 둔다. 답이 오기 전에 누르면 그때 다시 묻는다.
  const [codeRequired, setCodeRequired] = useState<boolean | null>(null);

  // 여기까지 오면 체험은 끝난 것이다. 다음 무료 체험은 처음부터 새로 연다(QA 12-12).
  useEffect(() => { trial?.markFinished(); }, [trial]);

  useEffect(() => {
    if (!trial) return;
    let active = true;
    void trialReportNeedsCode(trial).then((required) => { if (active) setCodeRequired(required); });
    return () => { active = false; };
  }, [trial]);

  const reportPath = trial && storyId ? trialReportPath(storyId, search) : exit.path;
  const openReport = () => navigate(reportPath);

  const showParents = async () => {
    if (!trial) { openReport(); return; }
    const required = codeRequired ?? await trialReportNeedsCode(trial);
    if (required) setStep('code');
    else openReport();
  };

  if (step === 'code' && trial) {
    return <TrialGuardianCodeScreen trial={trial} onBack={() => setStep('done')} onVerified={openReport} />;
  }

  const pause = paused ? <FinishPauseOverlay homeLabel={exit.home.label} onResume={() => setPaused(false)} onHome={goHome} /> : null;

  if (step === 'done') {
    return (
      <KidScope style={styles.root}>
        <DoneScene>
          <KidPillButton label={FINISH_COPY.end} tone="orange" onPress={() => setStep('bye')} />
          <KidPillButton label={FINISH_COPY.showParents} tone="purple" arrow onPress={() => { void showParents(); }} />
        </DoneScene>
        <KidWebTopBar
          // 홈은 바로 나가지 않고 이어 하기 / 나가기 덮개를 띄운다(독후 활동 화면과 같다, QA 12-02).
          left={<KidWebIconButton icon="home" label={exit.home.label} onPress={() => setPaused(true)} />}
          right={<KidWebIconButton icon="pause" label="일시정지" onPress={() => setPaused(true)} />}
        />
        {pause}
      </KidScope>
    );
  }

  return (
    <KidScope style={styles.root}>
      <CelebrationScene subtitle={FINISH_COPY.byeSubtitle}>
        <KidPillButton label={FINISH_COPY.restart} tone="white" size="s" textSize={22} onPress={goHome} />
      </CelebrationScene>

      <KidTopBar
        left={<KidCircleButton icon="home" label={exit.home.label} onPress={() => setPaused(true)} />}
        center={<SceneTitle title={FINISH_COPY.byeTitle} />}
        right={<KidCircleButton icon="pause" label="일시정지" onPress={() => setPaused(true)} />}
      />

      {pause}
    </KidScope>
  );
}

/**
 * 아이 완료(시안 TR-04). 단색 보라 바탕에 제목 두 줄, 가운데 큐돌이, 아래 버튼 두 개.
 * 제목 Bold 52는 y86.4, 안내 Bold 24는 y166.8에 온다.
 * 큐돌이 576은 화면 가운데보다 18 위에 놓이고 그림자는 발밑에서 조금 떨어져 있다.
 * 버튼은 높이 72 알약이고 사이 16, 아래에서 69.2 띄운다.
 */
function DoneScene({ children }: { children: ReactNode }) {
  const { k } = useKidScale();
  const buddy = k(576);
  return (
    <View style={[styles.column, { paddingTop: k(86.4), paddingBottom: k(69.2), paddingHorizontal: k(160) }]}>
      <Text accessibilityRole="header" style={[styles.doneTitle, { fontSize: Math.max(24, k(52)), lineHeight: Math.max(32, k(64)) }]}>
        {FINISH_COPY.doneTitle}
      </Text>
      <Text style={[styles.subtitle, { marginTop: k(16.4), fontSize: Math.max(14, k(24)), lineHeight: Math.max(20, k(34)) }]}>
        {FINISH_COPY.doneSubtitle}
      </Text>
      {/* 안내 줄 아래부터 버튼 위까지 남는 자리에서, 아래를 95.6 더 비워 큐돌이 가운데가 화면 가운데보다 18 위에 오게 한다. */}
      <View style={[styles.stage, { paddingBottom: k(95.6) }]}>
        <View style={{ width: buddy, height: buddy }}>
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
      <View style={[styles.buttons, { gap: k(16) }]}>{children}</View>
    </View>
  );
}

/** 체험 종료(TR-07) 제목. 상단 바 가운데, 홈·일시정지와 같은 줄에 온다(예전 시안 무료체험 01 · ExtraBold 56). */
function SceneTitle({ title }: { title: string }) {
  const { k } = useKidScale();
  return (
    <View style={styles.titleSlot}>
      <Text
        accessibilityRole="header"
        numberOfLines={2}
        style={[styles.title, { fontSize: Math.max(24, k(56)), lineHeight: Math.max(32, k(84)), letterSpacing: k(-1.12) }]}
      >
        {title}
      </Text>
    </View>
  );
}

/**
 * 체험 종료(TR-07). 책상 배경 위에서 큐돌이가 뛰는 장면(예전 시안 무료체험 01).
 * 새 플로우 시안에는 TR-07이 없어 예전 모습을 그대로 둔다.
 */
function CelebrationScene({ subtitle, children }: { subtitle?: string; children: ReactNode }) {
  const { k } = useKidScale();
  // 안내 줄이 붙으면 그만큼 큐돌이를 줄여 버튼 줄이 밀리지 않게 한다.
  const size = subtitle ? 576 : 640;
  const buddy = k(size);
  const at = (value: number) => k((value * size) / 640);
  return (
    <View style={styles.fill}>
      <Image source={{ uri: kidAsset('after-reading/done-bg.png') }} style={StyleSheet.absoluteFill} resizeMode="cover" />
      <View style={[styles.column, { paddingTop: subtitle ? k(178) : k(200), paddingBottom: k(90), paddingHorizontal: k(90) }]}>
        {subtitle ? (
          <Text style={[styles.subtitle, { fontSize: Math.max(14, k(24)), lineHeight: Math.max(20, k(34)) }]}>{subtitle}</Text>
        ) : null}
        <View style={styles.stage}>
          <View style={{ width: buddy, height: buddy }}>
            <Image
              source={{ uri: kidAsset('after-reading/qdori-shadow.svg') }}
              style={{ position: 'absolute', left: at(176), top: at(436), width: at(288), height: at(158) }}
            />
            <Image
              source={{ uri: kidAsset('after-reading/qdori-celebrate.png') }}
              style={[styles.fill, kidBuddyJumpStyle]}
              resizeMode="cover"
              accessibilityLabel={KID_BUDDY_NAME}
            />
          </View>
        </View>
        <View style={[styles.buttons, { marginTop: k(62), gap: k(40) }]}>{children}</View>
      </View>
    </View>
  );
}

/** 일시정지 덮개. 시안에 따로 없어 독후 활동 화면과 같은 두 버튼을 둔다. */
function FinishPauseOverlay({ homeLabel, onResume, onHome }: { homeLabel: string; onResume: () => void; onHome: () => void }) {
  const { k } = useKidScale();
  return (
    <View accessibilityViewIsModal style={[StyleSheet.absoluteFill, kidPauseOverlayStyle, { gap: k(32), padding: k(40) }]}>
      <KidChoiceButton label={FINISH_COPY.resume} tone="purple" onPress={onResume} />
      <KidChoiceButton label={homeLabel} tone="white" onPress={onHome} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, overflow: 'hidden', backgroundColor: kidColor.purple100 },
  fill: { flex: 1, width: '100%', height: '100%' },
  column: { flex: 1, alignItems: 'center' },
  titleSlot: { flex: 1, minWidth: 0, alignItems: 'center', justifyContent: 'center' },
  title: { fontWeight: '800', textAlign: 'center', color: kidColor.neutral900 },
  doneTitle: { fontWeight: '700', textAlign: 'center', color: kidColor.neutral900 },
  subtitle: { fontWeight: '700', textAlign: 'center', color: kidColor.neutral700 },
  stage: { flex: 1, minHeight: 0, alignItems: 'center', justifyContent: 'center' },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center' },
});
