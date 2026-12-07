/** 숫자만 남기고 4자리까지만 받는다. */
export function sanitizePhoneLast4(input: string): string {
  return input.replace(/[^0-9]/g, '').slice(0, 4);
}

/** 뒷자리는 비워 둬도 되지만, 적었다면 4자리여야 한다. */
export function canPreRegister(name: string, last4: string): boolean {
  return name.trim().length > 0 && name.trim().length <= 20 && (last4.length === 0 || last4.length === 4);
}
