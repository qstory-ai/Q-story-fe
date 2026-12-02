import { Capacitor } from '@capacitor/core';
import { useCallback } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';

import { libraryPathForAuth, useAuth } from '@/entities/auth';
import { useQaSession } from '@/shared/qa';

import { openExternalUrl } from '@/shared/lib';

import { activityExit, homeExit, type HomeExit } from '../lib/reading-flow';

/** 활동을 끝냈을 때 가는 곳(path·label)과 홈 버튼이 가는 곳(home). */
export function useActivityExit(beforeReading = false): { path: string; label: string; home: HomeExit } {
  const qa = useQaSession();
  const { search } = useLocation();
  const { storyId } = useParams<{ storyId: string }>();
  const { state: auth } = useAuth();
  if (qa) {
    const exit = { path: `/admin?story=${encodeURIComponent(storyId ?? '')}&activity=${qa.activity}`, label: 'QA 목록으로' };
    return { ...exit, home: exit };
  }
  // 로그인 확인 중(loading)에는 서재로 둔다. 확인이 끝나면 다시 그린다.
  const trial = { storyId, anonymous: auth.status === 'anonymous' };
  return {
    ...activityExit(search, libraryPathForAuth(auth), beforeReading, trial),
    home: homeExit(search, libraryPathForAuth(auth), beforeReading, trial),
  };
}

/** 홈 덮개의 나가기. 바깥 주소(홈페이지)면 브라우저를 옮기고, 앱 안 주소면 라우터로 간다. */
export function useGoHome(home: HomeExit) {
  const navigate = useNavigate();
  return useCallback(() => {
    if (home.externalUrl) {
      const { appStays } = openExternalUrl(home.externalUrl, Capacitor.isNativePlatform());
      if (!appStays) return;
    }
    navigate(home.path);
  }, [home.externalUrl, home.path, navigate]);
}
