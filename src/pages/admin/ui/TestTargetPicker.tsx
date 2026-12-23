import type { TestTarget } from '@/entities/admin-mail';

/** 시험 메일 받는 곳. 팀 메일 주소가 설정된 서버에서만 고를 수 있다. */
export function TestTargetPicker({ name, target, teamAddress, onChange }: { name: string; target: TestTarget; teamAddress: string | null; onChange: (target: TestTarget) => void }) {
  if (!teamAddress) return null;
  return <fieldset className="qa-mail-audience qa-mail-target">
    <legend className="qa-field-label">시험 메일 받는 곳</legend>
    <label><input type="radio" name={name} checked={target === 'ME'} onChange={() => onChange('ME')} />내 계정 주소</label>
    <label><input type="radio" name={name} checked={target === 'TEAM'} onChange={() => onChange('TEAM')} />팀 메일 <strong>{teamAddress}</strong></label>
  </fieldset>;
}
