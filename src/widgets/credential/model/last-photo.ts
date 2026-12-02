/**
 * 이번 방문에서 마지막으로 찍은 자격증 사진(기기 안 data URL).
 * 기자 활동에서 찍은 사진을 이어서 하는 동화 작가 · 로봇 자격증에도 보여 준다.
 * 메모리에만 두어 새로고침하거나 앱을 닫으면 사라진다. 서버나 저장소로는 보내지 않는다.
 * 같은 기기에서 다른 계정이나 다른 아이로 바뀌면 보이지 않도록 누구의 사진인지(owner) 함께 적는다.
 */
let lastPhoto: { owner: string; uri: string } | null = null;

export function rememberCredentialPhoto(owner: string, uri: string | null | undefined) {
  if (uri && uri.startsWith('data:image/')) lastPhoto = { owner, uri };
}

export function lastCredentialPhoto(owner: string): string | null {
  return lastPhoto && lastPhoto.owner === owner ? lastPhoto.uri : null;
}

export function forgetCredentialPhoto() {
  lastPhoto = null;
}

/** 사진 주인 열쇠. 로그인 계정과 아이(보호자) 또는 학생(선생님)으로 만든다. */
export function credentialPhotoOwner(userId: string, childId?: string | null, tutorStudentId?: string | null): string {
  return `${userId}:${childId ?? ''}:${tutorStudentId ?? ''}`;
}
