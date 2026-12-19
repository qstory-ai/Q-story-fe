import { Modal } from '@/shared/ui';

import { LEGAL_DOCS, type LegalDocKind } from '../model/legal-docs';
import { LegalDocumentBody } from './LegalDocumentBody';

/**
 * 가입 화면의 "보기"가 여는 창. 페이지를 옮기지 않아서 입력 중인 가입 양식이 그대로 남는다.
 * 본문만 스크롤하고 닫기 버튼은 늘 아래에 보인다(pinActions).
 */
export function LegalDocModal({ kind, onClose }: { kind: LegalDocKind | null; onClose: () => void }) {
  const doc = kind ? LEGAL_DOCS[kind] : null;
  return (
    <Modal
      visible={doc !== null}
      title={doc?.title}
      accessibilityLabel={doc ? `${doc.title} 보기` : '약관 보기'}
      pinActions
      size="form"
      bodyKey={kind ?? undefined}
      positiveAction={{ label: '닫기', onPress: onClose }}
    >
      {doc ? <LegalDocumentBody doc={doc} compact /> : null}
    </Modal>
  );
}
