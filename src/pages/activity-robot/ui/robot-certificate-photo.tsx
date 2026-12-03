import { useState } from 'react';
import { Text, View } from 'react-native';

import type { CredentialContent } from '@/entities/credential';
import { useGuideVoice } from '@/features/narrate-story';
import { KidChoiceButton, KidCtaButton, kidColor } from '@/shared/ui';
import { CameraPreview, CredentialPhoto, CredentialPhotoStatus, useCredentialCamera, type CredentialPhotoState } from '@/widgets/credential';

import { CertificateScreen } from './screens';

type Props = { storyId: string | undefined; speakerId: string | null; paused: boolean; credential: CredentialContent; storage: CredentialPhotoState; photoLabel: string; onReceive: () => void };

/** Load the saved portrait first; capture a new one when absent or explicitly retaking. */
export function RobotCertificatePhoto(props: Props) {
  const { storage, credential, photoLabel, onReceive } = props;
  const [retaking, setRetaking] = useState(false);
  const [skipped, setSkipped] = useState(false);
  const shoot = retaking || (!storage.photo && !skipped && !storage.blocked);
  useGuideVoice({ storyId: props.storyId, speakerId: props.speakerId,
    text: `${credential.screenTitle} ${credential.guide}`, active: !shoot && !props.paused });
  if (shoot) return <ShootingCertificate {...props} onPhoto={uri => {
    setRetaking(false);
    void storage.save(uri);
  }} onSkip={() => { setRetaking(false); setSkipped(true); }} />;

  return <CertificateScreen credential={credential}
    photo={storage.photo ? <CredentialPhoto uri={storage.photo} label={photoLabel} /> : null}
    footer={<View style={{ alignItems: 'center', gap: 16, maxWidth: '100%' }}>
      <CredentialPhotoStatus value={storage} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 16 }}>
        {!storage.blocked ? <KidChoiceButton label={storage.photo ? '다시 찍기' : '사진 찍기'} tone="white" onPress={() => setRetaking(true)} /> : null}
        <KidCtaButton label={credential.cta} disabled={storage.blocked} onPress={onReceive} />
      </View>
    </View>} />;
}

function ShootingCertificate({ storyId, speakerId, paused, credential, storage, photoLabel, onPhoto, onSkip }: Props & {
  onPhoto: (uri: string) => void; onSkip: () => void;
}) {
  const camera = useCredentialCamera();
  const failed = camera.status === 'failed';
  const guide = failed ? '카메라를 사용할 수 없어요. 사진 없이도 자격증을 받을 수 있어요.'
    : camera.status === 'starting' ? '카메라를 준비하고 있어요.' : '자격증에 넣을 사진을 찍어 볼까요?';
  useGuideVoice({ storyId, speakerId, text: guide, active: !paused && camera.status !== 'starting' });
  return <CertificateScreen credential={credential}
    photo={failed ? (storage.photo ? <CredentialPhoto uri={storage.photo} label={photoLabel} /> : null)
      : <CameraPreview videoRef={camera.videoRef} label={photoLabel} />}
    footer={<View style={{ alignItems: 'center', gap: 16, maxWidth: '100%' }}>
      <Text style={{ color: kidColor.neutral900, fontSize: 18, lineHeight: 27, textAlign: 'center' }}>
        {guide}
      </Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 16 }}>
        <KidChoiceButton label={storage.photo ? '찍은 사진 그대로 쓰기' : '사진 없이 받기'} tone="white" onPress={onSkip} />
        {!failed ? <KidCtaButton label="찰칵! 사진 찍기" disabled={camera.status !== 'live'} onPress={() => {
          const shot = camera.capture();
          if (shot) onPhoto(shot);
        }} /> : null}
      </View>
    </View>} />;
}
