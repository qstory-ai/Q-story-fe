# 화면 사용 여부 검토

검토 기준: 2026-12-01, develop `4bf4e8c` 이후 UI 개선 작업.

## 승인된 삭제 항목

**2026-12-01 사용자 승인 후 삭제 완료.** 사용자가 “확인된 구형 UI 2개 삭제”로 승인했다. 실제 이용 통계를 근거로 한 목록은 아니며, 삭제 전 렌더링 조건으로 도달할 수 없던 구형 UI를 추렸다.

| 삭제 항목 | 표시되지 않던 근거 | 현재 사용 UI | 정리 범위 |
| --- | --- | --- | --- |
| `src/pages/one-story/ui/reader-card/question-invite-panel.tsx` | 자식은 질문 초대 재생 또는 `awaiting-question`일 때만 표시된다. 부모 `ReaderCard`가 같은 상태에서 먼저 null을 반환한다. 예외 조건인 부모 리포트는 `complete` 상태에서만 활성화돼 이 상태와 겹치지 않는다. | `QuestionInviteSpace` → `BuddyQuestionCard` | 파일과 전용 import/render 연결, 다른 사용처가 없는 전용 스타일만 정리 |
| `src/pages/one-story/ui/playback-dock.tsx` | 부모는 `!inStory`일 때만 마운트한다. 자식은 `showPlaybackDock`일 때만 표시되는데 이는 재생 상태이면서 부모 리포트가 아닌 경우라 `inStory`가 참이다. 두 조건을 동시에 만족할 수 없다. | `PlayerChrome` | 파일과 전용 import/render 연결, 다른 사용처가 없는 전용 스타일만 정리 |

파일과 전용 import/render 연결, 다른 사용처가 없는 스타일, 구형 도크의 하단 여백·짧은 라벨, 구형 초대 패널에만 쓰던 발화 표시 상태를 정리했다. 공유 런타임 상태·재생 동작·질문 초대 기능은 유지했다. 검증 내용은 [삭제 ADR](../adr/2026-12-01-remove-approved-legacy-ui.md)에 기록했다.

## 유지한 화면

- 라우터의 61개 경로 패턴과 `src/main.tsx`에서 시작하는 정적 import/export 연결을 조사했다. 라우트 페이지를 즉시 삭제할 근거는 찾지 못했다. 연결 여부는 실제 이용 빈도를 의미하지 않는다.
- `/login`, `/signup` 등 호환 진입점은 리다이렉트 용도가 있다.
- `/join`, `/org-invite/*`, `/homeroom-invite` 등 초대 경로는 외부 링크에서 들어온다.
- `/payment/checkout`, `/payment/success`, `/payment/fail`은 결제 흐름의 진입·복귀 경로다.
- `/internal/ui-kit`, `/internal/replay`, `/staff/*`는 내부 점검·운영 도구다. 일반 메뉴에 없다는 이유로 삭제하지 않는다.
- 반·학생·수업·리포트 상세와 키오스크/학기 마무리는 역할 및 선택된 항목에 따라 열린다.
- 읽기 전·중·후와 기자/작가/로봇 활동은 현재 이야기 설정·선택에 따라 사용된다.

## UI 확인 범위

모든 경로를 PC/모바일에서 진입 검사했다. 일부는 빈 목록, 잘못된 초대/결제 파라미터, 없는 상세 항목에 대한 오류 화면으로 확인했다. 주요 대시보드와 반·학생·수업·리포트는 별도 데이터 fixture를 사용했다. 실제 운영 계정의 전체 데이터나 접속 로그를 조회하지 않았으므로 이 결과를 운영 이용률로 해석하지 않는다.
