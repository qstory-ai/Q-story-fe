import { useEffect, useState } from 'react';

import { useAuth } from '@/entities/auth';

import { getChildPhoto, type Child } from '../api/child-api';

/**
 * 아이 프로필 사진(be 114). 보호자가 아이 프로필에 넣어 두면 기자증 같은 자격증이 카메라 대신 이 사진으로 바로 나온다.
 * 크기는 자격증 카메라(credential-camera.tsx)와 같은 440x540이다. 그래서 자격증 사진 칸에 그대로 맞는다.
 */
export const CHILD_PHOTO_WIDTH = 440;
export const CHILD_PHOTO_HEIGHT = 540;

/** 원본 가운데를 대상 비율로 잘라 낼 영역. 비율이 다르면 긴 쪽을 잘라 낸다. */
export function coverCrop(sourceWidth: number, sourceHeight: number, targetWidth: number, targetHeight: number) {
  const scale = Math.max(targetWidth / sourceWidth, targetHeight / sourceHeight);
  const width = targetWidth / scale;
  const height = targetHeight / scale;
  return { x: (sourceWidth - width) / 2, y: (sourceHeight - height) / 2, width, height };
}

/** 사진 파일을 자격증 사진 칸 크기 JPEG(data URL)로 줄인다. 휴대폰 원본(몇 MB)을 30~60KB로 만든다. */
export async function childPhotoFromFile(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) throw new Error('사진 파일을 골라 주세요.');
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode().catch(() => {
      throw new Error('사진을 열지 못했어요. 다른 사진을 골라 주세요.');
    });
    const crop = coverCrop(image.naturalWidth, image.naturalHeight, CHILD_PHOTO_WIDTH, CHILD_PHOTO_HEIGHT);
    const canvas = document.createElement('canvas');
    canvas.width = CHILD_PHOTO_WIDTH;
    canvas.height = CHILD_PHOTO_HEIGHT;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('사진을 열지 못했어요. 다른 사진을 골라 주세요.');
    context.drawImage(image, crop.x, crop.y, crop.width, crop.height, 0, 0, CHILD_PHOTO_WIDTH, CHILD_PHOTO_HEIGHT);
    return canvas.toDataURL('image/jpeg', 0.85);
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** 사진이 바뀌면 photoUpdatedAt이 바뀌므로 그 값까지 키로 쓴다. 사진이 없으면 null. */
export function childPhotoKey(child: Pick<Child, 'id' | 'photoUpdatedAt'> | null | undefined): string | null {
  return child?.photoUpdatedAt ? `${child.id}:${child.photoUpdatedAt}` : null;
}

// 한 번 받은 사진은 앱이 켜져 있는 동안 메모리에만 둔다. 브라우저 저장소에는 아이 얼굴을 남기지 않는다.
const photoCache = new Map<string, Promise<string | null>>();

/** 방금 올린 사진을 다시 받지 않게 넣어 둔다(ChildrenProvider.setChildPhoto). */
export function rememberChildPhoto(key: string, dataUrl: string) {
  photoCache.set(key, Promise.resolve(dataUrl));
}

export type ChildPhotoState =
  | { status: 'none'; dataUrl: null }
  | { status: 'loading'; dataUrl: null }
  | { status: 'ready'; dataUrl: string }
  | { status: 'error'; dataUrl: null };

/** 아이 프로필 사진을 받아 온다. 보호자 계정에서만 받는다(서버도 PARENT만 연다). */
export function useChildPhoto(child: Pick<Child, 'id' | 'photoUpdatedAt'> | null | undefined): ChildPhotoState {
  const { state } = useAuth();
  const token = state.status === 'authenticated' && state.user.role === 'PARENT' ? state.token : null;
  const key = token ? childPhotoKey(child) : null;
  const childId = child?.id ?? null;
  const [result, setResult] = useState<{ key: string; dataUrl: string | null; failed: boolean } | null>(null);

  useEffect(() => {
    if (!key || !token || !childId) return;
    let cancelled = false;
    let pending = photoCache.get(key);
    if (!pending) {
      pending = getChildPhoto(token, childId);
      photoCache.set(key, pending);
    }
    pending
      .then((dataUrl) => {
        if (!cancelled) setResult({ key, dataUrl, failed: false });
      })
      .catch(() => {
        photoCache.delete(key);
        if (!cancelled) setResult({ key, dataUrl: null, failed: true });
      });
    return () => {
      cancelled = true;
    };
  }, [key, token, childId]);

  if (!key) return { status: 'none', dataUrl: null };
  if (!result || result.key !== key) return { status: 'loading', dataUrl: null };
  if (result.failed) return { status: 'error', dataUrl: null };
  return result.dataUrl ? { status: 'ready', dataUrl: result.dataUrl } : { status: 'none', dataUrl: null };
}
