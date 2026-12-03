export type InterviewParticipation = '' | 'YES' | 'NO';

/** 입력 목적이 휴대전화인 새 문항. 이메일/임의 문자열을 번호로 바꾸지 않는다. */
export function interviewPhone(value: string): string | null {
  const raw = value.trim();
  if (raw.length > 32 || !/^[0-9\s-]+$/.test(raw)) return null;
  const phone = raw.replace(/[\s-]/g, '');
  return /^010[0-9]{8}$/.test(phone) ? phone : null;
}

export function interviewAnswers(participation: InterviewParticipation, phone: string, consent: boolean) {
  if (participation !== 'YES') {
    return { interviewParticipation: participation || 'SKIPPED', interviewContactConsent: false } as const;
  }
  const normalized = interviewPhone(phone);
  if (!normalized || !consent) return null;
  return { interviewParticipation: 'YES', interviewPhone: normalized, interviewContactConsent: true } as const;
}
