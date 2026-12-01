import { CameraPreview, CredentialPhoto, useCredentialCamera } from '@/widgets/credential';

import { photoScript, type PressCardScript } from '../model/script';
import { PressCardScreen } from './press-card-screen';
import { ReporterChoiceButton } from './reporter-parts';

/**
 * 기자증 화면. 처음에는 카메라를 켜고 찍으면 그 사진으로 바로 발급한다.
 * 발급 뒤에는 다시 찍기만 있고, 다시 찍는 동안에도 새로 찍기 전까지는 앞 사진이 그대로 남는다.
 */
export function PassPhotoScreen({
  script,
  owner,
  photo,
  issued,
  retaking,
  onPhoto,
  onIssueWithoutPhoto,
  onRetake,
  onNext,
  onHome,
  onPause,
}: {
  script: PressCardScript;
  owner: string;
  photo: string;
  issued: boolean;
  retaking: boolean;
  onPhoto: (uri: string) => void;
  onIssueWithoutPhoto: () => void;
  onRetake: () => void;
  onNext: () => void;
  onHome: () => void;
  onPause: () => void;
}) {
  if (issued && !retaking) {
    return (
      <PressCardScreen
        script={script}
        look="issued"
        photo={photo ? <CredentialPhoto uri={photo} label={photoScript.photoLabel(owner)} /> : null}
        // 사진 없이 받은 기기는 카메라를 못 쓰니 다시 찍기도 두지 않는다.
        secondary={photo ? <ReporterChoiceButton {...photoScript.retake} tone="white" onPress={onRetake} /> : null}
        onNext={onNext}
        onHome={onHome}
        onPause={onPause}
      />
    );
  }
  return (
    <ShootingPass script={script} owner={owner} photo={photo} issued={issued} retaking={retaking}
      onPhoto={onPhoto} onIssueWithoutPhoto={onIssueWithoutPhoto} onHome={onHome} onPause={onPause} />
  );
}

/** 카메라가 켜진 기자증. 이 화면이 붙어 있는 동안만 카메라가 켜진다. */
function ShootingPass({
  script,
  owner,
  photo,
  issued,
  retaking,
  onPhoto,
  onIssueWithoutPhoto,
  onHome,
  onPause,
}: {
  script: PressCardScript;
  owner: string;
  photo: string;
  issued: boolean;
  retaking: boolean;
  onPhoto: (uri: string) => void;
  onIssueWithoutPhoto: () => void;
  onHome: () => void;
  onPause: () => void;
}) {
  const camera = useCredentialCamera();
  const label = photoScript.photoLabel(owner);
  const failed = camera.status === 'failed';
  const shoot = () => {
    const shot = camera.capture();
    if (shot) onPhoto(shot);
  };
  return (
    <PressCardScreen
      script={{
        ...script,
        guide: failed ? photoScript.failed : camera.status === 'live' ? photoScript.live : photoScript.starting,
        cta: failed ? (retaking ? photoScript.keepOld : photoScript.noPhoto) : photoScript.shoot,
      }}
      look={issued ? 'issued' : 'pending'}
      photo={failed ? (photo ? <CredentialPhoto uri={photo} label={label} /> : null) : <CameraPreview videoRef={camera.videoRef} label={label} />}
      ctaDisabled={camera.status === 'starting'}
      onNext={failed ? onIssueWithoutPhoto : shoot}
      onHome={onHome}
      onPause={onPause}
    />
  );
}
