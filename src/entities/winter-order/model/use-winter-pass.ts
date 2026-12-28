import { useEffect, useState } from 'react';

import { fetchMyWinterOrder, type WinterOrder, type WinterSchedule } from '../api/winter-order-api';
import { todayKst, winterPassSummary, type WinterPassSummary } from './winter-pass';

export type MyWinterPass = { order: WinterOrder; schedule: WinterSchedule | null; summary: WinterPassSummary };

/**
 * 결제가 끝난 모험대 이용권(마이페이지 MY-18 · 19 · 20). 주문이 없거나 아직 입금 전이면 null이다.
 * 불러오는 중에는 undefined라 화면이 예전 카드와 새 카드 사이에서 깜빡이지 않게 기다릴 수 있다.
 */
export function useMyWinterPass(token: string | null, enabled = true): MyWinterPass | null | undefined {
  const [pass, setPass] = useState<MyWinterPass | null | undefined>(enabled && token ? undefined : null);

  useEffect(() => {
    if (!enabled || !token) return undefined;
    let alive = true;
    fetchMyWinterOrder(token)
      .then((mine) => {
        if (!alive) return;
        const order = mine.order;
        if (!order || order.status !== 'PAID') {
          setPass(null);
          return;
        }
        const today = mine.schedule?.today ?? todayKst();
        setPass({ order, schedule: mine.schedule, summary: winterPassSummary(order, today) });
      })
      .catch(() => {
        if (alive) setPass(null);
      });
    return () => {
      alive = false;
    };
  }, [token, enabled]);

  return pass;
}
