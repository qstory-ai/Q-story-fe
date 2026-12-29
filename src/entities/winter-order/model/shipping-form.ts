import type { WinterShipping, WinterShippingInput } from '../api/winter-order-api';

/**
 * 프리미엄 실물책 배송지 입력(PAY-02P "실물 모험책 받기"). 서버도 같은 규칙으로 다시 본다.
 * 받는 분, 연락처, 우편번호, 주소는 꼭 있어야 하고 상세 주소는 비워도 된다.
 * 연락처는 '-'와 빈칸을 빼고 숫자 9~11자리, 우편번호는 숫자 5자리다.
 */
export type WinterShippingDraft = {
  name: string;
  phone: string;
  zip: string;
  address: string;
  addressDetail: string;
};

export type WinterShippingField = keyof WinterShippingDraft;

export const EMPTY_SHIPPING: WinterShippingDraft = { name: '', phone: '', zip: '', address: '', addressDetail: '' };

export function shippingDraftFrom(shipping: WinterShipping | null | undefined): WinterShippingDraft {
  if (!shipping) return EMPTY_SHIPPING;
  return {
    name: shipping.name,
    // 서버는 숫자만 저장한다. 고치는 칸에는 읽기 쉽게 하이픈을 넣어 채운다(보낼 때 shippingInput이 다시 뺀다).
    phone: formatPhone(shipping.phone),
    zip: shipping.zip,
    address: shipping.address,
    addressDetail: shipping.addressDetail ?? '',
  };
}

/** 칸마다 고칠 점. 문제가 없으면 빈 객체다. */
export function shippingErrors(draft: WinterShippingDraft): Partial<Record<WinterShippingField, string>> {
  const errors: Partial<Record<WinterShippingField, string>> = {};
  if (!draft.name.trim()) errors.name = '받는 분 이름을 적어 주세요.';
  const phone = digitsOnly(draft.phone);
  if (!phone) errors.phone = '연락처를 적어 주세요.';
  else if (!/^\d{9,11}$/.test(phone)) errors.phone = '연락처를 숫자로 다시 확인해 주세요.';
  if (!draft.address.trim() || !draft.zip.trim()) errors.address = '주소 찾기로 받을 주소를 골라 주세요.';
  else if (!/^\d{5}$/.test(draft.zip.trim())) errors.address = '우편번호를 다시 확인해 주세요.';
  return errors;
}

export function shippingReady(draft: WinterShippingDraft): boolean {
  return Object.keys(shippingErrors(draft)).length === 0;
}

/** 서버로 보낼 값. 빈칸을 정리하고 연락처는 숫자만 남긴다. */
export function shippingInput(draft: WinterShippingDraft): WinterShippingInput {
  const detail = draft.addressDetail.trim();
  return {
    name: draft.name.trim(),
    phone: digitsOnly(draft.phone),
    zip: draft.zip.trim(),
    address: draft.address.trim(),
    addressDetail: detail || null,
    agreed: true,
  };
}

/** 01012345678 → 010-1234-5678. 모양이 다르면 그대로 둔다. */
export function formatPhone(phone: string): string {
  const d = digitsOnly(phone);
  if (/^02\d{7,8}$/.test(d)) return `02-${d.slice(2, d.length - 4)}-${d.slice(-4)}`;
  if (/^\d{10,11}$/.test(d)) return `${d.slice(0, 3)}-${d.slice(3, d.length - 4)}-${d.slice(-4)}`;
  return phone;
}

function digitsOnly(value: string): string {
  return value.replace(/[\s-]/g, '');
}
