import { Modal, ModalBody } from '@/shared/ui';

import type { useSaveStoryActivity } from '../model/use-save-story-activity';

/** 실패한 결과를 다시 보낼 때는 같은 아이·이야기·활동과 입력을 유지한다. */
export function ActivitySaveError({ result }: { result: ReturnType<typeof useSaveStoryActivity> }) {
  return <Modal
    visible={result.showError}
    accessibilityLabel="활동 저장 안내"
    title="활동을 저장하지 못했어요"
    positiveAction={{ label: '다시 저장하기', onPress: result.retry, loading: result.status === 'saving' }}
    negativeAction={{ label: '저장하지 않고 계속', onPress: result.dismissError, disabled: result.status === 'saving' }}
  >
    <ModalBody>인터넷 연결을 확인하고 다시 시도해 주세요. 저장하지 않고 나가면 이번 활동 기록은 남지 않아요.</ModalBody>
  </Modal>;
}
