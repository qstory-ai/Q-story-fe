/**
 * 체험 모드 보호자 문자 연락처(be 113). 운영진이 이 목록을 보고 문자를 손으로 보낸다.
 * 링크는 태블릿 완료 화면 QR과 같다(kioskDoneView). 보호자가 이미 연결했으면 연결 코드가 없어서 반 링크만 쓴다.
 */
export type GuardianContact = {
  id: string;
  studentId: string;
  childName: string;
  className: string | null;
  organizationName: string | null;
  phone: string;
  joinCode: string | null;
  claimCode: string | null;
  linked: boolean;
  createdAt: string;
  sentAt: string | null;
};

/** 반 초대 링크(classInviteLink)에 연결 코드를 붙인다. 반 코드가 없으면 링크를 만들 수 없다. */
export function guardianLink(contact: Pick<GuardianContact, 'joinCode' | 'claimCode'>, inviteLink: (joinCode: string) => string) {
  if (!contact.joinCode) return null;
  const base = inviteLink(contact.joinCode);
  if (!contact.claimCode) return base;
  const separator = base.includes('?') ? '&' : '?';
  return `${base}${separator}claim=${encodeURIComponent(contact.claimCode)}`;
}

/** 보낼 문자. 기관 이름이 있으면 어디서 한 체험인지 앞에 적는다. */
export function guardianMessage(contact: Pick<GuardianContact, 'childName' | 'organizationName'>, link: string | null) {
  const where = contact.organizationName ? `${contact.organizationName}에서 ` : '';
  const lines = [
    `[Q-Story] ${where}${contact.childName} 친구가 오늘 이야기 체험을 했어요.`,
    '집에서 한 번 더 해 보세요. 아래 링크로 들어오시면 오늘 기록도 함께 보실 수 있어요.',
  ];
  if (link) lines.push(link);
  return lines.join('\n');
}

/** 010-1234-5678 모양으로 보여 준다. */
export function formatPhone(digits: string) {
  if (digits.length === 11) return `${digits.slice(0, 3)}-${digits.slice(3, 7)}-${digits.slice(7)}`;
  if (digits.length === 10) return `${digits.slice(0, 3)}-${digits.slice(3, 6)}-${digits.slice(6)}`;
  return digits;
}

const BOM = String.fromCharCode(0xfeff);

function csvCell(value: string) {
  return /[",\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

/** 문자 대량 발송 서비스에 올릴 CSV. 엑셀에서 한글이 깨지지 않게 BOM을 붙인다. */
export function guardianContactsCsv(rows: readonly { contact: GuardianContact; link: string | null; message: string }[]) {
  const header = ['아이 이름', '기관', '반', '보호자 휴대폰', '링크', '문자', '등록 시각', '보낸 시각'];
  const body = rows.map(({ contact, link, message }) =>
    [
      contact.childName,
      contact.organizationName ?? '',
      contact.className ?? '',
      formatPhone(contact.phone),
      link ?? '',
      message,
      contact.createdAt,
      contact.sentAt ?? '',
    ]
      .map(csvCell)
      .join(','),
  );
  return `${BOM}${[header.join(','), ...body].join('\n')}`;
}
