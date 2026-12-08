import { withParticle } from '@/shared/lib';

/**
 * 보호자 안내문(시안 CLS-04 "안내문 미리보기"). 알림장·단체방에 그대로 붙여 넣는 글이라 줄바꿈까지 그대로 쓴다.
 * 링크로 들어오면 반 코드가 자동으로 채워진다(/join?code=).
 */
export function guardianNotice({
  className,
  joinCode,
  link,
  teacherName,
}: {
  className: string;
  joinCode: string;
  link: string;
  teacherName?: string | null;
}): string {
  const teacher = teacherName?.trim();
  return [
    `[Q-Story] ${className} 보호자님께`,
    '',
    `${withParticle(className, '은/는')} Q-Story로 함께 동화를 읽고 이야기를 나눠요.`,
    '아래 순서로 우리 아이를 연결해 주세요.',
    '',
    `1. ${link} 에서 보호자로 가입하기`,
    `2. 반 코드 ${joinCode} 입력하기 (링크로 들어오면 자동 입력)`,
    '3. 출석표에서 우리 아이 고르기',
    '4. 보호자 연락처 뒤 4자리로 확인하기',
    '',
    '연결하면 반 소식과 우리 아이 독서 리포트를 받아보실 수 있어요.',
    `— ${className} 담임${teacher ? ` ${teacher}` : ''} 드림`,
  ].join('\n');
}
