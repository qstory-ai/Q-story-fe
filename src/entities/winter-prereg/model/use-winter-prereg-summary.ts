import { useEffect, useState } from 'react';

import { fetchMyWinterPrereg, fetchWinterPreregStatus, type WinterPreregStatus } from '../api/winter-prereg-api';
import { fallbackWinterPreregStatus, winterPreregPhase, type WinterPreregPhase } from './prereg-state';

/**
 * 배너가 쓰는 사전신청 요약. 처음에는 기기 시간으로 정하고, 서버 상태를 받으면 그 값으로 바꾼다.
 * 상태 API가 실패하면 기기 시간 값(12/28 00:00 KST)을 그대로 둔다.
 * 로그인했으면 /me로 이미 신청했는지도 본다. 실패하면 신청하지 않은 것으로 둔다.
 * opensAt, closesAt은 배너 날짜 문구("1월 3일까지 사전 신청")에 쓴다. 상태를 못 읽으면 기기 시간 값과 같은 상수다.
 */
export function useWinterPreregSummary(token: string | null): { phase: WinterPreregPhase; applied: boolean; opensAt: string; closesAt: string } {
  const [status, setStatus] = useState<Pick<WinterPreregStatus, 'open' | 'opensAt' | 'closesAt'>>(() => fallbackWinterPreregStatus());
  // 어느 토큰으로 받은 값인지 같이 둔다. 계정이 바뀌면 새 값을 받기 전까지 이전 계정의 신청 여부를 쓰지 않는다.
  const [applied, setApplied] = useState<{ token: string; applied: boolean } | null>(null);

  useEffect(() => {
    let alive = true;
    fetchWinterPreregStatus()
      .then((next) => alive && setStatus(next))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (!token) return undefined;
    let alive = true;
    fetchMyWinterPrereg(token)
      .then((me) => alive && setApplied({ token, applied: Boolean(me.applied) }))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [token]);

  return {
    phase: winterPreregPhase(status),
    applied: Boolean(token) && applied?.token === token && applied.applied,
    opensAt: status.opensAt,
    closesAt: status.closesAt,
  };
}
