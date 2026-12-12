import { Modal, ModalBody } from '@/shared/ui';

import type { OneStoryRuntime } from '../../model';

export function ResumeModal({ runtime }: { runtime: OneStoryRuntime }) {
  const {
    resumePromptVisible,
    reportNotReady,
    resumeCandidate,
    resumeStory,
    dismissResumeAndRestart,
    getSceneIndex,
  } = runtime;
  const sceneNumber = resumeCandidate ? getSceneIndex(resumeCandidate.state) + 1 : null;

  // 리포트를 보러 왔는데 아직 끝까지 읽지 않았다. 리포트는 마지막 장면까지 읽어야 만들어진다(QA 12-12).
  if (reportNotReady) {
    return (
      <Modal
        visible={resumePromptVisible}
        eyebrow="보호자 리포트"
        title={'아직 이야기를\n끝까지 읽지 않았어요'}
        positiveAction={{ label: sceneNumber ? `${sceneNumber}번째 장면부터 이어서 읽기` : '이어서 읽기', onPress: resumeStory }}
        negativeAction={{ label: '처음부터 읽기', onPress: dismissResumeAndRestart }}
        accessibilityLabel="리포트 준비 전 안내"
      >
        <ModalBody>
          리포트는 마지막 장면까지 읽어야 만들어져요. 이어서 끝까지 읽으면 리포트를 볼 수 있어요.
        </ModalBody>
      </Modal>
    );
  }

  return (
    <Modal
      visible={resumePromptVisible}
      eyebrow="저장된 이야기"
      title={sceneNumber ? `${sceneNumber}번째 장면부터\n이어서 들을까요?` : undefined}
      positiveAction={{ label: '이어서 듣기', onPress: resumeStory }}
      negativeAction={{ label: '처음부터 읽기', onPress: dismissResumeAndRestart }}
      accessibilityLabel="저장된 이야기 이어듣기"
    >
      <ModalBody>
        이 기기의 브라우저에만 진행 상황을 저장했어요. 녹음 파일과 확인 전
        문장은 저장하지 않았어요.
      </ModalBody>
    </Modal>
  );
}
