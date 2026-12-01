import { useCallback, useEffect, useRef, useState } from 'react';
import { Image, StyleSheet } from 'react-native';

import { photoScript, type PressCardScript } from '../model/script';
import { PressCardScreen } from './press-card-screen';
import { ReporterChoiceButton } from './reporter-parts';

/**
 * 기자증 사진 카메라. 브라우저 · 태블릿 앱(WebView) 모두 getUserMedia 전면 카메라를 쓴다.
 * 찍은 사진은 캔버스로 잘라 data URL 하나로만 들고 있다. 서버로 보내거나 저장하지 않는다.
 */
export type CameraStatus = 'starting' | 'live' | 'failed';

/** 기자증 사진 칸(220×270)의 두 배로 찍어 태블릿에서도 흐리지 않게 한다. */
const SHOT_WIDTH = 440;
const SHOT_HEIGHT = 540;

const cameraSupported = () => typeof navigator !== 'undefined' && Boolean(navigator.mediaDevices?.getUserMedia);

/** 붙어 있는 동안만 카메라를 켠다. 다시 찍기는 이 훅을 쓰는 화면을 새로 붙여 처음부터 켠다. */
function usePressCamera() {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [status, setStatus] = useState<CameraStatus>(() => (cameraSupported() ? 'starting' : 'failed'));

  useEffect(() => {
    if (!cameraSupported()) return undefined;
    let cancelled = false;
    let stream: MediaStream | null = null;
    const video = videoRef.current;
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false })
      .then((opened) => {
        if (cancelled) {
          opened.getTracks().forEach((track) => track.stop());
          return;
        }
        stream = opened;
        if (video) {
          video.srcObject = opened;
          void video.play().catch(() => undefined);
        }
        setStatus('live');
      })
      .catch(() => {
        if (!cancelled) setStatus('failed');
      });
    // 사진을 찍거나 화면을 떠나면 카메라 불을 바로 끈다.
    return () => {
      cancelled = true;
      stream?.getTracks().forEach((track) => track.stop());
      if (video) video.srcObject = null;
    };
  }, []);

  /** 지금 화면을 거울처럼 뒤집어 사진 칸 비율로 가운데를 잘라 낸다. 영상이 아직 없으면 null. */
  const capture = useCallback((): string | null => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) return null;
    const canvas = document.createElement('canvas');
    canvas.width = SHOT_WIDTH;
    canvas.height = SHOT_HEIGHT;
    const context = canvas.getContext('2d');
    if (!context) return null;
    const scale = Math.max(SHOT_WIDTH / video.videoWidth, SHOT_HEIGHT / video.videoHeight);
    const sourceWidth = SHOT_WIDTH / scale;
    const sourceHeight = SHOT_HEIGHT / scale;
    const sourceX = (video.videoWidth - sourceWidth) / 2;
    const sourceY = (video.videoHeight - sourceHeight) / 2;
    context.translate(SHOT_WIDTH, 0);
    context.scale(-1, 1);
    context.drawImage(video, sourceX, sourceY, sourceWidth, sourceHeight, 0, 0, SHOT_WIDTH, SHOT_HEIGHT);
    return canvas.toDataURL('image/jpeg', 0.85);
  }, []);

  return { videoRef, status, capture };
}

/** 사진 칸에 꽉 차는 거울 화면. 찍힌 사진도 거울 방향이라 보던 그대로 남는다. */
export function CameraPreview({ videoRef, label }: { videoRef: React.RefObject<HTMLVideoElement | null>; label: string }) {
  return (
    <video
      ref={videoRef}
      aria-label={label}
      autoPlay
      playsInline
      muted
      style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', transform: 'scaleX(-1)' }}
    />
  );
}

/** 기자증 · 자격증 사진 칸에 꽉 차는 찍어 둔 사진. */
export function PressPhoto({ uri, label }: { uri: string; label: string }) {
  return <Image source={{ uri }} accessibilityLabel={label} resizeMode="cover" style={StyleSheet.absoluteFill} />;
}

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
        photo={photo ? <PressPhoto uri={photo} label={photoScript.photoLabel(owner)} /> : null}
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
  const camera = usePressCamera();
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
      photo={failed ? (photo ? <PressPhoto uri={photo} label={label} /> : null) : <CameraPreview videoRef={camera.videoRef} label={label} />}
      ctaDisabled={camera.status === 'starting'}
      onNext={failed ? onIssueWithoutPhoto : shoot}
      onHome={onHome}
      onPause={onPause}
    />
  );
}
