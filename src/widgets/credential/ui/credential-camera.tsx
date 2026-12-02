import { useCallback, useEffect, useRef, useState } from 'react';
import { Image, StyleSheet } from 'react-native';

/**
 * 자격증 사진 카메라(템플릿 photo: "camera"인 직업). 브라우저 · 태블릿 앱(WebView) 모두 getUserMedia 전면 카메라를 쓴다.
 * 찍은 사진을 캔버스로 자른다. 저장과 대상 연결은 useCredentialPhoto가 맡는다.
 */
export type CameraStatus = 'starting' | 'live' | 'failed';

/** 자격증 사진 칸(220×270)의 두 배로 찍어 태블릿에서도 흐리지 않게 한다. */
const SHOT_WIDTH = 440;
const SHOT_HEIGHT = 540;

const cameraSupported = () => typeof navigator !== 'undefined' && Boolean(navigator.mediaDevices?.getUserMedia);

/** 붙어 있는 동안만 카메라를 켠다. 다시 찍기는 이 훅을 쓰는 화면을 새로 붙여 처음부터 켠다. */
export function useCredentialCamera() {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [status, setStatus] = useState<CameraStatus>(() => (cameraSupported() ? 'starting' : 'failed'));

  useEffect(() => {
    if (!cameraSupported()) return undefined;
    let cancelled = false;
    let stream: MediaStream | null = null;
    const video = videoRef.current;
    const ready = () => { if (!cancelled && video?.videoWidth && video.videoHeight) setStatus('live'); };
    video?.addEventListener('loadeddata', ready);
    const timer = setTimeout(() => {
      if (!cancelled && !video?.videoWidth) {
        cancelled = true;
        stream?.getTracks().forEach(track => track.stop());
        setStatus('failed');
      }
    }, 15_000);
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
        ready();
      })
      .catch(() => {
        if (!cancelled) setStatus('failed');
      });
    // 사진을 찍거나 화면을 떠나면 카메라 불을 바로 끈다.
    return () => {
      cancelled = true;
      clearTimeout(timer);
      video?.removeEventListener('loadeddata', ready);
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

/** 자격증 사진 칸에 꽉 차는 찍어 둔 사진. */
export function CredentialPhoto({ uri, label }: { uri: string; label: string }) {
  return <Image source={{ uri }} accessibilityLabel={label} resizeMode="cover" style={StyleSheet.absoluteFill} />;
}
