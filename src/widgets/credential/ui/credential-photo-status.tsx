import { Text, View } from 'react-native';

import { KidChoiceButton, kidColor } from '@/shared/ui';
import type { CredentialPhotoState } from '../model/use-credential-photo';

export function CredentialPhotoStatus({ value }: { value: CredentialPhotoState }) {
  const error = value.status === 'load-error' || value.status === 'save-error';
  const message = value.status === 'loading' ? '저장된 사진을 불러오고 있어요.'
    : value.status === 'saving' ? '사진을 저장하고 있어요.'
    : value.status === 'saved' ? '사진을 저장했어요. 다음 활동에서도 쓸 수 있어요.'
    : value.status === 'save-error' ? '사진을 저장하지 못했어요. 다시 시도해 주세요.'
    : value.status === 'load-error' ? '저장된 사진을 불러오지 못했어요. 다시 시도해 주세요.'
    : value.status === 'temporary' || !value.persistent ? '사진은 이번 체험에서만 사용해요.' : '';
  if (!message) return null;
  return <View style={{ alignItems: 'center', gap: 12, maxWidth: '100%' }}>
    <Text accessibilityLiveRegion="polite" style={{ color: kidColor.neutral900, fontSize: 16, lineHeight: 24, textAlign: 'center' }}>{message}</Text>
    {error ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 12 }}>
      <KidChoiceButton label="다시 시도" tone="white" onPress={value.retry} />
      <KidChoiceButton label="이번 체험에서만 사용" tone="white" onPress={value.useTemporarily} />
    </View> : null}
  </View>;
}
