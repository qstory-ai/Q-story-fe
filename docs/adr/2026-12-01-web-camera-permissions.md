# 웹 자격증 사진 촬영의 카메라 권한 정책 수정

## 상태

채택

## 맥락

웹의 기자증 촬영 화면에서 카메라를 쓸 수 없어 사진 없이 만들겠다는 안내가 나왔다. 개발 사이트의 문서 응답에 `Permissions-Policy: microphone=(self), camera=(), geolocation=()`가 있어 브라우저가 카메라 요청을 차단했다. 로컬 Vite에서는 Vercel 헤더가 적용되지 않아 기존 촬영 확인에서 드러나지 않았다.

## 결정

카메라를 Q-story 문서와 같은 출처에서 사용할 수 있도록 `camera=(self)`로 설정한다. 사용자의 카메라 권한 허용은 여전히 필요하다.

## 작업 내용

- `vercel.json`의 공통 응답 헤더에서 카메라 정책을 `camera=()`에서 `camera=(self)`로 변경했다.
- 마이크·위치 권한 정책과 자격증 사진의 기기 내 촬영·처리 방식은 유지했다.

## 확인 방법

- `dev.qstory.ai.kr` 루트와 `/stories/SLEEP/activities/reporter` 응답에서 기존 차단 헤더를 확인했다.
- Edge headless와 가상 카메라를 사용해 브라우저 권한을 허용한 상태에서도 기존 헤더에서는 `NotAllowedError`가 발생하는 것을 재현했다.
- 변경된 설정의 헤더를 적용하면 같은 카메라 요청으로 영상 트랙 1개가 열리고 JPEG 촬영에 성공했다. 촬영 후 트랙을 중지하면 활성 트랙은 0개였다.
- 참고: [Permissions-Policy camera 지시문](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Permissions-Policy/camera).
