# 커스텀 도메인 PR을 현재 배포 주소로 통합

## 상태

채택

## 맥락

#78은 Railway 주소 대신 api.qstory.ai.kr을 쓰려던 오래된 초안이다. 이후 develop은 이미 운영 demo.api.qstory.ai.kr과 개발 dev.api.qstory.ai.kr을 사용하도록 전환했다. 2026-12-01 확인한 api.qstory.ai.kr은 이전 Cloudtype 주소를 가리키며 TLS 인증서 검증에 실패했다.

## 결정

PR 대상을 현재 개발 절차에 맞춰 develop으로 옮기고 현재 정상 동작하는 커스텀 도메인 구성을 보존한다. 인증서가 준비되지 않은 api.qstory.ai.kr로 실행 주소를 바꾸지 않는다.

## 작업 내용

- 네이티브 API, 실시간 음성 URL, CSP는 최신 develop의 운영·개발 환경 구분을 유지한다.
- 환경 변수 예제에 실제 운영·개발 커스텀 도메인을 명시한다.
- 절대 API 주소에서 음성 소켓을 유도하는 기존 테스트의 Railway 예제를 현재 운영 도메인으로 갱신한다.

## 확인 방법

- demo.api.qstory.ai.kr/health가 정상 TLS와 ok: true를 반환했다. dev.api.qstory.ai.kr도 TLS 검증을 통과했다.
- api.qstory.ai.kr의 DNS와 TLS 인증서 오류를 확인했다.
- PR CI에서 타입 검사, 린트, 전체 테스트, 콘텐츠·디자인 토큰 검사, 빌드를 실행한다.
