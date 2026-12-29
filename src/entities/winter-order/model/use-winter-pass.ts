import { useEffect, useState } from 'react';

import { fetchMyWinterOrder, type WinterOrder, type WinterOrderMine, type WinterSchedule } from '../api/winter-order-api';
import { todayKst, winterPassSummary, type WinterPassSummary } from './winter-pass';

export type MyWinterPass = { order: WinterOrder; schedule: WinterSchedule | null; summary: WinterPassSummary };

function paidPass(mine: WinterOrderMine): MyWinterPass | null {
  const order = mine.order;
  if (!order || order.status !== 'PAID') return null;
  const today = mine.schedule?.today ?? todayKst();
  return { order, schedule: mine.schedule, summary: winterPassSummary(order, today) };
}

/**
 * 마이페이지 홈 카드가 보는 겨울 주문(MY-18 · 18B · 18C · 18D).
 * pass는 결제가 끝난 이용권이고, checking은 입금을 기다리거나 확인 중인 주문이다. 둘 다 없으면 null이다.
 * reload는 배송지 저장, 원고 확인처럼 주문이 바뀐 뒤 다시 불러올 때 쓴다.
 */
export type MyWinterStanding = {
  pass: MyWinterPass | null;
  checking: WinterOrder | null;
  mine: WinterOrderMine;
};

export function useMyWinterStanding(
  token: string | null,
  enabled = true,
): { standing: MyWinterStanding | null | undefined; reload: () => void; apply: (mine: WinterOrderMine) => void } {
  const [standing, setStanding] = useState<MyWinterStanding | null | undefined>(enabled && token ? undefined : null);
  const [round, setRound] = useState(0);

  useEffect(() => {
    if (!enabled || !token) return undefined;
    let alive = true;
    fetchMyWinterOrder(token)
      .then((mine) => {
        if (alive) setStanding(standingFrom(mine));
      })
      .catch(() => {
        if (alive) setStanding(null);
      });
    return () => {
      alive = false;
    };
  }, [token, enabled, round]);

  return {
    standing,
    reload: () => setRound((value) => value + 1),
    apply: (mine) => setStanding(standingFrom(mine)),
  };
}

export function standingFrom(mine: WinterOrderMine): MyWinterStanding | null {
  const pass = paidPass(mine);
  const order = mine.order;
  const checking = order && (order.status === 'PENDING' || order.status === 'CHECKING') ? order : null;
  if (!pass && !checking) return null;
  return { pass, checking, mine };
}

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
        if (alive) setPass(paidPass(mine));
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
