/** 가격 칸 위치. "사전 신청 혜택 보기"와 아래 고정 바가 여기로 내려간다. */
export const WINTER_PRICE_ANCHOR = 'winter-price';

/** 확정 가격(2026-12-27 토니). 주문 금액은 구매할 때 서버가 다시 정한다. */
export const WINTER_PRICES = {
  BASIC: { name: '기본형', regular: '24,900원', prereg: '19,900원', discount: '5,000원 할인', off: '5,000원', desc: ['그림책 4편과 대화·창작 활동', '주간 리포트와 서재 속 디지털 모험록'] },
  PREMIUM: { name: '프리미엄', regular: '59,900원', prereg: '49,900원', discount: '10,000원 할인', off: '10,000원', desc: ['기본형 전체 + 아이 한 명의 맞춤 PDF', '실물 모험책 1권과 국내 기본 배송'] },
} as const;
